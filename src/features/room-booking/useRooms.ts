import { useEffect, useState } from 'react'
import { useApi } from '../../api/apiContext.ts'
import { errorMessage } from '../../api/errors.ts'
import type { Room } from '../../api/types.ts'

interface RoomsState {
  rooms: Room[] | null
  error: string | null
}

export function useRooms() {
  const api = useApi()
  const [state, setState] = useState<RoomsState>({ rooms: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    api.listRooms().then(
      (rooms) => active && setState({ rooms, error: null }),
      (error: unknown) => active && setState({ rooms: null, error: errorMessage(error) }),
    )
    return () => {
      active = false
    }
    // `attempt` is a deliberate trigger: bumping it re-runs the fetch.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [api, attempt])

  return { ...state, retry: () => setAttempt((n) => n + 1) }
}
