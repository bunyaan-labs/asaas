'use client'
import React, { useState } from 'react'
import { LiveRoomProvider, useLiveRoomContext } from '../primitives/LiveRoomProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { ScreenShareView } from '../primitives/ScreenShareView'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { ReactionOverlay } from '../primitives/ReactionOverlay'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveChat } from '../../hooks/useLiveChat'
import { LIVEKIT_REACTIONS, useLiveReactions } from '../../hooks/useLiveReactions'
import { findActiveScreenSharer } from '../../utils/screenShare'
import {
  countBroadcastViewers,
  isHostParticipant,
  selectPrimaryBroadcaster,
} from '../../utils/participantRole'
import { lkTheme, themeToCssVars } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { renderLiveKitIcon } from '../icons'
import {
  LiveKitUIProvider,
  useLiveKitComponents,
  useLiveKitIcons,
  useLiveKitUI,
  type LiveKitUICustomizationProps,
} from '../LiveKitUIProvider'
import { LIVEKIT_RESPONSIVE_CSS } from '../responsiveStyles'

export interface LiveStreamPlayerProps extends LiveKitUICustomizationProps {
  slug: string
  token?: string
  serverUrl?: string
  enableChat?: boolean
  enableReactions?: boolean
  showViewerCount?: boolean
  showFeaturedProducts?: boolean
  hostId?: string
  onLeaveUrl?: string
  onRoomEnded?: () => void
  locale?: LiveKitLocale
}

function PlayerInner({
  enableChat,
  enableReactions,
  showViewerCount,
  hostId,
  onLeaveUrl,
  onRoomEnded,
  locale: explicitLocale,
  className,
  style,
}: Omit<LiveStreamPlayerProps, 'slug' | 'token' | 'serverUrl' | 'theme' | 'icons' | 'strings' | 'components'>) {
  const { dir, t, locale } = useLiveKitLocale(explicitLocale)
  const uiCtx = useLiveKitUI()
  const resolvedIcons = useLiveKitIcons()
  const slots = useLiveKitComponents()
  const Tile = slots.ParticipantTile ?? ParticipantTile
  const ScreenShare = slots.ScreenShareView ?? ScreenShareView
  const ChatBox = slots.LiveChatBox ?? LiveChatBox
  const ReactionsLayer = slots.ReactionOverlay ?? ReactionOverlay
  const RoomEnded = slots.RoomEndedView
  const themeVars = themeToCssVars(uiCtx.theme)
  const { roomEnded } = useLiveRoomContext()
  const { participants, remoteParticipants } = useLiveParticipants()
  const { unreadCount } = useLiveChat()
  const { reactions, activeByParticipant, sendReaction } = useLiveReactions({
    enabled: enableReactions,
  })
  const [showChat, setShowChat] = useState(false)
  const showUnreadBadge = !showChat && unreadCount > 0
  const unreadLabel = unreadCount > 99 ? '99+' : String(unreadCount)

  const screenSharer = findActiveScreenSharer(remoteParticipants)
  const broadcaster = selectPrimaryBroadcaster(remoteParticipants, { hostId })
  const viewerCount = countBroadcastViewers(participants, { hostId })

  if (roomEnded) {
    if (RoomEnded) {
      return (
        <div className={className} style={{ ...themeVars, height: '100%', width: '100%', ...style }}>
          <RoomEnded
            title={t.roomEndedTitle}
            message={t.roomEndedMsg}
            returnLabel={t.returnHome}
            dir={dir}
            onReturn={
              onLeaveUrl || onRoomEnded
                ? () => {
                    if (onLeaveUrl) window.location.href = onLeaveUrl
                    else onRoomEnded?.()
                  }
                : undefined
            }
          />
        </div>
      )
    }
    return (
      <div
        dir={dir}
        data-testid="lk-room-ended"
        className={className}
        style={{
          ...themeVars,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          width: '100%',
          padding: 24,
          boxSizing: 'border-box',
          backgroundColor: lkTheme.bg,
          color: lkTheme.text,
          fontFamily: lkTheme.fontSans,
          textAlign: 'center',
          gap: 14,
          ...style,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{t.roomEndedTitle}</h2>
        <p style={{ margin: 0, color: lkTheme.textMuted, fontSize: 15, maxWidth: 360 }}>
          {t.roomEndedMsg}
        </p>
        {(onLeaveUrl || onRoomEnded) && (
          <button
            type="button"
            onClick={() => {
              if (onLeaveUrl) window.location.href = onLeaveUrl
              else onRoomEnded?.()
            }}
            style={{
              padding: '10px 18px',
              borderRadius: lkTheme.radius,
              border: 'none',
              backgroundColor: lkTheme.primary,
              color: lkTheme.primaryText,
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {t.returnHome}
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      dir={dir}
      className={className}
      style={{
        ...themeVars,
        display: 'flex',
        height: '100%',
        width: '100%',
        backgroundColor: lkTheme.bg,
        color: lkTheme.text,
        fontFamily: lkTheme.fontSans,
        position: 'relative',
        overflow: 'hidden',
        ...style,
      }}
    >
      <style>{LIVEKIT_RESPONSIVE_CSS}</style>
      {/* Video */}
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, position: 'relative' }}>
        {screenSharer ? (
          <div
            className="lk-conference-stage lk-conference-split"
            style={{ width: '100%', height: '100%', overflow: 'hidden' }}
          >
            <ScreenShare
              participant={screenSharer}
              locale={locale}
              className="lk-conference-split-main"
            />
            {broadcaster && (
              <div className="lk-conference-filmstrip">
                <Tile
                  participant={broadcaster}
                  isHost={isHostParticipant(broadcaster, { hostId })}
                  activeReaction={activeByParticipant[broadcaster.identity] ?? null}
                  showNameTag
                  locale={locale}
                  style={{ aspectRatio: '4/3' }}
                />
              </div>
            )}
          </div>
        ) : broadcaster ? (
          <Tile
            participant={broadcaster}
            isHost={isHostParticipant(broadcaster, { hostId })}
            activeReaction={activeByParticipant[broadcaster.identity] ?? null}
            showNameTag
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
            zIndex: 25,
          }}
        >
          <span
            style={{
              backgroundColor: lkTheme.danger,
              color: lkTheme.dangerText,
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
              data-testid="lk-stream-viewer-count"
              aria-label={`${viewerCount} ${t.viewers}`}
              style={{
                backgroundColor: lkTheme.overlay,
                color: lkTheme.overlayText,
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
          <>
            <ReactionsLayer
              reactions={reactions.map((r) => ({
                id: r.id,
                emoji: r.emoji,
                sender: r.senderName,
                lanePercent: r.lanePercent,
                swayPx: r.swayPx,
              }))}
            />
            <div className="lk-stream-reactions" style={{ zIndex: 26 }}>
              <div className="lk-stream-reaction-row">
                {LIVEKIT_REACTIONS.map((item) => {
                  const label = locale === 'ar' ? item.labelAr : item.labelEn
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-label={`${t.reactWith} ${label}`}
                      title={label}
                      onClick={() => sendReaction(item.emoji)}
                      style={{ fontSize: 20, background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                    >
                      {item.emoji}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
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
              color: lkTheme.overlayText,
              border: `1px solid ${lkTheme.border}`,
              borderRadius: 8,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            <span>
              {showChat ? t.hideChat : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {renderLiveKitIcon(resolvedIcons.chat)}
                  <span>{t.chat}</span>
                </span>
              )}
            </span>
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
                  color: lkTheme.dangerText,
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
            color: lkTheme.surfaceText,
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
              {renderLiveKitIcon(resolvedIcons.close)}
            </button>
          </div>
          <div style={{ flex: 1, minHeight: 0 }}>
            <ChatBox locale={locale} style={{ height: '100%' }} />
          </div>
        </aside>
      )}
    </div>
  )
}

export function LiveStreamPlayer({
  slug,
  token,
  serverUrl,
  onRoomEnded,
  theme,
  icons,
  strings,
  components,
  locale,
  ...rest
}: LiveStreamPlayerProps) {
  return (
    <LiveKitUIProvider
      theme={theme}
      icons={icons}
      strings={strings}
      components={components}
      locale={locale}
    >
      <LiveRoomProvider slug={slug} token={token} serverUrl={serverUrl} onRoomEnded={onRoomEnded}>
        <PlayerInner onRoomEnded={onRoomEnded} locale={locale} {...rest} />
      </LiveRoomProvider>
    </LiveKitUIProvider>
  )
}
