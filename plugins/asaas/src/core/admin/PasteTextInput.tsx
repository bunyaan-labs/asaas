'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ClipboardPaste } from 'lucide-react'

export type PasteStatus = 'idle' | 'pasted' | 'error'

export type PasteFeedbackKey = 'clipboardEmpty' | 'clipboardUnavailable'

export interface ReadClipboardTextResult {
  status: PasteStatus
  value?: string
  feedbackKey?: PasteFeedbackKey
}

export interface PasteTextInputMessages {
  pasteFromClipboard?: string
  pasted?: string
  clipboardEmpty?: string
  clipboardUnavailable?: string
}

/**
 * Reads text from a Clipboard-like interface and optionally transforms it before applying.
 */
export async function readTextFromClipboard(
  clipboard: Pick<Clipboard, 'readText'> | undefined,
  transform?: (raw: string) => string,
): Promise<ReadClipboardTextResult> {
  if (!clipboard || typeof clipboard.readText !== 'function') {
    return { status: 'error', feedbackKey: 'clipboardUnavailable' }
  }

  try {
    const clipboardText = await clipboard.readText()
    const transformed = transform ? transform(clipboardText) : clipboardText.trim()
    if (!transformed) {
      return { status: 'error', feedbackKey: 'clipboardEmpty' }
    }
    return { status: 'pasted', value: transformed }
  } catch {
    return { status: 'error', feedbackKey: 'clipboardUnavailable' }
  }
}

export interface PasteTextInputProps {
  id?: string
  name?: string
  type?: React.HTMLInputTypeAttribute
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  autoComplete?: string
  disabled?: boolean
  readOnly?: boolean
  rtl?: boolean
  inputRef?: React.RefObject<HTMLInputElement | null>
  transformPastedText?: (raw: string) => string
  messages?: PasteTextInputMessages
  wrapperClassName?: string
  inputClassName?: string
  buttonClassName?: string
  onClipboardFeedback?: (key: PasteFeedbackKey, message: string) => void
}

const DEFAULT_MESSAGES: Required<PasteTextInputMessages> = {
  pasteFromClipboard: 'Paste from clipboard',
  pasted: 'Pasted from clipboard',
  clipboardEmpty: 'Clipboard is empty',
  clipboardUnavailable: 'Clipboard access unavailable — press Ctrl+V to paste',
}

/**
 * Reusable text input with an inline clipboard paste button positioned at the inline end.
 */
export const PasteTextInput: React.FC<PasteTextInputProps> = ({
  id,
  name,
  type = 'text',
  value = '',
  onChange,
  placeholder,
  autoComplete = 'off',
  disabled = false,
  readOnly = false,
  rtl,
  inputRef: externalInputRef,
  transformPastedText,
  messages,
  wrapperClassName = 'asaas-paste-text-input-wrap',
  inputClassName,
  buttonClassName = 'asaas-paste-text-btn',
  onClipboardFeedback,
}) => {
  const internalInputRef = useRef<HTMLInputElement>(null)
  const resolvedInputRef = externalInputRef ?? internalInputRef
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [pasteStatus, setPasteStatus] = useState<PasteStatus>('idle')

  const isLocked = Boolean(readOnly || disabled)
  const mergedMessages: Required<PasteTextInputMessages> = {
    pasteFromClipboard: messages?.pasteFromClipboard ?? DEFAULT_MESSAGES.pasteFromClipboard,
    pasted: messages?.pasted ?? DEFAULT_MESSAGES.pasted,
    clipboardEmpty: messages?.clipboardEmpty ?? DEFAULT_MESSAGES.clipboardEmpty,
    clipboardUnavailable: messages?.clipboardUnavailable ?? DEFAULT_MESSAGES.clipboardUnavailable,
  }

  const scheduleResetStatus = useCallback(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current)
    }
    resetTimerRef.current = setTimeout(() => {
      setPasteStatus('idle')
      resetTimerRef.current = null
    }, 1800)
  }, [])

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  const handlePaste = useCallback(async () => {
    if (isLocked) return

    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
    const result = await readTextFromClipboard(clipboard, transformPastedText)

    if (result.status === 'pasted' && result.value) {
      onChange(result.value)
      setPasteStatus('pasted')
      scheduleResetStatus()
      resolvedInputRef.current?.focus()
      return
    }

    setPasteStatus('error')
    scheduleResetStatus()
    if (result.feedbackKey && onClipboardFeedback) {
      onClipboardFeedback(result.feedbackKey, mergedMessages[result.feedbackKey])
    }
    resolvedInputRef.current?.focus()
  }, [
    isLocked,
    mergedMessages,
    onChange,
    onClipboardFeedback,
    resolvedInputRef,
    scheduleResetStatus,
    transformPastedText,
  ])

  const buttonTitle =
    pasteStatus === 'pasted'
      ? mergedMessages.pasted
      : pasteStatus === 'error'
        ? mergedMessages.clipboardUnavailable
        : mergedMessages.pasteFromClipboard

  return (
    <div
      className={wrapperClassName}
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        width: '100%',
      }}
    >
      <input
        ref={resolvedInputRef}
        id={id}
        name={name}
        type={type}
        className={inputClassName}
        data-rtl={rtl}
        disabled={isLocked}
        readOnly={isLocked}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={typeof value === 'string' ? value : ''}
        onChange={(e) => {
          if (!isLocked) {
            if (pasteStatus !== 'idle') {
              setPasteStatus('idle')
            }
            onChange(e.target.value)
          }
        }}
        style={{
          width: '100%',
          paddingInlineEnd: '2.5rem',
        }}
      />

      <button
        type="button"
        className={buttonClassName}
        onClick={handlePaste}
        disabled={isLocked}
        aria-label={buttonTitle}
        title={buttonTitle}
        data-paste-status={pasteStatus}
        style={{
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
          borderRadius: 'var(--style-radius-s, 3px)',
          background:
            pasteStatus === 'pasted'
              ? 'var(--theme-success-100, rgba(34, 197, 94, 0.14))'
              : pasteStatus === 'error'
                ? 'var(--theme-error-100, rgba(239, 68, 68, 0.14))'
                : 'transparent',
          color:
            pasteStatus === 'pasted'
              ? 'var(--theme-success-500, #16a34a)'
              : pasteStatus === 'error'
                ? 'var(--theme-error-500, #ef4444)'
                : 'var(--theme-elevation-500, #6b7280)',
          cursor: isLocked ? 'not-allowed' : 'pointer',
          opacity: isLocked ? 0.45 : 1,
          transition: 'background-color 120ms ease, color 120ms ease, border-color 120ms ease',
        }}
        onMouseEnter={(e) => {
          if (isLocked || pasteStatus !== 'idle') return
          e.currentTarget.style.background = 'var(--theme-elevation-100, rgba(0, 0, 0, 0.06))'
          e.currentTarget.style.color = 'var(--theme-elevation-800, #111827)'
        }}
        onMouseLeave={(e) => {
          if (pasteStatus !== 'idle') return
          e.currentTarget.style.background = 'transparent'
          e.currentTarget.style.color = 'var(--theme-elevation-500, #6b7280)'
        }}
      >
        {pasteStatus === 'pasted' ? (
          <Check size={15} strokeWidth={2.2} aria-hidden="true" />
        ) : (
          <ClipboardPaste size={15} strokeWidth={1.9} aria-hidden="true" />
        )}
      </button>
    </div>
  )
}
