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
  raisedHands?: Record<string, { order: number; raisedAt: number }>
  totalRaisedHands?: number
  onLowerHand?: (identity: string) => void
  onMute?: (identity: string, trackSid?: string) => void
  onKick?: (identity: string) => void
  isHost?: boolean
  hostId?: string
  className?: string
  style?: React.CSSProperties
  icons?: Pick<LiveKitIconOverrides, 'hostBadge' | 'audioOn' | 'audioMuted' | 'handRaise'>
  locale?: LiveKitLocale
}

export function ParticipantListSheet({
  participants,
  raisedHands,
  totalRaisedHands,
  onLowerHand,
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
  const effectiveRaisedCount = totalRaisedHands ?? Object.keys(raisedHands ?? {}).length
  const showHandOrder = effectiveRaisedCount > 1

  const orderedParticipants = raisedHands
    ? [...participants].sort((a, b) => {
        const ra = raisedHands[a.identity]
        const rb = raisedHands[b.identity]
        if (ra && rb) return ra.order - rb.order
        if (ra) return -1
        if (rb) return 1
        return 0
      })
    : participants

  return (
    <div dir={dir} className={className} style={{ display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto', ...style }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: lkTheme.textMuted, paddingInline: 4, paddingBottom: 8, borderBottom: `1px solid ${lkTheme.border}` }}>
        {t.people.toUpperCase()} ({participants.length})
        {effectiveRaisedCount > 0 ? ` · ${t.raisedHands} (${effectiveRaisedCount})` : ''}
      </div>
      {orderedParticipants.map((p) => {
        const audioPub = p.getTrackPublication(Track.Source.Microphone)
        const trackSid = audioPub?.trackSid || ''
        const isMuted = audioPub ? audioPub.isMuted : true
        const canMuteThis = Boolean(trackSid && !isMuted)
        const isParticipantHost = isHostParticipant(p, { hostId, isLocalHost: isHost })
        const raisedEntry = raisedHands?.[p.identity]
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
                {raisedEntry && (
                  <span
                    className="lk-hand-badge"
                    data-testid="lk-hand-badge"
                    aria-label={showHandOrder ? `${t.handRaised} #${raisedEntry.order}` : t.handRaised}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      padding: '1px 6px',
                      borderRadius: 999,
                      backgroundColor: lkTheme.warning,
                      color: lkTheme.warningText,
                      fontSize: 10,
                      fontWeight: 700,
                      lineHeight: 1.4,
                      flexShrink: 0,
                    }}
                  >
                    {renderLiveKitIcon(resolvedIcons.handRaise)}
                    {showHandOrder && (
                      <span data-testid="lk-hand-order">#{raisedEntry.order}</span>
                    )}
                  </span>
                )}
              </div>
            </div>
            <span
              aria-label={isMuted ? t.muted : t.unmute}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isMuted ? lkTheme.danger : lkTheme.success,
                fontSize: 14,
                flexShrink: 0,
              }}
            >
              {renderLiveKitIcon(isMuted ? resolvedIcons.audioMuted : resolvedIcons.audioOn)}
            </span>
            {isHost && (onLowerHand && raisedEntry || (!p.isLocal && (onMute || onKick))) && (
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                {onLowerHand && raisedEntry && (
                  <button
                    type="button"
                    data-testid="lk-lower-hand-btn"
                    onClick={() => onLowerHand(p.identity)}
                    title={`${t.lowerParticipantHand} (${displayName})`}
                    aria-label={`${t.lowerParticipantHand} (${displayName})`}
                    style={{
                      padding: '4px 8px',
                      minHeight: 30,
                      fontSize: 11,
                      fontWeight: 600,
                      backgroundColor: lkTheme.secondary,
                      color: lkTheme.secondaryText,
                      border: 'none',
                      borderRadius: 6,
                      cursor: 'pointer',
                      touchAction: 'manipulation',
                      WebkitTapHighlightColor: 'transparent',
                    }}
                  >
                    {t.lowerParticipantHand}
                  </button>
                )}
                {!p.isLocal && onMute && (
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
                {!p.isLocal && onKick && (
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
