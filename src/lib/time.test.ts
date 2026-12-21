import { describe, expect, it } from 'vitest'
import {
  formatDisplayDate,
  isValidISODate,
  rangesOverlap,
  timeOptions,
  toMinutes,
  todayISO,
  toTimeString,
} from './time.ts'

describe('time helpers', () => {
  it('converts between HH:MM and minutes', () => {
    expect(toMinutes('09:00')).toBe(540)
    expect(toMinutes('17:45')).toBe(1065)
    expect(toTimeString(540)).toBe('09:00')
    expect(toTimeString(1065)).toBe('17:45')
  })

  it('rejects malformed values', () => {
    expect(() => toMinutes('9:00')).toThrow(/Invalid time/)
    expect(() => toMinutes('24:00')).toThrow(/Invalid time/)
    expect(() => toTimeString(-1)).toThrow(/Invalid minutes/)
    expect(() => toTimeString(1.5)).toThrow(/Invalid minutes/)
  })

  it('builds 15-minute options from 09:00 to 18:00 inclusive', () => {
    const options = timeOptions()
    expect(options[0]).toBe('09:00')
    expect(options[1]).toBe('09:15')
    expect(options.at(-1)).toBe('18:00')
    expect(options).toHaveLength(37)
  })

  it('treats touching ranges as not overlapping', () => {
    expect(rangesOverlap(600, 660, 660, 720)).toBe(false)
    expect(rangesOverlap(600, 660, 630, 690)).toBe(true)
    expect(rangesOverlap(540, 720, 600, 630)).toBe(true)
  })

  it('validates and formats ISO dates', () => {
    expect(todayISO(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(isValidISODate('2026-02-28')).toBe(true)
    expect(isValidISODate('2026-02-30')).toBe(false)
    expect(isValidISODate('nope')).toBe(false)
    expect(formatDisplayDate('2026-12-21')).toContain('2026')
  })
})
