import type { ReactNode } from 'react'

export function GovFormTable({
  children,
  testId,
}: {
  children: ReactNode
  testId?: string
}) {
  return (
    <div className="gov-form-table" data-testid={testId}>
      {children}
    </div>
  )
}

export function GovFormRow({
  label,
  required,
  children,
  testId,
}: {
  label: string
  required?: boolean
  children: ReactNode
  testId?: string
}) {
  return (
    <div className="row" data-testid={testId}>
      <div className={`label ${required ? 'gov-required' : ''}`}>{label}</div>
      <div className="value">{children}</div>
    </div>
  )
}
