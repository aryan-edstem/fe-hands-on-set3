import type { ReactNode } from 'react'

interface AlertProps {
  tone: 'error' | 'success' | 'info'
  children: ReactNode
  onDismiss?: () => void
}

export function Alert({ tone, children, onDismiss }: AlertProps) {
  return (
    <div className={`alert alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div>{children}</div>
      {onDismiss && (
        <button type="button" className="alert__dismiss" aria-label="Dismiss" onClick={onDismiss}>
          ×
        </button>
      )}
    </div>
  )
}
