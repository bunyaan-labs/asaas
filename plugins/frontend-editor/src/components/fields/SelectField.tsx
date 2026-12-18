'use client'

import React from 'react'
import type { BlockFieldSchema } from '../../types'

export interface SelectFieldProps {
  field: BlockFieldSchema
  value: string | undefined
  onChange: (value: string) => void
}

export const SelectField: React.FC<SelectFieldProps> = ({ field, value, onChange }) => {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={`field-${field.name}`}
        style={{ color: '#d1d5db', fontSize: '12px', fontWeight: 500 }}
      >
        {field.label}
        {field.required && <span style={{ color: '#f87171', marginLeft: '2px' }}>*</span>}
      </label>
      <select
        id={`field-${field.name}`}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: '100%',
          height: '32px',
          backgroundColor: '#374151',
          border: '1px solid #4b5563',
          borderRadius: '6px',
          color: '#ffffff',
          fontSize: '14px',
          padding: '0 8px',
          outline: 'none',
          cursor: 'pointer',
        }}
      >
        <option value="" style={{ color: '#9ca3af' }}>
          Select {field.label}...
        </option>
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}
