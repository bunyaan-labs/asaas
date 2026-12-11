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
import type { CheckboxFieldClientComponent } from 'payload'

/**
 * Custom Payload CMS v3 admin toggle switch displayed at the top of the Product
 * edit screen so admins can quickly enable or disable selling a product without
 * deleting or unpublishing it.
 */
const SellThisProductToggleFieldComponent: CheckboxFieldClientComponent = (props) => {
  const { field, path: pathFromProps, readOnly, validate } = props

  const {
    admin: { className, description, readOnly: adminReadOnly, style, width } = {},
    label,
    localized,
    required,
  } = (field || {}) as any

  const fallbackId = useId()
  const translation = useTranslation?.()
  const isAr = Boolean(translation?.i18n?.language?.startsWith('ar'))

  const memoizedValidate = useCallback(
    (val: unknown, options: any) => {
      if (typeof validate === 'function') {
        return validate(val as boolean | null | undefined, {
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
    value,
  } = useField<boolean>({
    potentiallyStalePath: pathFromProps,
    validate: memoizedValidate,
  })

  const resolvedPath = path || pathFromProps || 'sellThisProduct'
  const isReadOnly = Boolean(readOnly || adminReadOnly || disabled)
  const inputId = resolvedPath ? `field-${resolvedPath.replace(/\./g, '__')}` : fallbackId

  // Treat omitted / null legacy values as enabled (defaultValue: true)
  const isEnabled = value !== false

  const handleToggle = useCallback(() => {
    if (isReadOnly) return
    setValue(!isEnabled)
  }, [isEnabled, isReadOnly, setValue])

  const mergedStyle: React.CSSProperties = {
    margin: '0 0 16px 0',
    padding: '16px 20px',
    borderRadius: '10px',
    border: isEnabled ? '1px solid rgba(22, 163, 74, 0.35)' : '1px solid rgba(220, 38, 38, 0.35)',
    backgroundColor: isEnabled ? 'var(--theme-elevation-50, #f8fafc)' : 'rgba(220, 38, 38, 0.04)',
    transition: 'border-color 0.2s ease, background-color 0.2s ease',
    ...(style || {}),
    ...(width ? { width } : {}),
  }

  const stateLabel = isEnabled
    ? isAr
      ? 'البيع مفعّل'
      : 'Active for Sale'
    : isAr
      ? 'متوقف عن البيع (404)'
      : 'Not for Sale (Hidden / 404)'

  const switchActionText = isEnabled ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'معطّل' : 'OFF'

  return (
    <div
      className={[
        'field-type',
        'checkbox',
        'asaas-sell-product-toggle-field',
        className,
        showError && 'error',
        isReadOnly && 'read-only',
      ]
        .filter(Boolean)
        .join(' ')}
      style={mergedStyle}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {BeforeInput}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
              marginBottom: '4px',
            }}
          >
            <RenderCustomComponent
              CustomComponent={Label}
              Fallback={
                <FieldLabel
                  htmlFor={inputId}
                  label={label}
                  localized={localized}
                  path={resolvedPath}
                  required={required}
                />
              }
            />
            <span
              data-testid="sell-product-status-badge"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '2px 10px',
                borderRadius: '9999px',
                fontSize: '12px',
                fontWeight: 600,
                backgroundColor: isEnabled ? 'rgba(22, 163, 74, 0.14)' : 'rgba(220, 38, 38, 0.12)',
                color: isEnabled ? '#15803d' : '#b91c1c',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '9999px',
                  backgroundColor: isEnabled ? '#16a34a' : '#dc2626',
                }}
              />
              {stateLabel}
            </span>
          </div>

          <RenderCustomComponent
            CustomComponent={Description}
            Fallback={<FieldDescription description={description} path={resolvedPath} />}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '0.04em',
              color: isEnabled ? '#15803d' : 'var(--theme-elevation-500, #64748b)',
            }}
          >
            {switchActionText}
          </span>

          <button
            id={inputId}
            type="button"
            role="switch"
            aria-checked={isEnabled}
            aria-label={isAr ? 'بيع هذا المنتج' : 'Sell This Product'}
            disabled={isReadOnly}
            onClick={handleToggle}
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              width: '52px',
              height: '28px',
              padding: 0,
              borderRadius: '9999px',
              border: isEnabled
                ? '1px solid #15803d'
                : '1px solid var(--theme-elevation-350, #94a3b8)',
              backgroundColor: isEnabled ? '#16a34a' : 'var(--theme-elevation-300, #cbd5e1)',
              cursor: isReadOnly ? 'not-allowed' : 'pointer',
              opacity: isReadOnly ? 0.6 : 1,
              transition: 'background-color 0.2s ease, border-color 0.2s ease',
              flexShrink: 0,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: '2px',
                insetInlineStart: isEnabled ? '26px' : '2px',
                width: '22px',
                height: '22px',
                borderRadius: '9999px',
                backgroundColor: '#ffffff',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.25)',
                transition: 'inset-inline-start 0.2s ease',
              }}
            />
          </button>
        </div>
      </div>

      {AfterInput}

      <RenderCustomComponent
        CustomComponent={ErrorComponent}
        Fallback={<FieldError path={resolvedPath} showError={showError} />}
      />
    </div>
  )
}

export const SellThisProductToggleField = withCondition(SellThisProductToggleFieldComponent)

export interface SellThisProductCellProps {
  cellData?: boolean | null
}

/**
 * Compact status pill shown in the Products admin list table for `sellThisProduct`.
 */
export const SellThisProductCell: React.FC<SellThisProductCellProps> = ({ cellData }) => {
  let isAr = false
  try {
    const translation = useTranslation?.()
    isAr = Boolean(translation?.i18n?.language?.startsWith('ar'))
  } catch {
    isAr = false
  }

  const isEnabled = cellData !== false

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '3px 10px',
        borderRadius: '9999px',
        fontSize: '12px',
        fontWeight: 600,
        whiteSpace: 'nowrap',
        backgroundColor: isEnabled ? 'rgba(22, 163, 74, 0.14)' : 'rgba(220, 38, 38, 0.12)',
        color: isEnabled ? '#15803d' : '#b91c1c',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '9999px',
          backgroundColor: isEnabled ? '#16a34a' : '#dc2626',
        }}
      />
      {isEnabled ? (isAr ? 'للبيع' : 'Selling') : isAr ? 'متوقف' : 'Disabled'}
    </span>
  )
}

export default SellThisProductToggleField
