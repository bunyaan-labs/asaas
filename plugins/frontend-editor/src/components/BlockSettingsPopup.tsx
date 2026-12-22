'use client'

import React, { useState, useEffect, useCallback, useRef, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { isRtlLocale } from '@bunyaan/locale-utils'
import { useFrontendEdit } from '../FrontendEdit.provider'
import { BlockSettingsButton } from './BlockSettingsButton'
import { FieldRenderer } from './fields'
import { getCsrfHeaders } from '../utils/csrfClient'
import {
  coercePreviewFieldValue,
  findFieldSchemaByName,
  isDebouncedPreviewFieldType,
} from '../utils/blockPreview'
import type {
  BlockSettingsSchema,
  InlineBlockSettingsGetResponse,
  InlineBlockSettingsUpdateResponse,
} from '../types'
import { EDIT_BUTTON_Z_INDEX } from '../utils/constants'

const PREVIEW_DEBOUNCE_MS = 250
const REFRESH_FALLBACK_CLEAR_MS = 4000

export interface BlockSettingsPopupProps {
  /** ID of the Page document this block belongs to */
  pageId: string | number
  /** ID of the block inside page.layout[] */
  blockId: string
  /** Locale code to pass to the endpoint */
  locale?: string
  /** Whether the popup is open */
  open: boolean
  /** Callback when popup should open/close */
  onOpenChange: (open: boolean) => void
}

/**
 * BlockSettingsPopup — Floating side panel for editing block settings
 * (non-text/image fields) with instant client-side live preview.
 *
 * Uses a fixed portal panel so block layout changes during live preview never
 * move or clip the controls. Closing or canceling reverts unsaved preview
 * overrides immediately; saving persists changes and calls `router.refresh()`.
 */
export const BlockSettingsPopup: React.FC<BlockSettingsPopupProps> = ({
  pageId,
  blockId,
  locale,
  open,
  onOpenChange,
}) => {
  const {
    locale: contextLocale,
    setBlockPreviewField,
    clearBlockPreview,
    isBlockPreviewable,
  } = useFrontendEdit()
  const router = useRouter()
  const isArabic = isRtlLocale(locale || contextLocale)

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [schema, setSchema] = useState<BlockSettingsSchema | null>(null)
  const [values, setValues] = useState<Record<string, unknown>>({})
  const [validationErrors, setValidationErrors] = useState<
    Array<{ field: string; message: string }>
  >([])
  const [isRefreshing, startRefreshTransition] = useTransition()

  const debounceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const waitingForRefreshRef = useRef(false)
  const wasRefreshingRef = useRef(false)
  const fallbackClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevOpenRef = useRef(open)

  const cancelPendingPreviewTimers = useCallback(() => {
    for (const timer of debounceTimersRef.current.values()) {
      clearTimeout(timer)
    }
    debounceTimersRef.current.clear()
  }, [])

  const clearFallbackTimer = useCallback(() => {
    if (fallbackClearTimerRef.current) {
      clearTimeout(fallbackClearTimerRef.current)
      fallbackClearTimerRef.current = null
    }
  }, [])

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      cancelPendingPreviewTimers()
      clearFallbackTimer()
    }
  }, [cancelPendingPreviewTimers, clearFallbackTimer])

  // Clear preview overrides once router.refresh() completes after a save,
  // avoiding a flash back to the previous server-rendered values.
  useEffect(() => {
    if (isRefreshing) {
      wasRefreshingRef.current = true
      return
    }
    if (wasRefreshingRef.current && waitingForRefreshRef.current) {
      wasRefreshingRef.current = false
      waitingForRefreshRef.current = false
      clearFallbackTimer()
      clearBlockPreview(blockId)
    }
  }, [isRefreshing, blockId, clearBlockPreview, clearFallbackTimer])

  // Fetch schema and values when panel opens; revert preview when closed without saving
  useEffect(() => {
    const wasOpen = prevOpenRef.current
    prevOpenRef.current = open

    if (!open) {
      cancelPendingPreviewTimers()
      if (wasOpen && !waitingForRefreshRef.current) {
        clearBlockPreview(blockId)
      }
      setSchema(null)
      setValues({})
      setError(null)
      setValidationErrors([])
      return
    }

    // Reopening starts a fresh editing session
    waitingForRefreshRef.current = false
    wasRefreshingRef.current = false
    clearFallbackTimer()

    let cancelled = false

    const fetchData = async () => {
      setLoading(true)
      setError(null)

      try {
        const params = new URLSearchParams({
          pageId: String(pageId),
          blockId,
        })
        if (locale) params.set('locale', locale)

        const res = await fetch(`/api/inline-block-settings?${params.toString()}`, {
          method: 'GET',
          credentials: 'include',
        })

        const data: InlineBlockSettingsGetResponse = await res.json()
        if (cancelled) return

        if (!data.success || !data.schema) {
          setError(
            data.error || (isArabic ? 'تعذر تحميل إعدادات الكتلة' : 'Failed to load block settings'),
          )
          return
        }

        setSchema(data.schema)
        setValues(data.values || {})
      } catch (err) {
        if (cancelled) return
        setError(isArabic ? 'تعذر تحميل إعدادات الكتلة' : 'Failed to load block settings')
        console.error('[BlockSettingsPopup] Fetch error:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchData()

    return () => {
      cancelled = true
    }
  }, [
    open,
    pageId,
    blockId,
    locale,
    isArabic,
    cancelPendingPreviewTimers,
    clearBlockPreview,
    clearFallbackTimer,
  ])

  const previewable = schema ? isBlockPreviewable(schema.blockType) : null

  const handleFieldChange = useCallback(
    (fieldName: string, value: unknown) => {
      setValues((prev) => ({ ...prev, [fieldName]: value }))
      setValidationErrors((prev) => prev.filter((e) => e.field !== fieldName))

      if (!schema || !isBlockPreviewable(schema.blockType)) {
        return
      }

      const fieldSchema = findFieldSchemaByName(schema.fields, fieldName)
      const coerced = coercePreviewFieldValue(fieldSchema?.type, value)

      const existingTimer = debounceTimersRef.current.get(fieldName)
      if (existingTimer) {
        clearTimeout(existingTimer)
        debounceTimersRef.current.delete(fieldName)
      }

      if (isDebouncedPreviewFieldType(fieldSchema?.type)) {
        const timer = setTimeout(() => {
          debounceTimersRef.current.delete(fieldName)
          setBlockPreviewField(blockId, fieldName, coerced)
        }, PREVIEW_DEBOUNCE_MS)
        debounceTimersRef.current.set(fieldName, timer)
      } else {
        setBlockPreviewField(blockId, fieldName, coerced)
      }
    },
    [schema, isBlockPreviewable, setBlockPreviewField, blockId],
  )

  const handleCancel = useCallback(() => {
    cancelPendingPreviewTimers()
    waitingForRefreshRef.current = false
    clearFallbackTimer()
    clearBlockPreview(blockId)
    onOpenChange(false)
  }, [cancelPendingPreviewTimers, clearFallbackTimer, clearBlockPreview, blockId, onOpenChange])

  // Escape key cancels and reverts live preview
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        e.preventDefault()
        handleCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, saving, handleCancel])

  const handleSave = async () => {
    if (!schema) return

    cancelPendingPreviewTimers()
    setSaving(true)
    setError(null)
    setValidationErrors([])

    try {
      const res = await fetch('/api/inline-block-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        credentials: 'include',
        body: JSON.stringify({
          pageId: String(pageId),
          blockId,
          locale,
          values,
        }),
      })

      const data: InlineBlockSettingsUpdateResponse = await res.json()

      if (!data.success) {
        if (data.validationErrors && data.validationErrors.length > 0) {
          setValidationErrors(data.validationErrors)
          setError(
            isArabic ? 'يرجى تصحيح أخطاء التحقق' : 'Please fix the validation errors',
          )
        } else {
          setError(
            data.error ||
              (isArabic ? 'تعذر حفظ إعدادات الكتلة' : 'Failed to save block settings'),
          )
        }
        return
      }

      // Apply saved values into preview immediately (in case a debounced keystroke was flushed)
      if (previewable) {
        for (const [fieldName, rawVal] of Object.entries(values)) {
          const fieldSchema = findFieldSchemaByName(schema.fields, fieldName)
          setBlockPreviewField(
            blockId,
            fieldName,
            coercePreviewFieldValue(fieldSchema?.type, rawVal),
          )
        }
        waitingForRefreshRef.current = true
        wasRefreshingRef.current = false
        clearFallbackTimer()
        fallbackClearTimerRef.current = setTimeout(() => {
          waitingForRefreshRef.current = false
          wasRefreshingRef.current = false
          fallbackClearTimerRef.current = null
          clearBlockPreview(blockId)
        }, REFRESH_FALLBACK_CLEAR_MS)
      }

      onOpenChange(false)
      startRefreshTransition(() => {
        router.refresh()
      })
    } catch (err) {
      setError(isArabic ? 'تعذر حفظ إعدادات الكتلة' : 'Failed to save block settings')
      console.error('[BlockSettingsPopup] Save error:', err)
    } finally {
      setSaving(false)
    }
  }

  const getFieldError = (fieldName: string): string | undefined => {
    return validationErrors.find((e) => e.field === fieldName)?.message
  }

  const panelNode = open ? (
    <div
      role="dialog"
      aria-label={isArabic ? 'إعدادات الكتلة' : 'Block Settings'}
      dir={isArabic ? 'rtl' : 'ltr'}
      data-editable-control="block-settings-panel"
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: '5.5rem',
        insetInlineStart: '1.25rem',
        width: '19rem',
        maxWidth: 'calc(100vw - 2.5rem)',
        maxHeight: 'calc(100vh - 7rem)',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#1f2937',
        border: '1px solid rgba(255, 255, 255, 0.25)',
        borderRadius: '10px',
        boxShadow: '0 20px 45px rgba(0, 0, 0, 0.45)',
        zIndex: EDIT_BUTTON_Z_INDEX + 10,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        className="px-3 py-2.5 border-b border-gray-700 flex items-start justify-between gap-2"
        style={{ backgroundColor: '#111827' }}
      >
        <div className="min-w-0">
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#ffffff', margin: 0 }}>
            {isArabic ? 'إعدادات الكتلة' : 'Block Settings'}
          </h3>
          {schema && (
            <p style={{ fontSize: '11px', color: '#9ca3af', marginTop: '2px', marginBottom: 0 }}>
              {schema.blockType}
            </p>
          )}
          {!loading && schema && previewable !== null && (
            <div
              data-testid="block-settings-preview-status"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                marginTop: '6px',
                padding: '2px 8px',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 500,
                backgroundColor: previewable
                  ? 'rgba(16, 185, 129, 0.15)'
                  : 'rgba(245, 158, 11, 0.15)',
                color: previewable ? '#6ee7b7' : '#fcd34d',
                border: previewable
                  ? '1px solid rgba(16, 185, 129, 0.35)'
                  : '1px solid rgba(245, 158, 11, 0.35)',
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '9999px',
                  backgroundColor: previewable ? '#10b981' : '#f59e0b',
                  flexShrink: 0,
                }}
              />
              <span>
                {previewable
                  ? isArabic
                    ? 'معاينة حية نشطة'
                    : 'Live preview active'
                  : isArabic
                    ? 'المعاينة بعد الحفظ (كتلة من الخادم)'
                    : 'Preview after save (server block)'}
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={handleCancel}
          disabled={saving}
          aria-label={isArabic ? 'إغلاق وإلغاء التغييرات' : 'Close and revert changes'}
          title={isArabic ? 'إغلاق وإلغاء التغييرات' : 'Close and revert changes'}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#9ca3af',
            cursor: saving ? 'not-allowed' : 'pointer',
            padding: '4px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {loading && (
          <div className="flex items-center justify-center py-8">
            <svg
              className="h-5 w-5 animate-spin text-gray-400"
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
          </div>
        )}

        {!loading && error && (
          <div style={{ color: '#f87171', fontSize: '12px', padding: '8px 0' }} role="alert">
            {error}
          </div>
        )}

        {!loading && schema && schema.fields.length === 0 && (
          <div
            style={{
              color: '#9ca3af',
              fontSize: '12px',
              padding: '16px 0',
              textAlign: 'center',
            }}
          >
            {isArabic ? 'لا توجد إعدادات قابلة للتعديل لهذه الكتلة' : 'No editable settings for this block'}
          </div>
        )}

        {!loading && schema && schema.fields.length > 0 && (
          <div className="flex flex-col gap-3">
            {schema.fields.map((field) => (
              <div key={field.name}>
                <FieldRenderer
                  field={field}
                  value={values[field.name]}
                  onChange={(value) => handleFieldChange(field.name, value)}
                  getValue={(path) => values[path]}
                  onChangeByPath={(path, value) => handleFieldChange(path, value)}
                  allValues={values}
                  isTopLevel={true}
                />
                {getFieldError(field.name) && (
                  <p style={{ color: '#f87171', fontSize: '12px', marginTop: '4px' }}>
                    {getFieldError(field.name)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      {!loading && schema && schema.fields.length > 0 && (
        <div
          className="px-3 py-2.5 border-t border-gray-700 flex gap-2 justify-end"
          style={{ backgroundColor: '#111827' }}
        >
          <button
            type="button"
            onClick={handleCancel}
            disabled={saving}
            style={{
              padding: '6px 12px',
              fontSize: '13px',
              fontWeight: 500,
              color: '#d1d5db',
              backgroundColor: 'transparent',
              border: '1px solid #6b7280',
              borderRadius: '6px',
              cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.5 : 1,
            }}
          >
            {isArabic ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: '6px 12px',
              fontSize: '13px',
              fontWeight: 500,
              color: '#ffffff',
              backgroundColor: '#2563eb',
              border: '1px solid #3b82f6',
              borderRadius: '6px',
              cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.7 : 1,
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            {saving ? (
              <>
                <svg
                  style={{
                    width: '12px',
                    height: '12px',
                    animation: 'spin 1s linear infinite',
                  }}
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    style={{ opacity: 0.25 }}
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    style={{ opacity: 0.75 }}
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8z"
                  />
                </svg>
                {isArabic ? 'جارٍ الحفظ…' : 'Saving...'}
              </>
            ) : isArabic ? (
              'حفظ'
            ) : (
              'Save'
            )}
          </button>
        </div>
      )}
    </div>
  ) : null

  return (
    <>
      <BlockSettingsButton onClick={() => onOpenChange(!open)} />
      {panelNode && typeof document !== 'undefined'
        ? createPortal(panelNode, document.body)
        : panelNode}
    </>
  )
}
