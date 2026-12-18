'use client'

import React from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Label,
} from '@bunyaan/ui'
import type { BlockFieldSchema } from '../../types'

export interface SelectFieldProps {
  field: BlockFieldSchema
  value: string | undefined
  onChange: (value: string) => void
}

export const SelectField: React.FC<SelectFieldProps> = ({ field, value, onChange }) => {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-gray-300">
        {field.label}
        {field.required && <span className="text-red-400 ml-0.5">*</span>}
      </Label>
      <Select value={value ?? ''} onValueChange={onChange}>
        <SelectTrigger className="w-full h-8 bg-gray-700 border-gray-600 text-white text-sm">
          <SelectValue placeholder={`Select ${field.label}`} />
        </SelectTrigger>
        <SelectContent className="bg-gray-700 border-gray-600">
          {field.options?.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              className="text-white text-sm hover:bg-gray-600 focus:bg-gray-600"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
