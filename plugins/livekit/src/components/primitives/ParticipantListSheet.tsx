'use client'
import React from 'react'
import type { Participant } from 'livekit-client'
import { Track } from 'livekit-client'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface ParticipantListSheetProps {
  participants: Participant[]
  onMute?: (identity: string) => void
  onKick?: (identity: string) => void
  isHost?: boolean
  className?: string
  style?: React.CSSProperties
  locale?: LiveKitLocale
}

export function ParticipantListSheet({
  participants,
  onMute,
  onKick,
  isHost = false,
  className,
  style,
  locale,
}: ParticipantListSheetProps) {
  const { t, dir, locale: resolvedLocale } = useLiveKitLocale(locale)
  return (
    <div dir={dir} className={className} style={{ display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto', ...style }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: lkTheme.textMuted, paddingInline: 4, paddingBottom: 8, borderBottom: `1px solid ${lkTheme.border}` }}>
        {t.people.toUpperCase()} ({participants.length})
      </div>
      {participants.map((p) => {
        const audioPub = p.getTrackPublication(Track.Source.Microphone)
        const isMuted = audioPub?.isMuted ?? true
        return (
          <div key={p.identity} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 4px', borderRadius: 8 }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              backgroundColor: lkTheme.primary, display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: lkTheme.primaryText, fontWeight: 700, fontSize: 13, flexShrink: 0,
            }}>
              {(p.name ?? p.identity)?.[0]?.toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, color: lkTheme.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {p.name ?? p.identity}
                {p.isLocal && <span style={{ color: lkTheme.textMuted, fontSize: 11, marginInlineStart: 4 }}>({t.you})</span>}
              </div>
            </div>
            <span aria-label={isMuted ? t.mute : t.unmute} style={{ color: isMuted ? lkTheme.danger : lkTheme.success, fontSize: 14 }}>{isMuted ? '🔇' : '🎤'}</span>
            {isHost && !p.isLocal && (
              <div style={{ display: 'flex', gap: 4 }}>
                {onMute && (
                  <button
                    type="button"
                    onClick={() => onMute(p.identity)}
                    title={t.mute}
                    aria-label={t.mute}
                    style={{ padding: '2px 6px', fontSize: 11, backgroundColor: lkTheme.surfaceSubtle, color: lkTheme.textMuted, border: 'none', borderRadius: 4, cursor: 'pointer' }}
                  >
                    {t.mute}
                  </button>
                )}
                {onKick && (
                  <button
                    type="button"
                    onClick={() => onKick(p.identity)}
                    title={resolvedLocale === 'ar' ? 'إزالة' : 'Remove'}
                    aria-label={resolvedLocale === 'ar' ? 'إزالة' : 'Remove'}
                    style={{ padding: '2px 6px', fontSize: 11, backgroundColor: lkTheme.danger, color: lkTheme.text, border: 'none', borderRadius: 4, cursor: 'pointer' }}
                  >
                    {resolvedLocale === 'ar' ? 'إزالة' : 'Remove'}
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
