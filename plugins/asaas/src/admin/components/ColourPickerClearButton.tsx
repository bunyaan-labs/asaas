'use client'

import React, { useCallback } from 'react'
import { useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'

/**
 * Renders a "Clear" button below the colour picker so the user can easily
 * reset the field back to an empty / null value.
 *
 * Wire it into a field via:
 *   admin.components.afterInput: ['@/components/admin/ColourPickerClearButton#ColourPickerClearButton']
 */
export const ColourPickerClearButton: TextFieldClientComponent = ({ path, readOnly }) => {
  const { value, setValue } = useField<string>({ path })

  const doc = typeof document !== 'undefined' ? document : null
  const win = typeof window !== 'undefined' ? window : null

  const lang =
    !win || !doc
      ? null
      : win.localStorage?.getItem('language') ||
        decodeURIComponent(doc.cookie?.match(/(?:^|;\s*)language=([^;]+)/)?.[1] || '') ||
        doc.documentElement?.lang ||
        (typeof navigator !== 'undefined' ? navigator.language : null)

  const normalizedLang = typeof lang === 'string' ? lang.toLowerCase() : ''
  const isArabic =
    normalizedLang === 'ar' ||
    normalizedLang.startsWith('ar-') ||
    Boolean(doc?.documentElement?.lang?.toLowerCase().startsWith('ar')) ||
    doc?.documentElement?.dir === 'rtl'

  const handleClear = useCallback(() => {
    setValue('')
  }, [setValue])

  // Nothing to clear, or field is read-only → render nothing
  if (!value || readOnly) return null

  return (
    <button
      type="button"
      onClick={handleClear}
      aria-label={isArabic ? 'مسح اللون' : 'Clear colour'}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.3rem',
        marginTop: '0.5rem',
        padding: '0.25rem 0.625rem',
        fontSize: '0.75rem',
        fontWeight: 500,
        color: 'var(--theme-error-500, #ef4444)',
        background: 'transparent',
        border: '1px solid var(--theme-error-500, #ef4444)',
        borderRadius: '4px',
        cursor: 'pointer',
        transition: 'background 0.15s ease, color 0.15s ease',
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
      ✕ {isArabic ? 'مسح اللون' : 'Clear colour'}
    </button>
  )
}

export default ColourPickerClearButton
