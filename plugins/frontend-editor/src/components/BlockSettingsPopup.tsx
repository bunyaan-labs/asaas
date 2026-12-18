'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  Button,
} from '@bunyaan/ui'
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
  const [validationErrors, setValidationErrors] = useState<Array<{ field: string; message: string }>>([])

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
          zIndex: EDIT_BUTTON_Z_INDEX + 10,
        }}
      >
        <div className="flex flex-col max-h-[400px]">
          {/* Header */}
          <div className="px-3 py-2 border-b border-gray-700">
            <h3 className="text-sm font-medium text-white">Block Settings</h3>
            {schema && (
              <p className="text-xs text-gray-400 mt-0.5">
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
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8z"
                  />
                </svg>
              </div>
            )}

            {!loading && error && (
              <div className="text-red-400 text-xs py-2" role="alert">
                {error}
              </div>
            )}

            {!loading && schema && schema.fields.length === 0 && (
              <div className="text-gray-400 text-xs py-4 text-center">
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
                    />
                    {getFieldError(field.name) && (
                      <p className="text-red-400 text-xs mt-1">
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
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCancel}
                disabled={saving}
                className="text-gray-300 hover:text-white hover:bg-gray-700"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleSave}
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {saving ? (
                  <>
                    <svg
                      className="h-3 w-3 animate-spin mr-1"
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
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8z"
                      />
                    </svg>
                    Saving...
                  </>
                ) : (
                  'Save'
                )}
              </Button>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
