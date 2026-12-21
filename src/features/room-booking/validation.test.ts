import { describe, expect, it } from 'vitest'
import type { Booking } from '../../api/types.ts'
import { attendeeError, hasErrors, validateBooking, type BookingDraft } from './validation.ts'

function booking(start: string, end: string, title = 'Stand-up'): Booking {
  return { id: `${start}-${end}`, roomId: 'huddle', date: '2026-12-21', start, end, title, attendees: [] }
}

function draft(overrides: Partial<BookingDraft> = {}): BookingDraft {
  return { title: 'Sync', start: '11:00', end: '12:00', attendees: ['alice@acme.test'], ...overrides }
}

describe('validateBooking — acceptance criteria', () => {
  const booked = [booking('10:00', '11:00')]

  it('blocks 10:30–11:30 when 10:00–11:00 is booked, with a clear message', () => {
    const errors = validateBooking(draft({ start: '10:30', end: '11:30' }), booked)
    expect(errors.time).toBe(
      'Overlaps “Stand-up” (10:00–11:00). Pick a time that ends by 10:00 or starts at 11:00 or later.',
    )
  })

  it('allows the back-to-back booking 11:00–12:00', () => {
    expect(validateBooking(draft({ start: '11:00', end: '12:00' }), booked)).toEqual({})
  })

  it('also allows a booking that ends exactly when the existing one starts', () => {
    expect(validateBooking(draft({ start: '09:00', end: '10:00' }), booked)).toEqual({})
  })

  it('blocks a booking that completely covers an existing one (09:00–12:00 over 10:00–10:30)', () => {
    const errors = validateBooking(draft({ start: '09:00', end: '12:00' }), [booking('10:00', '10:30')])
    expect(errors.time).toMatch(/Overlaps “Stand-up” \(10:00–10:30\)/)
  })

  it('blocks a booking that sits inside an existing one', () => {
    const errors = validateBooking(draft({ start: '10:15', end: '10:45' }), booked)
    expect(errors.time).toMatch(/Overlaps/)
  })

  it('reports the earliest clash and how many more there are', () => {
    const errors = validateBooking(draft({ start: '09:00', end: '13:00' }), [
      booking('12:00', '12:30', 'Lunch talk'),
      booking('10:00', '10:30'),
    ])
    expect(errors.time).toMatch(/^Overlaps “Stand-up” \(10:00–10:30\) and 1 more\./)
  })
})

describe('validateBooking — field rules', () => {
  it('requires a title and caps its length', () => {
    expect(validateBooking(draft({ title: '   ' }), []).title).toBe('Title is required.')
    expect(validateBooking(draft({ title: 'x'.repeat(101) }), []).title).toMatch(/at most 100/)
  })

  it('keeps start and end within 09:00–18:00 on 15-minute steps', () => {
    expect(validateBooking(draft({ start: '08:45' }), []).start).toMatch(/between 09:00 and 18:00/)
    expect(validateBooking(draft({ end: '18:15' }), []).end).toMatch(/between 09:00 and 18:00/)
    expect(validateBooking(draft({ start: '11:10' }), []).start).toMatch(/15-minute/)
    expect(validateBooking(draft({ start: '' }), []).start).toMatch(/required/)
    expect(validateBooking(draft({ end: 'soon' }), []).end).toMatch(/HH:MM/)
  })

  it('allows a booking ending exactly at 18:00', () => {
    expect(validateBooking(draft({ start: '17:00', end: '18:00' }), [])).toEqual({})
  })

  it('requires start before end', () => {
    expect(validateBooking(draft({ start: '12:00', end: '12:00' }), []).time).toBe('Start must be before end.')
    expect(validateBooking(draft({ start: '13:00', end: '12:00' }), []).time).toBe('Start must be before end.')
  })

  it('allows exactly 4 hours and blocks anything longer', () => {
    expect(validateBooking(draft({ start: '09:00', end: '13:00' }), [])).toEqual({})
    expect(validateBooking(draft({ start: '09:00', end: '13:15' }), []).time).toMatch(/at most 4 hours/)
  })

  it('rejects invalid and duplicate attendee emails, ignoring case', () => {
    expect(validateBooking(draft({ attendees: ['not-an-email'] }), []).attendees).toMatch(/not a valid email/)
    expect(validateBooking(draft({ attendees: ['a@x.io', 'A@X.io'] }), []).attendees).toMatch(/more than once/)
    expect(validateBooking(draft({ attendees: [] }), [])).toEqual({})
  })

  it('hasErrors reflects whether any field failed', () => {
    expect(hasErrors({})).toBe(false)
    expect(hasErrors({ title: 'x' })).toBe(true)
  })
})

describe('attendeeError', () => {
  it('explains why an email cannot be added', () => {
    expect(attendeeError('  ', [])).toBe('Enter an email address.')
    expect(attendeeError('bob@', [])).toMatch(/not a valid email/)
    expect(attendeeError('Bob@Acme.test', ['bob@acme.test'])).toMatch(/already invited/)
    expect(attendeeError('bob@acme.test', [])).toBeNull()
  })
})
