'use client'

import React from 'react'
import { RadioGroup, RadioGroupItem, Label } from '@bunyaan/ui'
import type { BlockFieldSchema } from '../../types'

export interface RadioFieldProps {
  field: BlockFieldSchema
  value: string | undefined
  onChange: (value: string) => void
}

export const RadioField: React.FC<RadioFieldProps> = ({ field, value, onChange }) => {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-gray-300">
        {field.label}
        {field.required && <span className="text-red-400 ml-0.5">*</span>}
      </Label>
      <RadioGroup value={value ?? ''} onValueChange={onChange} className="gap-2">
        {field.options?.map((option) => (
          <div key={option.value} className="flex items-center gap-2">
            <RadioGroupItem
              value={option.value}
              id={`${field.name}-${option.value}`}
              className="border-gray-500 text-blue-500 data-[state=checked]:border-blue-500"
            />
            <Label
              htmlFor={`${field.name}-${option.value}`}
              className="text-xs text-gray-300 cursor-pointer font-normal"
            >
              {option.label}
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  )
}
