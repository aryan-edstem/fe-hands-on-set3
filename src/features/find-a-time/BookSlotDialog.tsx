import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useApi } from '../../api/apiContext.ts'
import { ApiError, errorMessage } from '../../api/errors.ts'
import type { Booking, Room } from '../../api/types.ts'
import { Alert } from '../../components/Alert.tsx'
import type { Interval } from '../../lib/freeSlots.ts'
import { formatDisplayDate, toTimeString } from '../../lib/time.ts'
import { startOptions } from './planner.ts'

interface BookSlotDialogProps {
  slot: Interval
  duration: number
  date: string
  attendees: readonly string[]
  onClose: () => void
  onBooked: (booking: Booking) => void
  /** The slot was taken meanwhile: the page shows `message` and recalculates. */
  onConflict: (message: string) => void
}

export function BookSlotDialog({ slot, duration, date, attendees, onClose, onBooked, onConflict }: BookSlotDialogProps) {
  const api = useApi()
  const ids = { title: useId(), heading: useId(), start: useId(), room: useId() }
  const titleRef = useRef<HTMLInputElement>(null)
  const starts = startOptions(slot, duration)
  const [start, setStart] = useState(slot.start)
  const [title, setTitle] = useState('Team meeting')
  const [titleError, setTitleError] = useState<string | null>(null)
  const [rooms, setRooms] = useState<Room[] | null>(null)
  const [roomId, setRoomId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const end = start + duration
  const startText = toTimeString(start)
  const endText = toTimeString(end)

  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    titleRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previouslyFocused?.focus?.()
    }
  }, [])

  // Rooms big enough for the group and free for the chosen time; smallest first.
  useEffect(() => {
    let active = true
    api.findFreeRooms(date, startText, endText, attendees.length).then(
      (found) => {
        if (!active) return
        setRooms(found)
        setRoomId(found[0]?.id ?? '')
      },
      (err: unknown) => {
        if (!active) return
        setRooms([])
        setError(errorMessage(err))
      },
    )
    return () => {
      active = false
    }
  }, [api, date, startText, endText, attendees.length])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) {
      setTitleError('Title is required.')
      titleRef.current?.focus()
      return
    }
    if (!roomId) return
    setSubmitting(true)
    setError(null)
    try {
      const booking = await api.createBooking({
        roomId,
        date,
        start: startText,
        end: endText,
        title: title.trim(),
        attendees: [...attendees],
      })
      onBooked(booking)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONFLICT') {
        onConflict(err.message)
        return
      }
      setError(errorMessage(err))
      setSubmitting(false)
    }
  }

  const noRoom = rooms !== null && rooms.length === 0 && !error

  return (
    <div className="modal-backdrop">
      <dialog open className="dialog dialog--wide" aria-modal="true" aria-labelledby={ids.heading}>
        <form onSubmit={submit} noValidate>
        <h2 id={ids.heading} className="dialog__title">
          Book {startText}–{endText}
        </h2>
        <p className="dialog__body">
          {formatDisplayDate(date)} · {attendees.length} attendee{attendees.length === 1 ? '' : 's'} · free{' '}
          {toTimeString(slot.start)}–{toTimeString(slot.end)}
        </p>

        <div className="dialog__fields">
          {error && <Alert tone="error">{error}</Alert>}

          <div className="field">
            <label className="field__label" htmlFor={ids.title}>
              Title
            </label>
            <input
              ref={titleRef}
              id={ids.title}
              className="input"
              value={title}
              disabled={submitting}
              aria-invalid={titleError ? true : undefined}
              aria-describedby={titleError ? `${ids.title}-error` : undefined}
              onChange={(e) => {
                setTitle(e.target.value)
                setTitleError(null)
              }}
            />
            {titleError && (
              <p id={`${ids.title}-error`} className="field__error">
                {titleError}
              </p>
            )}
          </div>

          <div className="dialog__row">
            <div className="field">
              <label className="field__label" htmlFor={ids.start}>
                Start
              </label>
              <select
                id={ids.start}
                className="select"
                value={start}
                disabled={submitting || starts.length < 2}
                onChange={(e) => setStart(Number(e.target.value))}
              >
                {starts.map((t) => (
                  <option key={t} value={t}>
                    {toTimeString(t)}–{toTimeString(t + duration)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field__label" htmlFor={ids.room}>
                Room
              </label>
              <select
                id={ids.room}
                className="select"
                value={roomId}
                disabled={submitting || !rooms || rooms.length === 0}
                aria-invalid={noRoom ? true : undefined}
                aria-describedby={noRoom ? `${ids.room}-error` : undefined}
                onChange={(e) => setRoomId(e.target.value)}
              >
                {rooms === null && <option value="">Finding rooms…</option>}
                {rooms?.length === 0 && <option value="">No room available</option>}
                {rooms?.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name} ({room.capacity} seats)
                  </option>
                ))}
              </select>
              {noRoom && (
                <p id={`${ids.room}-error`} className="field__error">
                  No room for {attendees.length} people is free at this time.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="dialog__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={submitting || !roomId}>
            {submitting ? (
              <>
                <span className="spinner" aria-hidden="true" /> Booking…
              </>
            ) : (
              'Book'
            )}
          </button>
        </div>
        </form>
      </dialog>
    </div>
  )
}
