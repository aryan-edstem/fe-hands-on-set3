/** Minutes since midnight. All time maths in the app uses this unit. */
export type Minutes = number

export const DAY_START: Minutes = 9 * 60
export const DAY_END: Minutes = 18 * 60
export const SLOT_STEP: Minutes = 15
export const MAX_BOOKING_LENGTH: Minutes = 4 * 60

const HH_MM = /^([01]\d|2[0-3]):([0-5]\d)$/

/** Parses "HH:MM" into minutes since midnight. Throws on malformed input. */
export function toMinutes(time: string): Minutes {
  const match = HH_MM.exec(time)
  if (!match) throw new Error(`Invalid time "${time}", expected HH:MM`)
  return Number(match[1]) * 60 + Number(match[2])
}

/** Formats minutes since midnight as "HH:MM". */
export function toTimeString(minutes: Minutes): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 24 * 60) {
    throw new Error(`Invalid minutes value ${minutes}`)
  }
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** All "HH:MM" values from `from` to `to` inclusive, in `step` increments. */
export function timeOptions(from: Minutes = DAY_START, to: Minutes = DAY_END, step: Minutes = SLOT_STEP): string[] {
  const options: string[] = []
  for (let t = from; t <= to; t += step) options.push(toTimeString(t))
  return options
}

/** Half-open intervals [aStart, aEnd) and [bStart, bEnd) overlap; touching ends do not. */
export function rangesOverlap(aStart: Minutes, aEnd: Minutes, bStart: Minutes, bEnd: Minutes): boolean {
  return aStart < bEnd && bStart < aEnd
}

/** Today's date in the user's local time zone as YYYY-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** True for a real calendar date written as YYYY-MM-DD. */
export function isValidISODate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/** Formats YYYY-MM-DD for display, e.g. "Mon, 21 Dec 2026". */
export function formatDisplayDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
