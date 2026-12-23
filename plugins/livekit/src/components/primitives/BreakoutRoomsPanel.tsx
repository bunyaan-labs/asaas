'use client'
import React, { useState } from 'react'
import type { BreakoutRoom } from '../../hooks/useBreakoutRooms'

export interface BreakoutRoomsPanelProps {
  breakoutRooms: BreakoutRoom[]
  timeRemaining: number
  isHost?: boolean
  onCreateRooms: (count: number, durationSeconds: number) => void
  onTransfer: (identity: string, targetRoomId: string) => void
  onAnnounce: (message: string) => void
  onEnd: () => void
  className?: string
  style?: React.CSSProperties
}

export function BreakoutRoomsPanel({
  breakoutRooms,
  timeRemaining,
  isHost = false,
  onCreateRooms,
  onTransfer,
  onAnnounce,
  onEnd,
  className,
  style,
}: BreakoutRoomsPanelProps) {
  const [roomCount, setRoomCount] = useState(2)
  const [duration, setDuration] = useState(15)
  const [announcement, setAnnouncement] = useState('')

  const hasActiveRooms = breakoutRooms.length > 0

  const mins = Math.floor(timeRemaining / 60).toString().padStart(2, '0')
  const secs = (timeRemaining % 60).toString().padStart(2, '0')

  return (
    <div
      className={className}
      style={{
        color: '#e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        ...style,
      }}
    >
      <div style={{ fontSize: 14, fontWeight: 700, color: '#94a3b8' }}>
        BREAKOUT ROOMS
        {hasActiveRooms && (
          <span
            style={{
              marginLeft: 10,
              fontSize: 13,
              color: '#fbbf24',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            ⏱ {mins}:{secs}
          </span>
        )}
      </div>

      {!hasActiveRooms && isHost && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: 14,
            backgroundColor: 'rgba(255,255,255,0.04)',
            borderRadius: 10,
          }}
        >
          <label style={{ fontSize: 12, color: '#94a3b8' }}>
            Number of rooms
            <input
              type="number"
              min={2}
              max={10}
              value={roomCount}
              onChange={(e) => setRoomCount(Number(e.target.value))}
              style={{
                display: 'block',
                width: '100%',
                marginTop: 4,
                padding: '6px 10px',
                backgroundColor: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 6,
                color: '#fff',
                fontSize: 14,
              }}
            />
          </label>
          <label style={{ fontSize: 12, color: '#94a3b8' }}>
            Duration (minutes)
            <input
              type="number"
              min={1}
              max={60}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              style={{
                display: 'block',
                width: '100%',
                marginTop: 4,
                padding: '6px 10px',
                backgroundColor: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 6,
                color: '#fff',
                fontSize: 14,
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => onCreateRooms(roomCount, duration * 60)}
            style={{
              padding: '9px',
              backgroundColor: '#4f46e5',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 13,
            }}
          >
            Start Breakout Rooms
          </button>
        </div>
      )}

      {hasActiveRooms && (
        <>
          {breakoutRooms.map((r) => (
            <div
              key={r.id}
              style={{
                padding: '10px 12px',
                backgroundColor: 'rgba(255,255,255,0.05)',
                borderRadius: 8,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                {r.name}
                <span style={{ color: '#64748b', fontWeight: 400, marginLeft: 6, fontSize: 11 }}>
                  {r.participants.length} participant{r.participants.length !== 1 ? 's' : ''}
                </span>
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>
                {r.participants.join(', ') || 'Empty'}
              </div>
            </div>
          ))}

          {isHost && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  placeholder="Broadcast announcement to all rooms…"
                  style={{
                    flex: 1,
                    padding: '7px 10px',
                    backgroundColor: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 6,
                    color: '#fff',
                    fontSize: 12,
                  }}
                />
                <button
                  type="button"
                  onClick={() => { onAnnounce(announcement); setAnnouncement('') }}
                  disabled={!announcement.trim()}
                  style={{
                    padding: '7px 12px',
                    backgroundColor: '#0ea5e9',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Send
                </button>
              </div>
              <button
                type="button"
                onClick={onEnd}
                style={{
                  padding: '8px',
                  backgroundColor: 'rgba(239,68,68,0.15)',
                  color: '#f87171',
                  border: '1px solid rgba(239,68,68,0.3)',
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                End Breakout Rooms
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
