import { useCallback, useEffect, useState } from 'react'
import { useApi } from '../../api/apiContext.ts'
import { errorMessage } from '../../api/errors.ts'
import type { Booking } from '../../api/types.ts'

interface BookingsState {
  /** Which room|date these bookings belong to. */
  key: string | null
  bookings: Booking[]
  error: string | null
}

const keyOf = (roomId: string, date: string) => `${roomId}|${date}`

export function sortByStart(bookings: readonly Booking[]): Booking[] {
  return [...bookings].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end))
}

/**
 * Loads one room's bookings for one date.
 *
 * Results are tagged with the room|date they were requested for, and a response is dropped if the
 * effect has been cleaned up (the user picked another room or date before it arrived), so an older,
 * slower response can never overwrite the current view.
 */
export function useBookings(roomId: string | null, date: string) {
  const api = useApi()
  const key = roomId ? keyOf(roomId, date) : null
  const [state, setState] = useState<BookingsState>({ key: null, bookings: [], error: null })
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!roomId || !key) return
    let active = true
    api.listBookings(roomId, date).then(
      (bookings) => active && setState({ key, bookings: sortByStart(bookings), error: null }),
      (error: unknown) => active && setState({ key, bookings: [], error: errorMessage(error) }),
    )
    return () => {
      active = false
    }
    // `reloadToken` is a deliberate trigger: bumping it re-runs the fetch.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [api, roomId, date, key, reloadToken])

  const isCurrent = state.key === key

  /** Inserts a booking (e.g. just created, or restored after a failed cancel) in time order. */
  const add = useCallback((booking: Booking) => {
    setState((prev) => {
      if (prev.key !== keyOf(booking.roomId, booking.date)) return prev
      if (prev.bookings.some((b) => b.id === booking.id)) return prev
      return { ...prev, bookings: sortByStart([...prev.bookings, booking]) }
    })
  }, [])

  const remove = useCallback((id: string) => {
    setState((prev) => ({ ...prev, bookings: prev.bookings.filter((b) => b.id !== id) }))
  }, [])

  const reload = useCallback(() => setReloadToken((n) => n + 1), [])

  return {
    bookings: isCurrent ? state.bookings : [],
    loading: key !== null && !isCurrent,
    error: isCurrent ? state.error : null,
    add,
    remove,
    reload,
  }
}
