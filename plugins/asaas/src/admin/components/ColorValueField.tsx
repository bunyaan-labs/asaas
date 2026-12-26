'use client'

import React, { useCallback, useId } from 'react'
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  RenderCustomComponent,
  useField,
  useTranslation,
  withCondition,
} from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'

const HEX_COLOR_RE = /^#?([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/

function resolveLocalizedString(val: unknown, lang: 'en' | 'ar'): string | undefined {
  if (typeof val === 'string') return val
  if (val && typeof val === 'object') {
    const record = val as Record<string, unknown>
    const picked =
      record[lang] ?? record.en ?? Object.values(record).find((entry) => typeof entry === 'string')
    return typeof picked === 'string' ? picked : undefined
  }
  return undefined
}

/**
 * Normalizes a `#RGB`, `RGB`, `#RRGGBB`, or `RRGGBB` string into a lowercase
 * 7-character `#rrggbb` value suitable for `<input type="color">`.
 * Returns `null` when the string is empty or not a valid hex color.
 */
export function expandHexForColorInput(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  const match = trimmed.match(HEX_COLOR_RE)
  if (!match) return null
  const digits = match[1].toLowerCase()
  if (digits.length === 3) {
    return `#${digits[0]}${digits[0]}${digits[1]}${digits[1]}${digits[2]}${digits[2]}`
  }
  return `#${digits}`
}

/**
 * Custom Payload CMS v3 admin field component for hex color values.
 *
 * Renders the standard Payload `<FieldLabel>`, `<FieldError>`, and `<FieldDescription>`
 * around a synced native color picker swatch, monospace hex input, optional preview
 * swatch, and clear button.
 */
const ColorValueFieldComponent: TextFieldClientComponent = ({
  field,
  path: pathFromProps,
  readOnly,
  validate,
}) => {
  const {
    admin: {
      className,
      description,
      placeholder,
      readOnly: adminReadOnly,
      style,
      width,
    } = {},
    label,
    localized,
    required,
  } = (field || {}) as any

  const fallbackId = useId()
  const translation = useTranslation?.()
  const uiLang: 'en' | 'ar' = translation?.i18n?.language?.startsWith('ar') ? 'ar' : 'en'
  const isArabic = uiLang === 'ar'

  const memoizedValidate = useCallback(
    (val: unknown, options: any) => {
      if (typeof validate === 'function') {
        return validate(val as string | null | undefined, {
          ...options,
          required,
        })
      }
      return true
    },
    [validate, required],
  )

  const {
    customComponents: { AfterInput, BeforeInput, Description, Error: ErrorComponent, Label } = {},
    disabled,
    path,
    setValue,
    showError,
    value = '',
  } = useField<string>({
    potentiallyStalePath: pathFromProps,
    validate: memoizedValidate,
  })

  const resolvedPath = path || pathFromProps || ''
  const isReadOnly = Boolean(readOnly || adminReadOnly || disabled)
  const inputId = resolvedPath ? `field-${resolvedPath.replace(/\./g, '__')}` : fallbackId

  const hex = typeof value === 'string' ? value : ''
  const hasValue = hex.trim().length > 0
  const expandedValue = expandHexForColorInput(hex)
  const isValidHex = expandedValue !== null

  const placeholderStr = resolveLocalizedString(placeholder, uiLang) || ''
  const expandedPlaceholder = expandHexForColorInput(placeholderStr)
  const pickerValue = expandedValue ?? expandedPlaceholder ?? '#000000'
  const isUnset = !hasValue

  const resolvedLabelText = resolveLocalizedString(label, uiLang)
  const ariaLabelHex = resolvedLabelText
    ? `${resolvedLabelText} hex value`
    : isArabic
      ? 'قيمة اللون الست عشرية'
      : 'Color hex value'

  const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value)
  }

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value)
  }

  const handleTextBlur = () => {
    if (!hasValue) return
    const trimmed = hex.trim()
    if (/^([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(trimmed)) {
      setValue(`#${trimmed}`)
    }
  }

  const handleClear = () => {
    setValue('')
  }

  const mergedStyle: React.CSSProperties | undefined =
    style || width ? { ...(style || {}), ...(width ? { width } : {}) } : undefined

  return (
    <div
      className={[
        'field-type',
        'text',
        'asaas-color-value-field',
        className,
        showError && 'error',
        isReadOnly && 'read-only',
      ]
        .filter(Boolean)
        .join(' ')}
      style={mergedStyle}
    >
      <RenderCustomComponent
        CustomComponent={Label}
        Fallback={
          <FieldLabel label={label} localized={localized} path={resolvedPath} required={required} />
        }
      />

      <div className="field-type__wrap">
        <RenderCustomComponent
          CustomComponent={ErrorComponent}
          Fallback={<FieldError path={resolvedPath} showError={showError} />}
        />

        {BeforeInput}

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.375rem',
          }}
        >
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
              disabled={isReadOnly}
              aria-label={
                resolvedLabelText
                  ? isArabic
                    ? `اختيار لون ${resolvedLabelText}`
                    : `Open color picker for ${resolvedLabelText}`
                  : isArabic
                    ? 'افتح منتقي الألوان'
                    : 'Open color picker'
              }
              title={
                isUnset
                  ? isArabic
                    ? 'تلقائي — انقر لاختيار لون مخصص'
                    : 'Auto — click to pick a custom color'
                  : isArabic
                    ? 'انقر لاختيار لون'
                    : 'Click to pick a color'
              }
              style={{
                width: '2.25rem',
                height: '2.25rem',
                padding: '2px',
                border: isUnset
                  ? '1px dashed var(--theme-elevation-400, rgba(100,116,139,0.55))'
                  : '1px solid var(--theme-border-color, rgba(0,0,0,0.18))',
                borderRadius: '6px',
                background: 'var(--theme-input-bg, #fff)',
                cursor: isReadOnly ? 'default' : 'pointer',
                flexShrink: 0,
                opacity: isUnset ? 0.72 : 1,
              }}
            />

            {/* Hex text input */}
            <input
              id={inputId}
              name={resolvedPath}
              type="text"
              value={hex}
              onChange={handleTextChange}
              onBlur={handleTextBlur}
              disabled={disabled}
              readOnly={isReadOnly}
              placeholder={placeholderStr || '#000000'}
              maxLength={7}
              autoComplete="off"
              spellCheck={false}
              aria-label={ariaLabelHex}
              style={{
                flex: 1,
                padding: '0.4375rem 0.625rem',
                border: `1px solid ${
                  isValidHex || isUnset
                    ? 'var(--theme-border-color, rgba(0,0,0,0.15))'
                    : 'var(--theme-error-500, #ef4444)'
                }`,
                borderRadius: '4px',
                background: 'var(--theme-input-bg, #fff)',
                color: 'var(--theme-text, #000)',
                fontSize: '0.875rem',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                minWidth: 0,
              }}
            />

            {/* Live preview swatch when a valid color is set, or subtle Auto badge when empty */}
            {isValidHex ? (
              <div
                aria-hidden="true"
                title={expandedValue}
                style={{
                  width: '2.25rem',
                  height: '2.25rem',
                  borderRadius: '6px',
                  background: expandedValue,
                  border: '1px solid var(--theme-border-color, rgba(0,0,0,0.18))',
                  flexShrink: 0,
                }}
              />
            ) : (
              isUnset && (
                <span
                  aria-hidden="true"
                  title={
                    isArabic
                      ? 'اتركه فارغاً لاستخدام اللون التلقائي'
                      : 'Leave empty to use automatic color'
                  }
                  style={{
                    padding: '0.2rem 0.5rem',
                    borderRadius: '9999px',
                    border: '1px dashed var(--theme-elevation-300, #cbd5e1)',
                    fontSize: '0.6875rem',
                    fontWeight: 500,
                    color: 'var(--theme-elevation-500, #64748b)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {isArabic ? 'تلقائي' : 'Auto'}
                </span>
              )
            )}

            {/* Clear button — only shown when a value is set */}
            {hasValue && !isReadOnly && (
              <button
                type="button"
                onClick={handleClear}
                aria-label={isArabic ? 'مسح اللون' : 'Clear color value'}
                title={isArabic ? 'مسح' : 'Clear'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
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

          {/* Inline validation hint */}
          {hasValue && !isValidHex && (
            <p
              style={{
                margin: 0,
                fontSize: '0.75rem',
                color: 'var(--theme-error-500, #ef4444)',
              }}
            >
              {isArabic
                ? 'أدخل رمز لون صحيح مثل #FF5733 أو #F53'
                : 'Enter a valid hex code, e.g. #FF5733 or #F53'}
            </p>
          )}
        </div>

        {AfterInput}

        <RenderCustomComponent
          CustomComponent={Description}
          Fallback={<FieldDescription description={description} path={resolvedPath} />}
        />
      </div>
    </div>
  )
}

export const ColorValueField = withCondition(ColorValueFieldComponent)
export default ColorValueField
