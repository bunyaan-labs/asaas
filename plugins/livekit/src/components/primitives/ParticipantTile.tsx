'use client'
import React, { useState, useEffect } from 'react'
import type { LocalVideoTrack, Participant, RemoteVideoTrack } from 'livekit-client'
import { ParticipantEvent, Track } from 'livekit-client'
import { VideoTrackView } from './VideoTrackView'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'
import { isHostParticipant } from '../../utils/participantRole'

export interface ParticipantTileProps {
  participant: Participant
  showAudioIndicator?: boolean
  showNameTag?: boolean
  showNetworkQuality?: boolean
  isActiveSpeaker?: boolean
  /** Explicitly force the Host badge (otherwise derived from hostId / server metadata). */
  isHost?: boolean
  /** Room host user ID (`user_${hostId}`) for deterministic Host badge detection. */
  hostId?: string
  /** When true, displays a quick mute button on unmuted remote participant tiles. */
  canMute?: boolean
  /** Callback invoked when the host taps mute on a remote participant tile. */
  onMute?: (identity: string, trackSid: string, muted: boolean) => void
  /** Latest transient reaction emoji sent by this participant. */
  activeReaction?: { id: string; emoji: string } | null
  /** Whether this tile is currently expanded into spotlight layout. */
  isExpanded?: boolean
  /** Callback to toggle spotlight/fullscreen expansion for this tile. */
  onToggleExpand?: (identity: string) => void
  onPin?: (identity: string) => void
  className?: string
  style?: React.CSSProperties
  locale?: LiveKitLocale
}

interface ParticipantTrackSnapshot {
  videoTrack: LocalVideoTrack | RemoteVideoTrack | null
  videoTrackKey: string
  audioTrackSid: string
  isAudioMuted: boolean
}

function readTrackSnapshot(participant: Participant): ParticipantTrackSnapshot {
  const videoPub = participant.getTrackPublication(Track.Source.Camera)
  const audioPub = participant.getTrackPublication(Track.Source.Microphone)
  const rawVideoTrack =
    videoPub && !videoPub.isMuted
      ? ((videoPub.videoTrack ?? (videoPub.track?.kind === Track.Kind.Video ? videoPub.track : undefined)) as
          | LocalVideoTrack
          | RemoteVideoTrack
          | undefined)
      : undefined

  return {
    videoTrack: rawVideoTrack ?? null,
    videoTrackKey: rawVideoTrack ? videoPub?.trackSid || rawVideoTrack.sid || 'camera' : '',
    audioTrackSid: audioPub?.trackSid || '',
    isAudioMuted: audioPub ? audioPub.isMuted : true,
  }
}

export function ParticipantTile({
  participant,
  showAudioIndicator = true,
  showNameTag = true,
  isActiveSpeaker = false,
  isHost,
  hostId,
  canMute = false,
  onMute,
  activeReaction = null,
  isExpanded = false,
  onToggleExpand,
  onPin,
  className,
  style,
  locale,
}: ParticipantTileProps) {
  const { t, dir } = useLiveKitLocale(locale)
  const [snapshot, setSnapshot] = useState<ParticipantTrackSnapshot>(() =>
    readTrackSnapshot(participant),
  )

  useEffect(() => {
    const updateTrack = () => {
      // Return primitive/track references (never the mutable TrackPublication wrapper)
      // so React always re-renders when videoTrack attaches/detaches or mute flips.
      const next = readTrackSnapshot(participant)
      setSnapshot((prev) =>
        prev.videoTrack === next.videoTrack &&
        prev.videoTrackKey === next.videoTrackKey &&
        prev.audioTrackSid === next.audioTrackSid &&
        prev.isAudioMuted === next.isAudioMuted
          ? prev
          : next,
      )
    }

    updateTrack()
    const events = [
      ParticipantEvent.TrackMuted,
      ParticipantEvent.TrackUnmuted,
      ParticipantEvent.TrackPublished,
      ParticipantEvent.TrackUnpublished,
      ParticipantEvent.TrackSubscribed,
      ParticipantEvent.TrackUnsubscribed,
      ParticipantEvent.LocalTrackPublished,
      ParticipantEvent.LocalTrackUnpublished,
      ParticipantEvent.LocalTrackSubscribed,
    ] as const

    for (const ev of events) {
      participant.on(ev as any, updateTrack)
    }
    return () => {
      for (const ev of events) {
        participant.off(ev as any, updateTrack)
      }
    }
  }, [participant])

  const { videoTrack, videoTrackKey, audioTrackSid, isAudioMuted } = snapshot
  const displayName = participant.name ?? participant.identity
  const showHostBadge = isHost ?? isHostParticipant(participant, { hostId })
  const showQuickMute = Boolean(canMute && !participant.isLocal && onMute && audioTrackSid && !isAudioMuted)

  return (
    <div
      dir={dir}
      className={className}
      role={onPin ? 'button' : undefined}
      tabIndex={onPin ? 0 : undefined}
      aria-label={displayName}
      onKeyDown={
        onPin
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onPin(participant.identity)
              }
            }
          : undefined
      }
      style={{
        position: 'relative',
        borderRadius: lkTheme.radius,
        overflow: 'hidden',
        backgroundColor: lkTheme.surface,
        border: `1px solid ${lkTheme.border}`,
        fontFamily: lkTheme.fontSans,
        aspectRatio: '16/9',
        outline: isActiveSpeaker ? `2px solid ${lkTheme.success}` : undefined,
        cursor: onPin ? 'pointer' : undefined,
        ...style,
      }}
      onClick={() => onPin?.(participant.identity)}
    >
      {videoTrack ? (
        <VideoTrackView
          key={videoTrackKey}
          track={videoTrack}
          mirror={participant.isLocal}
          fitMode="cover"
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              backgroundColor: lkTheme.primary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: lkTheme.primaryText,
              fontWeight: 700,
              fontSize: 24,
            }}
          >
            {displayName?.[0]?.toUpperCase() ?? '?'}
          </div>
        </div>
      )}

      {showHostBadge && (
        <div
          className="lk-host-badge"
          data-testid="lk-host-badge"
          style={{
            position: 'absolute',
            top: 8,
            insetInlineStart: 8,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            backgroundColor: lkTheme.primary,
            color: lkTheme.primaryText,
            borderRadius: 999,
            padding: '2px 8px',
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.02em',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)',
            zIndex: 2,
          }}
        >
          <span aria-hidden="true">★</span>
          <span>{t.host}</span>
        </div>
      )}

      {activeReaction && (
        <div
          key={activeReaction.id}
          className="lk-tile-reaction"
          data-testid="lk-tile-reaction"
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 8,
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: lkTheme.overlay,
            color: lkTheme.overlayText,
            borderRadius: 999,
            padding: '3px 10px',
            fontSize: 18,
            lineHeight: 1.2,
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
            pointerEvents: 'none',
            zIndex: 3,
          }}
        >
          {activeReaction.emoji}
        </div>
      )}

      {showQuickMute && (
        <button
          type="button"
          data-testid="lk-tile-mute-btn"
          title={`${t.muteParticipant} (${displayName})`}
          aria-label={`${t.muteParticipant} (${displayName})`}
          onClick={(e) => {
            e.stopPropagation()
            onMute?.(participant.identity, audioTrackSid, true)
          }}
          style={{
            position: 'absolute',
            top: 8,
            insetInlineEnd: 8,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: 32,
            height: 32,
            padding: '0 8px',
            borderRadius: 999,
            border: `1px solid ${lkTheme.border}`,
            backgroundColor: lkTheme.overlay,
            color: lkTheme.overlayText,
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
            zIndex: 2,
          }}
        >
          <span aria-hidden="true">🔇</span>
        </button>
      )}

      {showNameTag && (
        <div
          style={{
            position: 'absolute',
            bottom: 8,
            insetInlineStart: 8,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            backgroundColor: lkTheme.overlay,
            borderRadius: 6,
            padding: '2px 8px',
            color: lkTheme.overlayText,
            fontSize: 12,
          }}
        >
          {showAudioIndicator && (
            <span
              aria-hidden="true"
              style={{ color: isAudioMuted ? lkTheme.danger : lkTheme.success }}
            >
              {isAudioMuted ? '🔇' : '🎤'}
            </span>
          )}
          <span>{displayName}</span>
          {participant.isLocal && (
            <span style={{ color: lkTheme.overlayTextMuted, fontSize: 10 }}>({t.you})</span>
          )}
        </div>
      )}

      {onToggleExpand && (
        <button
          type="button"
          data-testid="lk-tile-expand-btn"
          aria-pressed={Boolean(isExpanded)}
          title={isExpanded ? t.restoreLayout : t.expandTile}
          aria-label={isExpanded ? t.restoreLayout : `${t.expandTile} (${displayName})`}
          onClick={(e) => {
            e.stopPropagation()
            onToggleExpand(participant.identity)
          }}
          style={{
            position: 'absolute',
            bottom: 8,
            insetInlineEnd: 8,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            minWidth: 32,
            height: 32,
            padding: isExpanded ? '0 10px' : '0 8px',
            borderRadius: 8,
            border: `1px solid ${isExpanded ? lkTheme.primary : lkTheme.border}`,
            backgroundColor: isExpanded ? lkTheme.primary : lkTheme.overlay,
            color: isExpanded ? lkTheme.primaryText : lkTheme.overlayText,
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
            zIndex: 2,
          }}
        >
          {isExpanded ? (
            <>
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="4 14 10 14 10 20" />
                <polyline points="20 10 14 10 14 4" />
                <line x1="14" y1="10" x2="21" y2="3" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
              <span>{t.restoreLayout}</span>
            </>
          ) : (
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
          )}
        </button>
      )}
    </div>
  )
}
