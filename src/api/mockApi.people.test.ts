import { describe, expect, it } from 'vitest'
import { createMockApi, type MockOperation } from './mockApi.ts'
import { LOAD_TEST_BOOKINGS_PER_PERSON, LOAD_TEST_PEOPLE, PEOPLE, seedPersonalBookings } from './seed.ts'
import { EXTERNAL_ROOM_ID, type Booking } from './types.ts'

const DATE = '2026-12-21'

function b(id: string, roomId: string, start: string, end: string, attendees: string[]): Booking {
  return { id, roomId, date: DATE, start, end, title: id, attendees }
}

function api(shouldFail: (op: MockOperation) => boolean = () => false) {
  return createMockApi({
    latency: () => 0,
    shouldFail,
    seed: (roomId, date) =>
      date !== DATE
        ? []
        : roomId === 'huddle'
          ? [b('h1', 'huddle', '10:00', '11:00', ['a@x.io', 'b@x.io'])]
          : roomId === 'boardroom'
            ? [b('r1', 'boardroom', '13:00', '14:00', ['c@x.io'])]
            : [],
    people: [
      { email: 'a@x.io', name: 'A' },
      { email: 'b@x.io', name: 'B' },
      { email: 'c@x.io', name: 'C' },
    ],
    personalSeed: (email, date) =>
      date === DATE && email === 'a@x.io'
        ? [b('p1', EXTERNAL_ROOM_ID, '09:30', '10:30', ['a@x.io'])]
        : [],
  })
}

describe('people endpoints', () => {
  it('lists the people directory', async () => {
    expect((await api().listPeople()).map((p) => p.email)).toEqual(['a@x.io', 'b@x.io', 'c@x.io'])
  })

  it('returns every booking that includes any requested person, case-insensitively, overlaps included', async () => {
    const result = await api().listBookingsForPeople(['A@X.io'], DATE)
    expect(result.map((x) => x.id).sort()).toEqual(['h1', 'p1'])
    expect(await api().listBookingsForPeople(['b@x.io', 'c@x.io'], DATE)).toHaveLength(2)
    expect(await api().listBookingsForPeople([], DATE)).toEqual([])
    expect(await api().listBookingsForPeople(['a@x.io'], '2027-01-01')).toEqual([])
  })

  it('finds free rooms big enough for the group, smallest first', async () => {
    const client = api()
    const names = async (start: string, end: string, n: number) =>
      (await client.findFreeRooms(DATE, start, end, n)).map((r) => r.id)
    expect(await names('10:00', '10:30', 2)).toEqual(['focus', 'boardroom', 'atrium'])
    expect(await names('13:30', '14:00', 2)).toEqual(['huddle', 'focus', 'atrium'])
    expect(await names('11:00', '12:00', 13)).toEqual(['atrium'])
    expect(await names('11:00', '12:00', 41)).toEqual([])
  })

  it('never offers the external pseudo-room for booking', async () => {
    const rooms = await api().findFreeRooms(DATE, '09:00', '18:00', 1)
    expect(rooms.some((r) => r.id === EXTERNAL_ROOM_ID)).toBe(false)
  })

  it('simulates someone else booking the slot first, which then shows up as busy', async () => {
    const client = api((op) => op === 'concurrentBooking')
    await expect(
      client.createBooking({ roomId: 'focus', date: DATE, start: '15:00', end: '15:30', title: 'Ours', attendees: ['b@x.io'] }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    const busy = await client.listBookingsForPeople(['b@x.io'], DATE)
    expect(busy.some((x) => x.title === 'Booked by someone else' && x.start === '15:00')).toBe(true)
  })
})

describe('seedPersonalBookings', () => {
  it('gives each load-test person 20 bookings inside the working day, deterministically', () => {
    const email = LOAD_TEST_PEOPLE[0]!.email
    const bookings = seedPersonalBookings(email, DATE)
    expect(bookings).toHaveLength(LOAD_TEST_BOOKINGS_PER_PERSON)
    expect(seedPersonalBookings(email, DATE)).toEqual(bookings)
    for (const x of bookings) {
      expect(x.start >= '09:00' && x.end <= '18:00' && x.start < x.end).toBe(true)
    }
  })

  it('gives the default directory 40 people, 30 of them for load testing', () => {
    expect(PEOPLE).toHaveLength(40)
  })
})
