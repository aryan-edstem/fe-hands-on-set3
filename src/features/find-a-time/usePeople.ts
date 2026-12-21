import { useEffect, useState } from 'react'
import { useApi } from '../../api/apiContext.ts'
import { errorMessage } from '../../api/errors.ts'
import type { Person } from '../../api/types.ts'

export function usePeople() {
  const api = useApi()
  const [state, setState] = useState<{ people: Person[] | null; error: string | null }>({
    people: null,
    error: null,
  })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    api.listPeople().then(
      (people) => active && setState({ people, error: null }),
      (error: unknown) => active && setState({ people: null, error: errorMessage(error) }),
    )
    return () => {
      active = false
    }
    // `attempt` is a deliberate trigger: bumping it re-runs the fetch.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [api, attempt])

  return { ...state, retry: () => setAttempt((n) => n + 1) }
}
