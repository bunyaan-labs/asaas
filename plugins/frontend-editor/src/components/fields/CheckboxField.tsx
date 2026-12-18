'use client'

import React from 'react'
import type { BlockFieldSchema } from '../../types'

export interface CheckboxFieldProps {
  field: BlockFieldSchema
  value: boolean | undefined
  onChange: (value: boolean) => void
}

export const CheckboxField: React.FC<CheckboxFieldProps> = ({ field, value, onChange }) => {
  const id = `field-${field.name}`

  return (
    <div className="flex items-center gap-2">
      <input
        type="checkbox"
        id={id}
        checked={value ?? false}
        onChange={(e) => onChange(e.target.checked)}
        style={{
          width: '16px',
          height: '16px',
          accentColor: '#3b82f6',
          cursor: 'pointer',
        }}
      />
      <label
        htmlFor={id}
        style={{
          color: '#d1d5db',
          fontSize: '12px',
          fontWeight: 500,
          cursor: 'pointer',
        }}
      >
        {field.label}
        {field.required && <span style={{ color: '#f87171', marginLeft: '2px' }}>*</span>}
      </label>
    </div>
  )
}
