'use client'
import React, { useState, useEffect } from 'react'
import type { Participant, RemoteParticipant, LocalParticipant } from 'livekit-client'
import { Track } from 'livekit-client'
import { VideoTrackView } from './VideoTrackView'

export interface ParticipantTileProps {
  participant: Participant
  showAudioIndicator?: boolean
  showNameTag?: boolean
  showNetworkQuality?: boolean
  isActiveSpeaker?: boolean
  onPin?: (identity: string) => void
  className?: string
  style?: React.CSSProperties
}

export function ParticipantTile({
  participant,
  showAudioIndicator = true,
  showNameTag = true,
  isActiveSpeaker = false,
  onPin,
  className,
  style,
}: ParticipantTileProps) {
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

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        borderRadius: '12px',
        overflow: 'hidden',
        backgroundColor: '#1a1a2e',
        aspectRatio: '16/9',
        outline: isActiveSpeaker ? '2px solid #22c55e' : undefined,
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
        // Avatar fallback
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%',
            backgroundColor: '#4f46e5',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 700, fontSize: 24,
          }}>
            {(participant.name ?? participant.identity)?.[0]?.toUpperCase() ?? '?'}
          </div>
        </div>
      )}

      {showNameTag && (
        <div style={{
          position: 'absolute', bottom: 8, left: 8,
          display: 'flex', alignItems: 'center', gap: 4,
          backgroundColor: 'rgba(0,0,0,0.6)',
          borderRadius: 6, padding: '2px 8px',
          color: '#fff', fontSize: 12,
        }}>
          {showAudioIndicator && (
            <span style={{ color: isMuted ? '#ef4444' : '#22c55e' }}>
              {isMuted ? '🔇' : '🎤'}
            </span>
          )}
          <span>{participant.name ?? participant.identity}</span>
          {participant.isLocal && <span style={{ color: '#94a3b8', fontSize: 10 }}>(You)</span>}
        </div>
      )}
    </div>
  )
}
