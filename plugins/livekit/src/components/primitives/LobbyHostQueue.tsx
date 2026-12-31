'use client'
import React from 'react'
import type { WaitingParticipant } from '../../hooks/useLiveLobby'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface LobbyHostQueueProps {
  waitingParticipants: WaitingParticipant[]
  onAdmit: (identity: string) => void
  onAdmitAll: () => void
  onDecline: (identity: string) => void
  error?: string | null
  className?: string
  style?: React.CSSProperties
  locale?: LiveKitLocale
}

export function LobbyHostQueue({
  waitingParticipants,
  onAdmit,
  onAdmitAll,
  onDecline,
  error,
  className,
  style,
  locale,
}: LobbyHostQueueProps) {
  const { t, dir } = useLiveKitLocale(locale)
  if (waitingParticipants.length === 0) return null

  return (
    <div
      dir={dir}
      data-testid="lk-lobby-queue"
      role="region"
      aria-label={t.waitingRoom}
      style={{
        backgroundColor: lkTheme.surfaceElevated,
        borderRadius: 12,
        padding: 14,
        color: lkTheme.surfaceElevatedText,
        fontFamily: lkTheme.fontSans,
        border: `1px solid ${lkTheme.border}`,
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
        ...style,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          marginBlockEnd: 10,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700, color: lkTheme.surfaceElevatedText }}>
          {t.waitingRoom} ({waitingParticipants.length})
        </span>
        {waitingParticipants.length > 1 && (
          <button
            type="button"
            onClick={onAdmitAll}
            style={{
              padding: '6px 12px',
              fontSize: 12,
              fontWeight: 600,
              backgroundColor: lkTheme.primary,
              color: lkTheme.primaryText,
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
              touchAction: 'manipulation',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            {t.admitAll}
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            marginBlockEnd: 10,
            padding: '6px 10px',
            borderRadius: 6,
            backgroundColor: 'rgba(239,68,68,0.15)',
            color: lkTheme.danger,
            fontSize: 12,
          }}
        >
          {error}
        </div>
      )}

      {/* Queue */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {waitingParticipants.map((p) => (
          <div
            key={p.identity}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 10,
              padding: '8px 10px',
              backgroundColor: lkTheme.surfaceSubtle,
              borderRadius: 8,
            }}
          >
            {/* Avatar */}
            <div
              aria-hidden="true"
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                backgroundColor: lkTheme.primary,
                color: lkTheme.primaryText,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 14,
                flexShrink: 0,
              }}
            >
              {(p.name || p.identity)[0]?.toUpperCase() ?? '?'}
            </div>

            <span
              style={{
                flex: '1 1 120px',
                minWidth: 0,
                fontSize: 14,
                color: lkTheme.text,
                overflowWrap: 'anywhere',
              }}
            >
              {p.name}
            </span>

            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                aria-label={`${t.decline} ${p.name}`}
                onClick={() => onDecline(p.identity)}
                style={{
                  padding: '6px 12px',
                  minHeight: 34,
                  fontSize: 12,
                  backgroundColor: lkTheme.danger,
                  color: lkTheme.dangerText,
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontWeight: 600,
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                {t.decline}
              </button>
              <button
                type="button"
                aria-label={`${t.admit} ${p.name}`}
                onClick={() => onAdmit(p.identity)}
                style={{
                  padding: '6px 12px',
                  minHeight: 34,
                  fontSize: 12,
                  backgroundColor: lkTheme.success,
                  color: lkTheme.successText,
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontWeight: 600,
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                {t.admit}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
