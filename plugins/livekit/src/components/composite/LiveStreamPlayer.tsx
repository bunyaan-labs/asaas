'use client'
import React, { useEffect, useRef, useState } from 'react'
import { LiveRoomProvider, useLiveRoomContext } from '../primitives/LiveRoomProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { ScreenShareView } from '../primitives/ScreenShareView'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { ReactionOverlay } from '../primitives/ReactionOverlay'
import { BroadcastScoreboard } from '../primitives/BroadcastScoreboard'
import { BroadcastViewersList } from '../primitives/BroadcastViewersList'
import { ControlBar } from '../primitives/ControlBar'
import { MicToggle } from '../primitives/MicToggle'
import { CameraToggle } from '../primitives/CameraToggle'
import { ScreenShareToggle } from '../primitives/ScreenShareToggle'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveCoHosts } from '../../hooks/useLiveCoHosts'
import {
  LIVEKIT_BROADCAST_REACTIONS,
  LIVEKIT_REACTIONS,
  getReactionPoints,
  useLiveReactions,
  type LiveKitReactionOption,
} from '../../hooks/useLiveReactions'
import { findActiveScreenSharer } from '../../utils/screenShare'
import {
  countBroadcastViewers,
  getBroadcastPublishers,
  getBroadcastViewers,
  isCoHostParticipant,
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
  showScoreboard?: boolean
  showFeaturedProducts?: boolean
  hostId?: string
  reactionOptions?: readonly LiveKitReactionOption[]
  onLeaveUrl?: string
  onRoomEnded?: () => void
  locale?: LiveKitLocale
}

function PlayerInner({
  enableChat,
  enableReactions,
  showViewerCount,
  showScoreboard = true,
  hostId,
  reactionOptions,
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
  const Bar = slots.ControlBar ?? ControlBar
  const Mic = slots.MicToggle ?? MicToggle
  const Camera = slots.CameraToggle ?? CameraToggle
  const ScreenShareBtn = slots.ScreenShareToggle ?? ScreenShareToggle
  const ChatBox = slots.LiveChatBox ?? LiveChatBox
  const ReactionsLayer = slots.ReactionOverlay ?? ReactionOverlay
  const RoomEnded = slots.RoomEndedView
  const themeVars = themeToCssVars(uiCtx.theme)
  const { roomEnded, removedFromRoom, localParticipant } = useLiveRoomContext()
  const { participants, remoteParticipants } = useLiveParticipants()
  const { toggleScreenShare } = useLiveMedia()
  const coHostCtrl = useLiveCoHosts({ isHost: false, hostId })
  const [showAllReactions, setShowAllReactions] = useState(false)
  const [showViewers, setShowViewers] = useState(false)
  const viewersContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!showAllReactions) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAllReactions(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [showAllReactions])

  useEffect(() => {
    if (!showViewers) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowViewers(false)
    }
    const handlePointerDown = (e: PointerEvent) => {
      const container = viewersContainerRef.current
      if (container && e.target instanceof Node && !container.contains(e.target)) {
        setShowViewers(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [showViewers])

  const allReactions: readonly LiveKitReactionOption[] =
    reactionOptions && reactionOptions.length > 0
      ? reactionOptions
      : LIVEKIT_BROADCAST_REACTIONS.length > 0
        ? LIVEKIT_BROADCAST_REACTIONS
        : LIVEKIT_REACTIONS.map((item) => ({
            ...item,
            points: getReactionPoints(item.emoji),
          }))
  const {
    reactions,
    activeByParticipant,
    totalPoints,
    totalReactions,
    reactionBreakdown,
    broadcastRank,
    sendReaction,
  } = useLiveReactions({
    enabled: enableReactions,
    hostId,
    reactionOptions: allReactions,
  })
  const quickReactions = allReactions.slice(0, 7)
  const hasMoreReactions = allReactions.length > quickReactions.length

  const isLocalCoHost = coHostCtrl.isLocalCoHost
  const screenSharer = findActiveScreenSharer(
    remoteParticipants,
    isLocalCoHost ? localParticipant : null,
  )
  const broadcaster = selectPrimaryBroadcaster(remoteParticipants, { hostId })
  const broadcastPublishers = getBroadcastPublishers(
    isLocalCoHost ? participants : remoteParticipants,
    { hostId },
  )
  const broadcastViewers = getBroadcastViewers(participants, { hostId })
  const viewerCount = countBroadcastViewers(participants, { hostId })

  const reactionDock = enableReactions ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
      {showAllReactions && (
        <div
          className="lk-broadcast-reaction-grid"
          data-testid="lk-broadcast-reaction-grid"
          role="group"
          aria-label={t.reactions}
          style={{
            width: '100%',
            backgroundColor: lkTheme.overlay,
            border: '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
          }}
        >
          {allReactions.map((item) => {
            const label = locale === 'ar' ? item.labelAr : item.labelEn
            return (
              <button
                key={item.key}
                type="button"
                className="lk-broadcast-reaction-grid-btn"
                aria-label={`${t.reactWith} ${label} (+${item.points} ${t.points})`}
                title={`${label} (+${item.points} ${t.points})`}
                onClick={() => {
                  sendReaction(item.emoji)
                  setShowAllReactions(false)
                }}
              >
                <span style={{ fontSize: 22, lineHeight: 1 }} aria-hidden="true">
                  {item.emoji}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    color: lkTheme.overlayText,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%',
                  }}
                >
                  {label}
                </span>
                <span
                  className="lk-broadcast-reaction-pts"
                  style={{ color: lkTheme.overlayTextMuted }}
                >
                  {item.points} {t.points}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div
        className="lk-broadcast-reaction-bar"
        data-testid="lk-broadcast-reaction-bar"
        role="group"
        aria-label={t.reactions}
        style={{
          backgroundColor: lkTheme.overlay,
          border: '1px solid rgba(255, 255, 255, 0.16)',
          boxShadow: '0 6px 18px rgba(0, 0, 0, 0.3)',
        }}
      >
        {quickReactions.map((item) => {
          const label = locale === 'ar' ? item.labelAr : item.labelEn
          return (
            <button
              key={item.key}
              type="button"
              className="lk-broadcast-reaction-btn"
              aria-label={`${t.reactWith} ${label} (+${item.points} ${t.points})`}
              title={`${label} (+${item.points} ${t.points})`}
              onClick={() => sendReaction(item.emoji)}
              style={{ flexDirection: 'column', gap: 1, height: 'auto', minHeight: 34, padding: '2px 3px' }}
            >
              <span aria-hidden="true">{item.emoji}</span>
              <span
                className="lk-broadcast-reaction-pts"
                style={{ color: lkTheme.overlayTextMuted }}
              >
                {item.points}
              </span>
            </button>
          )
        })}
        {hasMoreReactions && (
          <button
            type="button"
            className="lk-broadcast-reaction-btn"
            data-testid="lk-broadcast-reactions-more"
            aria-label={t.moreReactions}
            aria-expanded={showAllReactions}
            title={t.moreReactions}
            onClick={() => setShowAllReactions((prev) => !prev)}
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: lkTheme.overlayText,
              backgroundColor: showAllReactions
                ? 'rgba(255, 255, 255, 0.22)'
                : 'rgba(255, 255, 255, 0.1)',
            }}
          >
            {showAllReactions ? renderLiveKitIcon(resolvedIcons.close) : '+'}
          </button>
        )}
      </div>
    </div>
  ) : null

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

  if (removedFromRoom) {
    return (
      <div
        dir={dir}
        data-testid="lk-removed-from-room"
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
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{t.removedFromRoomTitle}</h2>
        <p style={{ margin: 0, color: lkTheme.textMuted, fontSize: 15, maxWidth: 360 }}>
          {t.removedFromRoomMsg}
        </p>
        {onLeaveUrl && (
          <button
            type="button"
            onClick={() => {
              window.location.href = onLeaveUrl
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
        flexDirection: 'column',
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
              onStopSharing={screenSharer.isLocal ? () => void toggleScreenShare() : undefined}
              className="lk-conference-split-main"
            />
            {(broadcastPublishers.length > 0 || broadcaster) && (
              <div className="lk-conference-filmstrip">
                {(broadcastPublishers.length > 0
                  ? broadcastPublishers
                  : broadcaster
                    ? [broadcaster]
                    : []
                ).map((pub) => (
                  <Tile
                    key={pub.identity}
                    participant={pub}
                    isHost={isHostParticipant(pub, { hostId })}
                    isCoHost={isCoHostParticipant(pub, { hostId })}
                    activeReaction={activeByParticipant[pub.identity] ?? null}
                    showNameTag
                    locale={locale}
                    style={{ aspectRatio: '4/3' }}
                  />
                ))}
              </div>
            )}
          </div>
        ) : broadcastPublishers.length > 1 ? (
          <div
            className="lk-conference-stage lk-studio-grid"
            data-testid="lk-broadcast-stage-grid"
            style={
              {
                width: '100%',
                height: '100%',
                boxSizing: 'border-box',
                '--lk-cols-desktop': String(Math.min(broadcastPublishers.length, 3)),
              } as React.CSSProperties
            }
          >
            {broadcastPublishers.map((pub) => (
              <Tile
                key={pub.identity}
                participant={pub}
                isHost={isHostParticipant(pub, { hostId })}
                isCoHost={isCoHostParticipant(pub, { hostId })}
                activeReaction={activeByParticipant[pub.identity] ?? null}
                showNameTag
                locale={locale}
              />
            ))}
          </div>
        ) : broadcastPublishers.length === 1 || broadcaster ? (
          (() => {
            const solo = broadcastPublishers[0] ?? broadcaster!
            return (
              <Tile
                participant={solo}
                isHost={isHostParticipant(solo, { hostId })}
                isCoHost={isCoHostParticipant(solo, { hostId })}
                activeReaction={activeByParticipant[solo.identity] ?? null}
                showNameTag
                locale={locale}
                style={{ width: '100%', height: '100%', borderRadius: 0 }}
              />
            )
          })()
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

        {/* Live badge + viewer count + co-host status */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            insetInlineStart: 12,
            display: 'flex',
            flexWrap: 'wrap',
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
            <div ref={viewersContainerRef} style={{ position: 'relative' }}>
              <button
                type="button"
                data-testid="lk-stream-viewer-count"
                aria-expanded={showViewers}
                aria-label={`${viewerCount} ${t.viewers}`}
                onClick={() => setShowViewers((prev) => !prev)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: lkTheme.overlay,
                  color: lkTheme.overlayText,
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  padding: '2px 8px',
                  borderRadius: 4,
                  fontSize: 12,
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                }}
              >
                <span aria-hidden="true">👁</span>
                <span>{viewerCount}</span>
              </button>
              {showViewers && (
                <BroadcastViewersList
                  viewers={broadcastViewers.map((v) => ({
                    identity: v.identity,
                    name: v.name ?? v.identity,
                    isLocal: v.isLocal,
                  }))}
                  onClose={() => setShowViewers(false)}
                  locale={locale}
                />
              )}
            </div>
          )}
          {isLocalCoHost && (
            <span
              data-testid="lk-cohost-active-banner"
              style={{
                backgroundColor: lkTheme.primary,
                color: lkTheme.primaryText,
                padding: '2px 9px',
                borderRadius: 999,
                fontWeight: 700,
                fontSize: 11,
              }}
            >
              {t.coHostLiveBanner}
            </span>
          )}
        </div>

        {enableReactions && showScoreboard && (
          <BroadcastScoreboard
            totalPoints={totalPoints}
            totalReactions={totalReactions}
            breakdown={reactionBreakdown}
            rank={broadcastRank}
            reactionOptions={allReactions}
            locale={locale}
          />
        )}

        {enableReactions && (
          <ReactionsLayer
            reactions={reactions.map((r) => ({
              id: r.id,
              emoji: r.emoji,
              sender: r.senderName,
              points: r.points,
              lanePercent: r.lanePercent,
              swayPx: r.swayPx,
            }))}
          />
        )}

        {(enableChat || enableReactions) && (
          <div className="lk-broadcast-overlay" data-testid="lk-broadcast-overlay">
            {enableChat ? (
              <ChatBox
                variant="overlay"
                aboveInput={reactionDock}
                locale={locale}
              />
            ) : (
              reactionDock
            )}
          </div>
        )}
      </div>

      {isLocalCoHost && (
        <div
          data-testid="lk-cohost-controls"
          style={{
            borderTop: `1px solid ${lkTheme.border}`,
            flexShrink: 0,
            position: 'relative',
            zIndex: 20,
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          }}
        >
          <Bar variant="docked" style={{ width: '100%', borderRadius: 0 }}>
            <Mic locale={locale} />
            <Camera locale={locale} />
            <ScreenShareBtn locale={locale} />
            <button
              type="button"
              data-testid="lk-cohost-stepdown-btn"
              onClick={() => void coHostCtrl.stepDown()}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: 'none',
                backgroundColor: lkTheme.danger,
                color: lkTheme.dangerText,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                touchAction: 'manipulation',
              }}
            >
              {t.stepDownCoHost}
            </button>
          </Bar>
        </div>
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
