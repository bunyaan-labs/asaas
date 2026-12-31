'use client'
import React from 'react'
import type { SuperChatMessage } from '../../hooks/useSuperChat'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface PinnedSuperChatBannerProps {
  superChat: SuperChatMessage
  onDismiss?: () => void
  className?: string
  locale?: LiveKitLocale
}

export function PinnedSuperChatBanner({
  superChat,
  onDismiss,
  className,
  locale,
}: PinnedSuperChatBannerProps) {
  const { t, dir } = useLiveKitLocale(locale)
  return (
    <div
      dir={dir}
      role="status"
      aria-live="polite"
      className={className}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
        padding: '10px 14px',
        borderRadius: 12,
        backgroundColor: `${superChat.color}22`,
        border: `1px solid ${superChat.color}66`,
        color: lkTheme.text,
        fontFamily: lkTheme.fontSans,
        position: 'relative',
      }}
    >
      {/* Avatar */}
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          backgroundColor: superChat.color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          color: '#000',
          fontSize: 15,
          flexShrink: 0,
        }}
      >
        {superChat.senderName[0]?.toUpperCase()}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBlockEnd: 2 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: superChat.color }}>
            {superChat.senderName}
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              backgroundColor: superChat.color,
              color: '#000',
              padding: '1px 7px',
              borderRadius: 20,
            }}
          >
            {superChat.currency} {superChat.amount}
          </span>
        </div>
        {superChat.text && (
          <p style={{ margin: 0, fontSize: 13, color: lkTheme.text, lineHeight: 1.4 }}>
            {superChat.text}
          </p>
        )}
      </div>

      {onDismiss && (
        <button
          type="button"
          aria-label={t.close}
          onClick={onDismiss}
          style={{
            background: 'none',
            border: 'none',
            color: lkTheme.textMuted,
            cursor: 'pointer',
            fontSize: 16,
            padding: 0,
            lineHeight: 1,
          }}
        >
          ✕
        </button>
      )}
    </div>
  )
}
