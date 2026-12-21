import { DAY_END, DAY_START, SLOT_STEP, toTimeString } from '../lib/time.ts'
import type { Booking, Room } from './types.ts'

export const ROOMS: readonly Room[] = [
  { id: 'huddle', name: 'Huddle', capacity: 4 },
  { id: 'focus', name: 'Focus', capacity: 6 },
  { id: 'boardroom', name: 'Boardroom', capacity: 12 },
  { id: 'atrium', name: 'Atrium', capacity: 40 },
]

export const PEOPLE: readonly string[] = [
  'alice@acme.test',
  'bob@acme.test',
  'carol@acme.test',
  'dan@acme.test',
  'erin@acme.test',
  'frank@acme.test',
  'grace@acme.test',
  'heidi@acme.test',
  'ivan@acme.test',
  'judy@acme.test',
]

const TITLES = ['Stand-up', 'Design review', 'Planning', '1:1', 'Retro', 'Customer call', 'Interview', 'Demo']

/** Small deterministic PRNG so every date always gets the same seed data. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function pick<T>(rand: () => number, items: readonly T[]): T {
  const item = items[Math.floor(rand() * items.length)]
  if (item === undefined) throw new Error('pick() from an empty list')
  return item
}

/** Non-overlapping bookings for one room on one date, generated deterministically. */
export function seedBookings(roomId: string, date: string): Booking[] {
  const rand = mulberry32(hashString(`${roomId}|${date}`))
  const bookings: Booking[] = []
  let cursor = DAY_START
  for (let i = 0; i < 4; i++) {
    cursor += Math.floor(rand() * 9) * SLOT_STEP // gap of 0–2h
    const length = (2 + Math.floor(rand() * 7)) * SLOT_STEP // 30–120 min
    if (cursor + length > DAY_END) break
    const attendeeCount = 1 + Math.floor(rand() * 4)
    const attendees = new Set<string>()
    while (attendees.size < attendeeCount) attendees.add(pick(rand, PEOPLE))
    bookings.push({
      id: `seed-${roomId}-${date}-${i}`,
      roomId,
      date,
      start: toTimeString(cursor),
      end: toTimeString(cursor + length),
      title: pick(rand, TITLES),
      attendees: [...attendees],
    })
    cursor += length
  }
  return bookings
}
