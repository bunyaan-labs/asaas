'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useFrontendEdit } from '../FrontendEdit.provider'
import { useLocale, detectClientLocale } from '../utils/useLocale'
import { isRtlLocale } from '@bunyaan/locale-utils'
import { useRouter } from 'next/navigation'
import { EDIT_BUTTON_Z_INDEX, POPOVER_Z_INDEX } from '../utils/constants'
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
  /** Whether this field allows multiple lines (Enter inserts newline; Ctrl/Cmd+Enter saves) */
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

function readEditableText(el: HTMLElement, multiline: boolean): string {
  const raw = (el.textContent ?? '').replace(/\r\n/g, '\n')
  return multiline ? raw : raw.replace(/\n+/g, ' ')
}

function placeCaretAtEnd(el: HTMLElement) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const selection = window.getSelection()
  if (!selection) return
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  selection.removeAllRanges()
  selection.addRange(range)
}

function isTransparentColor(value: string | undefined | null): boolean {
  if (!value) return false
  const normalized = value.trim().toLowerCase()
  return normalized === 'transparent' || normalized === 'rgba(0, 0, 0, 0)'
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
  const [caretOverride, setCaretOverride] = useState<string | null>(null)
  const [toolbarCoords, setToolbarCoords] = useState<{
    top: number
    left: number
    placement: 'bottom' | 'top'
  } | null>(null)

  const editorRef = useRef<HTMLElement>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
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

  // Exit editing cleanly if global edit mode is disabled
  useEffect(() => {
    if (!editModeActive && isEditing) {
      setIsEditing(false)
      setError(null)
      setClipboardStatus(null)
    }
  }, [editModeActive, isEditing])

  // Position the floating action bar directly below (or above) the inline text
  const updateToolbarCoords = useCallback(() => {
    const el = editorRef.current
    if (!el || typeof window === 'undefined') return
    const rect = el.getBoundingClientRect()
    const toolbarEl = toolbarRef.current
    const toolbarWidth = toolbarEl ? toolbarEl.offsetWidth : 280
    const toolbarHeight = toolbarEl ? toolbarEl.offsetHeight : 44
    const margin = 8

    let left = isArabic ? rect.right - toolbarWidth : rect.left
    if (left + toolbarWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - toolbarWidth - margin)
    }
    if (left < margin) {
      left = margin
    }

    let top = rect.bottom + margin
    let placement: 'bottom' | 'top' = 'bottom'
    if (top + toolbarHeight > window.innerHeight - margin && rect.top > toolbarHeight + margin) {
      top = Math.max(margin, rect.top - toolbarHeight - margin)
      placement = 'top'
    }

    setToolbarCoords({ top, left, placement })
  }, [isArabic])

  // Populate contentEditable once on entering edit mode (avoids React cursor jumps or mid-edit resets)
  const savedRef = useRef(saved)
  savedRef.current = saved

  useEffect(() => {
    if (!isEditing) {
      setCaretOverride(null)
      return
    }

    const el = editorRef.current
    if (!el) return

    el.textContent = savedRef.current
    el.focus()
    placeCaretAtEnd(el)

    if (typeof window !== 'undefined') {
      const cs = window.getComputedStyle(el)
      const fill = cs.getPropertyValue('-webkit-text-fill-color')
      if (isTransparentColor(cs.color) || isTransparentColor(fill)) {
        setCaretOverride('var(--primary, #3b82f6)')
      } else {
        setCaretOverride(null)
      }
    }
  }, [isEditing])

  // Track toolbar position while editing
  useEffect(() => {
    if (!isEditing) {
      setToolbarCoords(null)
      return
    }

    updateToolbarCoords()
    const rafId =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(() => updateToolbarCoords())
        : 0

    window.addEventListener('scroll', updateToolbarCoords, true)
    window.addEventListener('resize', updateToolbarCoords)
    return () => {
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId)
      }
      window.removeEventListener('scroll', updateToolbarCoords, true)
      window.removeEventListener('resize', updateToolbarCoords)
    }
  }, [isEditing, updateToolbarCoords])

  // Reposition toolbar when error banner changes its height
  useEffect(() => {
    if (isEditing) {
      updateToolbarCoords()
    }
  }, [isEditing, error, updateToolbarCoords])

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
    const latestDraft = editorRef.current ? readEditableText(editorRef.current, multiline) : draft
    if (latestDraft === saved) {
      setClipboardStatus(null)
      setIsEditing(false)
      return
    }
    // Cancel any in-flight save to prevent a stale response overwriting a newer one
    saveAbortRef.current?.abort()
    saveAbortRef.current = new AbortController()
    const { signal } = saveAbortRef.current

    setDraft(latestDraft)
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
            value: latestDraft,
            locale: targetSaveLocale,
          }),
        })
      } catch (fetchErr: unknown) {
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
      setSaved(latestDraft)
      setClipboardStatus(null)
      setIsEditing(false)
      onSave?.(latestDraft)

      // Sync server state so subsequent re-renders have the correct value
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setLoading(false)
    }
  }, [
    draft,
    saved,
    multiline,
    pageId,
    blockId,
    field,
    locale,
    contextLocale,
    activeLocale,
    onSave,
    router,
  ])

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
      const currentText = editorRef.current ? readEditableText(editorRef.current, multiline) : draft
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(currentText)
        } else if (typeof document !== 'undefined') {
          const helper = document.createElement('textarea')
          helper.value = currentText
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
        editorRef.current?.focus()
      }
    },
    [draft, isArabic, multiline, showClipboardStatus],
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
        const normalizedText = multiline
          ? rawText.replace(/\r\n/g, '\n')
          : rawText.replace(/\r?\n+/g, ' ')
        if (editorRef.current) {
          editorRef.current.textContent = normalizedText
          editorRef.current.focus()
          placeCaretAtEnd(editorRef.current)
        }
        setDraft(normalizedText)
        setError(null)
        showClipboardStatus('pasted')
        updateToolbarCoords()
      } catch {
        setError(
          isArabic
            ? 'تعذر اللصق من الحافظة — انقر داخل النص واستخدم Ctrl+V للصق'
            : 'Clipboard read blocked — click inside the text and press Ctrl+V / Cmd+V',
        )
        editorRef.current?.focus()
      }
    },
    [isArabic, multiline, showClipboardStatus, updateToolbarCoords],
  )

  const handleInlineInput = useCallback(
    (e: React.FormEvent<HTMLElement>) => {
      const next = readEditableText(e.currentTarget, multiline)
      setDraft(next)
      updateToolbarCoords()
    },
    [multiline, updateToolbarCoords],
  )

  // Always force plain text on paste so rich HTML formatting from external sources is stripped
  const handleInlinePaste = useCallback(
    (e: React.ClipboardEvent<HTMLElement>) => {
      e.preventDefault()
      const rawText = e.clipboardData?.getData('text/plain') ?? ''
      const normalized = multiline
        ? rawText.replace(/\r\n/g, '\n')
        : rawText.replace(/\r?\n+/g, ' ')

      const selection = window.getSelection()
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0)
        range.deleteContents()
        const textNode = document.createTextNode(normalized)
        range.insertNode(textNode)
        range.setStartAfter(textNode)
        range.collapse(true)
        selection.removeAllRanges()
        selection.addRange(range)
      } else if (editorRef.current) {
        editorRef.current.textContent = `${editorRef.current.textContent ?? ''}${normalized}`
        placeCaretAtEnd(editorRef.current)
      }

      if (editorRef.current) {
        setDraft(readEditableText(editorRef.current, multiline))
        updateToolbarCoords()
      }
    },
    [multiline, updateToolbarCoords],
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      e.stopPropagation()
      if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        void handleSave()
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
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

  // Active in-place WYSIWYG editing — inherits parent font-size, weight, color, line-height, and alignment
  if (isEditing) {
    const isCopied = clipboardStatus === 'copied'
    const isPasted = clipboardStatus === 'pasted'
    const isEmptyDraft = draft.length === 0
    const placeholderText = placeholder || (isArabic ? 'فارغ' : 'Empty')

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

    const toolbarNode = toolbarCoords ? (
      <div
        ref={toolbarRef}
        data-editable-control="text-toolbar"
        dir={isArabic ? 'rtl' : 'ltr'}
        onMouseDown={(e) => {
          // Keep caret & selection inside the editable text when clicking action buttons
          e.preventDefault()
          e.stopPropagation()
        }}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
        }}
        style={{
          position: 'fixed',
          top: toolbarCoords.top,
          left: toolbarCoords.left,
          zIndex: POPOVER_Z_INDEX,
          maxWidth: 'calc(100vw - 16px)',
          backgroundColor: '#ffffff',
          color: '#0f172a',
          border: '1px solid rgba(148, 163, 184, 0.55)',
          borderRadius: '10px',
          boxShadow: '0 10px 28px rgba(15, 23, 42, 0.22)',
          padding: '6px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          fontSize: '12px',
          fontWeight: 500,
          lineHeight: '1.25',
          letterSpacing: 'normal',
          textTransform: 'none',
        }}
      >
        {error && (
          <div
            id="editable-text-error"
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '6px',
              borderRadius: '6px',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              padding: '4px 8px',
              maxWidth: '300px',
            }}
          >
            <svg
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500"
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
            <span style={{ flex: 1, fontSize: '11px', color: '#b91c1c' }}>{error}</span>
            <button
              type="button"
              onClick={handleDismissError}
              aria-label="Dismiss error"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ef4444',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap' }}>
          <button
            type="button"
            data-editable-action="save"
            onClick={handleSaveClick}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 shadow-xs cursor-pointer"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
            {isArabic ? 'حفظ' : 'Save'}
          </button>

          <button
            type="button"
            data-editable-action="cancel"
            onClick={handleCancelClick}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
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

          <button
            type="button"
            data-editable-action="copy"
            onClick={handleCopy}
            disabled={loading || isEmptyDraft}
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
            className="inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium shadow-xs transition-colors hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            style={clipboardBtnStyle(isCopied)}
          >
            {isCopied ? (
              <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            ) : (
              <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2" strokeWidth={2} />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"
                />
              </svg>
            )}
            <span>{isCopied ? (isArabic ? 'تم النسخ' : 'Copied') : isArabic ? 'نسخ' : 'Copy'}</span>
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
            className="inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium shadow-xs transition-colors hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            style={clipboardBtnStyle(isPasted)}
          >
            {isPasted ? (
              <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            ) : (
              <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <rect width="8" height="4" x="8" y="2" rx="1" ry="1" strokeWidth={2} />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"
                />
              </svg>
            )}
            <span>{isPasted ? (isArabic ? 'تم اللصق' : 'Pasted') : isArabic ? 'لصق' : 'Paste'}</span>
          </button>
        </div>
      </div>
    ) : null

    const InlineTag = Component as React.ElementType

    return (
      <>
        <InlineTag
          key="editing"
          ref={editorRef}
          data-editable="text-active"
          data-empty={isEmptyDraft ? 'true' : 'false'}
          data-placeholder={placeholderText}
          role="textbox"
          aria-multiline={multiline ? 'true' : 'false'}
          aria-label={`Edit ${field}`}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? 'editable-text-error' : undefined}
          contentEditable="plaintext-only"
          suppressContentEditableWarning
          spellCheck
          className={className}
          style={{
            display: 'inline-block',
            minWidth: isEmptyDraft ? '3ch' : undefined,
            maxWidth: '100%',
            whiteSpace: multiline ? 'pre-wrap' : undefined,
            wordBreak: 'break-word',
            caretColor: caretOverride ?? 'currentColor',
          }}
          onInput={handleInlineInput}
          onPaste={handleInlinePaste}
          onKeyDown={handleKeyDown}
          onClick={(e: React.MouseEvent) => {
            e.preventDefault()
            e.stopPropagation()
          }}
        />
        {toolbarNode && typeof document !== 'undefined'
          ? createPortal(toolbarNode, document.body)
          : toolbarNode}
      </>
    )
  }

  // View mode with edit button overlay
  const isEmpty = !saved || saved.trim() === '' || !normalised || normalised.trim() === ''

  const textContent = isEmpty ? (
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
  ) : multiline && typeof saved === 'string' ? (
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
  )

  return (
    <span
      key="view"
      role="group"
      aria-label={`Editable field: ${field}`}
      data-editable="text"
      className="group relative inline-block"
      style={{
        width: 'fit-content',
        maxWidth: '100%',
        outline: '2px dashed #3b82f6',
        outlineOffset: '2px',
        borderRadius: '2px',
      }}
    >
      {textContent}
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
