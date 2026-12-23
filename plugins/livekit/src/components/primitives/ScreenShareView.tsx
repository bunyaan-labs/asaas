'use client'
import React, { useState, useEffect } from 'react'
import type { Participant } from 'livekit-client'
import { Track } from 'livekit-client'
import { VideoTrackView } from './VideoTrackView'

export interface ScreenShareViewProps {
  participant: Participant
  fitMode?: 'cover' | 'contain'
  className?: string
  style?: React.CSSProperties
}

export function ScreenShareView({ participant, fitMode = 'contain', className, style }: ScreenShareViewProps) {
  const [screenTrack, setScreenTrack] = useState<ReturnType<Participant['getTrackPublication']>>(undefined)

  useEffect(() => {
    const update = () => setScreenTrack(participant.getTrackPublication(Track.Source.ScreenShare))
    update()
    participant.on('trackPublished', update)
    participant.on('trackUnpublished', update)
    return () => {
      participant.off('trackPublished', update)
      participant.off('trackUnpublished', update)
    }
  }, [participant])

  const videoTrack = screenTrack?.videoTrack
  if (!videoTrack) return null

  return (
    <div
      className={className}
      style={{ position: 'relative', backgroundColor: '#000', borderRadius: 8, overflow: 'hidden', ...style }}
    >
      <VideoTrackView track={videoTrack} fitMode={fitMode} style={{ width: '100%', height: '100%' }} />
      <div style={{
        position: 'absolute', top: 8, left: 8, padding: '2px 8px',
        backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff', borderRadius: 6, fontSize: 12,
      }}>
        {participant.name ?? participant.identity} is sharing screen
      </div>
    </div>
  )
}
