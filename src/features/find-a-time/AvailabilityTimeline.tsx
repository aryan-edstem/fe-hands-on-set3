import { memo, useRef, useState, type KeyboardEvent } from 'react'
import type { Booking, Person } from '../../api/types.ts'
import type { Interval } from '../../lib/freeSlots.ts'
import { DAY_END, DAY_START, toMinutes, toTimeString } from '../../lib/time.ts'
import { slotLabel } from './planner.ts'

const DAY_LENGTH = DAY_END - DAY_START
/** Narrower slots only get their accessible label; visible text would be clipped. */
const MIN_LABELLED_SLOT = 75
const HOURS = Array.from({ length: DAY_LENGTH / 60 + 1 }, (_, i) => DAY_START + i * 60)

const left = (minutes: number) => `${((minutes - DAY_START) / DAY_LENGTH) * 100}%`
const width = (start: number, end: number) => `${((end - start) / DAY_LENGTH) * 100}%`

interface AttendeeRowProps {
  person: Person
  bookings: readonly Booking[]
}

/** Memoised so changing the meeting length only re-renders the free-slot row, not 30 busy rows. */
const AttendeeRow = memo(function AttendeeRow({ person, bookings }: AttendeeRowProps) {
  return (
    <div className="tl-row">
      <div className="tl-row__label" title={person.email}>
        <span className="tl-row__name">{person.name}</span>
        <span className="tl-row__meta">
          {bookings.length === 0 ? 'Free all day' : `${bookings.length} busy`}
        </span>
      </div>
      <ul className="tl-row__track" aria-label={`${person.name} busy times`}>
        {bookings.map((b) => {
          const start = Math.max(toMinutes(b.start), DAY_START)
          const end = Math.min(toMinutes(b.end), DAY_END)
          return (
            <li
              key={b.id}
              className="tl-busy"
              style={{ left: left(start), width: width(start, end) }}
              title={`${b.title} ${b.start}–${b.end}`}
            >
              <span className="visually-hidden">
                Busy {b.start} to {b.end}: {b.title}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
})

interface AvailabilityTimelineProps {
  people: readonly Person[]
  busy: ReadonlyMap<string, Booking[]>
  freeSlots: readonly Interval[]
  durationLabel: string
  onBook: (slot: Interval) => void
}

export function AvailabilityTimeline({ people, busy, freeSlots, durationLabel, onBook }: AvailabilityTimelineProps) {
  const [active, setActive] = useState(0)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const activeIndex = Math.min(active, Math.max(freeSlots.length - 1, 0))

  function focusSlot(index: number) {
    const next = (index + freeSlots.length) % freeSlots.length
    setActive(next)
    buttons.current[next]?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (freeSlots.length === 0) return
    const moves: Record<string, () => number> = {
      ArrowRight: () => activeIndex + 1,
      ArrowDown: () => activeIndex + 1,
      ArrowLeft: () => activeIndex - 1,
      ArrowUp: () => activeIndex - 1,
      Home: () => 0,
      End: () => freeSlots.length - 1,
    }
    const move = moves[event.key]
    if (move) {
      event.preventDefault()
      focusSlot(move())
    }
  }

  return (
    <div className="timeline">
      <div className="tl-row tl-row--axis" aria-hidden="true">
        <div className="tl-row__label" />
        <div className="tl-row__track tl-axis">
          {HOURS.map((h) => (
            <span key={h} className="tl-axis__tick" style={{ left: left(h) }}>
              {toTimeString(h)}
            </span>
          ))}
        </div>
      </div>

      <div className="tl-row tl-row--free">
        <div className="tl-row__label">
          <span className="tl-row__name">Everyone free</span>
          <span className="tl-row__meta">
            {freeSlots.length} slot{freeSlots.length === 1 ? '' : 's'} ≥ {durationLabel}
          </span>
        </div>
        <div
          className="tl-row__track tl-free"
          role="toolbar"
          aria-label={`Common free slots of at least ${durationLabel}. Use the arrow keys to move and Enter to book.`}
          aria-orientation="horizontal"
          tabIndex={-1}
          onKeyDown={onKeyDown}
        >
          {freeSlots.length === 0 && <span className="tl-free__none">No common free time this long.</span>}
          {freeSlots.map((slot, i) => (
            <button
              key={`${slot.start}-${slot.end}`}
              ref={(el) => {
                buttons.current[i] = el
              }}
              type="button"
              className="tl-slot"
              style={{ left: left(slot.start), width: width(slot.start, slot.end) }}
              tabIndex={i === activeIndex ? 0 : -1}
              aria-label={slotLabel(slot)}
              onFocus={() => setActive(i)}
              onClick={() => onBook(slot)}
            >
              {slot.end - slot.start >= MIN_LABELLED_SLOT && (
                <span className="tl-slot__text" aria-hidden="true">
                  {toTimeString(slot.start)}–{toTimeString(slot.end)}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="tl-rows">
        {people.map((person) => (
          <AttendeeRow key={person.email} person={person} bookings={busy.get(person.email) ?? EMPTY} />
        ))}
      </div>
    </div>
  )
}

const EMPTY: Booking[] = []
