'use client'
import React from 'react'
import type { Participant } from 'livekit-client'
import { Track } from 'livekit-client'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'
import { isHostParticipant } from '../../utils/participantRole'
import { renderLiveKitIcon, type LiveKitIconOverrides } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'

export interface ParticipantListSheetProps {
  participants: Participant[]
  onMute?: (identity: string, trackSid?: string) => void
  onKick?: (identity: string) => void
  isHost?: boolean
  hostId?: string
  className?: string
  style?: React.CSSProperties
  icons?: Pick<LiveKitIconOverrides, 'hostBadge' | 'audioOn' | 'audioMuted'>
  locale?: LiveKitLocale
}

export function ParticipantListSheet({
  participants,
  onMute,
  onKick,
  isHost = false,
  hostId,
  className,
  style,
  icons,
  locale,
}: ParticipantListSheetProps) {
  const { t, dir } = useLiveKitLocale(locale)
  const resolvedIcons = useLiveKitIcons(icons)
  return (
    <div dir={dir} className={className} style={{ display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto', ...style }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: lkTheme.textMuted, paddingInline: 4, paddingBottom: 8, borderBottom: `1px solid ${lkTheme.border}` }}>
        {t.people.toUpperCase()} ({participants.length})
      </div>
      {participants.map((p) => {
        const audioPub = p.getTrackPublication(Track.Source.Microphone)
        const trackSid = audioPub?.trackSid || ''
        const isMuted = audioPub ? audioPub.isMuted : true
        const canMuteThis = Boolean(trackSid && !isMuted)
        const isParticipantHost = isHostParticipant(p, { hostId, isLocalHost: isHost })
        const displayName = p.name ?? p.identity
        return (
          <div key={p.identity} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 4px', borderRadius: 8 }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              backgroundColor: lkTheme.primary, display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: lkTheme.primaryText, fontWeight: 700, fontSize: 13, flexShrink: 0,
            }}>
              {displayName?.[0]?.toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 13, color: lkTheme.text }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                  {displayName}
                </span>
                {p.isLocal && <span style={{ color: lkTheme.textMuted, fontSize: 11 }}>({t.you})</span>}
                {isParticipantHost && (
                  <span
                    className="lk-host-badge-inline"
                    data-testid="lk-host-badge"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      padding: '1px 6px',
                      borderRadius: 999,
                      backgroundColor: lkTheme.primary,
                      color: lkTheme.primaryText,
                      fontSize: 10,
                      fontWeight: 700,
                      lineHeight: 1.4,
                      flexShrink: 0,
                    }}
                  >
                    {renderLiveKitIcon(resolvedIcons.hostBadge)}
                    <span>{t.host}</span>
                  </span>
                )}
              </div>
            </div>
            <span aria-label={isMuted ? t.muted : t.unmute} style={{ color: isMuted ? lkTheme.danger : lkTheme.success, fontSize: 14, flexShrink: 0 }}>{renderLiveKitIcon(isMuted ? resolvedIcons.audioMuted : resolvedIcons.audioOn)}</span>
            {isHost && !p.isLocal && (
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                {onMute && (
                  <button
                    type="button"
                    disabled={!canMuteThis}
                    onClick={() => onMute(p.identity, trackSid || undefined)}
                    title={canMuteThis ? `${t.muteParticipant} (${displayName})` : t.muted}
                    aria-label={canMuteThis ? `${t.muteParticipant} (${displayName})` : `${displayName} (${t.muted})`}
                    style={{
                      padding: '4px 8px',
                      minHeight: 30,
                      fontSize: 11,
                      fontWeight: 600,
                      backgroundColor: canMuteThis ? lkTheme.secondary : lkTheme.surfaceSubtle,
                      color: canMuteThis ? lkTheme.secondaryText : lkTheme.textMuted,
                      border: 'none',
                      borderRadius: 6,
                      cursor: canMuteThis ? 'pointer' : 'not-allowed',
                      opacity: canMuteThis ? 1 : 0.45,
                      touchAction: 'manipulation',
                      WebkitTapHighlightColor: 'transparent',
                    }}
                  >
                    {canMuteThis ? t.mute : t.muted}
                  </button>
                )}
                {onKick && (
                  <button
                    type="button"
                    onClick={() => onKick(p.identity)}
                    title={t.remove}
                    aria-label={`${t.remove} ${displayName}`}
                    style={{
                      padding: '4px 8px',
                      minHeight: 30,
                      fontSize: 11,
                      backgroundColor: lkTheme.danger,
                      color: lkTheme.dangerText,
                      border: 'none',
                      borderRadius: 6,
                      cursor: 'pointer',
                      touchAction: 'manipulation',
                      WebkitTapHighlightColor: 'transparent',
                    }}
                  >
                    {t.remove}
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
