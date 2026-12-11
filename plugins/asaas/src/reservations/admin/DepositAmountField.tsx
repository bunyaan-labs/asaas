'use client'

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  RenderCustomComponent,
  useField,
  useFormFields,
  useTranslation,
  withCondition,
} from '@payloadcms/ui'
import type { NumberFieldClientComponent } from 'payload'
import { CURRENCY_MAP } from '../../core/static/currencies'
import { fromSmallestUnit, toSmallestUnit } from '../../core/utils/currency'
import { useAdminStoreCurrency } from '../../core/admin/useAdminStoreCurrency'

export type DepositCalculationType = 'fixed' | 'percentage'

/**
 * Converts a persisted `depositAmount` database value into the human-readable input string
 * shown to admins (`4000` -> `"40.00"` for fixed USD, `"25"` -> `"25"` for percentage).
 */
export function formatDepositDisplayValue(
  storedValue: unknown,
  depositType: DepositCalculationType,
  currencyCode: string,
): string {
  if (storedValue === null || storedValue === undefined || storedValue === '') return ''
  const numeric = Number(storedValue)
  if (!Number.isFinite(numeric)) return ''

  if (depositType === 'percentage') {
    return String(numeric)
  }

  const code = (currencyCode || 'USD').toUpperCase()
  const decimals = CURRENCY_MAP[code]?.decimals ?? 2
  const major = fromSmallestUnit(Math.round(numeric), code)
  return decimals > 0 ? major.toFixed(decimals) : String(Math.round(major))
}

/**
 * Converts a human-readable admin input string into the stored `depositAmount` number
 * (`"40"` -> `4000` smallest units for fixed USD, `"25"` -> `25` for percentage).
 * Returns `null` when cleared or `undefined` when input is incomplete/invalid.
 */
export function parseDepositInputToStoredValue(
  inputValue: string,
  depositType: DepositCalculationType,
  currencyCode: string,
): number | null | undefined {
  const trimmed = inputValue.trim()
  if (trimmed === '') return null
  if (trimmed === '.') return undefined

  const numeric = Number(trimmed)
  if (!Number.isFinite(numeric) || numeric < 0) return undefined

  if (depositType === 'percentage') {
    return numeric
  }

  const code = (currencyCode || 'USD').toUpperCase()
  return toSmallestUnit(numeric, code)
}

/**
 * Custom Payload CMS v3 Admin field component for `services.depositAmount`.
 *
 * Keeps the Money Contract invariant intact (persists integer smallest units for `'fixed'`
 * deposits and plain `1–100` values for `'percentage'`) while allowing admins to enter
 * natural major-unit amounts (e.g. `25` or `40.00` instead of `2500` or `4000`).
 */
const DepositAmountFieldComponent: NumberFieldClientComponent = (props) => {
  const { field, path: pathFromProps, readOnly, validate } = props

  const {
    admin: { className, description, placeholder, readOnly: adminReadOnly, style, width } = {},
    label,
    required,
  } = (field || {}) as any

  const fallbackId = useId()
  const translation = useTranslation?.()
  const isAr = Boolean(translation?.i18n?.language?.startsWith('ar'))

  const { defaultCurrency } = useAdminStoreCurrency()
  const currencyCode = (defaultCurrency || 'USD').toUpperCase()
  const currencyMeta = CURRENCY_MAP[currencyCode] ?? CURRENCY_MAP.USD
  const decimals = currencyMeta?.decimals ?? 2

  const memoizedValidate = useCallback(
    (val: unknown, options: any) => {
      if (typeof validate === 'function') {
        return validate(val as number | null | undefined, {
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
  } = useField<number | null>({
    potentiallyStalePath: pathFromProps,
    validate: memoizedValidate,
  })

  const resolvedPath = path || pathFromProps || 'depositAmount'
  const parentPath = resolvedPath.includes('.')
    ? resolvedPath.split('.').slice(0, -1).join('.')
    : ''
  const depositTypePath = parentPath ? `${parentPath}.depositType` : 'depositType'
  const rawDepositType = useFormFields(([fields]) => fields?.[depositTypePath]?.value)
  const depositType: DepositCalculationType =
    rawDepositType === 'percentage' ? 'percentage' : 'fixed'
  const isPercentage = depositType === 'percentage'

  const isReadOnly = Boolean(readOnly || adminReadOnly || disabled)
  const inputId = resolvedPath ? `field-${resolvedPath.replace(/\./g, '__')}` : fallbackId

  const isFocusedRef = useRef(false)
  const prevDepositTypeRef = useRef<DepositCalculationType>(depositType)

  const [displayValue, setDisplayValue] = useState<string>(() =>
    formatDepositDisplayValue(value, depositType, currencyCode),
  )

  // Clear stale amount when user interactively toggles between Fixed Amount and Percentage
  // so 4000 ($40.00) does not turn into 4000% or 25% into $0.25.
  useEffect(() => {
    if (prevDepositTypeRef.current !== depositType) {
      prevDepositTypeRef.current = depositType
      setDisplayValue('')
      if (value !== null && value !== undefined) {
        setValue(null)
      }
    }
  }, [depositType, setValue, value])

  // Sync display string from stored value or loaded store currency when not actively typing
  useEffect(() => {
    if (isFocusedRef.current) return
    setDisplayValue(formatDepositDisplayValue(value, depositType, currencyCode))
  }, [value, depositType, currencyCode])

  const handleFocus = useCallback(() => {
    isFocusedRef.current = true
  }, [])

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (isReadOnly) return
      const next = e.target.value

      const allowedPattern =
        !isPercentage && decimals === 0 ? /^\d*$/ : /^\d*(?:\.\d*)?$/
      if (next !== '' && !allowedPattern.test(next)) {
        return
      }

      setDisplayValue(next)
      const parsedStored = parseDepositInputToStoredValue(next, depositType, currencyCode)
      if (parsedStored !== undefined) {
        setValue(parsedStored)
      }
    },
    [isReadOnly, isPercentage, decimals, depositType, currencyCode, setValue],
  )

  const handleBlur = useCallback(() => {
    isFocusedRef.current = false
    if (displayValue.trim() === '') {
      setDisplayValue('')
      if (value !== null && value !== undefined) {
        setValue(null)
      }
      return
    }

    const parsedStored = parseDepositInputToStoredValue(displayValue, depositType, currencyCode)
    if (parsedStored !== undefined) {
      if (value !== parsedStored) {
        setValue(parsedStored)
      }
      setDisplayValue(formatDepositDisplayValue(parsedStored, depositType, currencyCode))
    } else {
      setDisplayValue(formatDepositDisplayValue(value, depositType, currencyCode))
    }
  }, [displayValue, depositType, currencyCode, setValue, value])

  const affix = useMemo(() => {
    if (isPercentage) return '%'
    return currencyMeta?.symbol || currencyCode
  }, [isPercentage, currencyMeta, currencyCode])

  const effectivePlaceholder = useMemo(() => {
    if (isPercentage) return '25'
    if (placeholder && placeholder !== '2500') return String(placeholder)
    return decimals === 0 ? '2500' : `25.${'0'.repeat(decimals)}`
  }, [isPercentage, placeholder, decimals])

  return (
    <div
      className={[
        'field-type',
        'number',
        'asaas-deposit-amount-field',
        className,
        showError && 'error',
        isReadOnly && 'read-only',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        ...(style || {}),
        ...(width ? { width } : {}),
      }}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <RenderCustomComponent
        CustomComponent={Label}
        Fallback={
          <FieldLabel htmlFor={inputId} label={label} path={resolvedPath} required={required} />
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
            alignItems: 'center',
            border: showError
              ? '1px solid var(--theme-error-500, #dc2626)'
              : '1px solid var(--theme-elevation-150, #d1d5db)',
            borderRadius: 'var(--style-radius-s, 4px)',
            backgroundColor: isReadOnly
              ? 'var(--theme-elevation-100, #f1f5f9)'
              : 'var(--theme-input-bg, var(--theme-elevation-0, #ffffff))',
            overflow: 'hidden',
          }}
        >
          <span
            data-testid="deposit-affix"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 10px',
              minWidth: '36px',
              height: '38px',
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--theme-elevation-500, #64748b)',
              borderInlineEnd: '1px solid var(--theme-elevation-100, #e2e8f0)',
              userSelect: 'none',
            }}
          >
            {affix}
          </span>

          <input
            id={inputId}
            name={resolvedPath}
            type="text"
            inputMode="decimal"
            value={displayValue}
            placeholder={effectivePlaceholder}
            disabled={isReadOnly}
            onFocus={handleFocus}
            onChange={handleChange}
            onBlur={handleBlur}
            style={{
              width: '100%',
              height: '38px',
              padding: '8px 12px',
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: 'var(--theme-text, inherit)',
              fontSize: '14px',
            }}
          />
        </div>

        {AfterInput}
      </div>

      <RenderCustomComponent
        CustomComponent={Description}
        Fallback={<FieldDescription description={description} path={resolvedPath} />}
      />
    </div>
  )
}

export const DepositAmountField = withCondition(DepositAmountFieldComponent)
export default DepositAmountField
