'use client'

import React from 'react'
import { Input, Label } from '@bunyaan/ui'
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
      <Label className="text-xs text-gray-300">
        {field.label}
        {field.required && <span className="text-red-400 ml-0.5">*</span>}
      </Label>
      <Input
        type="number"
        value={value ?? ''}
        onChange={handleChange}
        className="h-8 bg-gray-700 border-gray-600 text-white text-sm placeholder:text-gray-500"
        placeholder={`Enter ${field.label}`}
      />
    </div>
  )
}
