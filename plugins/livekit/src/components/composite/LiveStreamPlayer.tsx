'use client'
import React, { useEffect, useRef, useState } from 'react'
import { LiveRoomProvider } from '../primitives/LiveRoomProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { ReactionOverlay } from '../primitives/ReactionOverlay'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import type { Reaction } from '../primitives/ReactionOverlay'

const REACTIONS = ['❤️', '👏', '🔥', '🎉', '😂', '😮']

export interface LiveStreamPlayerProps {
  slug: string
  token?: string
  serverUrl?: string
  enableChat?: boolean
  enableReactions?: boolean
  showViewerCount?: boolean
  showFeaturedProducts?: boolean
  className?: string
  style?: React.CSSProperties
}

function PlayerInner({ enableChat, enableReactions, showViewerCount }: Omit<LiveStreamPlayerProps, 'slug' | 'token' | 'serverUrl' | 'className' | 'style'>) {
  const { participants, remoteParticipants } = useLiveParticipants()
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [showChat, setShowChat] = useState(false)
  const reactionTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  useEffect(() => {
    const timers = reactionTimersRef.current
    return () => {
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  const broadcaster = remoteParticipants[0] ?? null
  const viewerCount = participants.length

  const sendReaction = (emoji: string) => {
    const r: Reaction = { id: `${Date.now()}_${Math.random()}`, emoji }
    setReactions((prev) => [...prev.slice(-10), r])
    const timer = setTimeout(() => {
      reactionTimersRef.current.delete(timer)
      setReactions((prev) => prev.filter((x) => x.id !== r.id))
    }, 2500)
    reactionTimersRef.current.add(timer)
  }

  return (
    <div style={{ display: 'flex', height: '100%', backgroundColor: '#000', color: '#fff', position: 'relative' }}>
      {/* Video */}
      <div style={{ flex: 1, position: 'relative' }}>
        {broadcaster ? (
          <ParticipantTile participant={broadcaster} showNameTag={false} style={{ width: '100%', height: '100%', borderRadius: 0 }} />
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#94a3b8', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 48 }}>📡</div>
            <p>Waiting for stream to start…</p>
          </div>
        )}

        {/* Live badge + viewer count */}
        <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ backgroundColor: '#ef4444', color: '#fff', padding: '2px 8px', borderRadius: 4, fontWeight: 700, fontSize: 12 }}>LIVE</span>
          {showViewerCount && (
            <span style={{ backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff', padding: '2px 8px', borderRadius: 4, fontSize: 12 }}>
              👁 {viewerCount}
            </span>
          )}
        </div>

        {enableReactions && (
          <div style={{ position: 'absolute', bottom: 70, right: 16, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
            <ReactionOverlay reactions={reactions} />
            <div style={{ display: 'flex', gap: 6 }}>
              {REACTIONS.map((emoji) => (
                <button key={emoji} type="button" onClick={() => sendReaction(emoji)}
                  style={{ fontSize: 22, background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {enableChat && (
          <button type="button" onClick={() => setShowChat(!showChat)}
            style={{ position: 'absolute', bottom: 16, right: 16, padding: '8px 16px', backgroundColor: 'rgba(0,0,0,0.7)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8, cursor: 'pointer', fontSize: 13 }}>
            {showChat ? 'Hide Chat' : '💬 Chat'}
          </button>
        )}
      </div>

      {/* Chat panel */}
      {enableChat && showChat && (
        <div style={{ width: 300, backgroundColor: '#0f172a', borderLeft: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)', fontWeight: 700, fontSize: 14 }}>Live Chat</div>
          <LiveChatBox style={{ height: 'calc(100% - 48px)' }} />
        </div>
      )}
    </div>
  )
}

export function LiveStreamPlayer({ slug, token, serverUrl, ...rest }: LiveStreamPlayerProps) {
  return (
    <LiveRoomProvider slug={slug} token={token} serverUrl={serverUrl}>
      <PlayerInner {...rest} />
    </LiveRoomProvider>
  )
}
