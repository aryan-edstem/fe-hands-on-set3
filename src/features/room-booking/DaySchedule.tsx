import type { CSSProperties } from 'react'
import type { Booking } from '../../api/types.ts'
import { DAY_END, DAY_START, toMinutes, toTimeString } from '../../lib/time.ts'

interface DayScheduleProps {
  bookings: readonly Booking[]
  loading: boolean
  error: string | null
  onRetry: () => void
  onCancel: (booking: Booking) => void
}

const DAY_LENGTH = DAY_END - DAY_START
const HOURS = Array.from({ length: DAY_LENGTH / 60 + 1 }, (_, i) => DAY_START + i * 60)

function position(booking: Booking): CSSProperties {
  const start = Math.max(toMinutes(booking.start), DAY_START)
  const end = Math.min(toMinutes(booking.end), DAY_END)
  return {
    top: `${((start - DAY_START) / DAY_LENGTH) * 100}%`,
    height: `${((end - start) / DAY_LENGTH) * 100}%`,
  }
}

/**
 * The day from 09:00 to 18:00, with bookings placed by time. Bookings are rendered as an
 * ordered list (already sorted by start) so screen readers get them in time order.
 */
export function DaySchedule({ bookings, loading, error, onRetry, onCancel }: DayScheduleProps) {
  return (
    <section className="card schedule" aria-labelledby="schedule-title" aria-busy={loading}>
      <div className="schedule__head">
        <h2 id="schedule-title" className="card__title">
          Schedule
        </h2>
        <span className="schedule__meta">
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" /> Loading…
            </>
          ) : (
            `${bookings.length} booking${bookings.length === 1 ? '' : 's'}`
          )}
        </span>
      </div>

      {error ? (
        <div className="alert alert--error" role="alert">
          <span>Couldn't load bookings: {error}</span>
          <button type="button" className="btn btn--secondary btn--sm" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : (
        <div className={`schedule__grid${loading ? ' schedule__grid--loading' : ''}`}>
          <div className="schedule__hours" aria-hidden="true">
            {HOURS.map((h) => (
              <div key={h} className="schedule__hour" style={{ top: `${((h - DAY_START) / DAY_LENGTH) * 100}%` }}>
                <span>{toTimeString(h)}</span>
              </div>
            ))}
          </div>
          <div className="schedule__track">
            {!loading && bookings.length === 0 && (
              <p className="schedule__empty">No bookings. The room is free all day.</p>
            )}
            <ol className="schedule__list" aria-label="Bookings in time order">
              {bookings.map((booking) => {
                const minutes = toMinutes(booking.end) - toMinutes(booking.start)
                return (
                  <li
                    key={booking.id}
                    className={`booking-block${minutes <= 30 ? ' booking-block--compact' : ''}`}
                    style={position(booking)}
                  >
                    <div className="booking-block__body">
                      <span className="booking-block__time">
                        {booking.start}–{booking.end}
                      </span>
                      <span className="booking-block__title">{booking.title}</span>
                      {minutes > 30 && booking.attendees.length > 0 && (
                        <span className="booking-block__attendees">
                          {booking.attendees.length} attendee{booking.attendees.length === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn--ghost-danger btn--sm booking-block__cancel"
                      aria-label={`Cancel ${booking.title} ${booking.start}–${booking.end}`}
                      onClick={() => onCancel(booking)}
                    >
                      Cancel
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      )}
    </section>
  )
}
