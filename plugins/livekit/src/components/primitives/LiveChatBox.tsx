'use client'
import React, { useState, useRef, useEffect } from 'react'
import { useLiveChat } from '../../hooks/useLiveChat'
import {
  MAX_CHAT_MESSAGE_CHARS,
  MAX_CHAT_MESSAGE_WORDS,
  validateChatMessage,
} from '../../utils/chatMessage'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'

export interface LiveChatBoxProps {
  className?: string
  style?: React.CSSProperties
  placeholder?: string
  locale?: LiveKitLocale
  /** Display style: standard sidebar `panel` or floating video-bottom `overlay`. */
  variant?: 'panel' | 'overlay'
  /** Maximum allowed words per message (defaults to 10 words). */
  maxWords?: number
  /** Optional node rendered between stacked messages and input (used in `overlay` mode). */
  aboveInput?: React.ReactNode
}

export function LiveChatBox({
  className,
  style,
  placeholder,
  locale: explicitLocale,
  variant = 'panel',
  maxWords = MAX_CHAT_MESSAGE_WORDS,
  aboveInput,
}: LiveChatBoxProps) {
  const { dir, t } = useLiveKitLocale(explicitLocale)
  const { messages, sendMessage, clearUnread } = useLiveChat()
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  const validation = validateChatMessage(input, maxWords)
  const canSend = validation.ok && input.trim().length > 0

  useEffect(() => {
    clearUnread()
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, clearUnread])

  const handleSend = () => {
    if (!canSend) return
    sendMessage(input.trim())
    setInput('')
  }

  if (variant === 'overlay') {
    return (
      <div
        dir={dir}
        data-testid="lk-broadcast-chat-overlay"
        className={className}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          width: '100%',
          ...style,
        }}
      >
        {messages.length > 0 && (
          <div
            role="log"
            aria-live="polite"
            aria-label={t.broadcastChat}
            className="lk-broadcast-chat-feed"
            data-testid="lk-broadcast-chat-messages"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                data-testid="lk-broadcast-chat-msg"
                style={{
                  alignSelf: 'flex-end',
                  maxWidth: '92%',
                  padding: '5px 10px',
                  borderRadius: 12,
                  backgroundColor: msg.isLocal ? lkTheme.primary : lkTheme.overlay,
                  color: msg.isLocal ? lkTheme.primaryText : lkTheme.overlayText,
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  backdropFilter: 'blur(8px)',
                  fontSize: 12,
                  lineHeight: 1.3,
                  wordBreak: 'break-word',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
                }}
              >
                <span
                  style={{
                    fontWeight: 700,
                    marginInlineEnd: 5,
                    color: msg.isLocal ? lkTheme.primaryText : lkTheme.overlayTextMuted,
                  }}
                >
                  {msg.name}:
                </span>
                <span>{msg.text}</span>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        )}

        {aboveInput}

        {validation.exceeded && (
          <div
            role="alert"
            data-testid="lk-chat-word-limit"
            style={{
              alignSelf: 'flex-end',
              padding: '3px 9px',
              borderRadius: 999,
              backgroundColor: lkTheme.danger,
              color: lkTheme.dangerText,
              fontSize: 11,
              fontWeight: 600,
            }}
          >
            {validation.wordCount}/{validation.maxWords} · {t.maxWordsLimit}
          </div>
        )}

        <form
          data-testid="lk-broadcast-chat-form"
          onSubmit={(e) => {
            e.preventDefault()
            handleSend()
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 4px 4px 12px',
            borderRadius: 999,
            backgroundColor: lkTheme.overlay,
            border: '1px solid rgba(255, 255, 255, 0.2)',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.3)',
          }}
        >
          <input
            type="text"
            data-testid="lk-broadcast-chat-input"
            maxLength={MAX_CHAT_MESSAGE_CHARS}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={placeholder ?? t.sendMessage}
            aria-label={placeholder ?? t.sendMessage}
            style={{
              flex: 1,
              minWidth: 0,
              background: 'transparent',
              border: 'none',
              color: lkTheme.overlayText,
              fontSize: 13,
              outline: 'none',
              padding: '5px 0',
            }}
          />
          <button
            type="submit"
            data-testid="lk-broadcast-chat-send"
            disabled={!canSend}
            style={{
              flexShrink: 0,
              padding: '6px 14px',
              borderRadius: 999,
              border: 'none',
              backgroundColor: lkTheme.primary,
              color: lkTheme.primaryText,
              fontSize: 12,
              fontWeight: 600,
              cursor: canSend ? 'pointer' : 'default',
              opacity: canSend ? 1 : 0.6,
              touchAction: 'manipulation',
            }}
          >
            {t.send}
          </button>
        </form>
      </div>
    )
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

      {/* Word limit notice */}
      {validation.exceeded && (
        <div
          role="alert"
          data-testid="lk-chat-word-limit"
          style={{
            padding: '4px 10px',
            backgroundColor: lkTheme.danger,
            color: lkTheme.dangerText,
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {validation.wordCount}/{validation.maxWords} · {t.maxWordsLimit}
        </div>
      )}

      {/* Input */}
      <div style={{ padding: '8px', borderTop: `1px solid ${lkTheme.border}`, display: 'flex', gap: 8 }}>
        <input
          type="text"
          maxLength={MAX_CHAT_MESSAGE_CHARS}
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
            border: `1px solid ${lkTheme.input}`,
            backgroundColor: lkTheme.bg,
            color: lkTheme.text,
            fontSize: 13,
            outline: 'none',
          }}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!canSend}
          style={{
            padding: '8px 14px',
            backgroundColor: lkTheme.primary,
            color: lkTheme.primaryText,
            border: 'none',
            borderRadius: 8,
            cursor: canSend ? 'pointer' : 'default',
            fontWeight: 600,
            fontSize: 13,
            opacity: canSend ? 1 : 0.6,
          }}
        >
          {t.send}
        </button>
      </div>
    </div>
  )
}
