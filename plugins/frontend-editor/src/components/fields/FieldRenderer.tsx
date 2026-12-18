'use client'

import React from 'react'
import type { BlockFieldSchema } from '../../types'
import { SelectField } from './SelectField'
import { CheckboxField } from './CheckboxField'
import { NumberField } from './NumberField'
import { DateField } from './DateField'
import { RadioField } from './RadioField'

export interface FieldRendererProps {
  field: BlockFieldSchema
  value: unknown
  onChange: (value: unknown) => void
}

export const FieldRenderer: React.FC<FieldRendererProps> = ({ field, value, onChange }) => {
  switch (field.type) {
    case 'select':
      return (
        <SelectField
          field={field}
          value={value as string | undefined}
          onChange={onChange}
        />
      )
    case 'checkbox':
      return (
        <CheckboxField
          field={field}
          value={value as boolean | undefined}
          onChange={onChange}
        />
      )
    case 'number':
      return (
        <NumberField
          field={field}
          value={value as number | string | undefined}
          onChange={onChange}
        />
      )
    case 'date':
      return (
        <DateField
          field={field}
          value={value as string | undefined}
          onChange={onChange}
        />
      )
    case 'radio':
      return (
        <RadioField
          field={field}
          value={value as string | undefined}
          onChange={onChange}
        />
      )
    default:
      return null
  }
}
