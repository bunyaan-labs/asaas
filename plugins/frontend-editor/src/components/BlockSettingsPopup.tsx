'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Popover, PopoverTrigger, PopoverContent } from '@bunyaan/ui'
import { BlockSettingsButton } from './BlockSettingsButton'
import { FieldRenderer } from './fields'
import { getCsrfHeaders } from '../utils/csrfClient'
import type {
  BlockSettingsSchema,
  InlineBlockSettingsGetResponse,
  InlineBlockSettingsUpdateResponse,
} from '../types'
import { EDIT_BUTTON_Z_INDEX } from '../utils/constants'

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
 * BlockSettingsPopup — Popover for editing block settings (non-text/image fields).
 *
 * Uses Radix Popover for positioning. Only one popup should be open at a time.
 */
export const BlockSettingsPopup: React.FC<BlockSettingsPopupProps> = ({
  pageId,
  blockId,
  locale,
  open,
  onOpenChange,
}) => {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [schema, setSchema] = useState<BlockSettingsSchema | null>(null)
  const [values, setValues] = useState<Record<string, unknown>>({})
  const [validationErrors, setValidationErrors] = useState<
    Array<{ field: string; message: string }>
  >([])

  // Fetch schema and values when popup opens
  useEffect(() => {
    if (!open) {
      setSchema(null)
      setValues({})
      setError(null)
      setValidationErrors([])
      return
    }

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

        if (!data.success || !data.schema) {
          setError(data.error || 'Failed to load block settings')
          return
        }

        setSchema(data.schema)
        setValues(data.values || {})
      } catch (err) {
        setError('Failed to load block settings')
        console.error('[BlockSettingsPopup] Fetch error:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [open, pageId, blockId, locale])

  const handleFieldChange = useCallback((fieldName: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [fieldName]: value }))
    // Clear validation error for this field
    setValidationErrors((prev) => prev.filter((e) => e.field !== fieldName))
  }, [])

  const handleSave = async () => {
    if (!schema) return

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
          setError('Please fix the validation errors')
        } else {
          setError(data.error || 'Failed to save block settings')
        }
        return
      }

      // Success — close popup and refresh
      onOpenChange(false)
      // Optionally refresh the page to show changes
      window.location.reload()
    } catch (err) {
      setError('Failed to save block settings')
      console.error('[BlockSettingsPopup] Save error:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    onOpenChange(false)
  }

  const getFieldError = (fieldName: string): string | undefined => {
    return validationErrors.find((e) => e.field === fieldName)?.message
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <span>
          <BlockSettingsButton onClick={() => onOpenChange(true)} />
        </span>
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={8}
        className="w-72 p-0 border-0"
        style={{
          backgroundColor: '#1f2937',
          border: '1px solid rgba(255, 255, 255, 0.3)',
          zIndex: EDIT_BUTTON_Z_INDEX + 10,
        }}
      >
        <div className="flex flex-col max-h-[400px]">
          {/* Header */}
          <div className="px-3 py-2 border-b border-gray-700">
            <h3 style={{ fontSize: '14px', fontWeight: 500, color: '#ffffff', margin: 0 }}>
              Block Settings
            </h3>
            {schema && (
              <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '2px', margin: 0 }}>
                {schema.blockType}
              </p>
            )}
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
                No editable settings for this block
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
            <div className="px-3 py-2 border-t border-gray-700 flex gap-2 justify-end">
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
                Cancel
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
                    Saving...
                  </>
                ) : (
                  'Save'
                )}
              </button>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
