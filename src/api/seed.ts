import { DAY_END, DAY_START, SLOT_STEP, toTimeString } from '../lib/time.ts'
import { EXTERNAL_ROOM_ID, type Booking, type Person, type Room } from './types.ts'

export const ROOMS: readonly Room[] = [
  { id: 'huddle', name: 'Huddle', capacity: 4 },
  { id: 'focus', name: 'Focus', capacity: 6 },
  { id: 'boardroom', name: 'Boardroom', capacity: 12 },
  { id: 'atrium', name: 'Atrium', capacity: 40 },
]

const NAMED_PEOPLE: readonly Person[] = [
  { email: 'alice@acme.test', name: 'Alice Moreau' },
  { email: 'bob@acme.test', name: 'Bob Okafor' },
  { email: 'carol@acme.test', name: 'Carol Singh' },
  { email: 'dan@acme.test', name: 'Dan Kowalski' },
  { email: 'erin@acme.test', name: 'Erin Walsh' },
  { email: 'frank@acme.test', name: 'Frank Ito' },
  { email: 'grace@acme.test', name: 'Grace Lindqvist' },
  { email: 'heidi@acme.test', name: 'Heidi Novak' },
  { email: 'ivan@acme.test', name: 'Ivan Petrov' },
  { email: 'judy@acme.test', name: 'Judy Alvarez' },
]

/** 30 people with 20 (overlapping) bookings each, to check the planner stays responsive. */
export const LOAD_TEST_BOOKINGS_PER_PERSON = 20
export const LOAD_TEST_PEOPLE: readonly Person[] = Array.from({ length: 30 }, (_, i) => {
  const n = String(i + 1).padStart(2, '0')
  return { email: `load${n}@loadtest.acme.test`, name: `Load Test ${n}` }
})

export const PEOPLE: readonly Person[] = [...NAMED_PEOPLE, ...LOAD_TEST_PEOPLE]

/** Emails used as attendees of seeded room bookings. */
export const PEOPLE_EMAILS: readonly string[] = NAMED_PEOPLE.map((p) => p.email)

const TITLES = ['Stand-up', 'Design review', 'Planning', '1:1', 'Retro', 'Customer call', 'Interview', 'Demo']
const PERSONAL_TITLES = ['Focus time', 'Lunch', 'Offsite', 'Customer visit', 'Training', 'Dentist']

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
    while (attendees.size < attendeeCount) attendees.add(pick(rand, PEOPLE_EMAILS))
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

/**
 * A person's own calendar events outside our rooms. These may overlap each other.
 * Load-test people get 20 each; everyone else gets 0–2.
 */
export function seedPersonalBookings(email: string, date: string): Booking[] {
  const rand = mulberry32(hashString(`${email}|${date}`))
  const isLoadTest = LOAD_TEST_PEOPLE.some((p) => p.email === email)
  const count = isLoadTest ? LOAD_TEST_BOOKINGS_PER_PERSON : Math.floor(rand() * 3)
  const slots = (DAY_END - DAY_START) / SLOT_STEP
  return Array.from({ length: count }, (_, i) => {
    const steps = 1 + Math.floor(rand() * (isLoadTest ? 4 : 6))
    const start = DAY_START + Math.floor(rand() * (slots - steps + 1)) * SLOT_STEP
    return {
      id: `personal-${email}-${date}-${i}`,
      roomId: EXTERNAL_ROOM_ID,
      date,
      start: toTimeString(start),
      end: toTimeString(start + steps * SLOT_STEP),
      title: pick(rand, PERSONAL_TITLES),
      attendees: [email],
    }
  })
}
