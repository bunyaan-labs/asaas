'use client'

import React from 'react'
import { useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'

/**
 * Custom admin field component for variant option color values.
 *
 * Renders a native browser color picker synced with a hex text input so
 * admins can either click the color swatch to open the picker OR type a
 * hex value directly. A live preview swatch confirms the chosen color.
 *
 * Registered via:
 *   admin.components.Field: '@/admin/components/ColorValueField'
 */
export const ColorValueField: TextFieldClientComponent = ({ path, readOnly, field }) => {
  const { value = '', setValue } = useField<string>({ path })

  const hex = typeof value === 'string' ? value : ''
  const isValidHex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(hex)
  // Fallback to black so the native color input always has a valid value
  const pickerValue = isValidHex ? hex : '#000000'

  const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value)
  }

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value)
  }

  const handleClear = () => {
    setValue('')
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
      }}
    >
      {/* Label is rendered by Payload above — this is the input area */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        {/* Native color picker swatch — clicking opens the browser picker */}
        <input
          type="color"
          value={pickerValue}
          onChange={handlePickerChange}
          disabled={readOnly}
          aria-label="Open color picker"
          title="Click to pick a color"
          style={{
            width: '2.25rem',
            height: '2.25rem',
            padding: '1px',
            border: '1px solid var(--theme-border-color, rgba(0,0,0,0.15))',
            borderRadius: '4px',
            background: 'var(--theme-input-bg, #fff)',
            cursor: readOnly ? 'default' : 'pointer',
            flexShrink: 0,
          }}
        />

        {/* Hex text input */}
        <input
          type="text"
          value={hex}
          onChange={handleTextChange}
          disabled={readOnly}
          placeholder="#FF5733"
          maxLength={7}
          aria-label={
            (field as any)?.label
              ? `${(field as any).label} hex value`
              : 'Color hex value'
          }
          style={{
            flex: 1,
            padding: '0.375rem 0.625rem',
            border: `1px solid ${isValidHex || !hex ? 'var(--theme-border-color, rgba(0,0,0,0.15))' : 'var(--theme-error-500, #ef4444)'}`,
            borderRadius: '4px',
            background: 'var(--theme-input-bg, #fff)',
            color: 'var(--theme-text, #000)',
            fontSize: '0.875rem',
            fontFamily: 'monospace',
            minWidth: 0,
          }}
        />

        {/* Live preview swatch */}
        {isValidHex && (
          <div
            aria-hidden="true"
            title={hex}
            style={{
              width: '2.25rem',
              height: '2.25rem',
              borderRadius: '4px',
              background: hex,
              border: '1px solid var(--theme-border-color, rgba(0,0,0,0.15))',
              flexShrink: 0,
            }}
          />
        )}

        {/* Clear button — only shown when a value is set */}
        {hex && !readOnly && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear color value"
            title="Clear"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '0.25rem 0.5rem',
              fontSize: '0.75rem',
              fontWeight: 500,
              color: 'var(--theme-error-500, #ef4444)',
              background: 'transparent',
              border: '1px solid var(--theme-error-500, #ef4444)',
              borderRadius: '4px',
              cursor: 'pointer',
              flexShrink: 0,
              lineHeight: 1.4,
            }}
            onMouseEnter={(e) => {
              const el = e.currentTarget as HTMLButtonElement
              el.style.background = 'var(--theme-error-500, #ef4444)'
              el.style.color = '#fff'
            }}
            onMouseLeave={(e) => {
              const el = e.currentTarget as HTMLButtonElement
              el.style.background = 'transparent'
              el.style.color = 'var(--theme-error-500, #ef4444)'
            }}
          >
            ✕
          </button>
        )}
      </div>

      {/* Validation hint */}
      {hex && !isValidHex && (
        <p
          style={{
            margin: 0,
            fontSize: '0.75rem',
            color: 'var(--theme-error-500, #ef4444)',
          }}
        >
          Enter a valid hex code, e.g. #FF5733
        </p>
      )}
    </div>
  )
}

export default ColorValueField
