'use client'

import React from 'react'
import { Checkbox, Label } from '@bunyaan/ui'
import type { BlockFieldSchema } from '../../types'

export interface CheckboxFieldProps {
  field: BlockFieldSchema
  value: boolean | undefined
  onChange: (value: boolean) => void
}

export const CheckboxField: React.FC<CheckboxFieldProps> = ({ field, value, onChange }) => {
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={`field-${field.name}`}
        checked={value ?? false}
        onCheckedChange={(checked) => onChange(checked === true)}
        className="border-gray-500 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
      />
      <Label htmlFor={`field-${field.name}`} className="text-xs text-gray-300 cursor-pointer">
        {field.label}
        {field.required && <span className="text-red-400 ml-0.5">*</span>}
      </Label>
    </div>
  )
}
