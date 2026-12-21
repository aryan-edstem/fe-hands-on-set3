import type { Booking } from '../../api/types.ts'
import type { Interval } from '../../lib/freeSlots.ts'
import { toMinutes } from '../../lib/time.ts'

export function toInterval(booking: Pick<Booking, 'start' | 'end'>): Interval {
  return { start: toMinutes(booking.start), end: toMinutes(booking.end) }
}

/**
 * Groups bookings by selected attendee (a booking with several selected attendees appears in each
 * of their rows), sorted by start. Every selected person gets an entry, even with no bookings.
 */
export function busyByPerson(emails: readonly string[], bookings: readonly Booking[]): Map<string, Booking[]> {
  const byEmail = new Map<string, Booking[]>()
  const lookup = new Map<string, string>()
  for (const email of emails) {
    byEmail.set(email, [])
    lookup.set(email.toLowerCase(), email)
  }
  for (const booking of bookings) {
    for (const attendee of booking.attendees) {
      const email = lookup.get(attendee.toLowerCase())
      if (email) byEmail.get(email)?.push(booking)
    }
  }
  for (const list of byEmail.values()) list.sort((a, b) => a.start.localeCompare(b.start))
  return byEmail
}
