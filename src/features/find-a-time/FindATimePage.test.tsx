import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMockApi, type MockOperation } from '../../api/mockApi.ts'
import { EXTERNAL_ROOM_ID, type Booking, type Room } from '../../api/types.ts'
import { deferred, renderWithApi, type Deferred } from '../../test/renderWithApi.tsx'
import { FindATimePage } from './FindATimePage.tsx'

const A = { email: 'a@acme.test', name: 'Attendee A' }
const B = { email: 'b@acme.test', name: 'Attendee B' }
const C = { email: 'c@acme.test', name: 'Attendee C' }

function personal(email: string, date: string, start: string, end: string): Booking {
  return { id: `${email}-${start}`, roomId: EXTERNAL_ROOM_ID, date, start, end, title: 'Busy', attendees: [email] }
}

/** A: 10:00–11:00 and 09:30–10:30. B: 13:00–14:00 and 13:15–13:45. C: free all day. */
function makeApi(fail: Partial<Record<MockOperation, boolean>> = {}, rooms?: Room[]) {
  return createMockApi({
    rooms,
    latency: () => 0,
    shouldFail: (op) => fail[op] ?? false,
    seed: () => [],
    people: [A, B, C],
    personalSeed: (email, date) =>
      email === A.email
        ? [personal(email, date, '10:00', '11:00'), personal(email, date, '09:30', '10:30')]
        : email === B.email
          ? [personal(email, date, '13:00', '14:00'), personal(email, date, '13:15', '13:45')]
          : [],
  })
}

function renderPage(api = makeApi()) {
  return renderWithApi(<FindATimePage />, { api, path: '/find-a-time' })
}

const freeRow = () => screen.getByRole('toolbar', { name: /common free slots/i })
const slotNames = () => within(freeRow()).queryAllByRole('button').map((b) => b.getAttribute('aria-label'))

async function select(user: ReturnType<typeof userEvent.setup>, ...people: { name: string }[]) {
  for (const person of people) {
    await user.click(await screen.findByRole('checkbox', { name: new RegExp(person.name) }))
  }
}

describe('FindATimePage', () => {
  it('asks for attendees before showing a timeline', async () => {
    renderPage()
    expect(await screen.findByText('Choose at least one attendee to see their availability.')).toBeInTheDocument()
  })

  it('shows exactly 09:00–09:30, 11:00–13:00 and 14:00–18:00 for the acceptance example with D = 30', async () => {
    const user = userEvent.setup()
    renderPage()
    await select(user, A, B)
    await waitFor(() =>
      expect(slotNames()).toEqual(['Free 09:00 to 09:30', 'Free 11:00 to 13:00', 'Free 14:00 to 18:00']),
    )
    expect(screen.getByRole('list', { name: 'Attendee A busy times' }).children).toHaveLength(2)
    expect(screen.getByRole('list', { name: 'Attendee B busy times' }).children).toHaveLength(2)
  })

  it('recalculates when D changes and explains an invalid D', async () => {
    const user = userEvent.setup()
    renderPage()
    await select(user, A, B)
    await waitFor(() => expect(slotNames()).toHaveLength(3))

    const length = screen.getByLabelText('Meeting length (minutes)')
    await user.clear(length)
    await user.type(length, '60')
    await waitFor(() => expect(slotNames()).toEqual(['Free 11:00 to 13:00', 'Free 14:00 to 18:00']))

    await user.clear(length)
    expect(screen.getByText('Enter a whole number of minutes.')).toBeInTheDocument()
    expect(length).toHaveAttribute('aria-invalid', 'true')
    await waitFor(() => expect(slotNames()).toEqual([]))
  })

  it('moves between free slots with the arrow keys and books with Enter', async () => {
    const user = userEvent.setup()
    renderPage()
    await select(user, A, B)
    await waitFor(() => expect(slotNames()).toHaveLength(3))

    const [first, second, third] = within(freeRow()).getAllByRole('button')
    expect(first).toHaveAttribute('tabindex', '0')
    expect(second).toHaveAttribute('tabindex', '-1')

    first!.focus()
    await user.keyboard('{ArrowRight}')
    expect(second).toHaveFocus()
    await user.keyboard('{End}')
    expect(third).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(first).toHaveFocus() // wraps around
    await user.keyboard('{ArrowLeft}')
    expect(third).toHaveFocus()
    await user.keyboard('{Home}{ArrowDown}')
    expect(second).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Book 11:00–11:30' })).toBeInTheDocument()
  })

  it('books a free slot in the smallest room big enough, then refreshes', async () => {
    const user = userEvent.setup()
    const api = makeApi()
    const fetchSpy = vi.spyOn(api, 'listBookingsForPeople')
    const createSpy = vi.spyOn(api, 'createBooking')
    renderPage(api)
    await select(user, A, B)
    await waitFor(() => expect(slotNames()).toHaveLength(3))
    const callsBefore = fetchSpy.mock.calls.length

    await user.click(within(freeRow()).getByRole('button', { name: 'Free 11:00 to 13:00' }))
    const dialog = await screen.findByRole('dialog', { name: 'Book 11:00–11:30' })
    await waitFor(() => expect(within(dialog).getByLabelText('Room')).toHaveValue('huddle'))
    await user.selectOptions(within(dialog).getByLabelText('Start'), '11:30–12:00')
    await user.click(within(dialog).getByRole('button', { name: 'Book' }))

    expect(await screen.findByText('Booked “Team meeting” 11:30–12:00 for 2 people.')).toBeInTheDocument()
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({ roomId: 'huddle', start: '11:30', end: '12:00', attendees: [A.email, B.email] }),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(fetchSpy.mock.calls.length).toBeGreaterThan(callsBefore))
    await waitFor(() =>
      expect(slotNames()).toEqual(['Free 09:00 to 09:30', 'Free 11:00 to 11:30', 'Free 12:00 to 13:00', 'Free 14:00 to 18:00']),
    )
  })

  it('shows the conflict and recalculates when someone else booked the slot meanwhile', async () => {
    const user = userEvent.setup()
    renderPage(makeApi({ concurrentBooking: true }))
    await select(user, A, B)
    await waitFor(() => expect(slotNames()).toHaveLength(3))

    await user.click(within(freeRow()).getByRole('button', { name: 'Free 09:00 to 09:30' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Room')).not.toHaveValue(''))
    await user.click(within(dialog).getByRole('button', { name: 'Book' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /This room was booked in the meantime: “Booked by someone else” 09:00–09:30\. Free slots have been recalculated\./,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(slotNames()).toEqual(['Free 11:00 to 13:00', 'Free 14:00 to 18:00']))
  })

  it('keeps the dialog open with the reason when booking fails for another reason', async () => {
    const user = userEvent.setup()
    renderPage(makeApi({ createBooking: true }))
    await select(user, C)
    await waitFor(() => expect(slotNames()).toEqual(['Free 09:00 to 18:00']))
    await user.click(within(freeRow()).getByRole('button'))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Room')).not.toHaveValue(''))
    await user.clear(within(dialog).getByLabelText('Title'))
    await user.click(within(dialog).getByRole('button', { name: 'Book' }))
    expect(within(dialog).getByText('Title is required.')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('Title'), 'Sync')
    await user.click(within(dialog).getByRole('button', { name: 'Book' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/temporarily unavailable/)
    expect(within(dialog).getByLabelText('Title')).toHaveValue('Sync')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('never shows a previous selection’s result when attendees change quickly on a slow API', async () => {
    const user = userEvent.setup()
    const api = makeApi()
    const real = api.listBookingsForPeople.bind(api)
    const pending: { emails: readonly string[]; d: Deferred<Booking[]> }[] = []
    vi.spyOn(api, 'listBookingsForPeople').mockImplementation((emails) => {
      const d = deferred<Booking[]>()
      pending.push({ emails, d })
      return d.promise
    })
    renderPage(api)

    await select(user, A) // request 1: A
    await user.click(screen.getByRole('checkbox', { name: /Attendee A/ }))
    await select(user, C) // request 2: C
    expect(pending.map((p) => p.emails.join())).toEqual([A.email, C.email])

    // The newer request answers first, then the stale one arrives late.
    pending[1]!.d.resolve(await real([C.email], '2026-12-21'))
    await waitFor(() => expect(slotNames()).toEqual(['Free 09:00 to 18:00']))
    pending[0]!.d.resolve(await real([A.email], '2026-12-21'))
    await new Promise((r) => setTimeout(r, 0))
    expect(slotNames()).toEqual(['Free 09:00 to 18:00'])
    expect(screen.queryByRole('list', { name: 'Attendee A busy times' })).not.toBeInTheDocument()
  })

  it('says when no room is big enough for the group', async () => {
    const user = userEvent.setup()
    renderPage(makeApi({}, [{ id: 'booth', name: 'Booth', capacity: 1 }]))
    await select(user, A, C)
    await waitFor(() => expect(slotNames()).toHaveLength(2))
    await user.click(within(freeRow()).getByRole('button', { name: 'Free 11:00 to 18:00' }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('No room for 2 people is free at this time.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Book' })).toBeDisabled()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('retries loading people after a failure', async () => {
    const user = userEvent.setup()
    const api = makeApi()
    vi.spyOn(api, 'listPeople').mockRejectedValueOnce(new Error('Offline'))
    renderPage(api)
    expect(await screen.findByText(/Couldn't load people: Offline/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('checkbox', { name: /Attendee A/ })).toBeInTheDocument()
  })

  it('selects the 30-person load test preset and clears it', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Load test: 30 people' }))
    expect(screen.getByText('30 selected')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByText('0 selected')).toBeInTheDocument()
  })

  it('filters people by name or email', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.type(await screen.findByRole('searchbox'), 'attendee b')
    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
    await user.clear(screen.getByRole('searchbox'))
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText('No one matches “zzz”.')).toBeInTheDocument()
  })
})
