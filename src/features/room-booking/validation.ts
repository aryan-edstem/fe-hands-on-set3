import type { Booking } from '../../api/types.ts'
import { DAY_END, DAY_START, MAX_BOOKING_LENGTH, rangesOverlap, SLOT_STEP, toMinutes } from '../../lib/time.ts'

export interface BookingDraft {
  title: string
  start: string
  end: string
  attendees: string[]
}

/** `time` holds errors that involve start and end together (order, length, overlap). */
export type BookingField = 'title' | 'start' | 'end' | 'time' | 'attendees'
export type BookingErrors = Partial<Record<BookingField, string>>

export const MAX_TITLE_LENGTH = 100

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return EMAIL.test(email.trim())
}

/** Returns why `email` cannot be added to `current`, or null if it can. */
export function attendeeError(email: string, current: readonly string[]): string | null {
  const value = email.trim()
  if (!value) return 'Enter an email address.'
  if (!isValidEmail(value)) return `“${value}” is not a valid email address.`
  const normalized = normalizeEmail(value)
  if (current.some((a) => normalizeEmail(a) === normalized)) return `${value} is already invited.`
  return null
}

function parse(time: string): number | null {
  try {
    return toMinutes(time)
  } catch {
    return null
  }
}

function checkTimeOfDay(time: string, label: 'Start' | 'End'): string | undefined {
  if (!time) return `${label} time is required.`
  const minutes = parse(time)
  if (minutes === null) return `${label} time must be HH:MM.`
  if (minutes < DAY_START || minutes > DAY_END) return `${label} must be between 09:00 and 18:00.`
  if (minutes % SLOT_STEP !== 0) return `${label} must be on a 15-minute step.`
  return undefined
}

/**
 * Validates a booking draft against the room's existing bookings for that day.
 * Pure: no I/O, so the same rules can run on every keystroke and in tests.
 */
export function validateBooking(draft: BookingDraft, existing: readonly Booking[]): BookingErrors {
  const errors: BookingErrors = {}

  const title = draft.title.trim()
  if (!title) errors.title = 'Title is required.'
  else if (title.length > MAX_TITLE_LENGTH) errors.title = `Title must be at most ${MAX_TITLE_LENGTH} characters.`

  const startError = checkTimeOfDay(draft.start, 'Start')
  const endError = checkTimeOfDay(draft.end, 'End')
  if (startError) errors.start = startError
  if (endError) errors.end = endError

  if (!startError && !endError) {
    const start = toMinutes(draft.start)
    const end = toMinutes(draft.end)
    if (start >= end) {
      errors.time = 'Start must be before end.'
    } else if (end - start > MAX_BOOKING_LENGTH) {
      errors.time = 'Bookings can be at most 4 hours long.'
    } else {
      const clashes = existing
        .filter((b) => rangesOverlap(start, end, toMinutes(b.start), toMinutes(b.end)))
        .sort((a, b) => a.start.localeCompare(b.start))
      const first = clashes[0]
      if (first) {
        const more = clashes.length > 1 ? ` and ${clashes.length - 1} more` : ''
        errors.time = `Overlaps “${first.title}” (${first.start}–${first.end})${more}. Pick a time that ends by ${first.start} or starts at ${first.end} or later.`
      }
    }
  }

  const seen = new Set<string>()
  for (const email of draft.attendees) {
    if (!isValidEmail(email)) {
      errors.attendees = `“${email}” is not a valid email address.`
      break
    }
    const normalized = normalizeEmail(email)
    if (seen.has(normalized)) {
      errors.attendees = `${email} is listed more than once.`
      break
    }
    seen.add(normalized)
  }

  return errors
}

export function hasErrors(errors: BookingErrors): boolean {
  return Object.keys(errors).length > 0
}
