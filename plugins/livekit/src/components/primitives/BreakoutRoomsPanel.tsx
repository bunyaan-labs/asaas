'use client'
import React, { useState } from 'react'
import type { BreakoutRoom } from '../../hooks/useBreakoutRooms'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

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
  locale?: LiveKitLocale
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
  locale,
}: BreakoutRoomsPanelProps) {
  const { t, dir, locale: resolvedLocale } = useLiveKitLocale(locale)
  const isAr = resolvedLocale === 'ar'
  const [roomCount, setRoomCount] = useState(2)
  const [duration, setDuration] = useState(15)
  const [announcement, setAnnouncement] = useState('')

  const hasActiveRooms = breakoutRooms.length > 0

  const mins = Math.floor(timeRemaining / 60).toString().padStart(2, '0')
  const secs = (timeRemaining % 60).toString().padStart(2, '0')

  return (
    <div
      dir={dir}
      className={className}
      style={{
        color: lkTheme.text,
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        ...style,
      }}
    >
      <div style={{ fontSize: 14, fontWeight: 700, color: lkTheme.textMuted }}>
        {t.breakoutRooms.toUpperCase()}
        {hasActiveRooms && (
          <span
            style={{
              marginInlineStart: 10,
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
            backgroundColor: lkTheme.surfaceSubtle,
            borderRadius: 10,
          }}
        >
          <label style={{ fontSize: 12, color: lkTheme.textMuted }}>
            {isAr ? 'عدد الغرف' : 'Number of rooms'}
            <input
              type="number"
              min={2}
              max={10}
              value={roomCount}
              onChange={(e) => setRoomCount(Number(e.target.value))}
              style={{
                display: 'block',
                width: '100%',
                marginBlockStart: 4,
                padding: '6px 10px',
                backgroundColor: lkTheme.surfaceSubtle,
                border: `1px solid ${lkTheme.border}`,
                borderRadius: 6,
                color: lkTheme.text,
                fontSize: 14,
              }}
            />
          </label>
          <label style={{ fontSize: 12, color: lkTheme.textMuted }}>
            {isAr ? 'المدة (بالدقائق)' : 'Duration (minutes)'}
            <input
              type="number"
              min={1}
              max={60}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              style={{
                display: 'block',
                width: '100%',
                marginBlockStart: 4,
                padding: '6px 10px',
                backgroundColor: lkTheme.surfaceSubtle,
                border: `1px solid ${lkTheme.border}`,
                borderRadius: 6,
                color: lkTheme.text,
                fontSize: 14,
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => onCreateRooms(roomCount, duration * 60)}
            style={{
              padding: '9px',
              backgroundColor: lkTheme.primary,
              color: lkTheme.primaryText,
              border: 'none',
              borderRadius: 8,
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 13,
            }}
          >
            {isAr ? 'بدء الغرف الفرعية' : 'Start Breakout Rooms'}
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
                backgroundColor: lkTheme.surfaceSubtle,
                borderRadius: 8,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, marginBlockEnd: 4 }}>
                {r.name}
                <span style={{ color: lkTheme.textMuted, fontWeight: 400, marginInlineStart: 6, fontSize: 11 }}>
                  {r.participants.length} {isAr ? 'مشارك' : `participant${r.participants.length !== 1 ? 's' : ''}`}
                </span>
              </div>
              <div style={{ fontSize: 11, color: lkTheme.textMuted }}>
                {r.participants.join(', ') || (isAr ? 'فارغة' : 'Empty')}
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
                  aria-label={isAr ? 'إعلان لجميع الغرف' : 'Broadcast announcement'}
                  placeholder={isAr ? 'بث إعلان لجميع الغرف…' : 'Broadcast announcement to all rooms…'}
                  style={{
                    flex: 1,
                    padding: '7px 10px',
                    backgroundColor: lkTheme.surfaceSubtle,
                    border: `1px solid ${lkTheme.border}`,
                    borderRadius: 6,
                    color: lkTheme.text,
                    fontSize: 12,
                  }}
                />
                <button
                  type="button"
                  onClick={() => { onAnnounce(announcement); setAnnouncement('') }}
                  disabled={!announcement.trim()}
                  style={{
                    padding: '7px 12px',
                    backgroundColor: lkTheme.primary,
                    color: lkTheme.primaryText,
                    border: 'none',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {t.send}
                </button>
              </div>
              <button
                type="button"
                onClick={onEnd}
                style={{
                  padding: '8px',
                  backgroundColor: 'rgba(239,68,68,0.15)',
                  color: lkTheme.danger,
                  border: `1px solid ${lkTheme.danger}`,
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {isAr ? 'إنهاء الغرف الفرعية' : 'End Breakout Rooms'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
