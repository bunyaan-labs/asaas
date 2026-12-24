'use client'
import React, { useEffect, useRef, useState } from 'react'
import { LiveRoomProvider } from '../primitives/LiveRoomProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { ReactionOverlay } from '../primitives/ReactionOverlay'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import type { Reaction } from '../primitives/ReactionOverlay'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'

const REACTIONS = ['❤️', '👏', '🔥', '🎉', '😂', '😮']

export interface LiveStreamPlayerProps {
  slug: string
  token?: string
  serverUrl?: string
  enableChat?: boolean
  enableReactions?: boolean
  showViewerCount?: boolean
  showFeaturedProducts?: boolean
  locale?: LiveKitLocale
  className?: string
  style?: React.CSSProperties
}

function PlayerInner({
  enableChat,
  enableReactions,
  showViewerCount,
  locale: explicitLocale,
}: Omit<LiveStreamPlayerProps, 'slug' | 'token' | 'serverUrl' | 'className' | 'style'>) {
  const { dir, t, locale } = useLiveKitLocale(explicitLocale)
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
    <div
      dir={dir}
      style={{
        display: 'flex',
        height: '100%',
        backgroundColor: lkTheme.bg,
        color: lkTheme.text,
        position: 'relative',
      }}
    >
      {/* Video */}
      <div style={{ flex: 1, position: 'relative' }}>
        {broadcaster ? (
          <ParticipantTile
            participant={broadcaster}
            showNameTag={false}
            locale={locale}
            style={{ width: '100%', height: '100%', borderRadius: 0 }}
          />
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: lkTheme.textMuted,
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 48 }} aria-hidden="true">📡</div>
            <p>{t.waitingForStream}</p>
          </div>
        )}

        {/* Live badge + viewer count */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            insetInlineStart: 12,
            display: 'flex',
            gap: 8,
            alignItems: 'center',
          }}
        >
          <span
            style={{
              backgroundColor: lkTheme.danger,
              color: '#fff',
              padding: '2px 8px',
              borderRadius: 4,
              fontWeight: 700,
              fontSize: 12,
            }}
          >
            {t.live}
          </span>
          {showViewerCount && (
            <span
              aria-label={`${viewerCount} viewers`}
              style={{
                backgroundColor: lkTheme.overlay,
                color: '#fff',
                padding: '2px 8px',
                borderRadius: 4,
                fontSize: 12,
              }}
            >
              <span aria-hidden="true">👁 </span>
              {viewerCount}
            </span>
          )}
        </div>

        {enableReactions && (
          <div
            style={{
              position: 'absolute',
              bottom: 70,
              insetInlineEnd: 16,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: 4,
            }}
          >
            <ReactionOverlay reactions={reactions} />
            <div style={{ display: 'flex', gap: 6 }}>
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`React ${emoji}`}
                  onClick={() => sendReaction(emoji)}
                  style={{ fontSize: 22, background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {enableChat && (
          <button
            type="button"
            onClick={() => setShowChat(!showChat)}
            aria-expanded={showChat}
            style={{
              position: 'absolute',
              bottom: 16,
              insetInlineEnd: 16,
              padding: '8px 16px',
              backgroundColor: lkTheme.overlay,
              color: '#fff',
              border: `1px solid ${lkTheme.border}`,
              borderRadius: 8,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            {showChat ? t.hideChat : `💬 ${t.chat}`}
          </button>
        )}
      </div>

      {/* Chat panel */}
      {enableChat && showChat && (
        <aside
          aria-label={t.liveChat}
          style={{
            width: 300,
            backgroundColor: lkTheme.surface,
            borderInlineStart: `1px solid ${lkTheme.border}`,
          }}
        >
          <div
            style={{
              padding: '12px 16px',
              borderBottom: `1px solid ${lkTheme.border}`,
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            {t.liveChat}
          </div>
          <LiveChatBox locale={locale} style={{ height: 'calc(100% - 48px)' }} />
        </aside>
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
