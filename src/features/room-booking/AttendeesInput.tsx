import { useId, useState } from 'react'
import { attendeeError, isValidEmail } from './validation.ts'

interface AttendeesInputProps {
  value: string[]
  onChange: (next: string[]) => void
  /** Error from whole-form validation, shown when there is no local error. */
  error?: string
  disabled?: boolean
}

export function AttendeesInput({ value, onChange, error, disabled }: AttendeesInputProps) {
  const inputId = useId()
  const errorId = useId()
  const hintId = useId()
  const [text, setText] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const shownError = localError ?? error

  function add() {
    const problem = attendeeError(text, value)
    if (problem) {
      setLocalError(problem)
      return
    }
    onChange([...value, text.trim()])
    setText('')
    setLocalError(null)
  }

  return (
    <div className="field">
      <label className="field__label" htmlFor={inputId}>
        Attendees
      </label>
      <div className="attendees__entry">
        <input
          id={inputId}
          className="input"
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder="name@company.com"
          value={text}
          disabled={disabled}
          aria-invalid={shownError ? true : undefined}
          aria-describedby={shownError ? errorId : hintId}
          onChange={(e) => {
            setText(e.target.value)
            setLocalError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
        />
        <button type="button" className="btn btn--secondary" onClick={add} disabled={disabled}>
          Add
        </button>
      </div>
      {shownError ? (
        <p id={errorId} className="field__error">
          {shownError}
        </p>
      ) : (
        <p id={hintId} className="field__hint">
          Press Enter or Add. {value.length} invited.
        </p>
      )}
      {value.length > 0 && (
        <ul className="chips" aria-label="Invited attendees">
          {value.map((email) => (
            <li key={email} className={`chip${isValidEmail(email) ? '' : ' chip--invalid'}`}>
              {email}
              <button
                type="button"
                className="chip__remove"
                aria-label={`Remove ${email}`}
                disabled={disabled}
                onClick={() => onChange(value.filter((a) => a !== email))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
