import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiProvider } from '../../api/ApiProvider.tsx'
import type { Booking, BookingApi } from '../../api/types.ts'
import { deferred, type Deferred } from '../../test/renderWithApi.tsx'
import { availabilityKey, REFRESH_INTERVAL_MS, useAvailability } from './useAvailability.ts'

type Fetch = BookingApi['listBookingsForPeople']

const DATE = '2026-12-21'
const booking = (id: string): Booking => ({
  id,
  roomId: 'huddle',
  date: DATE,
  start: '10:00',
  end: '11:00',
  title: id,
  attendees: ['a@x.io'],
})

let visibility: DocumentVisibilityState = 'visible'
function setVisibility(state: DocumentVisibilityState) {
  visibility = state
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

function setup(listBookingsForPeople: BookingApi['listBookingsForPeople']) {
  const api = { listBookingsForPeople } as unknown as BookingApi
  const wrapper = ({ children }: { children: ReactNode }) => <ApiProvider api={api}>{children}</ApiProvider>
  return wrapper
}

beforeEach(() => {
  visibility = 'visible'
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('availabilityKey', () => {
  it('ignores selection order and case, and is null for nobody', () => {
    expect(availabilityKey(['b@x.io', 'A@x.io'], DATE)).toBe(availabilityKey(['a@x.io', 'B@x.io'], DATE))
    expect(availabilityKey([], DATE)).toBeNull()
  })
})

describe('useAvailability', () => {
  it('refreshes every 10 seconds while visible and pauses while hidden', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn<Fetch>().mockResolvedValue([booking('b1')])
    const { result } = renderHook(() => useAvailability(['a@x.io'], DATE), { wrapper: setup(fetch) })

    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(result.current.bookings).toHaveLength(1)

    await act(() => vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS))
    expect(fetch).toHaveBeenCalledTimes(2)

    setVisibility('hidden')
    expect(result.current.paused).toBe(true)
    await act(() => vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS * 5))
    expect(fetch).toHaveBeenCalledTimes(2)

    setVisibility('visible')
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(fetch).toHaveBeenCalledTimes(3) // immediately on becoming visible
    await act(() => vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS))
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it('never lets an older response replace a newer one for a different selection', async () => {
    const calls: Deferred<Booking[]>[] = []
    const fetch = vi.fn<Fetch>(() => {
      const d = deferred<Booking[]>()
      calls.push(d)
      return d.promise
    })
    const { result, rerender } = renderHook(({ emails }) => useAvailability(emails, DATE), {
      wrapper: setup(fetch),
      initialProps: { emails: ['a@x.io'] },
    })
    rerender({ emails: ['b@x.io'] })
    expect(fetch).toHaveBeenCalledTimes(2)

    await act(async () => calls[1]!.resolve([booking('for-b')]))
    expect(result.current.bookings.map((b) => b.id)).toEqual(['for-b'])

    await act(async () => calls[0]!.resolve([booking('for-a')]))
    expect(result.current.bookings.map((b) => b.id)).toEqual(['for-b'])
  })

  it('stays loading rather than showing a previous selection when the old response lands first', async () => {
    const calls: Deferred<Booking[]>[] = []
    const fetch = vi.fn<Fetch>(() => {
      const d = deferred<Booking[]>()
      calls.push(d)
      return d.promise
    })
    const { result, rerender } = renderHook(({ emails }) => useAvailability(emails, DATE), {
      wrapper: setup(fetch),
      initialProps: { emails: ['a@x.io'] },
    })
    rerender({ emails: ['b@x.io'] })
    await act(async () => calls[0]!.resolve([booking('for-a')]))
    expect(result.current.loading).toBe(true)
    expect(result.current.bookings).toEqual([])
  })

  it('drops an older poll response for the same selection that arrives after a newer one', async () => {
    vi.useFakeTimers()
    const calls: Deferred<Booking[]>[] = []
    const fetch = vi.fn<Fetch>(() => {
      const d = deferred<Booking[]>()
      calls.push(d)
      return d.promise
    })
    const { result } = renderHook(() => useAvailability(['a@x.io'], DATE), { wrapper: setup(fetch) })
    await act(() => vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS))
    expect(fetch).toHaveBeenCalledTimes(2)

    await act(async () => calls[1]!.resolve([booking('newer')]))
    await act(async () => calls[0]!.resolve([booking('older')]))
    expect(result.current.bookings.map((b) => b.id)).toEqual(['newer'])
  })

  it('keeps the last good data and reports an error when a refresh fails', async () => {
    vi.useFakeTimers()
    const fetch = vi
      .fn<Fetch>()
      .mockResolvedValueOnce([booking('b1')])
      .mockRejectedValueOnce(new Error('Network down'))
    const { result } = renderHook(() => useAvailability(['a@x.io'], DATE), { wrapper: setup(fetch) })
    await act(() => vi.advanceTimersByTimeAsync(0))
    await act(() => vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS))
    expect(result.current.bookings.map((b) => b.id)).toEqual(['b1'])
    expect(result.current.error).toBe('Network down')
  })

  it('does not fetch when nobody is selected', () => {
    const fetch = vi.fn<Fetch>()
    const { result } = renderHook(() => useAvailability([], DATE), { wrapper: setup(fetch) })
    expect(fetch).not.toHaveBeenCalled()
    expect(result.current.loading).toBe(false)
  })
})
