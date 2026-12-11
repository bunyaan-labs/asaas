'use client'

import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  RenderCustomComponent,
  toast,
  useDocumentInfo,
  useField,
  useFormFields,
  useTranslation,
  withCondition,
} from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'

type ClipboardActionStatus = 'idle' | 'done' | 'error'

export type ClipboardTextFieldExtraProps = {
  autoSlugFrom?: string
  transformPasted?: 'trim' | 'siteId' | 'url'
}

const LABELS = {
  en: {
    copy: 'Copy to clipboard',
    copied: 'Copied to clipboard',
    copyEmpty: 'Nothing to copy',
    copyUnavailable: 'Clipboard access unavailable — please copy manually',
    paste: 'Paste from clipboard',
    pasted: 'Pasted from clipboard',
    clipboardEmpty: 'Clipboard is empty',
    clipboardUnavailable: 'Clipboard access unavailable — press Ctrl+V to paste',
  },
  ar: {
    copy: 'نسخ إلى الحافظة',
    copied: 'تم النسخ إلى الحافظة',
    copyEmpty: 'لا توجد قيمة للنسخ',
    copyUnavailable: 'تعذر الوصول للحافظة — يرجى النسخ يدوياً',
    paste: 'لصق من الحافظة',
    pasted: 'تم اللصق من الحافظة',
    clipboardEmpty: 'الحافظة فارغة',
    clipboardUnavailable: 'تعذر الوصول للحافظة — استخدم Ctrl+V للصق',
  },
} as const

function slugifySiteId(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

function applyPasteTransform(
  raw: string,
  mode: ClipboardTextFieldExtraProps['transformPasted'] = 'trim',
): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (mode === 'siteId') {
    return trimmed.toLowerCase().replace(/\s+/g, '-')
  }
  if (mode === 'url') {
    return trimmed.replace(/\/+$/, '')
  }
  return trimmed
}

function CopyIconSvg() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  )
}

function PasteIconSvg() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 2H9a1 1 0 0 0-1 1v2c0 .6.4 1 1 1h6c.6 0 1-.4 1-1V3c0-.6-.4-1-1-1Z" />
      <path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2M16 4h2a2 2 0 0 1 2 2v2" />
      <path d="M11 14h10" />
      <path d="m17 10 4 4-4 4" />
    </svg>
  )
}

function CheckIconSvg() {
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

const ClipboardTextFieldBase: React.FC<{
  mode: 'copy' | 'paste'
  fieldProps: React.ComponentProps<TextFieldClientComponent> & ClipboardTextFieldExtraProps
}> = ({ mode, fieldProps }) => {
  const { field, path: pathFromProps, readOnly, validate, autoSlugFrom, transformPasted } =
    fieldProps

  const {
    admin: {
      autoComplete,
      className,
      custom,
      description,
      placeholder,
      readOnly: adminReadOnly,
      rtl,
      style,
      width,
    } = {},
    label,
    localized,
    maxLength,
    minLength,
    required,
  } = (field || {}) as any

  const resolvedAutoSlugFrom =
    autoSlugFrom ?? (typeof custom?.autoSlugFrom === 'string' ? custom.autoSlugFrom : undefined)
  const resolvedTransformPasted =
    transformPasted ?? (custom?.transformPasted as ClipboardTextFieldExtraProps['transformPasted'])

  const fallbackId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const manualEditRef = useRef(false)
  const nonAsciiFallbackRef = useRef<string | null>(null)
  const [status, setStatus] = useState<ClipboardActionStatus>('idle')

  const { id: docId } = useDocumentInfo()
  const translation = useTranslation?.()
  const uiLang: 'en' | 'ar' = translation?.i18n?.language?.startsWith('ar') ? 'ar' : 'en'
  const msg = LABELS[uiLang]

  const sourceFieldValue = useFormFields(([fields]) =>
    resolvedAutoSlugFrom ? fields?.[resolvedAutoSlugFrom]?.value : undefined,
  )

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

  // Auto-derive Site ID while creating a new document when linked to a source field (e.g. `name`)
  useEffect(() => {
    if (!resolvedAutoSlugFrom || docId || isReadOnly || manualEditRef.current) return
    if (typeof sourceFieldValue !== 'string' || !sourceFieldValue.trim()) return

    let derived = slugifySiteId(sourceFieldValue)
    if (!derived) {
      if (!nonAsciiFallbackRef.current) {
        const suffix = Math.random().toString(16).slice(2, 10)
        nonAsciiFallbackRef.current = `site-${suffix}`
      }
      derived = nonAsciiFallbackRef.current
    }
    if (derived && derived !== stringValue) {
      setValue(derived)
    }
  }, [docId, isReadOnly, resolvedAutoSlugFrom, setValue, sourceFieldValue, stringValue])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const scheduleReset = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      setStatus('idle')
      timerRef.current = null
    }, 1800)
  }, [])

  const handleAction = useCallback(async () => {
    if (mode === 'copy') {
      if (!stringValue.trim()) {
        setStatus('error')
        scheduleReset()
        toast?.info?.(msg.copyEmpty)
        return
      }
      try {
        if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
          throw new Error('Clipboard unavailable')
        }
        await navigator.clipboard.writeText(stringValue)
        setStatus('done')
        scheduleReset()
        toast?.success?.(msg.copied)
      } catch {
        setStatus('error')
        scheduleReset()
        toast?.warning?.(msg.copyUnavailable)
      }
      return
    }

    if (isReadOnly) return
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
        throw new Error('Clipboard unavailable')
      }
      const raw = await navigator.clipboard.readText()
      const next = applyPasteTransform(raw, resolvedTransformPasted)
      if (!next) {
        setStatus('error')
        scheduleReset()
        toast?.info?.(msg.clipboardEmpty)
        return
      }
      manualEditRef.current = true
      setValue(next)
      setStatus('done')
      scheduleReset()
      toast?.success?.(msg.pasted)
      inputRef.current?.focus()
    } catch {
      setStatus('error')
      scheduleReset()
      toast?.warning?.(msg.clipboardUnavailable)
      inputRef.current?.focus()
    }
  }, [
    isReadOnly,
    mode,
    msg,
    resolvedTransformPasted,
    scheduleReset,
    setValue,
    stringValue,
  ])

  const actionDisabled = mode === 'copy' ? !stringValue.trim() : isReadOnly
  const buttonTitle =
    mode === 'copy'
      ? status === 'done'
        ? msg.copied
        : msg.copy
      : status === 'done'
        ? msg.pasted
        : msg.paste

  const resolvedPlaceholder =
    typeof placeholder === 'string'
      ? placeholder
      : placeholder && typeof placeholder === 'object'
        ? ((placeholder as Record<string, string>)[uiLang] ??
          (placeholder as Record<string, string>).en ??
          '')
        : undefined

  const mergedStyle: React.CSSProperties | undefined =
    style || width ? { ...(style || {}), ...(width ? { width } : {}) } : undefined

  return (
    <div
      className={[
        'field-type',
        'text',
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
            autoComplete={autoComplete || 'off'}
            placeholder={resolvedPlaceholder}
            value={stringValue}
            onChange={(e) => {
              if (!isReadOnly) {
                manualEditRef.current = true
                if (status !== 'idle') setStatus('idle')
                setValue(e.target.value)
              }
            }}
            style={{
              width: '100%',
              paddingInlineEnd: '2.5rem',
            }}
          />

          <button
            type="button"
            onClick={() => void handleAction()}
            disabled={actionDisabled}
            aria-label={buttonTitle}
            title={buttonTitle}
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
              cursor: actionDisabled ? 'not-allowed' : 'pointer',
              opacity: actionDisabled ? 0.45 : 1,
            }}
          >
            {status === 'done' ? (
              <CheckIconSvg />
            ) : mode === 'copy' ? (
              <CopyIconSvg />
            ) : (
              <PasteIconSvg />
            )}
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

const CopyTextFieldComponent: React.FC<
  React.ComponentProps<TextFieldClientComponent> & ClipboardTextFieldExtraProps
> = (props) => <ClipboardTextFieldBase mode="copy" fieldProps={props} />

const PasteTextFieldComponent: React.FC<
  React.ComponentProps<TextFieldClientComponent> & ClipboardTextFieldExtraProps
> = (props) => <ClipboardTextFieldBase mode="paste" fieldProps={props} />

export const CopyTextField = withCondition(CopyTextFieldComponent)
export const PasteTextField = withCondition(PasteTextFieldComponent)
export default CopyTextField
