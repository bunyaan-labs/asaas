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
        borderRadius: '12px',
        overflow: 'hidden',
        backgroundColor: lkTheme.surface,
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
          data-testid="lk-host-badge"
          style={{
            position: 'absolute',
            top: 8,
            insetInlineStart: 8,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            backgroundColor: '#f59e0b',
            color: '#0f172a',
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
            backgroundColor: 'rgba(15, 23, 42, 0.8)',
            color: '#fff',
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
            color: lkTheme.text,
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
            <span style={{ color: lkTheme.textMuted, fontSize: 10 }}>({t.you})</span>
          )}
        </div>
      )}
    </div>
  )
}
