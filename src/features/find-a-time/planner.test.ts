import { describe, expect, it } from 'vitest'
import { busyByPerson, toInterval } from './busy.ts'
import { parseDuration, slotLabel, startOptions } from './planner.ts'
import type { Booking } from '../../api/types.ts'

const booking = (id: string, start: string, end: string, attendees: string[]): Booking => ({
  id,
  roomId: 'huddle',
  date: '2026-12-21',
  start,
  end,
  title: id,
  attendees,
})

describe('parseDuration', () => {
  it('accepts whole minutes between 5 and 540', () => {
    expect(parseDuration('30')).toEqual({ minutes: 30 })
    expect(parseDuration('5')).toEqual({ minutes: 5 })
    expect(parseDuration('540')).toEqual({ minutes: 540 })
  })

  it('explains what is wrong otherwise', () => {
    expect(parseDuration('')).toEqual({ error: 'Enter a whole number of minutes.' })
    expect(parseDuration('12.5')).toEqual({ error: 'Enter a whole number of minutes.' })
    expect(parseDuration('4')).toEqual({ error: 'At least 5 minutes.' })
    expect(parseDuration('541')).toEqual({ error: 'At most 540 minutes (09:00–18:00).' })
  })
})

describe('slotLabel / startOptions', () => {
  it('labels slots for screen readers', () => {
    expect(slotLabel({ start: 660, end: 780 })).toBe('Free 11:00 to 13:00')
  })

  it('offers 15-minute start times that still fit the meeting', () => {
    expect(startOptions({ start: 660, end: 720 }, 30)).toEqual([660, 675, 690])
    expect(startOptions({ start: 660, end: 690 }, 30)).toEqual([660])
  })
})

describe('busyByPerson', () => {
  it('puts a shared booking in each selected attendee row, sorted, case-insensitively', () => {
    const bookings = [
      booking('late', '15:00', '16:00', ['a@x.io']),
      booking('shared', '10:00', '11:00', ['A@X.io', 'b@x.io', 'other@x.io']),
    ]
    const busy = busyByPerson(['a@x.io', 'b@x.io', 'c@x.io'], bookings)
    expect(busy.get('a@x.io')?.map((x) => x.id)).toEqual(['shared', 'late'])
    expect(busy.get('b@x.io')?.map((x) => x.id)).toEqual(['shared'])
    expect(busy.get('c@x.io')).toEqual([])
    expect(busy.has('other@x.io')).toBe(false)
  })

  it('converts bookings to minute intervals', () => {
    expect(toInterval({ start: '09:30', end: '10:15' })).toEqual({ start: 570, end: 615 })
  })
})
