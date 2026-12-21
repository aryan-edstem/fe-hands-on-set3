import { DAY_END, DAY_START, type Minutes } from './time.ts'

export interface Interval {
  start: Minutes
  end: Minutes
}

export interface FreeSlotOptions {
  /** The window to search in. Default: the working day, 09:00–18:00. */
  windowStart?: Minutes
  windowEnd?: Minutes
}

/**
 * Clamps intervals to the window, drops empty or inverted ones, sorts them and merges any that
 * overlap or touch. The result is sorted, non-overlapping and independent of input order.
 * O(n log n).
 */
export function mergeIntervals(
  intervals: readonly Interval[],
  windowStart: Minutes = DAY_START,
  windowEnd: Minutes = DAY_END,
): Interval[] {
  const clamped = intervals
    .map((i) => ({ start: Math.max(i.start, windowStart), end: Math.min(i.end, windowEnd) }))
    .filter((i) => i.end > i.start)
    .sort((a, b) => a.start - b.start)

  const merged: Interval[] = []
  for (const interval of clamped) {
    const last = merged.at(-1)
    if (last && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end)
    } else {
      merged.push({ ...interval })
    }
  }
  return merged
}

/**
 * The gaps between already-merged busy intervals that are at least `duration` long.
 * O(n), so it can run on every change of `duration` without re-sorting.
 */
export function gapsAtLeast(
  mergedBusy: readonly Interval[],
  duration: Minutes,
  windowStart: Minutes = DAY_START,
  windowEnd: Minutes = DAY_END,
): Interval[] {
  if (!Number.isFinite(duration) || duration <= 0) return []
  const free: Interval[] = []
  let cursor = windowStart
  for (const busy of mergedBusy) {
    if (busy.start - cursor >= duration) free.push({ start: cursor, end: busy.start })
    cursor = Math.max(cursor, busy.end)
  }
  if (windowEnd - cursor >= duration) free.push({ start: cursor, end: windowEnd })
  return free
}

/**
 * Common free slots: every maximal window of at least `duration` minutes in which none of the
 * busy intervals fall. Busy intervals may come from many people, in any order, and may overlap.
 */
export function findFreeSlots(
  busy: readonly Interval[],
  duration: Minutes,
  { windowStart = DAY_START, windowEnd = DAY_END }: FreeSlotOptions = {},
): Interval[] {
  return gapsAtLeast(mergeIntervals(busy, windowStart, windowEnd), duration, windowStart, windowEnd)
}
