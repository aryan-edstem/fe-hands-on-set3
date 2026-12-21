import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../api/errors.ts'
import { createMockApi, type MockOperation } from '../../api/mockApi.ts'
import type { Booking, BookingApi } from '../../api/types.ts'
import { todayISO } from '../../lib/time.ts'
import { deferred, renderWithApi } from '../../test/renderWithApi.tsx'
import { RoomBookingPage } from './RoomBookingPage.tsx'

const DATE = '2026-12-21'

function seeded(roomId: string, start: string, end: string, title: string): Booking {
  return { id: `${roomId}-${start}`, roomId, date: DATE, start, end, title, attendees: ['alice@acme.test'] }
}

/** Mock API with no latency, no random failures and a fixed schedule (deliberately unsorted). */
function makeApi(fail: Partial<Record<MockOperation, boolean>> = {}) {
  return createMockApi({
    latency: () => 0,
    shouldFail: (op) => fail[op] ?? false,
    seed: (roomId, date) =>
      date === DATE && roomId === 'huddle'
        ? [seeded('huddle', '14:00', '15:00', 'Retro'), seeded('huddle', '10:00', '11:00', 'Stand-up')]
        : date === DATE && roomId === 'focus'
          ? [seeded('focus', '09:00', '09:30', 'Focus time')]
          : [],
  })
}

function renderPage(api: BookingApi, path = `/rooms?room=huddle&date=${DATE}`) {
  return renderWithApi(<RoomBookingPage />, { api, path })
}

async function bookingTitles() {
  const list = await screen.findByRole('list', { name: /bookings in time order/i })
  await waitFor(() => expect(within(list).queryAllByRole('listitem').length).toBeGreaterThan(0))
  return within(list)
    .getAllByRole('listitem')
    .map((li) => li.querySelector('.booking-block__title')?.textContent)
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, title: string, start: string, end: string) {
  const titleInput = screen.getByLabelText('Title')
  await user.clear(titleInput)
  await user.type(titleInput, title)
  await user.selectOptions(screen.getByLabelText('Start'), start)
  await user.selectOptions(screen.getByLabelText('End'), end)
}

describe('RoomBookingPage', () => {
  it('shows the room and date from the URL, with bookings in time order', async () => {
    renderPage(makeApi())
    expect(await bookingTitles()).toEqual(['Stand-up', 'Retro'])
    expect(screen.getByLabelText('Room')).toHaveValue('huddle')
    expect(screen.getByLabelText('Date')).toHaveValue(DATE)
  })

  it('writes the default room and date into the URL and updates it on change', async () => {
    const user = userEvent.setup()
    renderPage(makeApi(), '/rooms')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/room=huddle&date=\d{4}-\d{2}-\d{2}/))

    await user.selectOptions(screen.getByLabelText('Room'), 'focus')
    expect(screen.getByTestId('location')).toHaveTextContent('room=focus')
  })

  it('moves between days with the previous, today and next buttons', async () => {
    const user = userEvent.setup()
    renderPage(makeApi())
    await bookingTitles()
    await user.click(screen.getByRole('button', { name: /next day/i }))
    expect(screen.getByTestId('location')).toHaveTextContent('date=2026-12-22')
    await user.click(screen.getByRole('button', { name: /previous day/i }))
    await user.click(screen.getByRole('button', { name: /previous day/i }))
    expect(screen.getByTestId('location')).toHaveTextContent('date=2026-12-20')
    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(screen.getByLabelText('Date')).toHaveValue(todayISO())
  })

  it('shows a retry when rooms fail to load', async () => {
    const user = userEvent.setup()
    const api = makeApi()
    vi.spyOn(api, 'listRooms').mockRejectedValueOnce(new Error('Offline'))
    renderPage(api)
    expect(await screen.findByText(/Couldn't load rooms: Offline/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await bookingTitles()).toEqual(['Stand-up', 'Retro'])
  })

  it('falls back to the first room when the URL names an unknown room', async () => {
    renderPage(makeApi(), `/rooms?room=ghost&date=${DATE}`)
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(`room=huddle&date=${DATE}`))
  })

  it('blocks 10:30–11:30 next to the time fields and allows 11:00–12:00 (acceptance criteria)', async () => {
    const user = userEvent.setup()
    renderPage(makeApi())
    await bookingTitles()

    await fillForm(user, 'Planning', '10:30', '11:30')
    await user.click(screen.getByRole('button', { name: 'Book room' }))
    expect(await screen.findByText(/Overlaps “Stand-up” \(10:00–11:00\)/)).toBeInTheDocument()
    expect(screen.getByLabelText('Start')).toHaveAttribute('aria-invalid', 'true')

    await user.selectOptions(screen.getByLabelText('Start'), '11:00')
    await user.selectOptions(screen.getByLabelText('End'), '12:00')
    expect(screen.queryByText(/Overlaps/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Book room' }))
    expect(await screen.findByText('Booked “Planning” 11:00–12:00.')).toBeInTheDocument()
    expect(await bookingTitles()).toEqual(['Stand-up', 'Planning', 'Retro'])
    expect(screen.getByLabelText('Title')).toHaveValue('')
  })

  it('blocks a booking that covers an existing one (09:00–12:00 over 10:00–11:00)', async () => {
    const user = userEvent.setup()
    renderPage(makeApi())
    await bookingTitles()
    await fillForm(user, 'Offsite', '09:00', '12:00')
    await user.click(screen.getByRole('button', { name: 'Book room' }))
    expect(await screen.findByText(/Overlaps “Stand-up”/)).toBeInTheDocument()
  })

  it('shows field errors for a missing title and a booking longer than 4 hours', async () => {
    const user = userEvent.setup()
    renderPage(makeApi())
    await bookingTitles()
    await user.selectOptions(screen.getByLabelText('Start'), '15:00')
    await user.selectOptions(screen.getByLabelText('End'), '18:00')
    await user.click(screen.getByRole('button', { name: 'Book room' }))
    expect(await screen.findByText('Title is required.')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Start'), '11:00')
    expect(screen.getByText('Bookings can be at most 4 hours long.')).toBeInTheDocument()
  })

  it('suggests a one-hour end time when a start is picked first', async () => {
    const user = userEvent.setup()
    renderPage(makeApi())
    await bookingTitles()
    await user.selectOptions(screen.getByLabelText('Start'), '11:15')
    expect(screen.getByLabelText('End')).toHaveValue('12:15')
  })

  it('adds and removes attendees, rejecting invalid and duplicate emails', async () => {
    const user = userEvent.setup()
    renderPage(makeApi())
    const input = screen.getByLabelText('Attendees')

    await user.type(input, 'not-an-email{Enter}')
    expect(screen.getByText('“not-an-email” is not a valid email address.')).toBeInTheDocument()

    await user.clear(input)
    await user.type(input, 'bob@acme.test{Enter}')
    expect(screen.getByRole('list', { name: 'Invited attendees' })).toHaveTextContent('bob@acme.test')

    await user.type(input, 'BOB@acme.test')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByText('BOB@acme.test is already invited.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove bob@acme.test' }))
    expect(screen.queryByRole('list', { name: 'Invited attendees' })).not.toBeInTheDocument()
  })

  it('shows the API error and keeps what the user typed when creating fails', async () => {
    const user = userEvent.setup()
    renderPage(makeApi({ createBooking: true }))
    await bookingTitles()
    await fillForm(user, 'Budget review', '12:00', '13:00')
    await user.type(screen.getByLabelText('Attendees'), 'carol@acme.test{Enter}')
    await user.click(screen.getByRole('button', { name: 'Book room' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/Booking failed\. The booking service is temporarily unavailable/)
    expect(screen.getByLabelText('Title')).toHaveValue('Budget review')
    expect(screen.getByLabelText('Start')).toHaveValue('12:00')
    expect(screen.getByLabelText('End')).toHaveValue('13:00')
    expect(screen.getByRole('list', { name: 'Invited attendees' })).toHaveTextContent('carol@acme.test')
  })

  it('explains a conflict when someone else booked meanwhile, and refreshes the schedule', async () => {
    const user = userEvent.setup()
    const api = makeApi()
    renderPage(api)
    await bookingTitles()

    // A colleague books 12:00–13:00 after our schedule was loaded.
    await api.createBooking({ ...seeded('huddle', '12:00', '13:00', 'Their meeting'), attendees: [] })

    await fillForm(user, 'Mine', '12:30', '13:30')
    await user.click(screen.getByRole('button', { name: 'Book room' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This room was booked in the meantime: “Their meeting” 12:00–13:00.',
    )
    expect(screen.getByLabelText('Title')).toHaveValue('Mine')
    await waitFor(async () => expect(await bookingTitles()).toContain('Their meeting'))
  })

  it('asks before cancelling and keeps the booking when the user backs out', async () => {
    const user = userEvent.setup()
    renderPage(makeApi())
    await bookingTitles()
    await user.click(screen.getByRole('button', { name: 'Cancel Stand-up 10:00–11:00' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Cancel this booking?' })
    expect(within(dialog).getByRole('button', { name: 'Keep it' })).toHaveFocus()

    await user.click(within(dialog).getByRole('button', { name: 'Keep it' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await bookingTitles()).toEqual(['Stand-up', 'Retro'])

    await user.click(screen.getByRole('button', { name: 'Cancel Stand-up 10:00–11:00' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('removes a cancelled booking immediately, before the API answers', async () => {
    const user = userEvent.setup()
    const api = makeApi()
    const pending = deferred<void>()
    const cancelSpy = vi.spyOn(api, 'cancelBooking').mockReturnValue(pending.promise)
    renderPage(api)
    await bookingTitles()

    await user.click(screen.getByRole('button', { name: 'Cancel Stand-up 10:00–11:00' }))
    await user.click(screen.getByRole('button', { name: 'Cancel booking' }))

    expect(cancelSpy).toHaveBeenCalledWith('huddle-10:00')
    expect(await bookingTitles()).toEqual(['Retro'])
    pending.resolve()
    expect(await screen.findByText('Cancelled “Stand-up” 10:00–11:00.')).toBeInTheDocument()
  })

  it('puts a booking back with an error when cancelling fails', async () => {
    const user = userEvent.setup()
    const api = makeApi()
    const pending = deferred<void>()
    vi.spyOn(api, 'cancelBooking').mockReturnValue(pending.promise)
    renderPage(api)
    await bookingTitles()

    await user.click(screen.getByRole('button', { name: 'Cancel Stand-up 10:00–11:00' }))
    await user.click(screen.getByRole('button', { name: 'Cancel booking' }))
    expect(await bookingTitles()).toEqual(['Retro'])

    pending.reject(new ApiError('SERVER_ERROR', 'Server unavailable.'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't cancel “Stand-up” (10:00–11:00). Server unavailable.",
    )
    expect(await bookingTitles()).toEqual(['Stand-up', 'Retro'])
  })

  it('ignores a slow response for a previously selected room', async () => {
    const user = userEvent.setup()
    const api = makeApi()
    const slow = deferred<Booking[]>()
    const real = api.listBookings.bind(api)
    vi.spyOn(api, 'listBookings').mockImplementation((roomId, date) =>
      roomId === 'huddle' ? slow.promise : real(roomId, date),
    )
    renderPage(api)
    await screen.findByRole('option', { name: 'Focus (6)' })

    await user.selectOptions(screen.getByLabelText('Room'), 'focus')
    expect(await bookingTitles()).toEqual(['Focus time'])

    slow.resolve([seeded('huddle', '10:00', '11:00', 'Stale')])
    await new Promise((r) => setTimeout(r, 0))
    expect(await bookingTitles()).toEqual(['Focus time'])
  })

  it('shows a retry when bookings fail to load', async () => {
    const user = userEvent.setup()
    const api = makeApi()
    const spy = vi.spyOn(api, 'listBookings').mockRejectedValueOnce(new Error('Network down'))
    renderPage(api)
    expect(await screen.findByText("Couldn't load bookings: Network down")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await bookingTitles()).toEqual(['Stand-up', 'Retro'])
    expect(spy).toHaveBeenCalledTimes(2)
  })
})
