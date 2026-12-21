import { describe, expect, it } from 'vitest'
import { findFreeSlots, gapsAtLeast, mergeIntervals, type Interval } from './freeSlots.ts'
import { toMinutes, toTimeString } from './time.ts'

const iv = (start: string, end: string): Interval => ({ start: toMinutes(start), end: toMinutes(end) })
const show = (slots: Interval[]) => slots.map((s) => `${toTimeString(s.start)}–${toTimeString(s.end)}`)

describe('findFreeSlots', () => {
  it('matches the acceptance example: A 10:00–11:00 + 09:30–10:30, B 13:00–14:00 + 13:15–13:45, D = 30', () => {
    const busy = [iv('10:00', '11:00'), iv('09:30', '10:30'), iv('13:00', '14:00'), iv('13:15', '13:45')]
    expect(show(findFreeSlots(busy, 30))).toEqual(['09:00–09:30', '11:00–13:00', '14:00–18:00'])
  })

  it('returns the whole day for an empty day', () => {
    expect(show(findFreeSlots([], 30))).toEqual(['09:00–18:00'])
  })

  it('returns nothing for a fully booked day', () => {
    expect(findFreeSlots([iv('09:00', '18:00')], 15)).toEqual([])
    expect(findFreeSlots([iv('08:00', '12:00'), iv('12:00', '19:00')], 15)).toEqual([])
  })

  it('handles one booking inside another', () => {
    expect(show(findFreeSlots([iv('10:00', '12:00'), iv('10:30', '11:00')], 30))).toEqual([
      '09:00–10:00',
      '12:00–18:00',
    ])
  })

  it('does not depend on the order of the bookings', () => {
    const sorted = [iv('09:30', '10:00'), iv('11:00', '12:00'), iv('15:00', '16:00')]
    const unsorted = [sorted[2]!, sorted[0]!, sorted[1]!]
    expect(findFreeSlots(unsorted, 30)).toEqual(findFreeSlots(sorted, 30))
    expect(show(findFreeSlots(unsorted, 30))).toEqual(['09:00–09:30', '10:00–11:00', '12:00–15:00', '16:00–18:00'])
  })

  it('includes a gap exactly equal to D and excludes one just shorter', () => {
    const busy = [iv('09:00', '10:00'), iv('10:45', '18:00')]
    expect(show(findFreeSlots(busy, 45))).toEqual(['10:00–10:45'])
    expect(findFreeSlots(busy, 46)).toEqual([])
  })

  it('treats back-to-back bookings as one busy block with no gap between them', () => {
    expect(show(findFreeSlots([iv('10:00', '11:00'), iv('11:00', '12:00')], 15))).toEqual([
      '09:00–10:00',
      '12:00–18:00',
    ])
  })

  it('clamps bookings that start before 09:00 or end after 18:00', () => {
    expect(show(findFreeSlots([iv('08:00', '09:30'), iv('17:30', '20:00')], 30))).toEqual(['09:30–17:30'])
  })

  it('ignores empty or inverted intervals', () => {
    expect(show(findFreeSlots([iv('10:00', '10:00'), { start: 700, end: 650 }], 60))).toEqual(['09:00–18:00'])
  })

  it('returns nothing for a non-positive or invalid D, or D longer than the day', () => {
    expect(findFreeSlots([], 0)).toEqual([])
    expect(findFreeSlots([], -15)).toEqual([])
    expect(findFreeSlots([], Number.NaN)).toEqual([])
    expect(findFreeSlots([], 9 * 60 + 1)).toEqual([])
    expect(show(findFreeSlots([], 9 * 60))).toEqual(['09:00–18:00'])
  })

  it('supports a custom window', () => {
    expect(show(findFreeSlots([iv('12:00', '13:00')], 60, { windowStart: 600, windowEnd: 840 }))).toEqual([
      '10:00–12:00',
      '13:00–14:00',
    ])
  })

  it('does not mutate its input', () => {
    const busy = [iv('11:00', '12:00'), iv('10:00', '11:30')]
    const copy = structuredClone(busy)
    findFreeSlots(busy, 30)
    expect(busy).toEqual(copy)
  })
})

describe('mergeIntervals / gapsAtLeast', () => {
  it('merges overlapping and touching intervals', () => {
    expect(mergeIntervals([iv('10:00', '11:00'), iv('10:30', '12:00'), iv('12:00', '12:30')])).toEqual([
      iv('10:00', '12:30'),
    ])
  })

  it('reuses one merged list for different durations', () => {
    const merged = mergeIntervals([iv('10:00', '11:00'), iv('12:00', '13:00')])
    expect(show(gapsAtLeast(merged, 60))).toEqual(['09:00–10:00', '11:00–12:00', '13:00–18:00'])
    expect(show(gapsAtLeast(merged, 61))).toEqual(['13:00–18:00'])
  })

  it('stays fast for 30 people with 20 bookings each', () => {
    const busy: Interval[] = []
    for (let p = 0; p < 30; p++) {
      for (let b = 0; b < 20; b++) {
        const start = 540 + ((p * 37 + b * 53) % 500)
        busy.push({ start, end: start + 15 + ((p + b) % 4) * 15 })
      }
    }
    const merged = mergeIntervals(busy)
    const started = performance.now()
    for (let d = 5; d <= 240; d += 5) gapsAtLeast(merged, d)
    const elapsed = performance.now() - started
    expect(elapsed).toBeLessThan(50)
  })
})
