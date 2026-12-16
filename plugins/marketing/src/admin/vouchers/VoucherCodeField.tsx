'use client'

import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { isRtlLocale } from '@bunyaan/locale-utils'
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  RenderCustomComponent,
  toast,
  useField,
  useTranslation,
  withCondition,
} from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'

type GenerateStatus = 'idle' | 'done' | 'error'

/**
 * Secure alphabet for voucher codes.
 * Excludes ambiguous characters: 0/O, 1/I/L, B/8
 */
const VOUCHER_ALPHABET = 'ACDEFGHJKLMNPQRSTUVWXYZ23456789'
const DEFAULT_CODE_LENGTH = 8
const MIN_CODE_LENGTH = 6
const MAX_CODE_LENGTH = 16

const LABELS = {
  en: {
    generate: 'Generate Code',
    generated: 'Code Generated',
    generateError: 'Generation failed',
  },
  ar: {
    generate: 'توليد كود',
    generated: 'تم توليد الكود',
    generateError: 'فشل التوليد',
  },
} as const

/**
 * Generates a cryptographically secure voucher code.
 * Uses crypto.getRandomValues for secure random number generation.
 */
function generateVoucherCode(length: number = DEFAULT_CODE_LENGTH): string {
  const codeLength = Math.max(MIN_CODE_LENGTH, Math.min(MAX_CODE_LENGTH, Math.round(length)))
  const randomBytes = new Uint8Array(codeLength)

  // crypto.getRandomValues is available in all modern browsers and Node.js 15+
  globalThis.crypto.getRandomValues(randomBytes)

  let code = ''
  for (let i = 0; i < codeLength; i++) {
    code += VOUCHER_ALPHABET[randomBytes[i]! % VOUCHER_ALPHABET.length]
  }

  return code
}

function SparklesIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M19 17v4" />
      <path d="M3 5h4" />
      <path d="M17 19h4" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

const iconBtnBaseStyle: React.CSSProperties = {
  position: 'absolute',
  insetInlineEnd: '0.3125rem',
  top: '50%',
  transform: 'translateY(-50%)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '1.875rem',
  height: '1.875rem',
  padding: 0,
  border: '1px solid transparent',
  borderRadius: 'var(--style-radius-s, 4px)',
  transition: 'background-color 120ms ease, color 120ms ease',
}

const VoucherCodeFieldBase: React.FC<React.ComponentProps<TextFieldClientComponent>> = (props) => {
  const { field, path: pathFromProps, readOnly, validate } = props

  const {
    admin: { className, description, placeholder, readOnly: adminReadOnly, rtl, style, width } = {},
    label,
    localized,
    maxLength,
    minLength,
    required,
    custom,
  } = (field || {}) as any

  // Get code length from field custom config or default
  const configuredLength = custom?.voucherCodeLength ?? DEFAULT_CODE_LENGTH
  const [codeLength, setCodeLength] = useState<number>(configuredLength)

  // Fetch configured code length from Marketing Settings on mount
  useEffect(() => {
    const fetchCodeLength = async () => {
      try {
        const response = await fetch('/api/globals/marketing-settings?depth=0')
        if (response.ok) {
          const settings = await response.json()
          if (settings?.voucherCodeLength && typeof settings.voucherCodeLength === 'number') {
            setCodeLength(
              Math.max(MIN_CODE_LENGTH, Math.min(MAX_CODE_LENGTH, settings.voucherCodeLength)),
            )
          }
        }
      } catch {
        // Keep default on error
      }
    }
    fetchCodeLength()
  }, [])

  const fallbackId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [status, setStatus] = useState<GenerateStatus>('idle')

  const translation = useTranslation?.()
  const uiLang: string = translation?.i18n?.language?.startsWith('ar') ? 'ar' : 'en'
  const msg = (LABELS as unknown as Record<string, typeof LABELS.en>)[uiLang] ?? LABELS.en

  const memoizedValidate = useCallback(
    (val: unknown, options: any) => {
      if (typeof validate === 'function') {
        return validate(val as string | null | undefined, {
          ...options,
          maxLength,
          minLength,
          required,
        })
      }
      return true
    },
    [validate, maxLength, minLength, required],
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
  const stringValue = typeof value === 'string' ? value : ''

  const scheduleReset = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      setStatus('idle')
      timerRef.current = null
    }, 1800)
  }, [])

  const handleGenerate = useCallback(() => {
    if (isReadOnly) return

    try {
      const newCode = generateVoucherCode(codeLength)
      setValue(newCode)
      setStatus('done')
      scheduleReset()
      toast?.success?.(msg.generated)
      inputRef.current?.focus()
    } catch {
      setStatus('error')
      scheduleReset()
      toast?.error?.(msg.generateError)
    }
  }, [isReadOnly, msg, scheduleReset, setValue, codeLength])

  const resolvedPlaceholder =
    typeof placeholder === 'string'
      ? placeholder
      : placeholder && typeof placeholder === 'object'
        ? ((placeholder as Record<string, string>)[uiLang] ??
          (placeholder as Record<string, string>).en ??
          '')
        : isRtlLocale(uiLang)
          ? 'مثال: ABCD1234'
          : 'e.g., ABCD1234'

  const mergedStyle: React.CSSProperties | undefined =
    style || width ? { ...(style || {}), ...(width ? { width } : {}) } : undefined

  return (
    <div
      className={['field-type', 'text', className, showError && 'error', isReadOnly && 'read-only']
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
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            width: '100%',
          }}
        >
          <input
            ref={inputRef}
            id={inputId}
            name={resolvedPath}
            type="text"
            data-rtl={rtl}
            disabled={isReadOnly}
            readOnly={isReadOnly}
            autoComplete="off"
            placeholder={resolvedPlaceholder}
            maxLength={codeLength}
            value={stringValue}
            onChange={(e) => {
              if (!isReadOnly) {
                // Normalize input: uppercase and remove invalid characters
                const normalized = e.target.value
                  .toUpperCase()
                  .replace(/[^ACDEFGHJKLMNPQRSTUVWXYZ23456789]/g, '')
                  .slice(0, codeLength)
                setValue(normalized)
                if (status !== 'idle') setStatus('idle')
              }
            }}
            style={{
              width: '100%',
              paddingInlineEnd: '2.5rem',
              fontFamily: 'monospace',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
            }}
          />

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isReadOnly}
            aria-label={msg.generate}
            title={msg.generate}
            style={{
              ...iconBtnBaseStyle,
              background:
                status === 'done'
                  ? 'var(--theme-success-100, rgba(34, 197, 94, 0.14))'
                  : status === 'error'
                    ? 'var(--theme-error-100, rgba(239, 68, 68, 0.14))'
                    : 'transparent',
              color:
                status === 'done'
                  ? 'var(--theme-success-500, #16a34a)'
                  : status === 'error'
                    ? 'var(--theme-error-500, #ef4444)'
                    : 'var(--theme-elevation-500, #6b7280)',
              cursor: isReadOnly ? 'not-allowed' : 'pointer',
              opacity: isReadOnly ? 0.45 : 1,
            }}
          >
            {status === 'done' ? <CheckIcon /> : <SparklesIcon />}
          </button>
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

export const VoucherCodeField = withCondition(VoucherCodeFieldBase)
export default VoucherCodeField
