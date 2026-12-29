'use client'
import React, { useState, useEffect } from 'react'
import type { LocalVideoTrack, Participant, RemoteVideoTrack } from 'livekit-client'
import { ParticipantEvent, Track } from 'livekit-client'
import { VideoTrackView } from './VideoTrackView'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface ParticipantTileProps {
  participant: Participant
  showAudioIndicator?: boolean
  showNameTag?: boolean
  showNetworkQuality?: boolean
  isActiveSpeaker?: boolean
  onPin?: (identity: string) => void
  className?: string
  style?: React.CSSProperties
  locale?: LiveKitLocale
}

interface ParticipantTrackSnapshot {
  videoTrack: LocalVideoTrack | RemoteVideoTrack | null
  videoTrackKey: string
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
    isAudioMuted: audioPub ? audioPub.isMuted : true,
  }
}

export function ParticipantTile({
  participant,
  showAudioIndicator = true,
  showNameTag = true,
  isActiveSpeaker = false,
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

  const { videoTrack, videoTrackKey, isAudioMuted } = snapshot
  const displayName = participant.name ?? participant.identity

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
