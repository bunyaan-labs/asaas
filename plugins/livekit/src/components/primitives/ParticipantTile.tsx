'use client'
import React, { useState, useEffect } from 'react'
import type { Participant } from 'livekit-client'
import { Track } from 'livekit-client'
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
  const [videoTrack, setVideoTrack] = useState<ReturnType<Participant['getTrackPublication']>>(undefined)
  const [isMuted, setIsMuted] = useState(false)

  useEffect(() => {
    const updateTrack = () => {
      setVideoTrack(participant.getTrackPublication(Track.Source.Camera))
      const audioPub = participant.getTrackPublication(Track.Source.Microphone)
      setIsMuted(audioPub?.isMuted ?? false)
    }
    updateTrack()
    participant.on('trackMuted', updateTrack)
    participant.on('trackUnmuted', updateTrack)
    participant.on('trackPublished', updateTrack)
    participant.on('trackUnpublished', updateTrack)
    return () => {
      participant.off('trackMuted', updateTrack)
      participant.off('trackUnmuted', updateTrack)
      participant.off('trackPublished', updateTrack)
      participant.off('trackUnpublished', updateTrack)
    }
  }, [participant])

  const videoTrackObj = videoTrack?.videoTrack
  const displayName = participant.name ?? participant.identity

  return (
    <div
      dir={dir}
      className={className}
      role={onPin ? 'button' : undefined}
      tabIndex={onPin ? 0 : undefined}
      aria-label={displayName}
      onKeyDown={onPin ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPin(participant.identity) } } : undefined}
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
      {videoTrackObj ? (
        <VideoTrackView
          track={videoTrackObj}
          mirror={participant.isLocal}
          fitMode="cover"
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%',
            backgroundColor: lkTheme.primary,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: lkTheme.primaryText, fontWeight: 700, fontSize: 24,
          }}>
            {displayName?.[0]?.toUpperCase() ?? '?'}
          </div>
        </div>
      )}

      {showNameTag && (
        <div style={{
          position: 'absolute', bottom: 8, insetInlineStart: 8,
          display: 'flex', alignItems: 'center', gap: 4,
          backgroundColor: lkTheme.overlay,
          borderRadius: 6, padding: '2px 8px',
          color: lkTheme.text, fontSize: 12,
        }}>
          {showAudioIndicator && (
            <span aria-hidden="true" style={{ color: isMuted ? lkTheme.danger : lkTheme.success }}>
              {isMuted ? '🔇' : '🎤'}
            </span>
          )}
          <span>{displayName}</span>
          {participant.isLocal && <span style={{ color: lkTheme.textMuted, fontSize: 10 }}>({t.you})</span>}
        </div>
      )}
    </div>
  )
}
