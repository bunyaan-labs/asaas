'use client'
import React, { useRef, useEffect } from 'react'
import type { LocalVideoTrack, RemoteVideoTrack } from 'livekit-client'

export interface VideoTrackViewProps {
  track: LocalVideoTrack | RemoteVideoTrack
  fitMode?: 'cover' | 'contain'
  mirror?: boolean
  className?: string
  style?: React.CSSProperties
}

export function VideoTrackView({ track, fitMode = 'cover', mirror = false, className, style }: VideoTrackViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    track.attach(el)
    return () => { track.detach(el) }
  }, [track])

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={className}
      style={{
        width: '100%',
        height: '100%',
        objectFit: fitMode,
        transform: mirror ? 'scaleX(-1)' : undefined,
        ...style,
      }}
    />
  )
}
