'use client'

import React from 'react'
import type { BlockFieldSchema } from '../../types'

export interface RadioFieldProps {
  field: BlockFieldSchema
  value: string | undefined
  onChange: (value: string) => void
}

export const RadioField: React.FC<RadioFieldProps> = ({ field, value, onChange }) => {
  return (
    <div className="flex flex-col gap-1.5">
      <label style={{ color: '#d1d5db', fontSize: '12px', fontWeight: 500 }}>
        {field.label}
        {field.required && <span style={{ color: '#f87171', marginLeft: '2px' }}>*</span>}
      </label>
      <div className="flex flex-col gap-2">
        {field.options?.map((option) => (
          <div key={option.value} className="flex items-center gap-2">
            <input
              type="radio"
              id={`${field.name}-${option.value}`}
              name={field.name}
              value={option.value}
              checked={value === option.value}
              onChange={(e) => onChange(e.target.value)}
              style={{
                width: '16px',
                height: '16px',
                accentColor: '#3b82f6',
                cursor: 'pointer',
              }}
            />
            <label
              htmlFor={`${field.name}-${option.value}`}
              style={{
                color: '#d1d5db',
                fontSize: '12px',
                fontWeight: 400,
                cursor: 'pointer',
              }}
            >
              {option.label}
            </label>
          </div>
        ))}
      </div>
    </div>
  )
}
