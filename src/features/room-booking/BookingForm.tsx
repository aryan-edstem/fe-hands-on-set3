import { useId, useState, type FormEvent } from 'react'
import { useApi } from '../../api/apiContext.ts'
import { ApiError, errorMessage } from '../../api/errors.ts'
import type { Booking } from '../../api/types.ts'
import { Alert } from '../../components/Alert.tsx'
import { DAY_END, DAY_START, SLOT_STEP, timeOptions, toMinutes, toTimeString } from '../../lib/time.ts'
import { AttendeesInput } from './AttendeesInput.tsx'
import { hasErrors, validateBooking, type BookingDraft } from './validation.ts'

const START_OPTIONS = timeOptions(DAY_START, DAY_END - SLOT_STEP)
const END_OPTIONS = timeOptions(DAY_START + SLOT_STEP, DAY_END)

const EMPTY_DRAFT: BookingDraft = { title: '', start: '', end: '', attendees: [] }

interface BookingFormProps {
  roomId: string
  date: string
  /** The room's bookings for `date`, used to block overlaps before sending. */
  existing: readonly Booking[]
  /** False while the schedule is loading, so overlap checks would be meaningless. */
  ready: boolean
  onCreated: (booking: Booking) => void
  /** Called when the server says the slot was taken meanwhile, so the schedule can refresh. */
  onConflict: () => void
}

export function BookingForm({ roomId, date, existing, ready, onCreated, onConflict }: BookingFormProps) {
  const api = useApi()
  const ids = { title: useId(), start: useId(), end: useId(), time: useId() }
  const [draft, setDraft] = useState<BookingDraft>(EMPTY_DRAFT)
  const [showErrors, setShowErrors] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Once the user has tried to submit, errors update live as they edit or as the schedule changes.
  const errors = showErrors ? validateBooking(draft, existing) : {}

  function update<K extends keyof BookingDraft>(field: K, value: BookingDraft[K]) {
    setDraft((prev) => {
      const next = { ...prev, [field]: value }
      // Convenience: picking a start with no end yet suggests a one-hour meeting.
      if (field === 'start' && !prev.end && typeof value === 'string' && value) {
        next.end = toTimeString(Math.min(toMinutes(value) + 60, DAY_END))
      }
      return next
    })
    setServerError(null)
    setSuccess(null)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setShowErrors(true)
    setSuccess(null)
    if (hasErrors(validateBooking(draft, existing))) return

    setSubmitting(true)
    setServerError(null)
    try {
      const created = await api.createBooking({
        roomId,
        date,
        title: draft.title.trim(),
        start: draft.start,
        end: draft.end,
        attendees: draft.attendees,
      })
      onCreated(created)
      setDraft(EMPTY_DRAFT)
      setShowErrors(false)
      setSuccess(`Booked “${created.title}” ${created.start}–${created.end}.`)
    } catch (error) {
      // Keep what the user typed; just explain why it failed.
      setServerError(errorMessage(error))
      if (error instanceof ApiError && error.code === 'CONFLICT') onConflict()
    } finally {
      setSubmitting(false)
    }
  }

  const describe = (...idsToJoin: (string | false | undefined)[]) =>
    idsToJoin.filter(Boolean).join(' ') || undefined

  return (
    <form className="card booking-form" onSubmit={handleSubmit} noValidate aria-labelledby="booking-form-title">
      <h2 id="booking-form-title" className="card__title">
        New booking
      </h2>

      {serverError && (
        <Alert tone="error" onDismiss={() => setServerError(null)}>
          <strong>Booking failed.</strong> {serverError}
        </Alert>
      )}
      {success && (
        <Alert tone="success" onDismiss={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      <div className="field">
        <label className="field__label" htmlFor={ids.title}>
          Title
        </label>
        <input
          id={ids.title}
          className="input"
          value={draft.title}
          maxLength={120}
          placeholder="e.g. Sprint planning"
          disabled={submitting}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={describe(errors.title && `${ids.title}-error`)}
          onChange={(e) => update('title', e.target.value)}
        />
        {errors.title && (
          <p id={`${ids.title}-error`} className="field__error">
            {errors.title}
          </p>
        )}
      </div>

      <fieldset className="time-row" aria-describedby={describe(errors.time && ids.time)}>
        <legend className="visually-hidden">Time</legend>
        <div className="field">
          <label className="field__label" htmlFor={ids.start}>
            Start
          </label>
          <select
            id={ids.start}
            className="select"
            value={draft.start}
            disabled={submitting}
            aria-invalid={errors.start || errors.time ? true : undefined}
            aria-describedby={describe(errors.start && `${ids.start}-error`, errors.time && ids.time)}
            onChange={(e) => update('start', e.target.value)}
          >
            <option value="">Select…</option>
            {START_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {errors.start && (
            <p id={`${ids.start}-error`} className="field__error">
              {errors.start}
            </p>
          )}
        </div>
        <div className="field">
          <label className="field__label" htmlFor={ids.end}>
            End
          </label>
          <select
            id={ids.end}
            className="select"
            value={draft.end}
            disabled={submitting}
            aria-invalid={errors.end || errors.time ? true : undefined}
            aria-describedby={describe(errors.end && `${ids.end}-error`, errors.time && ids.time)}
            onChange={(e) => update('end', e.target.value)}
          >
            <option value="">Select…</option>
            {END_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {errors.end && (
            <p id={`${ids.end}-error`} className="field__error">
              {errors.end}
            </p>
          )}
        </div>
        {errors.time && (
          <p id={ids.time} className="field__error time-row__error">
            {errors.time}
          </p>
        )}
      </fieldset>
      <p className="field__hint">15-minute steps between 09:00 and 18:00, up to 4 hours.</p>

      <AttendeesInput
        value={draft.attendees}
        error={errors.attendees}
        disabled={submitting}
        onChange={(attendees) => update('attendees', attendees)}
      />

      <button type="submit" className="btn btn--primary booking-form__submit" disabled={submitting || !ready}>
        {submitting ? (
          <>
            <span className="spinner" aria-hidden="true" /> Booking…
          </>
        ) : (
          'Book room'
        )}
      </button>
    </form>
  )
}
