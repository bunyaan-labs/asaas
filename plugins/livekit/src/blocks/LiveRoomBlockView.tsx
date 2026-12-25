'use client'
import React from 'react'
import { LiveConference } from '../components/composite/LiveConference'
import { LiveStreamPlayer } from '../components/composite/LiveStreamPlayer'
import { LiveAudioRoom } from '../components/composite/LiveAudioRoom'

export interface LiveRoomBlockViewProps {
  room?: {
    slug?: string
    roomType?: string
  } | string
  displayMode?: 'inline' | 'fullscreen'
  height?: number
  enableChat?: boolean
  enableReactions?: boolean
}

export function LiveRoomBlockView({
  room,
  displayMode = 'inline',
  height = 600,
  enableChat = true,
  enableReactions = true,
}: LiveRoomBlockViewProps) {
  const slug = typeof room === 'object' ? room?.slug : undefined
  const roomType = typeof room === 'object' ? room?.roomType : 'conference'

  if (!slug) return null

  const containerStyle: React.CSSProperties =
    displayMode === 'fullscreen'
      ? { position: 'fixed', inset: 0, zIndex: 9999, width: '100%', height: '100dvh' }
      : { height: `min(${height}px, 80dvh)`, minHeight: 420, width: '100%', borderRadius: 16, overflow: 'hidden' }

  return (
    <div style={containerStyle}>
      {roomType === 'stream' && (
        <LiveStreamPlayer slug={slug} enableChat={enableChat} enableReactions={enableReactions} showViewerCount />
      )}
      {roomType === 'audio_room' && <LiveAudioRoom slug={slug} />}
      {(roomType === 'conference' || roomType === 'call') && (
        <LiveConference slug={slug} enableChat={enableChat} enableScreenShare enableParticipantList />
      )}
    </div>
  )
}
