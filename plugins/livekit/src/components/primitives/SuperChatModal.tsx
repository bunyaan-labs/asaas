'use client'
import React, { useState } from 'react'

export interface SuperChatModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSend: (options: { text: string; amount: number; currency: string }) => Promise<void>
  currency?: string
  isProcessing?: boolean
}

const AMOUNT_PRESETS = [2, 5, 10, 20, 50, 100]

export function SuperChatModal({
  open,
  onOpenChange,
  onSend,
  currency = 'USD',
  isProcessing = false,
}: SuperChatModalProps) {
  const [amount, setAmount] = useState(5)
  const [text, setText] = useState('')

  if (!open) return null

  const color =
    amount >= 100
      ? '#fbbf24'
      : amount >= 50
        ? '#a855f7'
        : amount >= 20
          ? '#3b82f6'
          : amount >= 5
            ? '#22c55e'
            : '#94a3b8'

  const handleSend = async () => {
    await onSend({ text, amount, currency })
    setText('')
    onOpenChange(false)
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.65)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        zIndex: 10000,
        padding: '0 0 24px',
      }}
    >
      <div
        style={{
          backgroundColor: '#1e293b',
          borderRadius: 20,
          padding: 24,
          width: '100%',
          maxWidth: 420,
          color: '#fff',
          boxShadow: '0 -4px 32px rgba(0,0,0,0.5)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 20,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Send Super Chat</h3>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 20 }}
          >
            ✕
          </button>
        </div>

        {/* Amount presets */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {AMOUNT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmount(preset)}
              style={{
                padding: '6px 14px',
                borderRadius: 20,
                border: amount === preset ? `2px solid ${color}` : '2px solid rgba(255,255,255,0.1)',
                backgroundColor: amount === preset ? `${color}22` : 'rgba(255,255,255,0.05)',
                color: amount === preset ? color : '#94a3b8',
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
          placeholder="Add a message (optional)…"
          style={{
            width: '100%',
            padding: '10px 12px',
            backgroundColor: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 10,
            color: '#fff',
            fontSize: 14,
            resize: 'none',
            marginBottom: 16,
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
          {isProcessing ? 'Sending…' : `Send ${currency} ${amount} Super Chat`}
        </button>
      </div>
    </div>
  )
}
