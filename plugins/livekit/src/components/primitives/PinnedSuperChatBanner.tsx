'use client'
import React from 'react'
import type { SuperChatMessage } from '../../hooks/useSuperChat'

export interface PinnedSuperChatBannerProps {
  superChat: SuperChatMessage
  onDismiss?: () => void
  className?: string
}

export function PinnedSuperChatBanner({
  superChat,
  onDismiss,
  className,
}: PinnedSuperChatBannerProps) {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
        padding: '10px 14px',
        borderRadius: 12,
        backgroundColor: `${superChat.color}22`,
        border: `1px solid ${superChat.color}66`,
        color: '#fff',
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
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
          <p style={{ margin: 0, fontSize: 13, color: '#e2e8f0', lineHeight: 1.4 }}>
            {superChat.text}
          </p>
        )}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          style={{
            background: 'none',
            border: 'none',
            color: '#64748b',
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
