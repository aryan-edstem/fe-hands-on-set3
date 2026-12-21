import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './errors.ts'
import { createMockApi, MAX_LATENCY_MS, MIN_LATENCY_MS } from './mockApi.ts'
import { ROOMS, seedBookings } from './seed.ts'
import type { Booking } from './types.ts'

const DATE = '2026-12-21'

const existing: Booking = {
  id: 'b1',
  roomId: 'huddle',
  date: DATE,
  start: '10:00',
  end: '11:00',
  title: 'Stand-up',
  attendees: ['alice@acme.test'],
}

function api(overrides: Parameters<typeof createMockApi>[0] = {}) {
  return createMockApi({
    latency: () => 0,
    shouldFail: () => false,
    seed: (roomId, date) => (roomId === existing.roomId && date === DATE ? [structuredClone(existing)] : []),
    ...overrides,
  })
}

describe('createMockApi', () => {
  it('lists rooms and the bookings of one room on one date', async () => {
    const client = api()
    expect(await client.listRooms()).toEqual(ROOMS)
    expect(await client.listBookings('huddle', DATE)).toEqual([existing])
    expect(await client.listBookings('focus', DATE)).toEqual([])
  })

  it('creates a booking that is returned by later reads', async () => {
    const client = api()
    const created = await client.createBooking({ ...existing, start: '11:00', end: '12:00', title: 'Next' })
    expect(created.id).toMatch(/^bk-/)
    const list = await client.listBookings('huddle', DATE)
    expect(list.map((b) => b.title)).toEqual(['Stand-up', 'Next'])
  })

  it('rejects an overlapping booking with a CONFLICT error naming the clash', async () => {
    const client = api()
    const promise = client.createBooking({ ...existing, start: '10:30', end: '11:30' })
    await expect(promise).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(promise).rejects.toThrow(/Stand-up/)
  })

  it('rejects out-of-hours and unknown rooms', async () => {
    const client = api()
    await expect(client.createBooking({ ...existing, start: '08:00', end: '09:00' })).rejects.toMatchObject({
      code: 'VALIDATION',
    })
    await expect(client.createBooking({ ...existing, roomId: 'nope' })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('fails create with a SERVER_ERROR when the failure roll hits', async () => {
    const client = api({ shouldFail: (op) => op === 'createBooking' })
    await expect(client.createBooking({ ...existing, start: '12:00', end: '13:00' })).rejects.toBeInstanceOf(ApiError)
  })

  it('cancels bookings and reports unknown or failed cancellations', async () => {
    const client = api()
    expect(await client.listBookings('huddle', DATE)).toHaveLength(1)
    await client.cancelBooking('b1')
    expect(await client.listBookings('huddle', DATE)).toEqual([])
    await expect(client.cancelBooking('b1')).rejects.toMatchObject({ code: 'NOT_FOUND' })

    const failing = api({ shouldFail: (op) => op === 'cancelBooking' })
    await expect(failing.cancelBooking('b1')).rejects.toMatchObject({ code: 'SERVER_ERROR' })
  })

  it('returns copies so callers cannot mutate the store', async () => {
    const client = api()
    const [first] = await client.listBookings('huddle', DATE)
    first!.title = 'mutated'
    expect((await client.listBookings('huddle', DATE))[0]!.title).toBe('Stand-up')
  })

  describe('defaults', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => {
      vi.useRealTimers()
      vi.restoreAllMocks()
    })

    it('waits between 300 and 800 ms per call', async () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.5)
      const client = createMockApi()
      let done = false
      void client.listRooms().then(() => (done = true))
      await vi.advanceTimersByTimeAsync(MIN_LATENCY_MS - 1)
      expect(done).toBe(false)
      await vi.advanceTimersByTimeAsync(MAX_LATENCY_MS)
      expect(done).toBe(true)
    })

    it('fails creating a booking about 10% of the time', async () => {
      const random = vi.spyOn(Math, 'random')
      const client = createMockApi({ seed: () => [] })
      random.mockReturnValue(0.05) // below 10% → fail
      const failed = client.createBooking({ ...existing, start: '12:00', end: '13:00' })
      const assertion = expect(failed).rejects.toMatchObject({ code: 'SERVER_ERROR' })
      await vi.runAllTimersAsync()
      await assertion

      random.mockReturnValue(0.5) // above 10% → succeed
      const ok = client.createBooking({ ...existing, start: '12:00', end: '13:00' })
      await vi.runAllTimersAsync()
      await expect(ok).resolves.toMatchObject({ title: 'Stand-up' })
    })
  })
})

describe('seedBookings', () => {
  it('is deterministic, in time order and never overlaps within a room', () => {
    const a = seedBookings('focus', DATE)
    expect(seedBookings('focus', DATE)).toEqual(a)
    for (let i = 1; i < a.length; i++) {
      expect(a[i]!.start >= a[i - 1]!.end).toBe(true)
    }
    for (const b of a) {
      expect(b.start >= '09:00' && b.end <= '18:00').toBe(true)
    }
  })
})
