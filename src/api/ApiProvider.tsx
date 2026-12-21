import type { ReactNode } from 'react'
import { ApiContext } from './apiContext.ts'
import type { BookingApi } from './types.ts'

/** Lets tests swap the API implementation. */
export function ApiProvider({ api, children }: { api: BookingApi; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>
}
