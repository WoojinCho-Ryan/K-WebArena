'use client'

import type { ChangeEvent } from 'react'

export type Option = { value: string; label: string }

export function RadioGroup({
  name,
  options,
  value,
  onChange,
  testId,
}: {
  name: string
  options: Option[]
  value: string
  onChange: (v: string) => void
  testId?: string
}) {
  return (
    <div className="gov-radio-group" data-testid={testId}>
      {options.map((opt) => (
        <label key={opt.value} className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
            data-testid={`${testId ?? name}-${opt.value}`}
            className="accent-gov"
          />
          <span>{opt.label}</span>
        </label>
      ))}
    </div>
  )
}

export function CheckboxItem({
  name,
  label,
  checked,
  onChange,
  testId,
}: {
  name: string
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  testId?: string
}) {
  return (
    <label className="inline-flex items-center gap-1.5 cursor-pointer">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        data-testid={testId ?? `chk-${name}`}
        className="accent-gov"
      />
      <span>{label}</span>
    </label>
  )
}
