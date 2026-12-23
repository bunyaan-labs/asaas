'use client'
import React from 'react'
import type { WaitingParticipant } from '../../hooks/useLiveLobby'

export interface LobbyHostQueueProps {
  waitingParticipants: WaitingParticipant[]
  onAdmit: (identity: string) => void
  onAdmitAll: () => void
  onDecline: (identity: string) => void
  className?: string
  style?: React.CSSProperties
}

export function LobbyHostQueue({
  waitingParticipants,
  onAdmit,
  onAdmitAll,
  onDecline,
  className,
  style,
}: LobbyHostQueueProps) {
  if (waitingParticipants.length === 0) return null

  return (
    <div
      className={className}
      style={{
        backgroundColor: '#1e293b',
        borderRadius: 12,
        padding: 16,
        color: '#fff',
        ...style,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 12,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700, color: '#e2e8f0' }}>
          Waiting Room ({waitingParticipants.length})
        </span>
        {waitingParticipants.length > 1 && (
          <button
            type="button"
            onClick={onAdmitAll}
            style={{
              padding: '4px 10px',
              fontSize: 12,
              fontWeight: 600,
              backgroundColor: '#4f46e5',
              color: '#fff',
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            Admit All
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
              backgroundColor: 'rgba(255,255,255,0.05)',
              borderRadius: 8,
            }}
          >
            {/* Avatar */}
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                backgroundColor: '#7c3aed',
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

            <span style={{ flex: 1, fontSize: 14, color: '#e2e8f0' }}>{p.name}</span>

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => onDecline(p.identity)}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  backgroundColor: 'rgba(239,68,68,0.15)',
                  color: '#f87171',
                  border: '1px solid rgba(239,68,68,0.3)',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => onAdmit(p.identity)}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  backgroundColor: '#22c55e',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Admit
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
