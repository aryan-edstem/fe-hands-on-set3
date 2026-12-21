import { createContext, useContext } from 'react'
import { createMockApi } from './mockApi.ts'
import type { BookingApi } from './types.ts'

export const ApiContext = createContext<BookingApi>(createMockApi())

/** The booking API for the current tree; the mock by default, swappable via <ApiProvider>. */
export function useApi(): BookingApi {
  return useContext(ApiContext)
}
