'use client'

import React, { useState } from 'react'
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
  /** For nested fields, pass a function to get/set values by path */
  getValue?: (path: string) => unknown
  onChangeByPath?: (path: string, value: unknown) => void
}

/** Renders a collapsible group of fields */
const GroupField: React.FC<{
  field: BlockFieldSchema
  getValue: (path: string) => unknown
  onChangeByPath: (path: string, value: unknown) => void
}> = ({ field, getValue, onChangeByPath }) => {
  const [isExpanded, setIsExpanded] = useState(true)

  if (!field.fields || field.fields.length === 0) return null

  return (
    <div
      style={{
        border: '1px solid rgba(255, 255, 255, 0.15)',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      {/* Group Header */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px',
          backgroundColor: 'rgba(255, 255, 255, 0.05)',
          border: 'none',
          cursor: 'pointer',
          color: '#e5e7eb',
          fontSize: '12px',
          fontWeight: 600,
        }}
      >
        <span>{field.label}</span>
        <svg
          style={{
            width: '14px',
            height: '14px',
            transition: 'transform 0.2s',
            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Group Content */}
      {isExpanded && (
        <div
          style={{
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          {field.fields.map((nestedField) => (
            <FieldRenderer
              key={nestedField.name}
              field={nestedField}
              value={getValue(nestedField.name)}
              onChange={(value) => onChangeByPath(nestedField.name, value)}
              getValue={getValue}
              onChangeByPath={onChangeByPath}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export const FieldRenderer: React.FC<FieldRendererProps> = ({
  field,
  value,
  onChange,
  getValue,
  onChangeByPath,
}) => {
  // For group fields, we need getValue and onChangeByPath
  if (field.type === 'group') {
    if (!getValue || !onChangeByPath) {
      console.warn('GroupField requires getValue and onChangeByPath props')
      return null
    }
    return <GroupField field={field} getValue={getValue} onChangeByPath={onChangeByPath} />
  }

  switch (field.type) {
    case 'select':
      return <SelectField field={field} value={value as string | undefined} onChange={onChange} />
    case 'checkbox':
      return (
        <CheckboxField field={field} value={value as boolean | undefined} onChange={onChange} />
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
      return <DateField field={field} value={value as string | undefined} onChange={onChange} />
    case 'radio':
      return <RadioField field={field} value={value as string | undefined} onChange={onChange} />
    default:
      return null
  }
}
