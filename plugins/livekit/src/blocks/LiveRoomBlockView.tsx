'use client'
import React from 'react'
import { LiveConference } from '../components/composite/LiveConference'
import { LiveStreamPlayer } from '../components/composite/LiveStreamPlayer'
import { LiveAudioRoom } from '../components/composite/LiveAudioRoom'
import type { LiveKitLocale } from '../components/i18n'
import type { LiveKitUICustomizationProps } from '../components/LiveKitUIProvider'

export interface LiveRoomBlockViewProps extends LiveKitUICustomizationProps {
  room?: {
    slug?: string
    roomType?: string
  } | string
  displayMode?: 'inline' | 'fullscreen'
  height?: number
  enableChat?: boolean
  enableReactions?: boolean
  locale?: LiveKitLocale
}

export function LiveRoomBlockView({
  room,
  displayMode = 'inline',
  height = 600,
  enableChat = true,
  enableReactions = true,
  locale,
  theme,
  icons,
  strings,
  components,
  className,
  style,
}: LiveRoomBlockViewProps) {
  const slug = typeof room === 'object' ? room?.slug : undefined
  const roomType = typeof room === 'object' ? room?.roomType : 'conference'

  if (!slug) return null

  const uiProps: LiveKitUICustomizationProps = {
    theme,
    icons,
    strings,
    components,
  }

  const containerStyle: React.CSSProperties =
    displayMode === 'fullscreen'
      ? { position: 'fixed', inset: 0, zIndex: 9999, width: '100%', height: '100dvh', ...style }
      : { height: `min(${height}px, 80dvh)`, minHeight: 420, width: '100%', borderRadius: 16, overflow: 'hidden', ...style }

  return (
    <div className={className} style={containerStyle}>
      {roomType === 'stream' && (
        <LiveStreamPlayer
          slug={slug}
          enableChat={enableChat}
          enableReactions={enableReactions}
          showViewerCount
          locale={locale}
          {...uiProps}
        />
      )}
      {roomType === 'audio_room' && (
        <LiveAudioRoom slug={slug} locale={locale} {...uiProps} />
      )}
      {(roomType === 'conference' || roomType === 'call') && (
        <LiveConference
          slug={slug}
          enableChat={enableChat}
          enableScreenShare
          enableParticipantList
          enableReactions={enableReactions}
          locale={locale}
          {...uiProps}
        />
      )}
    </div>
  )
}
