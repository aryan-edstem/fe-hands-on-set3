import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { ApiProvider } from '../api/ApiProvider.tsx'
import type { BookingApi } from '../api/types.ts'

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname + location.search}</output>
}

/** Renders `ui` inside a router at `path` with the given API, plus a probe exposing the current URL. */
export function renderWithApi(ui: ReactElement, { api, path = '/' }: { api: BookingApi; path?: string }) {
  return render(
    <ApiProvider api={api}>
      <MemoryRouter initialEntries={[path]}>
        {ui}
        <LocationProbe />
      </MemoryRouter>
    </ApiProvider>,
  )
}

export interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason: unknown) => void
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
