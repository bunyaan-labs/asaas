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
  className?: string
  style?: React.CSSProperties
  locale?: LiveKitLocale
}

export function LobbyHostQueue({
  waitingParticipants,
  onAdmit,
  onAdmitAll,
  onDecline,
  className,
  style,
  locale,
}: LobbyHostQueueProps) {
  const { t, dir } = useLiveKitLocale(locale)
  if (waitingParticipants.length === 0) return null

  return (
    <div
      dir={dir}
      className={className}
      style={{
        backgroundColor: lkTheme.surfaceElevated,
        borderRadius: 12,
        padding: 16,
        color: lkTheme.text,
        border: `1px solid ${lkTheme.border}`,
        ...style,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBlockEnd: 12,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700, color: lkTheme.text }}>
          {t.waitingRoom} ({waitingParticipants.length})
        </span>
        {waitingParticipants.length > 1 && (
          <button
            type="button"
            onClick={onAdmitAll}
            style={{
              padding: '4px 10px',
              fontSize: 12,
              fontWeight: 600,
              backgroundColor: lkTheme.primary,
              color: lkTheme.primaryText,
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            {t.admitAll}
          </button>
        )}
      </div>

      {/* Queue */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {waitingParticipants.map((p) => (
          <div
            key={p.identity}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 10px',
              backgroundColor: lkTheme.surfaceSubtle,
              borderRadius: 8,
            }}
          >
            {/* Avatar */}
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                backgroundColor: lkTheme.primary,
                color: lkTheme.primaryText,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 15,
                flexShrink: 0,
              }}
            >
              {p.name[0]?.toUpperCase()}
            </div>

            <span style={{ flex: 1, fontSize: 14, color: lkTheme.text }}>{p.name}</span>

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                aria-label={`${t.decline} ${p.name}`}
                onClick={() => onDecline(p.identity)}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  backgroundColor: 'rgba(239,68,68,0.15)',
                  color: lkTheme.danger,
                  border: `1px solid ${lkTheme.danger}`,
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                {t.decline}
              </button>
              <button
                type="button"
                aria-label={`${t.admit} ${p.name}`}
                onClick={() => onAdmit(p.identity)}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  backgroundColor: lkTheme.success,
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontWeight: 600,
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
