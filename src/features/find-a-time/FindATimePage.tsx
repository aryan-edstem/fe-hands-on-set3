import { useDeferredValue, useId, useMemo, useState } from 'react'
import type { Booking, Person } from '../../api/types.ts'
import { LOAD_TEST_PEOPLE } from '../../api/seed.ts'
import { Alert } from '../../components/Alert.tsx'
import { gapsAtLeast, mergeIntervals, type Interval } from '../../lib/freeSlots.ts'
import { formatDisplayDate, todayISO } from '../../lib/time.ts'
import { AttendeePicker } from './AttendeePicker.tsx'
import { AvailabilityTimeline } from './AvailabilityTimeline.tsx'
import { BookSlotDialog } from './BookSlotDialog.tsx'
import { busyByPerson, toInterval } from './busy.ts'
import { MAX_DURATION, MIN_DURATION, parseDuration } from './planner.ts'
import { useAvailability } from './useAvailability.ts'
import { usePeople } from './usePeople.ts'
import './find-a-time.css'

const PRESETS = [{ label: 'Load test: 30 people', emails: LOAD_TEST_PEOPLE.map((p) => p.email) }]

export function FindATimePage() {
  const ids = { date: useId(), duration: useId() }
  const { people, error: peopleError, retry } = usePeople()
  const [date, setDate] = useState(todayISO)
  const [durationText, setDurationText] = useState('30')
  const [selected, setSelected] = useState<string[]>([])
  const [booking, setBooking] = useState<Interval | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const parsed = parseDuration(durationText)
  const duration = 'minutes' in parsed ? parsed.minutes : null
  // Typing in the length field stays instant; the slot row catches up right after.
  const deferredDuration = useDeferredValue(duration)

  const { bookings, loading, error, updatedAt, paused, refresh } = useAvailability(selected, date)

  // Only recomputed when the data or the selection changes, never when D changes.
  const busy = useMemo(() => busyByPerson(selected, bookings), [selected, bookings])
  const mergedBusy = useMemo(() => mergeIntervals(bookings.map(toInterval)), [bookings])
  // O(n) over the merged list: cheap enough to run on every change of D.
  const freeSlots = useMemo(
    () => (deferredDuration === null ? [] : gapsAtLeast(mergedBusy, deferredDuration)),
    [mergedBusy, deferredDuration],
  )

  const selectedPeople = useMemo(() => {
    const byEmail = new Map((people ?? []).map((p) => [p.email, p]))
    return selected.map((email): Person => byEmail.get(email) ?? { email, name: email })
  }, [people, selected])

  function handleBooked(created: Booking) {
    setBooking(null)
    setNotice({
      tone: 'success',
      text: `Booked “${created.title}” ${created.start}–${created.end} for ${created.attendees.length} people.`,
    })
    refresh()
  }

  function handleConflict(message: string) {
    setBooking(null)
    setNotice({ tone: 'error', text: `${message} Free slots have been recalculated.` })
    refresh()
  }

  return (
    <section className="page">
      <header className="page__header">
        <h1 className="page__title">Find a time</h1>
        <p className="page__subtitle">Pick people, a day and a meeting length to see when everyone is free.</p>
      </header>

      {peopleError && (
        <Alert tone="error">
          Couldn't load people: {peopleError}{' '}
          <button type="button" className="btn btn--secondary btn--sm" onClick={retry}>
            Retry
          </button>
        </Alert>
      )}

      <div className="planner">
        <aside className="planner__side">
          <fieldset className="toolbar toolbar--stacked">
            <legend className="visually-hidden">Date and meeting length</legend>
            <div className="field">
              <label className="field__label" htmlFor={ids.date}>
                Date
              </label>
              <input
                id={ids.date}
                className="input"
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={ids.duration}>
                Meeting length (minutes)
              </label>
              <input
                id={ids.duration}
                className="input"
                type="number"
                inputMode="numeric"
                min={MIN_DURATION}
                max={MAX_DURATION}
                step={5}
                value={durationText}
                aria-invalid={'error' in parsed ? true : undefined}
                aria-describedby={'error' in parsed ? `${ids.duration}-error` : undefined}
                onChange={(e) => setDurationText(e.target.value)}
              />
              {'error' in parsed && (
                <p id={`${ids.duration}-error`} className="field__error">
                  {parsed.error}
                </p>
              )}
            </div>
          </fieldset>

          {people ? (
            <AttendeePicker people={people} selected={selected} onChange={setSelected} presets={PRESETS} />
          ) : (
            !peopleError && <p className="card">Loading people…</p>
          )}
        </aside>

        <section className="card planner__main" aria-labelledby="availability-title" aria-busy={loading}>
          <div className="planner__head">
            <h2 id="availability-title" className="card__title">
              {formatDisplayDate(date)}
            </h2>
            <output className="planner__status">
              {selected.length === 0
                ? ''
                : loading
                  ? 'Loading availability…'
                  : paused
                    ? 'Paused while this tab is hidden'
                    : updatedAt
                      ? `Updated ${new Date(updatedAt).toLocaleTimeString()} · refreshes every 10 s`
                      : ''}
            </output>
          </div>

          {notice && (
            <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
              {notice.text}
            </Alert>
          )}
          {error && <Alert tone="error">Couldn't load availability: {error}</Alert>}

          {selected.length === 0 ? (
            <p className="empty-state">Choose at least one attendee to see their availability.</p>
          ) : loading ? (
            <p className="empty-state">
              <span className="spinner" aria-hidden="true" /> Loading availability for {selected.length}{' '}
              {selected.length === 1 ? 'person' : 'people'}…
            </p>
          ) : (
            <AvailabilityTimeline
              people={selectedPeople}
              busy={busy}
              freeSlots={freeSlots}
              durationLabel={duration === null ? '—' : `${deferredDuration ?? duration} min`}
              onBook={setBooking}
            />
          )}
        </section>
      </div>

      {booking && duration !== null && (
        <BookSlotDialog
          slot={booking}
          duration={duration}
          date={date}
          attendees={selected}
          onClose={() => setBooking(null)}
          onBooked={handleBooked}
          onConflict={handleConflict}
        />
      )}
    </section>
  )
}
