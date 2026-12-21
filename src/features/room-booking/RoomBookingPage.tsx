import { useState } from 'react'
import { useApi } from '../../api/apiContext.ts'
import { errorMessage } from '../../api/errors.ts'
import type { Booking } from '../../api/types.ts'
import { Alert } from '../../components/Alert.tsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { formatDisplayDate, todayISO } from '../../lib/time.ts'
import { BookingForm } from './BookingForm.tsx'
import { DaySchedule } from './DaySchedule.tsx'
import { useBookings } from './useBookings.ts'
import { useRoomDateParams } from './useRoomDateParams.ts'
import { useRooms } from './useRooms.ts'
import './room-booking.css'

function shiftDate(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return todayISO(new Date(y, m - 1, d + days))
}

export function RoomBookingPage() {
  const api = useApi()
  const { rooms, error: roomsError, retry: retryRooms } = useRooms()
  const { roomId, date, setRoomId, setDate } = useRoomDateParams(rooms)
  const { bookings, loading, error, add, remove, reload } = useBookings(rooms ? roomId : null, date)
  const [pendingCancel, setPendingCancel] = useState<Booking | null>(null)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [cancelNotice, setCancelNotice] = useState<string | null>(null)

  const room = rooms?.find((r) => r.id === roomId)

  async function confirmCancel(booking: Booking) {
    setPendingCancel(null)
    setCancelError(null)
    setCancelNotice(null)
    remove(booking.id) // optimistic: gone from the screen right away
    try {
      await api.cancelBooking(booking.id)
      setCancelNotice(`Cancelled “${booking.title}” ${booking.start}–${booking.end}.`)
    } catch (err) {
      add(booking) // roll back
      setCancelError(`Couldn't cancel “${booking.title}” (${booking.start}–${booking.end}). ${errorMessage(err)}`)
    }
  }

  return (
    <section className="page">
      <header className="page__header">
        <h1 className="page__title">Room booking</h1>
        <p className="page__subtitle">
          {room ? `${room.name} · up to ${room.capacity} people · ${formatDisplayDate(date)}` : 'Loading rooms…'}
        </p>
      </header>

      {roomsError && (
        <Alert tone="error">
          Couldn't load rooms: {roomsError}{' '}
          <button type="button" className="btn btn--secondary btn--sm" onClick={retryRooms}>
            Retry
          </button>
        </Alert>
      )}

      <fieldset className="toolbar">
        <legend className="visually-hidden">Room and date</legend>
        <div className="field">
          <label className="field__label" htmlFor="room-select">
            Room
          </label>
          <select
            id="room-select"
            className="select"
            value={roomId ?? ''}
            disabled={!rooms}
            onChange={(e) => setRoomId(e.target.value)}
          >
            {!rooms && <option value="">Loading…</option>}
            {rooms?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.capacity})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="date-input">
            Date
          </label>
          <input
            id="date-input"
            className="input"
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
        </div>
        <fieldset className="toolbar__nav">
          <legend className="visually-hidden">Change day</legend>
          <button type="button" className="btn btn--secondary" onClick={() => setDate(shiftDate(date, -1))}>
            ‹ Previous day
          </button>
          <button type="button" className="btn btn--secondary" onClick={() => setDate(todayISO())}>
            Today
          </button>
          <button type="button" className="btn btn--secondary" onClick={() => setDate(shiftDate(date, 1))}>
            Next day ›
          </button>
        </fieldset>
      </fieldset>

      {cancelError && (
        <Alert tone="error" onDismiss={() => setCancelError(null)}>
          {cancelError}
        </Alert>
      )}
      {cancelNotice && (
        <Alert tone="success" onDismiss={() => setCancelNotice(null)}>
          {cancelNotice}
        </Alert>
      )}

      <div className="booking-layout">
        <DaySchedule
          bookings={bookings}
          loading={loading || !rooms}
          error={error}
          onRetry={reload}
          onCancel={setPendingCancel}
        />
        {roomId && (
          <BookingForm
            roomId={roomId}
            date={date}
            existing={bookings}
            ready={!loading && !error && Boolean(rooms)}
            onCreated={add}
            onConflict={reload}
          />
        )}
      </div>

      {pendingCancel && (
        <ConfirmDialog
          title="Cancel this booking?"
          confirmLabel="Cancel booking"
          onConfirm={() => void confirmCancel(pendingCancel)}
          onCancel={() => setPendingCancel(null)}
        >
          <p>
            “{pendingCancel.title}” on {formatDisplayDate(pendingCancel.date)}, {pendingCancel.start}–
            {pendingCancel.end}. Attendees won't be notified automatically.
          </p>
        </ConfirmDialog>
      )}
    </section>
  )
}
