'use client'
import React, { useEffect, useRef, useState } from 'react'
import { LiveRoomProvider } from '../primitives/LiveRoomProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { ReactionOverlay } from '../primitives/ReactionOverlay'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveChat } from '../../hooks/useLiveChat'
import type { Reaction } from '../primitives/ReactionOverlay'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { LIVEKIT_RESPONSIVE_CSS } from '../responsiveStyles'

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
  const { unreadCount } = useLiveChat()
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [showChat, setShowChat] = useState(false)
  const showUnreadBadge = !showChat && unreadCount > 0
  const unreadLabel = unreadCount > 99 ? '99+' : String(unreadCount)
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
        width: '100%',
        backgroundColor: lkTheme.bg,
        color: lkTheme.text,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <style>{LIVEKIT_RESPONSIVE_CSS}</style>
      {/* Video */}
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, position: 'relative' }}>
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
          <div className="lk-stream-reactions">
            <ReactionOverlay reactions={reactions} />
            <div className="lk-stream-reaction-row">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`React ${emoji}`}
                  onClick={() => sendReaction(emoji)}
                  style={{ fontSize: 20, background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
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
            aria-label={showUnreadBadge ? `${t.chat} (${unreadLabel})` : undefined}
            style={{
              position: 'absolute',
              bottom: 16,
              insetInlineEnd: 16,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 16px',
              backgroundColor: lkTheme.overlay,
              color: '#fff',
              border: `1px solid ${lkTheme.border}`,
              borderRadius: 8,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            <span>{showChat ? t.hideChat : `💬 ${t.chat}`}</span>
            {showUnreadBadge && (
              <span
                data-testid="lk-chat-unread-badge"
                aria-hidden="true"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 18,
                  height: 18,
                  padding: '0 5px',
                  borderRadius: 999,
                  backgroundColor: lkTheme.danger,
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 700,
                  lineHeight: 1,
                  boxSizing: 'border-box',
                }}
              >
                {unreadLabel}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Chat panel (sidebar on desktop, overlay drawer on mobile < 768px) */}
      {enableChat && showChat && (
        <aside
          className="lk-sidebar"
          aria-label={t.liveChat}
          style={{
            backgroundColor: lkTheme.surface,
            borderInlineStart: `1px solid ${lkTheme.border}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              borderBottom: `1px solid ${lkTheme.border}`,
              fontWeight: 700,
              fontSize: 14,
              flexShrink: 0,
            }}
          >
            <span>{t.liveChat}</span>
            <button
              type="button"
              className="lk-sidebar-close"
              aria-label={t.close}
              onClick={() => setShowChat(false)}
              style={{
                width: 36,
                height: 36,
                border: 'none',
                background: 'transparent',
                color: lkTheme.textMuted,
                cursor: 'pointer',
                fontSize: 18,
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, minHeight: 0 }}>
            <LiveChatBox locale={locale} style={{ height: '100%' }} />
          </div>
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
