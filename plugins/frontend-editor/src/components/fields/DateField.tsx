'use client'

import React from 'react'
import type { BlockFieldSchema } from '../../types'

export interface DateFieldProps {
  field: BlockFieldSchema
  value: string | undefined
  onChange: (value: string) => void
}

export const DateField: React.FC<DateFieldProps> = ({ field, value, onChange }) => {
  // Format date for input (YYYY-MM-DD)
  const formatDateForInput = (dateStr: string | undefined): string => {
    if (!dateStr) return ''
    try {
      const date = new Date(dateStr)
      if (isNaN(date.getTime())) return ''
      return date.toISOString().split('T')[0]
    } catch {
      return ''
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
        type="date"
        id={`field-${field.name}`}
        value={formatDateForInput(value)}
        onChange={(e) => onChange(e.target.value)}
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
          colorScheme: 'dark',
        }}
      />
    </div>
  )
}
