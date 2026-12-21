import type { Interval } from '../../lib/freeSlots.ts'
import { DAY_END, DAY_START, SLOT_STEP, toTimeString } from '../../lib/time.ts'

export const MIN_DURATION = 5
export const MAX_DURATION = DAY_END - DAY_START

/** Parses the meeting length field; returns an error message for anything unusable. */
export function parseDuration(value: string): { minutes: number } | { error: string } {
  if (!/^\d+$/.test(value.trim())) return { error: 'Enter a whole number of minutes.' }
  const minutes = Number(value)
  if (minutes < MIN_DURATION) return { error: `At least ${MIN_DURATION} minutes.` }
  if (minutes > MAX_DURATION) return { error: `At most ${MAX_DURATION} minutes (09:00–18:00).` }
  return { minutes }
}

/** What a screen reader announces for a free slot, e.g. "Free 11:00 to 13:00". */
export function slotLabel(slot: Interval): string {
  return `Free ${toTimeString(slot.start)} to ${toTimeString(slot.end)}`
}

/** Start times inside the free slot, in 15-minute steps, that still fit the whole meeting. */
export function startOptions(slot: Interval, duration: number): number[] {
  const options: number[] = []
  for (let t = slot.start; t + duration <= slot.end; t += SLOT_STEP) options.push(t)
  return options
}
