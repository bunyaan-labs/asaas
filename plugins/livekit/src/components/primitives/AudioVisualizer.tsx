'use client'
import React, { useRef, useEffect } from 'react'
import type { LocalAudioTrack, RemoteAudioTrack } from 'livekit-client'

let sharedAudioContext: AudioContext | null = null

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new Ctor()
  }
  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume().catch(() => {})
  }
  return sharedAudioContext
}

export interface AudioVisualizerProps {
  track: LocalAudioTrack | RemoteAudioTrack
  barCount?: number
  color?: string
  className?: string
  style?: React.CSSProperties
}

export function AudioVisualizer({
  track,
  barCount = 20,
  color = '#22c55e',
  className,
  style,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx || !track) return

    const mediaStream = track.mediaStream
    if (!mediaStream) return

    const audioCtx = getSharedAudioContext()
    if (!audioCtx) return

    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 64
    const source = audioCtx.createMediaStreamSource(mediaStream)
    source.connect(analyser)

    const dataArray = new Uint8Array(analyser.frequencyBinCount)
    let stopped = false

    const draw = () => {
      if (stopped || (typeof document !== 'undefined' && document.hidden)) {
        animRef.current = 0
        return
      }
      animRef.current = requestAnimationFrame(draw)
      analyser.getByteFrequencyData(dataArray)
      const canvas = canvasRef.current
      if (!canvas) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const barWidth = canvas.width / barCount
      const step = Math.max(1, Math.floor(dataArray.length / barCount))
      for (let i = 0; i < barCount; i++) {
        const value = (dataArray[i * step] ?? 0) / 255
        const barHeight = value * canvas.height
        ctx.fillStyle = color
        ctx.fillRect(
          i * barWidth + barWidth * 0.1,
          canvas.height - barHeight,
          barWidth * 0.8,
          barHeight,
        )
      }
    }

    const onVisibilityChange = () => {
      if (typeof document === 'undefined') return
      if (document.hidden) {
        if (animRef.current) {
          cancelAnimationFrame(animRef.current)
          animRef.current = 0
        }
      } else if (!stopped && !animRef.current) {
        draw()
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange)
    }

    draw()

    return () => {
      stopped = true
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange)
      }
      if (animRef.current) {
        cancelAnimationFrame(animRef.current)
        animRef.current = 0
      }
      try {
        source.disconnect()
        analyser.disconnect()
      } catch {
        // ignore disconnect errors on already-torn-down nodes
      }
    }
  }, [track, barCount, color])

  return (
    <canvas
      ref={canvasRef}
      width={120}
      height={40}
      role="img"
      aria-label="Audio level visualizer"
      className={className}
      style={{ display: 'block', ...style }}
    />
  )
}
