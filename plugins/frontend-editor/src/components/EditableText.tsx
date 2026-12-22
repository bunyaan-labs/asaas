'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { useFrontendEdit } from '../FrontendEdit.provider'
import { useLocale, detectClientLocale } from '../utils/useLocale'
import { isRtlLocale } from '@bunyaan/locale-utils'
import { useRouter } from 'next/navigation'
import { EDIT_BUTTON_Z_INDEX } from '../utils/constants'
import { getCsrfHeaders } from '../utils/csrfClient'

export interface EditableTextProps {
  /** Current text value — null/undefined will render as a greyed "Empty" placeholder in edit mode */
  value: string | null | undefined
  /** ID of the Page document this block belongs to */
  pageId?: string | number
  /** ID of the block inside page.layout[] */
  blockId?: string
  /** Field name inside the block (e.g. 'title2') */
  field: string
  /** Locale code to save to (e.g. Applocale). If omitted, defaults to the active website locale. */
  locale?: string
  /** Whether this field is a textarea (multiline) */
  multiline?: boolean
  /** Extra class names applied to the outer wrapper */
  className?: string
  /** Called after a successful save with the new value */
  onSave?: (newValue: string) => void
  /**
   * When true, renders a shimmer skeleton instead of the text.
   * Useful for passing `false` until the parent component's data has loaded,
   * preventing a flash of empty content in edit mode.
   * @default false
   */
  skeleton?: boolean
  /**
   * Approximate width of the skeleton placeholder (CSS value).
   * Only used when `skeleton` is true.
   * @default '8rem'
   */
  skeletonWidth?: string
  /** Custom placeholder text when the field value is empty */
  placeholder?: string
  /** Polymorphic element tag (e.g. 'span', 'p', 'h1', etc.) */
  as?: React.ElementType
}

export const EditableText: React.FC<EditableTextProps> = ({
  value,
  pageId,
  blockId,
  field,
  locale,
  multiline = false,
  className,
  onSave,
  skeleton = false,
  skeletonWidth = '8rem',
  placeholder,
  as: Component = 'span',
}) => {
  const { canEdit, editModeActive, locale: contextLocale } = useFrontendEdit()
  const { locale: activeLocale } = useLocale(locale || contextLocale)
  const effectiveLocale = locale || contextLocale || activeLocale || 'en'
  const isArabic = isRtlLocale(effectiveLocale)
  const router = useRouter()
  const normalised = value ?? ''
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(normalised)
  const [saved, setSaved] = useState(normalised)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [clipboardStatus, setClipboardStatus] = useState<'copied' | 'pasted' | null>(null)
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null)
  const statusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Prevents the useEffect from reverting saved value after a successful API save
  const justSaved = useRef(false)
  // Cancels any in-flight save when a newer one starts, preventing race conditions
  const saveAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      if (statusTimeoutRef.current) {
        clearTimeout(statusTimeoutRef.current)
      }
      // Abort any pending save on unmount
      saveAbortRef.current?.abort()
    }
  }, [])

  const showClipboardStatus = useCallback((status: 'copied' | 'pasted') => {
    setClipboardStatus(status)
    if (statusTimeoutRef.current) {
      clearTimeout(statusTimeoutRef.current)
    }
    statusTimeoutRef.current = setTimeout(() => {
      setClipboardStatus(null)
    }, 1500)
  }, [])

  // Keep in sync if the parent re-renders with a new value,
  // but skip the reset immediately after a successful save to avoid
  // reverting the optimistic update before router.refresh() completes.
  useEffect(() => {
    if (!isEditing) {
      if (justSaved.current) {
        justSaved.current = false
        return
      }
      const v = value ?? ''
      setSaved(v)
      setDraft(v)
    }
  }, [value, isEditing])

  // Auto-focus when editing starts
  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus()
      const el = inputRef.current
      if (el) {
        const len = (el as HTMLInputElement).value.length
        ;(el as HTMLInputElement).setSelectionRange(len, len)
      }
    }
  }, [isEditing])

  const handleEdit = useCallback(() => {
    setDraft(saved)
    setError(null)
    setClipboardStatus(null)
    setIsEditing(true)
  }, [saved])

  const handleCancel = useCallback(() => {
    setDraft(saved)
    setError(null)
    setClipboardStatus(null)
    setIsEditing(false)
  }, [saved])

  const handleSave = useCallback(async () => {
    if (draft === saved) {
      setClipboardStatus(null)
      setIsEditing(false)
      return
    }
    // Cancel any in-flight save to prevent a stale response overwriting a newer one
    saveAbortRef.current?.abort()
    saveAbortRef.current = new AbortController()
    const { signal } = saveAbortRef.current

    setLoading(true)
    setError(null)
    try {
      const targetSaveLocale =
        locale || contextLocale || activeLocale || detectClientLocale() || 'en'
      let res: Response
      try {
        res = await fetch('/api/inline-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
          credentials: 'include',
          signal,
          body: JSON.stringify({
            pageId: String(pageId),
            blockId,
            field,
            value: draft,
            locale: targetSaveLocale,
          }),
        })
      } catch (fetchErr: unknown) {
        // Don't show an error for intentional cancellation
        if (fetchErr instanceof DOMException && fetchErr.name === 'AbortError') return
        throw new Error('Network error — check your connection and try again')
      }

      if (signal.aborted) return

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data?.error || `Server error (HTTP ${res.status})`)
      }

      // Optimistic update — show new value immediately
      justSaved.current = true
      setSaved(draft)
      setClipboardStatus(null)
      setIsEditing(false)
      onSave?.(draft)

      // Sync server state so subsequent re-renders have the correct value
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setLoading(false)
    }
  }, [draft, saved, pageId, blockId, field, locale, contextLocale, activeLocale, onSave, router])

  const handleDismissError = useCallback(() => {
    setError(null)
  }, [])

  const handleSaveClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      e.stopPropagation()
      void handleSave()
    },
    [handleSave],
  )

  const handleCancelClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      e.stopPropagation()
      handleCancel()
    },
    [handleCancel],
  )

  const handleCopy = useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      e.stopPropagation()
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(draft)
        } else if (typeof document !== 'undefined') {
          const helper = document.createElement('textarea')
          helper.value = draft
          helper.setAttribute('readonly', '')
          helper.style.position = 'fixed'
          helper.style.opacity = '0'
          document.body.appendChild(helper)
          helper.select()
          const copied = document.execCommand('copy')
          document.body.removeChild(helper)
          if (!copied) {
            throw new Error('Copy command failed')
          }
        } else {
          throw new Error('Clipboard unavailable')
        }
        setError(null)
        showClipboardStatus('copied')
      } catch {
        setError(
          isArabic
            ? 'تعذر النسخ إلى الحافظة — حدد النص واستخدم Ctrl+C للنسخ'
            : 'Could not copy to clipboard — select text and press Ctrl+C / Cmd+C',
        )
      } finally {
        inputRef.current?.focus()
      }
    },
    [draft, isArabic, showClipboardStatus],
  )

  const handlePaste = useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      e.stopPropagation()
      try {
        if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
          throw new Error('Clipboard read unavailable')
        }
        const rawText = await navigator.clipboard.readText()
        const normalizedText = multiline ? rawText : rawText.replace(/\r?\n+/g, ' ')
        setDraft(normalizedText)
        setError(null)
        showClipboardStatus('pasted')
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            const el = inputRef.current
            if (el) {
              el.focus()
              const len = normalizedText.length
              el.setSelectionRange(len, len)
            }
          })
        } else {
          inputRef.current?.focus()
        }
      } catch {
        setError(
          isArabic
            ? 'تعذر اللصق من الحافظة — انقر داخل الحقل واستخدم Ctrl+V للصق'
            : 'Clipboard read blocked — click inside the field and press Ctrl+V / Cmd+V',
        )
        inputRef.current?.focus()
      }
    },
    [isArabic, multiline, showClipboardStatus],
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !multiline) {
        e.preventDefault()
        handleSave()
      }
      if (e.key === 'Escape') {
        handleCancel()
      }
    },
    [handleSave, handleCancel, multiline],
  )

  // Skeleton shimmer — show while parent data is loading or while saving
  if (skeleton || loading) {
    return (
      <span
        aria-busy="true"
        aria-label={loading ? 'Saving…' : 'Loading…'}
        className="inline-block animate-pulse rounded bg-current opacity-20"
        style={{
          width: skeletonWidth,
          height: '1em',
          verticalAlign: 'middle',
        }}
      />
    )
  }

  // Not editable — return bare text so the parent element controls all styling
  if (!canEdit || !editModeActive) {
    if (!saved) return placeholder ? <>{placeholder}</> : null
    if (multiline && typeof saved === 'string') {
      return (
        <span className="whitespace-pre-wrap" style={{ whiteSpace: 'pre-wrap' }}>
          {saved.split(/\r?\n/).map((line, i, arr) => (
            <React.Fragment key={i}>
              {line}
              {i < arr.length - 1 && <br />}
            </React.Fragment>
          ))}
        </span>
      )
    }
    return <>{saved}</>
  }

  // Edit mode — show input
  if (isEditing) {
    const inputClass =
      'min-w-0 flex-1 rounded-md border border-primary bg-white px-3 py-2 text-black placeholder:text-slate-500 ' +
      'outline-none ring-2 ring-primary/30 focus:ring-primary transition-all text-[15px] font-normal tracking-normal normal-case'

    const inputStyle: React.CSSProperties = {
      backgroundColor: '#ffffff',
      color: '#000000',
      WebkitTextFillColor: '#000000',
      caretColor: '#000000',
      fontSize: '15px',
      fontWeight: 400,
      lineHeight: '1.5',
      letterSpacing: 'normal',
      textTransform: 'none',
      ...(multiline ? { minHeight: '132px' } : { minHeight: '40px' }),
    }

    const containerStyle: React.CSSProperties = {
      zIndex: EDIT_BUTTON_Z_INDEX,
      overflow: 'visible',
      width: '100%',
      minWidth: multiline ? 'min(640px, 92vw)' : 'min(480px, 90vw)',
      maxWidth: '94vw',
      boxSizing: 'border-box',
      backgroundColor: '#ffffff',
      color: '#000000',
      WebkitTextFillColor: 'initial',
      textTransform: 'none',
      letterSpacing: 'normal',
      whiteSpace: 'normal',
      textAlign: 'start',
    }

    const clipboardBtnStyle = (active: boolean): React.CSSProperties =>
      active
        ? {
            backgroundColor: '#ecfdf5',
            color: '#047857',
            borderColor: '#6ee7b7',
          }
        : {
            backgroundColor: '#f8fafc',
            color: '#0f172a',
            borderColor: '#cbd5e1',
          }

    const isCopied = clipboardStatus === 'copied'
    const isPasted = clipboardStatus === 'pasted'

    return (
      <span
        data-editable="text-active"
        dir={isArabic ? 'rtl' : 'ltr'}
        className="relative inline-block rounded-xl bg-white p-3 text-black shadow-2xl border border-primary/40 ring-1 ring-primary/20"
        style={containerStyle}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <span className="flex w-full items-start gap-2">
          {multiline ? (
            <textarea
              ref={inputRef as React.Ref<HTMLTextAreaElement>}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={5}
              placeholder={placeholder}
              className={`${inputClass} resize-y`}
              style={inputStyle}
              disabled={loading}
              aria-label={`Edit ${field}`}
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={error ? 'editable-text-error' : undefined}
            />
          ) : (
            <input
              ref={inputRef as React.Ref<HTMLInputElement>}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className={inputClass}
              style={inputStyle}
              disabled={loading}
              aria-label={`Edit ${field}`}
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={error ? 'editable-text-error' : undefined}
            />
          )}

          <span
            className={
              multiline
                ? 'flex shrink-0 flex-col gap-1.5'
                : 'flex shrink-0 items-center gap-1.5 self-center'
            }
          >
            <button
              type="button"
              data-editable-action="copy"
              onClick={handleCopy}
              disabled={loading || draft.length === 0}
              title={
                isCopied
                  ? isArabic
                    ? 'تم النسخ!'
                    : 'Copied!'
                  : isArabic
                    ? 'نسخ النص'
                    : 'Copy text'
              }
              aria-label={isArabic ? 'نسخ النص' : 'Copy text'}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-md border px-2.5 text-xs font-medium shadow-xs transition-colors hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              style={clipboardBtnStyle(isCopied)}
            >
              {isCopied ? (
                <svg
                  className="h-3.5 w-3.5 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : (
                <svg
                  className="h-3.5 w-3.5 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2" strokeWidth={2} />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"
                  />
                </svg>
              )}
              <span className={multiline ? '' : 'hidden sm:inline'}>
                {isCopied ? (isArabic ? 'تم النسخ' : 'Copied') : isArabic ? 'نسخ' : 'Copy'}
              </span>
            </button>

            <button
              type="button"
              data-editable-action="paste"
              onClick={handlePaste}
              disabled={loading}
              title={
                isPasted
                  ? isArabic
                    ? 'تم اللصق!'
                    : 'Pasted!'
                  : isArabic
                    ? 'لصق النص'
                    : 'Paste text'
              }
              aria-label={isArabic ? 'لصق النص' : 'Paste text'}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-md border px-2.5 text-xs font-medium shadow-xs transition-colors hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              style={clipboardBtnStyle(isPasted)}
            >
              {isPasted ? (
                <svg
                  className="h-3.5 w-3.5 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : (
                <svg
                  className="h-3.5 w-3.5 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <rect width="8" height="4" x="8" y="2" rx="1" ry="1" strokeWidth={2} />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"
                  />
                </svg>
              )}
              <span className={multiline ? '' : 'hidden sm:inline'}>
                {isPasted ? (isArabic ? 'تم اللصق' : 'Pasted') : isArabic ? 'لصق' : 'Paste'}
              </span>
            </button>
          </span>
        </span>

        {error && (
          <span
            id="editable-text-error"
            role="alert"
            className="mt-1.5 flex items-start gap-1.5 rounded-md bg-red-50 border border-red-200 px-2 py-1.5"
          >
            <svg
              className="mt-0.5 h-3 w-3 shrink-0 text-red-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span className="flex-1 text-xs text-red-700">{error}</span>
            <button
              type="button"
              onClick={handleDismissError}
              className="shrink-0 text-red-500 hover:text-red-700 cursor-pointer"
              aria-label="Dismiss error"
            >
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </span>
        )}

        <span className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={handleSaveClick}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 shadow-sm cursor-pointer"
          >
            {loading ? (
              <svg
                className="h-3 w-3 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
            ) : (
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            )}
            {loading ? (isArabic ? 'جارٍ الحفظ…' : 'Saving…') : isArabic ? 'حفظ' : 'Save'}
          </button>
          <button
            type="button"
            onClick={handleCancelClick}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
            style={{
              backgroundColor: '#ffffff',
              color: '#111827',
              borderColor: '#cbd5e1',
            }}
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
            {isArabic ? 'إلغاء' : 'Cancel'}
          </button>
        </span>
      </span>
    )
  }

  // View mode with edit button overlay
  const isEmpty = !saved || saved.trim() === '' || !normalised || normalised.trim() === ''

  return (
    // Only minimal positioning classes here — NO className override so that the
    // parent element (h1, h2, p, …) fully controls font-size, weight, color, etc.
    // The blue outline shows the field is editable without touching any text styling.
    // Using outline instead of border/padding to avoid layout shift when toggling edit mode.
    <span
      role="group"
      aria-label={`Editable field: ${field}`}
      data-editable="text"
      className="group relative inline"
      style={{
        outline: '2px dashed #3b82f6',
        outlineOffset: '2px',
        borderRadius: '2px',
        // No padding to avoid layout shift
      }}
    >
      {isEmpty ? (
        <span
          className="select-none italic opacity-40"
          style={{ color: 'var(--muted-foreground, #888)' }}
          aria-label={
            placeholder ||
            (isArabic
              ? 'حقل فارغ — انقر فوق أيقونة التعديل لإضافة نص'
              : 'Empty field — click the edit icon to add text')
          }
        >
          {placeholder || (isArabic ? 'فارغ' : 'Empty')}
        </span>
      ) : // Bare text — inherits font-size, weight, color, line-height from the parent element
      multiline && typeof saved === 'string' ? (
        <span className="whitespace-pre-wrap" style={{ whiteSpace: 'pre-wrap' }}>
          {saved.split(/\r?\n/).map((line, i, arr) => (
            <React.Fragment key={i}>
              {line}
              {i < arr.length - 1 && <br />}
            </React.Fragment>
          ))}
        </span>
      ) : (
        <>{saved}</>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          handleEdit()
        }}
        data-editable-control="button"
        title={isArabic ? 'تعديل هذا النص' : 'Edit this text'}
        className={
          'absolute -end-7 top-0 z-[2147483640] flex h-6 w-6 items-center justify-center rounded-full ' +
          'bg-primary text-primary-foreground shadow-md ' +
          'transition-all duration-150 hover:scale-110 active:scale-95 ' +
          'opacity-100 cursor-pointer pointer-events-auto'
        }
        style={{ zIndex: EDIT_BUTTON_Z_INDEX }}
        aria-label={isArabic ? 'تعديل النص' : 'Edit text'}
      >
        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
          />
        </svg>
      </button>
    </span>
  )
}
