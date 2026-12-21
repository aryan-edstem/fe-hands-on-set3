import { DAY_END, DAY_START, rangesOverlap, toMinutes } from '../lib/time.ts'
import { ApiError } from './errors.ts'
import { ROOMS, seedBookings } from './seed.ts'
import type { Booking, BookingApi, NewBooking, Room } from './types.ts'

export type MockOperation = 'createBooking' | 'cancelBooking'

export interface MockApiOptions {
  /** Latency for one call in ms. Default: uniform 300–800 ms. */
  latency?: () => number
  /** Whether an operation should fail with a server error. Default: 10% for create and cancel. */
  shouldFail?: (operation: MockOperation) => boolean
  /** Rooms to serve. Default: the seeded rooms. */
  rooms?: readonly Room[]
  /** Generates the initial bookings for a room on a date. Default: deterministic seed data. */
  seed?: (roomId: string, date: string) => Booking[]
}

export const FAILURE_RATE = 0.1
export const MIN_LATENCY_MS = 300
export const MAX_LATENCY_MS = 800

const defaultLatency = () => MIN_LATENCY_MS + Math.random() * (MAX_LATENCY_MS - MIN_LATENCY_MS)
const defaultShouldFail = () => Math.random() < FAILURE_RATE

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * An in-memory booking API. Every call waits for `latency()` ms and returns copies,
 * so callers can never mutate the store by accident.
 */
export function createMockApi(options: MockApiOptions = {}): BookingApi {
  const latency = options.latency ?? defaultLatency
  const shouldFail = options.shouldFail ?? defaultShouldFail
  const rooms = options.rooms ?? ROOMS
  const seed = options.seed ?? seedBookings

  const bookingsByDate = new Map<string, Booking[]>()
  let nextId = 1

  function bookingsOn(date: string): Booking[] {
    let bookings = bookingsByDate.get(date)
    if (!bookings) {
      bookings = rooms.flatMap((room) => seed(room.id, date))
      bookingsByDate.set(date, bookings)
    }
    return bookings
  }

  const clone = <T>(value: T): T => structuredClone(value)

  return {
    async listRooms() {
      await sleep(latency())
      return clone([...rooms])
    },

    async listBookings(roomId, date) {
      await sleep(latency())
      return clone(bookingsOn(date).filter((b) => b.roomId === roomId))
    },

    async createBooking(input: NewBooking) {
      await sleep(latency())
      if (!rooms.some((room) => room.id === input.roomId)) {
        throw new ApiError('NOT_FOUND', 'That room no longer exists.')
      }
      const start = toMinutes(input.start)
      const end = toMinutes(input.end)
      if (start < DAY_START || end > DAY_END || start >= end) {
        throw new ApiError('VALIDATION', 'Bookings must start before they end, between 09:00 and 18:00.')
      }
      if (shouldFail('createBooking')) {
        throw new ApiError('SERVER_ERROR', 'The booking service is temporarily unavailable. Please try again.')
      }
      const bookings = bookingsOn(input.date)
      const clash = bookings.find(
        (b) => b.roomId === input.roomId && rangesOverlap(start, end, toMinutes(b.start), toMinutes(b.end)),
      )
      if (clash) {
        throw new ApiError(
          'CONFLICT',
          `This room was booked in the meantime: “${clash.title}” ${clash.start}–${clash.end}.`,
        )
      }
      const booking: Booking = { ...clone(input), id: `bk-${nextId++}` }
      bookings.push(booking)
      return clone(booking)
    },

    async cancelBooking(id) {
      await sleep(latency())
      if (shouldFail('cancelBooking')) {
        throw new ApiError('SERVER_ERROR', 'The booking could not be cancelled. Please try again.')
      }
      for (const bookings of bookingsByDate.values()) {
        const index = bookings.findIndex((b) => b.id === id)
        if (index !== -1) {
          bookings.splice(index, 1)
          return
        }
      }
      throw new ApiError('NOT_FOUND', 'That booking no longer exists.')
    },
  }
}
