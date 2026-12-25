'use client'
import React, { useState, useRef, useEffect } from 'react'
import { useLiveChat } from '../../hooks/useLiveChat'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'

export interface LiveChatBoxProps {
  className?: string
  style?: React.CSSProperties
  placeholder?: string
  locale?: LiveKitLocale
}

export function LiveChatBox({ className, style, placeholder, locale: explicitLocale }: LiveChatBoxProps) {
  const { dir, t } = useLiveKitLocale(explicitLocale)
  const { messages, sendMessage, clearUnread } = useLiveChat()
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    clearUnread()
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, clearUnread])

  const handleSend = () => {
    if (!input.trim()) return
    sendMessage(input.trim())
    setInput('')
  }

  return (
    <div
      dir={dir}
      className={className}
      style={{ display: 'flex', flexDirection: 'column', height: '100%', ...style }}
    >
      {/* Messages */}
      <div
        role="log"
        aria-live="polite"
        style={{ flex: 1, overflowY: 'auto', padding: '8px', display: 'flex', flexDirection: 'column', gap: 8 }}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: msg.isLocal ? 'flex-end' : 'flex-start',
            }}
          >
            <span style={{ fontSize: 11, color: lkTheme.textMuted, marginBottom: 2 }}>{msg.name}</span>
            <div
              style={{
                maxWidth: '80%',
                padding: '6px 10px',
                borderRadius: 10,
                backgroundColor: msg.isLocal ? lkTheme.primary : lkTheme.surfaceSubtle,
                color: msg.isLocal ? lkTheme.primaryText : lkTheme.text,
                fontSize: 13,
                wordBreak: 'break-word',
              }}
            >
              {msg.text}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{ padding: '8px', borderTop: `1px solid ${lkTheme.border}`, display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSend()
          }}
          placeholder={placeholder ?? t.sendMessage}
          aria-label={placeholder ?? t.sendMessage}
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: 8,
            border: `1px solid ${lkTheme.border}`,
            backgroundColor: lkTheme.surfaceSubtle,
            color: lkTheme.text,
            fontSize: 13,
            outline: 'none',
          }}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!input.trim()}
          style={{
            padding: '8px 14px',
            backgroundColor: lkTheme.primary,
            color: lkTheme.primaryText,
            border: 'none',
            borderRadius: 8,
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: 13,
            opacity: input.trim() ? 1 : 0.6,
          }}
        >
          {t.send}
        </button>
      </div>
    </div>
  )
}
