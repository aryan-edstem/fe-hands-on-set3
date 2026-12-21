import { createContext, useContext, type ReactNode } from 'react'
import { createMockApi } from './mockApi.ts'
import type { BookingApi } from './types.ts'

const defaultApi = createMockApi()

const ApiContext = createContext<BookingApi>(defaultApi)

/** Lets tests and stories swap the API implementation. */
export function ApiProvider({ api, children }: { api: BookingApi; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>
}

export function useApi(): BookingApi {
  return useContext(ApiContext)
}
