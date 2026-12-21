import { useCallback, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Room } from '../../api/types.ts'
import { isValidISODate, todayISO } from '../../lib/time.ts'

/**
 * The selected room and date live in the URL (?room=…&date=…) so a refresh or a shared link
 * shows the same view. Missing or invalid values fall back to the first room and today, and the
 * fallback is written back with `replace` so it doesn't add a history entry.
 */
export function useRoomDateParams(rooms: readonly Room[] | null) {
  const [params, setParams] = useSearchParams()
  const rawRoom = params.get('room')
  const rawDate = params.get('date')

  const date = rawDate && isValidISODate(rawDate) ? rawDate : todayISO()
  const roomId = rooms === null ? rawRoom : rooms.some((r) => r.id === rawRoom) ? rawRoom : (rooms[0]?.id ?? null)

  useEffect(() => {
    if (rooms === null) return
    if (rawRoom === roomId && rawDate === date) return
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (roomId) next.set('room', roomId)
        next.set('date', date)
        return next
      },
      { replace: true },
    )
  }, [rooms, rawRoom, rawDate, roomId, date, setParams])

  const update = useCallback(
    (key: 'room' | 'date', value: string) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev)
        next.set(key, value)
        return next
      })
    },
    [setParams],
  )

  const setRoomId = useCallback((value: string) => update('room', value), [update])
  const setDate = useCallback((value: string) => update('date', value), [update])

  return { roomId, date, setRoomId, setDate }
}
