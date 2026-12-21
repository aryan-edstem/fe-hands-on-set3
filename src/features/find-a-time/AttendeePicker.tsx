import { useId, useMemo, useState } from 'react'
import type { Person } from '../../api/types.ts'

interface AttendeePickerProps {
  people: readonly Person[]
  selected: readonly string[]
  onChange: (emails: string[]) => void
  /** Quick-select presets, e.g. the 30-person load test. */
  presets?: readonly { label: string; emails: readonly string[] }[]
}

export function AttendeePicker({ people, selected, onChange, presets = [] }: AttendeePickerProps) {
  const searchId = useId()
  const [query, setQuery] = useState('')
  const selectedSet = useMemo(() => new Set(selected), [selected])
  const q = query.trim().toLowerCase()
  const visible = q
    ? people.filter((p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q))
    : people

  function toggle(email: string) {
    onChange(selectedSet.has(email) ? selected.filter((e) => e !== email) : [...selected, email])
  }

  return (
    <fieldset className="card picker">
      <legend className="picker__legend">
        Attendees <span className="picker__count">{selected.length} selected</span>
      </legend>
      <div className="field">
        <label className="field__label visually-hidden" htmlFor={searchId}>
          Search people
        </label>
        <input
          id={searchId}
          className="input"
          type="search"
          placeholder="Search by name or email"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="picker__actions">
        {presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => onChange([...preset.emails])}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={selected.length === 0}
          onClick={() => onChange([])}
        >
          Clear
        </button>
      </div>
      <ul className="picker__list">
        {visible.map((person) => (
          <li key={person.email}>
            <label className="picker__item">
              <input
                type="checkbox"
                checked={selectedSet.has(person.email)}
                onChange={() => toggle(person.email)}
              />
              <span className="picker__name">{person.name}</span>
              <span className="picker__email">{person.email}</span>
            </label>
          </li>
        ))}
        {visible.length === 0 && <li className="picker__empty">No one matches “{query}”.</li>}
      </ul>
    </fieldset>
  )
}
