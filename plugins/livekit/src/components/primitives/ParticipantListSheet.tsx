'use client'
import React from 'react'
import type { Participant } from 'livekit-client'
import { Track } from 'livekit-client'

export interface ParticipantListSheetProps {
  participants: Participant[]
  onMute?: (identity: string) => void
  onKick?: (identity: string) => void
  isHost?: boolean
  className?: string
  style?: React.CSSProperties
}

export function ParticipantListSheet({ participants, onMute, onKick, isHost = false, className, style }: ParticipantListSheetProps) {
  return (
    <div className={className} style={{ display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto', ...style }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', padding: '0 4px 8px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        PARTICIPANTS ({participants.length})
      </div>
      {participants.map((p) => {
        const audioPub = p.getTrackPublication(Track.Source.Microphone)
        const isMuted = audioPub?.isMuted ?? true
        return (
          <div key={p.identity} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 4px', borderRadius: 8 }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              backgroundColor: '#4f46e5', display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 13, flexShrink: 0,
            }}>
              {(p.name ?? p.identity)?.[0]?.toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {p.name ?? p.identity}
                {p.isLocal && <span style={{ color: '#94a3b8', fontSize: 11, marginLeft: 4 }}>(You)</span>}
              </div>
            </div>
            <span style={{ color: isMuted ? '#ef4444' : '#22c55e', fontSize: 14 }}>{isMuted ? '🔇' : '🎤'}</span>
            {isHost && !p.isLocal && (
              <div style={{ display: 'flex', gap: 4 }}>
                {onMute && (
                  <button type="button" onClick={() => onMute(p.identity)} title="Mute"
                    style={{ padding: '2px 6px', fontSize: 11, backgroundColor: 'rgba(255,255,255,0.08)', color: '#94a3b8', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
                    Mute
                  </button>
                )}
                {onKick && (
                  <button type="button" onClick={() => onKick(p.identity)} title="Remove"
                    style={{ padding: '2px 6px', fontSize: 11, backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
                    Remove
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
