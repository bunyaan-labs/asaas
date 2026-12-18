'use client'

import React from 'react'
import { Input, Label } from '@bunyaan/ui'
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
      <Label className="text-xs text-gray-300">
        {field.label}
        {field.required && <span className="text-red-400 ml-0.5">*</span>}
      </Label>
      <Input
        type="date"
        value={formatDateForInput(value)}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 bg-gray-700 border-gray-600 text-white text-sm [color-scheme:dark]"
      />
    </div>
  )
}
