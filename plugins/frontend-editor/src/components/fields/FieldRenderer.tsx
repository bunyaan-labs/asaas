'use client'

import React, { useState } from 'react'
import type { BlockFieldSchema } from '../../types'
import { SelectField } from './SelectField'
import { CheckboxField } from './CheckboxField'
import { NumberField } from './NumberField'
import { DateField } from './DateField'
import { RadioField } from './RadioField'
import { TextField } from './TextField'

export interface FieldRendererProps {
  field: BlockFieldSchema
  value: unknown
  onChange: (value: unknown) => void
  /** For nested fields, pass a function to get/set values by path */
  getValue?: (path: string) => unknown
  onChangeByPath?: (path: string, value: unknown) => void
  /** All current values in the form (for condition evaluation) */
  allValues?: Record<string, unknown>
}

/**
 * Evaluates if a field's condition is met based on current values.
 * Returns true if the field should be visible.
 */
function evaluateCondition(
  condition: BlockFieldSchema['condition'],
  allValues: Record<string, unknown>,
  fieldPath: string,
): boolean {
  if (!condition) return true

  // Get the sibling field path - condition.field is relative to the current field's parent
  const pathParts = fieldPath.split('.')
  const parentPath = pathParts.slice(0, -1).join('.')
  const siblingFieldPath = parentPath ? `${parentPath}.${condition.field}` : condition.field

  const siblingValue = allValues[siblingFieldPath]

  // Handle special __NOT_FALSE__ value (means show when value is not explicitly false)
  if (Array.isArray(condition.equals) && condition.equals.includes('__NOT_FALSE__')) {
    return siblingValue !== false
  }

  // Check if value matches any of the allowed values
  if (Array.isArray(condition.equals)) {
    return condition.equals.includes(siblingValue)
  }

  return siblingValue === condition.equals
}

/** Renders a collapsible group of fields */
const GroupField: React.FC<{
  field: BlockFieldSchema
  getValue: (path: string) => unknown
  onChangeByPath: (path: string, value: unknown) => void
  allValues: Record<string, unknown>
}> = ({ field, getValue, onChangeByPath, allValues }) => {
  const [isExpanded, setIsExpanded] = useState(true)

  if (!field.fields || field.fields.length === 0) return null

  // Filter visible fields based on conditions
  const visibleFields = field.fields.filter((f) =>
    evaluateCondition(f.condition, allValues, f.name),
  )

  // Don't render group if no visible fields
  if (visibleFields.length === 0) return null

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
          {visibleFields.map((nestedField) => (
            <FieldRenderer
              key={nestedField.name}
              field={nestedField}
              value={getValue(nestedField.name)}
              onChange={(value) => onChangeByPath(nestedField.name, value)}
              getValue={getValue}
              onChangeByPath={onChangeByPath}
              allValues={allValues}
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
  allValues = {},
}) => {
  // Check condition - if not met, don't render
  if (!evaluateCondition(field.condition, allValues, field.name)) {
    return null
  }

  // For group fields, we need getValue and onChangeByPath
  if (field.type === 'group') {
    if (!getValue || !onChangeByPath) {
      console.warn('GroupField requires getValue and onChangeByPath props')
      return null
    }
    return (
      <GroupField
        field={field}
        getValue={getValue}
        onChangeByPath={onChangeByPath}
        allValues={allValues}
      />
    )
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
    case 'text':
      return <TextField field={field} value={value as string | undefined} onChange={onChange} />
    default:
      return null
  }
}
