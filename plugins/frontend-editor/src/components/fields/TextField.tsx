'use client'

import React from 'react'
import type { BlockFieldSchema } from '../../types'

export interface TextFieldProps {
  field: BlockFieldSchema
  value: string | undefined
  onChange: (value: string) => void
}

export const TextField: React.FC<TextFieldProps> = ({ field, value, onChange }) => {
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={field.name}
        style={{ fontSize: '12px', fontWeight: 500, color: '#d1d5db' }}
      >
        {field.label}
        {field.required && <span style={{ color: '#f87171', marginLeft: '2px' }}>*</span>}
      </label>
      <input
        id={field.name}
        type="text"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.label}
        style={{
          width: '100%',
          padding: '8px 10px',
          fontSize: '13px',
          color: '#ffffff',
          backgroundColor: 'rgba(255, 255, 255, 0.08)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          borderRadius: '6px',
          outline: 'none',
          transition: 'border-color 0.15s, box-shadow 0.15s',
        }}
        onFocus={(e) => {
          e.target.style.borderColor = 'rgba(59, 130, 246, 0.6)'
          e.target.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.2)'
        }}
        onBlur={(e) => {
          e.target.style.borderColor = 'rgba(255, 255, 255, 0.2)'
          e.target.style.boxShadow = 'none'
        }}
      />
    </div>
  )
}
