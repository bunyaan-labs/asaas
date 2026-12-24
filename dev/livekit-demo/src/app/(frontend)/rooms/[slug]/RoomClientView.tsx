'use client'

import React from 'react'
import Link from 'next/link'
import {
  LiveAudioRoom,
  LiveConference,
  LiveStreamPlayer,
  LiveStreamStudio,
} from '@bunyaan/payload-livekit/client'

export interface RoomClientViewProps {
  slug: string
  title: string
  roomType: 'conference' | 'stream' | 'call' | 'audio_room'
  mode?: string
  enableChat?: boolean
  enableScreenShare?: boolean
  hasCredentials: boolean
}

export function RoomClientView({
  slug,
  title,
  roomType,
  mode,
  enableChat = true,
  enableScreenShare = true,
  hasCredentials,
}: RoomClientViewProps) {
  const isStudio = roomType === 'stream' && mode === 'studio'

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
          >
            ← Back to Hub
          </Link>
          <div>
            <h1 className="text-xl font-bold">{title}</h1>
            <p className="text-xs text-slate-500">
              Type: <code>{roomType}</code> · Slug: <code>{slug}</code>
              {isStudio ? ' · Broadcaster Studio' : ''}
            </p>
          </div>
        </div>

        {roomType === 'stream' && (
          <div className="flex gap-2">
            <Link
              href={`/rooms/${slug}`}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                !isStudio
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Viewer Player
            </Link>
            <Link
              href={`/rooms/${slug}?mode=studio`}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                isStudio
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Broadcaster Studio
            </Link>
          </div>
        )}
      </div>

      {!hasCredentials && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          LiveKit server credentials are not configured. Set <code>LIVEKIT_URL</code>,{' '}
          <code>LIVEKIT_API_KEY</code>, and <code>LIVEKIT_API_SECRET</code> in{' '}
          <code>dev/livekit-demo/.env</code> to join this room live.
        </div>
      )}

      <div className="h-[640px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
        {roomType === 'stream' && isStudio && (
          <LiveStreamStudio slug={slug} allowMultistream onLeaveUrl="/" />
        )}
        {roomType === 'stream' && !isStudio && (
          <LiveStreamPlayer
            slug={slug}
            enableChat={enableChat}
            enableReactions
            showViewerCount
          />
        )}
        {roomType === 'audio_room' && <LiveAudioRoom slug={slug} onLeaveUrl="/" />}
        {(roomType === 'conference' || roomType === 'call') && (
          <LiveConference
            slug={slug}
            enableChat={enableChat}
            enableScreenShare={enableScreenShare}
            enableParticipantList
            layout="grid"
            onLeaveUrl="/"
          />
        )}
      </div>
    </main>
  )
}
