'use client'
import React, { useRef, useEffect } from 'react'
import type { LocalAudioTrack, RemoteAudioTrack } from 'livekit-client'

export interface AudioVisualizerProps {
  track: LocalAudioTrack | RemoteAudioTrack
  barCount?: number
  color?: string
  className?: string
  style?: React.CSSProperties
}

export function AudioVisualizer({ track, barCount = 20, color = '#22c55e', className, style }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx || !track) return

    const mediaStream = track.mediaStream
    if (!mediaStream) return

    const audioCtx = new AudioContext()
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 64
    const source = audioCtx.createMediaStreamSource(mediaStream)
    source.connect(analyser)

    const dataArray = new Uint8Array(analyser.frequencyBinCount)

    const draw = () => {
      animRef.current = requestAnimationFrame(draw)
      analyser.getByteFrequencyData(dataArray)
      const canvas = canvasRef.current
      if (!canvas) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const barWidth = canvas.width / barCount
      const step = Math.floor(dataArray.length / barCount)
      for (let i = 0; i < barCount; i++) {
        const value = dataArray[i * step] / 255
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

    draw()

    return () => {
      cancelAnimationFrame(animRef.current)
      audioCtx.close()
    }
  }, [track, barCount, color])

  return (
    <canvas
      ref={canvasRef}
      width={120}
      height={40}
      className={className}
      style={{ display: 'block', ...style }}
    />
  )
}
