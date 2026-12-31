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

export function VideoTrackView({
  track,
  fitMode = 'cover',
  mirror = false,
  className,
  style,
}: VideoTrackViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    el.muted = true
    el.playsInline = true
    el.autoplay = true
    el.setAttribute('playsinline', 'true')
    el.setAttribute('webkit-playsinline', 'true')
    const tryPlay = () => {
      const playPromise = el.play?.()
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Autoplay may defer until track receives frames or user gesture
        })
      }
    }

    track.attach(el)
    tryPlay()

    const onReady = () => tryPlay()
    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible' && el.paused) {
        tryPlay()
      }
    }
    const mst = (track as { mediaStreamTrack?: MediaStreamTrack }).mediaStreamTrack

    el.addEventListener?.('loadedmetadata', onReady)
    el.addEventListener?.('canplay', onReady)
    if (mst && typeof mst.addEventListener === 'function') {
      mst.addEventListener('unmute', onReady)
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange)
    }

    return () => {
      el.removeEventListener?.('loadedmetadata', onReady)
      el.removeEventListener?.('canplay', onReady)
      if (mst && typeof mst.removeEventListener === 'function') {
        mst.removeEventListener('unmute', onReady)
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange)
      }
      try {
        track.detach(el)
      } catch {
        // ignore if already detached
      }
    }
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
        display: 'block',
        ...style,
      }}
    />
  )
}
