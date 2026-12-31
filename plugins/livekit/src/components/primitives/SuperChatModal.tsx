'use client'
import React, { useRef, useState } from 'react'
import { useEscapeKey, useFocusTrap } from '../a11y'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface SuperChatModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSend: (options: { text: string; amount: number; currency: string }) => Promise<void>
  currency?: string
  isProcessing?: boolean
  locale?: LiveKitLocale
}

const AMOUNT_PRESETS = [2, 5, 10, 20, 50, 100]

export function SuperChatModal({
  open,
  onOpenChange,
  onSend,
  currency = 'USD',
  isProcessing = false,
  locale,
}: SuperChatModalProps) {
  const [amount, setAmount] = useState(5)
  const [text, setText] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)
  const { t, dir } = useLiveKitLocale(locale)
  useEscapeKey(open, () => onOpenChange(false))
  useFocusTrap(open, dialogRef)

  if (!open) return null

  const color =
    amount >= 100
      ? '#fbbf24'
      : amount >= 50
        ? '#a855f7'
        : amount >= 20
          ? '#3b82f6'
          : amount >= 5
            ? lkTheme.success
            : lkTheme.textMuted

  const handleSend = async () => {
    await onSend({ text, amount, currency })
    setText('')
    onOpenChange(false)
  }

  return (
    <div
      dir={dir}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: lkTheme.overlay,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        zIndex: 10000,
        paddingBlockEnd: 24,
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t.sendSuperChat}
        style={{
          backgroundColor: lkTheme.surfaceElevated,
          borderRadius: 20,
          padding: 24,
          width: '100%',
          maxWidth: 420,
          color: lkTheme.surfaceElevatedText,
          fontFamily: lkTheme.fontSans,
          border: `1px solid ${lkTheme.border}`,
          boxShadow: '0 -4px 32px rgba(0,0,0,0.5)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBlockEnd: 20,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{t.sendSuperChat}</h3>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => onOpenChange(false)}
            style={{ background: 'none', border: 'none', color: lkTheme.textMuted, cursor: 'pointer', fontSize: 20 }}
          >
            ✕
          </button>
        </div>

        {/* Amount presets */}
        <div style={{ display: 'flex', gap: 8, marginBlockEnd: 16, flexWrap: 'wrap' }}>
          {AMOUNT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmount(preset)}
              style={{
                padding: '6px 14px',
                borderRadius: 20,
                border: amount === preset ? `2px solid ${color}` : `2px solid ${lkTheme.border}`,
                backgroundColor: amount === preset ? `${color}22` : lkTheme.surfaceSubtle,
                color: amount === preset ? color : lkTheme.textMuted,
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              {currency} {preset}
            </button>
          ))}
        </div>

        {/* Message */}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={150}
          rows={3}
          aria-label={t.addMessage}
          placeholder={t.addMessage}
          style={{
            width: '100%',
            padding: '10px 12px',
            backgroundColor: lkTheme.bg,
            border: `1px solid ${lkTheme.input}`,
            borderRadius: 10,
            color: lkTheme.text,
            fontSize: 14,
            resize: 'none',
            marginBlockEnd: 16,
            boxSizing: 'border-box',
          }}
        />

        {/* Send */}
        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={isProcessing}
          style={{
            width: '100%',
            padding: '12px',
            backgroundColor: color,
            color: '#000',
            border: 'none',
            borderRadius: 10,
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: 16,
            opacity: isProcessing ? 0.7 : 1,
          }}
        >
          {isProcessing ? t.sending : `${t.sendSuperChat} (${currency} ${amount})`}
        </button>
      </div>
    </div>
  )
}
