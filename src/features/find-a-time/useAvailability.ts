import { useCallback, useEffect, useRef, useState } from 'react'
import { useApi } from '../../api/apiContext.ts'
import { errorMessage } from '../../api/errors.ts'
import type { Booking } from '../../api/types.ts'
import { usePageVisibility } from '../../lib/usePageVisibility.ts'

export const REFRESH_INTERVAL_MS = 10_000

interface AvailabilityState {
  /** The date + attendees these bookings were fetched for. */
  key: string | null
  bookings: Booking[]
  error: string | null
  updatedAt: number | null
}

const EMPTY: AvailabilityState = { key: null, bookings: [], error: null, updatedAt: null }

/** A stable key for a date and a set of people, independent of selection order. */
export function availabilityKey(emails: readonly string[], date: string): string | null {
  if (emails.length === 0) return null
  return `${date}|${[...emails].map((e) => e.toLowerCase()).sort().join(',')}`
}

function parseKey(key: string): { date: string; emails: string[] } {
  const [date = '', list = ''] = key.split('|')
  return { date, emails: list.split(',') }
}

/**
 * Bookings for the selected people on a date.
 *
 * - Refetches every 10 s while the tab is visible, pauses while it is hidden, and fetches at once
 *   when it becomes visible again.
 * - Latest wins: every request gets an increasing id and only the newest one may write state, and
 *   results are tagged with the key they were requested for. A slow response for an earlier
 *   selection is therefore dropped instead of replacing a newer one.
 */
export function useAvailability(emails: readonly string[], date: string) {
  const api = useApi()
  const visible = usePageVisibility()
  const key = availabilityKey(emails, date)
  const [state, setState] = useState<AvailabilityState>(EMPTY)
  const latestRequest = useRef(0)
  const [refreshToken, setRefreshToken] = useState(0)

  useEffect(() => {
    if (!key || !visible) return
    let active = true
    const { date: requestDate, emails: requestEmails } = parseKey(key)

    const load = () => {
      const id = ++latestRequest.current
      const isLatest = () => active && id === latestRequest.current
      api.listBookingsForPeople(requestEmails, requestDate).then(
        (bookings) => {
          if (isLatest()) setState({ key, bookings, error: null, updatedAt: Date.now() })
        },
        (error: unknown) => {
          if (!isLatest()) return
          // Keep showing the last good data for this selection, with the error next to it.
          setState((prev) =>
            prev.key === key
              ? { ...prev, error: errorMessage(error) }
              : { key, bookings: [], error: errorMessage(error), updatedAt: null },
          )
        },
      )
    }

    load()
    const timer = setInterval(load, REFRESH_INTERVAL_MS)
    return () => {
      active = false
      clearInterval(timer)
    }
    // `refreshToken` is a deliberate trigger: bumping it refetches now and restarts the timer.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [api, key, visible, refreshToken])

  const refresh = useCallback(() => setRefreshToken((n) => n + 1), [])
  const isCurrent = key !== null && state.key === key

  return {
    bookings: isCurrent ? state.bookings : [],
    loading: key !== null && !isCurrent,
    error: isCurrent ? state.error : null,
    updatedAt: isCurrent ? state.updatedAt : null,
    paused: !visible,
    refresh,
  }
}
