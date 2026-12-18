'use client'

import React from 'react'
import type { BlockFieldSchema } from '../../types'

export interface NumberFieldProps {
  field: BlockFieldSchema
  value: number | string | undefined
  onChange: (value: number | undefined) => void
}

export const NumberField: React.FC<NumberFieldProps> = ({ field, value, onChange }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    if (val === '') {
      onChange(undefined)
    } else {
      const num = parseFloat(val)
      if (!isNaN(num)) {
        onChange(num)
      }
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={`field-${field.name}`}
        style={{ color: '#d1d5db', fontSize: '12px', fontWeight: 500 }}
      >
        {field.label}
        {field.required && <span style={{ color: '#f87171', marginLeft: '2px' }}>*</span>}
      </label>
      <input
        type="number"
        id={`field-${field.name}`}
        value={value ?? ''}
        onChange={handleChange}
        placeholder={`Enter ${field.label}`}
        style={{
          width: '100%',
          height: '32px',
          backgroundColor: '#374151',
          border: '1px solid #4b5563',
          borderRadius: '6px',
          color: '#ffffff',
          fontSize: '14px',
          padding: '0 10px',
          outline: 'none',
        }}
      />
    </div>
  )
}
