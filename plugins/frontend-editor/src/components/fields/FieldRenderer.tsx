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
  /** Whether this is a top-level field (not nested inside another group) */
  isTopLevel?: boolean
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
  /** Top-level groups start collapsed, nested groups start expanded */
  isTopLevel?: boolean
}> = ({ field, getValue, onChangeByPath, allValues, isTopLevel = false }) => {
  // Top-level groups start collapsed, nested groups start expanded
  const [isExpanded, setIsExpanded] = useState(!isTopLevel)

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
        border: '1px solid rgba(99, 102, 241, 0.4)',
        borderRadius: '8px',
        overflow: 'hidden',
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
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
          padding: '10px 12px',
          backgroundColor: 'rgba(99, 102, 241, 0.15)',
          border: 'none',
          cursor: 'pointer',
          color: '#c7d2fe',
          fontSize: '12px',
          fontWeight: 600,
          letterSpacing: '0.025em',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <svg
            style={{ width: '12px', height: '12px', opacity: 0.8 }}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 6h16M4 12h16M4 18h7"
            />
          </svg>
          {field.label}
        </span>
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
            backgroundColor: 'rgba(15, 23, 42, 0.4)',
            borderTop: '1px solid rgba(99, 102, 241, 0.2)',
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
              isTopLevel={false}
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
  isTopLevel = false,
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
        isTopLevel={isTopLevel}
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
