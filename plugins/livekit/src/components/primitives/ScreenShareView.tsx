'use client'
import React, { useState, useEffect } from 'react'
import type { LocalVideoTrack, Participant, RemoteVideoTrack } from 'livekit-client'
import { ParticipantEvent, Track } from 'livekit-client'
import { VideoTrackView } from './VideoTrackView'
import { lkTheme } from '../theme'

export interface ScreenShareViewProps {
  participant: Participant
  fitMode?: 'cover' | 'contain'
  className?: string
  style?: React.CSSProperties
}

function readScreenTrack(participant: Participant): {
  videoTrack: LocalVideoTrack | RemoteVideoTrack | null
  trackKey: string
} {
  const screenPub = participant.getTrackPublication(Track.Source.ScreenShare)
  const rawTrack =
    screenPub && !screenPub.isMuted
      ? ((screenPub.videoTrack ??
          (screenPub.track?.kind === Track.Kind.Video ? screenPub.track : undefined)) as
          | LocalVideoTrack
          | RemoteVideoTrack
          | undefined)
      : undefined
  return {
    videoTrack: rawTrack ?? null,
    trackKey: rawTrack ? screenPub?.trackSid || rawTrack.sid || 'screenshare' : '',
  }
}

export function ScreenShareView({
  participant,
  fitMode = 'contain',
  className,
  style,
}: ScreenShareViewProps) {
  const [snapshot, setSnapshot] = useState(() => readScreenTrack(participant))

  useEffect(() => {
    const update = () => {
      const next = readScreenTrack(participant)
      setSnapshot((prev) =>
        prev.videoTrack === next.videoTrack && prev.trackKey === next.trackKey ? prev : next,
      )
    }

    update()
    const events = [
      ParticipantEvent.TrackPublished,
      ParticipantEvent.TrackUnpublished,
      ParticipantEvent.TrackSubscribed,
      ParticipantEvent.TrackUnsubscribed,
      ParticipantEvent.TrackMuted,
      ParticipantEvent.TrackUnmuted,
      ParticipantEvent.LocalTrackPublished,
      ParticipantEvent.LocalTrackUnpublished,
      ParticipantEvent.LocalTrackSubscribed,
    ] as const

    for (const ev of events) {
      participant.on(ev as any, update)
    }
    return () => {
      for (const ev of events) {
        participant.off(ev as any, update)
      }
    }
  }, [participant])

  if (!snapshot.videoTrack) return null

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        backgroundColor: '#000',
        borderRadius: 8,
        overflow: 'hidden',
        ...style,
      }}
    >
      <VideoTrackView
        key={snapshot.trackKey}
        track={snapshot.videoTrack}
        fitMode={fitMode}
        style={{ width: '100%', height: '100%' }}
      />
      <div
        style={{
          position: 'absolute',
          top: 8,
          left: 8,
          padding: '2px 8px',
          backgroundColor: lkTheme.overlay,
          color: lkTheme.overlayText,
          borderRadius: 6,
          fontSize: 12,
        }}
      >
        {participant.name ?? participant.identity} is sharing screen
      </div>
    </div>
  )
}
