'use client'
import React, { useEffect, useRef, useState } from 'react'
import { ConnectionState } from 'livekit-client'
import { LiveRoomProvider, useLiveRoomContext } from '../primitives/LiveRoomProvider'
import { useLiveKitClient } from '../primitives/LiveKitClientProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { ScreenShareView } from '../primitives/ScreenShareView'
import { ControlBar } from '../primitives/ControlBar'
import { MicToggle } from '../primitives/MicToggle'
import { CameraToggle } from '../primitives/CameraToggle'
import { ScreenShareToggle } from '../primitives/ScreenShareToggle'
import { LeaveButton } from '../primitives/LeaveButton'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { ReactionOverlay } from '../primitives/ReactionOverlay'
import { BroadcastScoreboard } from '../primitives/BroadcastScoreboard'
import { BroadcastCoHostsPanel } from '../primitives/BroadcastCoHostsPanel'
import { BroadcastViewersList } from '../primitives/BroadcastViewersList'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveEgress } from '../../hooks/useLiveEgress'
import { useLiveCoHosts } from '../../hooks/useLiveCoHosts'
import {
  useLiveReactions,
  type LiveKitReactionOption,
} from '../../hooks/useLiveReactions'
import { findActiveScreenSharer } from '../../utils/screenShare'
import {
  countBroadcastViewers,
  getBroadcastPublishers,
  getBroadcastViewers,
  getStreamStageParticipants,
  isCoHostParticipant,
  isHostParticipant,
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

export interface LiveStreamStudioProps extends LiveKitUICustomizationProps {
  slug: string
  token?: string
  serverUrl?: string
  isHost?: boolean
  hostId?: string
  showViewerCount?: boolean
  showScoreboard?: boolean
  enableReactions?: boolean
  reactionOptions?: readonly LiveKitReactionOption[]
  enableChat?: boolean
  allowMultistream?: boolean
  onLeaveUrl?: string
  onLeave?: () => void
  onRoomEnded?: () => void
  locale?: LiveKitLocale
}

function StudioInner({
  slug,
  isHost = false,
  hostId,
  showViewerCount = true,
  showScoreboard = true,
  enableReactions = true,
  reactionOptions,
  enableChat = true,
  onLeaveUrl,
  onLeave,
  onRoomEnded,
  locale: explicitLocale,
  className,
  style,
}: Omit<LiveStreamStudioProps, 'token' | 'serverUrl' | 'theme' | 'icons' | 'strings' | 'components'>) {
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
  const Leave = slots.LeaveButton ?? LeaveButton
  const ChatBox = slots.LiveChatBox ?? LiveChatBox
  const ReactionsLayer = slots.ReactionOverlay ?? ReactionOverlay
  const RoomEnded = slots.RoomEndedView
  const RoomLeft = slots.RoomLeftView
  const themeVars = themeToCssVars(uiCtx.theme)
  const {
    connectionState,
    localParticipant,
    error,
    mediaError,
    setMediaError,
    roomEnded,
    leftRoom,
    rejoin,
  } = useLiveRoomContext()
  const client = useLiveKitClient()
  const [kickingIdentity, setKickingIdentity] = useState<string | null>(null)
  const [kickError, setKickError] = useState<string | null>(null)
  const { participants, remoteParticipants } = useLiveParticipants()
  const { toggleScreenShare } = useLiveMedia()
  const screenSharer = findActiveScreenSharer(remoteParticipants, localParticipant)
  const stageParticipants = getBroadcastPublishers(
    getStreamStageParticipants(participants, {
      hostId,
      isLocalHost: isHost,
    }),
    { hostId, isLocalHost: isHost },
  )
  const coHostCtrl = useLiveCoHosts({ isHost, hostId })
  const [showCoHosts, setShowCoHosts] = useState(false)
  const [showViewers, setShowViewers] = useState(false)
  const viewersContainerRef = useRef<HTMLDivElement | null>(null)
  const broadcastViewers = getBroadcastViewers(participants, {
    hostId,
    isLocalHost: isHost,
  })
  const viewerCount = countBroadcastViewers(participants, {
    hostId,
    isLocalHost: isHost,
  })

  const handleKickViewer = async (identity: string) => {
    if (!isHost || !slug || !identity) return
    setKickingIdentity(identity)
    setKickError(null)
    try {
      await client.removeParticipant(slug, identity)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to remove viewer.'
      setKickError(msg)
      setMediaError?.(msg)
    } finally {
      setKickingIdentity((prev) => (prev === identity ? null : prev))
    }
  }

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
  const {
    reactions,
    activeByParticipant,
    totalPoints,
    totalReactions,
    reactionBreakdown,
    broadcastRank,
  } = useLiveReactions({
    enabled: enableReactions,
    isHost,
    hostId,
    reactionOptions,
  })
  const { isRecording, startRecording, stopRecording } = useLiveEgress()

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

  if (leftRoom) {
    if (RoomLeft) {
      return (
        <div className={className} style={{ ...themeVars, height: '100%', width: '100%', ...style }}>
          <RoomLeft
            title={t.youLeftTitle}
            message={isHost ? t.youLeftHostMsg : t.youLeftParticipantMsg}
            rejoinLabel={t.rejoinRoom}
            returnLabel={t.returnHome}
            isHost={isHost}
            dir={dir}
            onRejoin={() => void rejoin?.()}
            onReturn={
              onLeaveUrl
                ? () => {
                    window.location.href = onLeaveUrl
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
        data-testid="lk-room-left"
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
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{t.youLeftTitle}</h2>
        <p style={{ margin: 0, color: lkTheme.textMuted, fontSize: 15, maxWidth: 380 }}>
          {isHost ? t.youLeftHostMsg : t.youLeftParticipantMsg}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
          <button
            type="button"
            data-testid="lk-rejoin-btn"
            onClick={() => void rejoin?.()}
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
            {t.rejoinRoom}
          </button>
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
                backgroundColor: lkTheme.secondary,
                color: lkTheme.secondaryText,
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {t.returnHome}
            </button>
          )}
        </div>
      </div>
    )
  }

  const statusText = error
    ? error.message
    : mediaError
      ? mediaError
      : connectionState === ConnectionState.Connecting
        ? t.connecting
        : connectionState === ConnectionState.Reconnecting
          ? t.reconnecting
          : connectionState === ConnectionState.Disconnected
            ? t.disconnected
            : null
  const isErrorBanner = Boolean(error || mediaError)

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
        overflow: 'hidden',
        position: 'relative',
        ...style,
      }}
    >
      <style>{LIVEKIT_RESPONSIVE_CSS}</style>

      {/* Preview */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
        {statusText && (
          <div
            data-testid="lk-status-banner"
            role={isErrorBanner ? 'alert' : 'status'}
            aria-live="polite"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 12px',
              backgroundColor: isErrorBanner ? lkTheme.danger : lkTheme.surfaceSubtle,
              color: isErrorBanner ? lkTheme.dangerText : lkTheme.text,
              fontSize: 12,
              lineHeight: 1.4,
              flexShrink: 0,
              position: 'relative',
              zIndex: 30,
              pointerEvents: 'auto',
            }}
          >
            <span style={{ flex: 1, minWidth: 0, wordBreak: 'break-word' }}>{statusText}</span>
            {mediaError && !error && (
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setMediaError?.(null)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'inherit',
                  cursor: 'pointer',
                  fontSize: 14,
                  padding: '0 4px',
                  flexShrink: 0,
                  touchAction: 'manipulation',
                }}
              >
                {renderLiveKitIcon(resolvedIcons.close)}
              </button>
            )}
          </div>
        )}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {screenSharer ? (
            <div className="lk-conference-stage lk-conference-split" style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
              <ScreenShare
                participant={screenSharer}
                locale={locale}
                onStopSharing={screenSharer.isLocal ? () => void toggleScreenShare() : undefined}
                className="lk-conference-split-main"
              />
              <div className="lk-conference-filmstrip">
                {stageParticipants.map((p) => (
                  <Tile
                    key={p.identity}
                    participant={p}
                    isHost={isHostParticipant(p, { hostId, isLocalHost: isHost })}
                    isCoHost={isCoHostParticipant(p, { hostId, isLocalHost: isHost })}
                    activeReaction={activeByParticipant[p.identity] ?? null}
                    locale={locale}
                    style={{ aspectRatio: '4/3' }}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div
              className="lk-conference-stage lk-studio-grid"
              style={
                {
                  flex: 1,
                  minHeight: 0,
                  '--lk-cols-desktop': String(Math.min(stageParticipants.length || 1, 3)),
                } as React.CSSProperties
              }
            >
              {stageParticipants.map((p) => (
                <Tile
                  key={p.identity}
                  participant={p}
                  isHost={isHostParticipant(p, { hostId, isLocalHost: isHost })}
                  isCoHost={isCoHostParticipant(p, { hostId, isLocalHost: isHost })}
                  activeReaction={activeByParticipant[p.identity] ?? null}
                  locale={locale}
                />
              ))}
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
                    onKick={isHost ? (id) => void handleKickViewer(id) : undefined}
                    pendingKickIdentity={kickingIdentity}
                    error={kickError}
                    onClose={() => setShowViewers(false)}
                    locale={locale}
                  />
                )}
              </div>
            )}
          </div>

          {enableReactions && showScoreboard && (
            <BroadcastScoreboard
              totalPoints={totalPoints}
              totalReactions={totalReactions}
              breakdown={reactionBreakdown}
              rank={broadcastRank}
              reactionOptions={reactionOptions}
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

          {enableChat && (
            <div className="lk-broadcast-overlay" data-testid="lk-broadcast-overlay">
              <ChatBox variant="overlay" locale={locale} />
            </div>
          )}

          {isHost && showCoHosts && (
            <BroadcastCoHostsPanel
              coHosts={coHostCtrl.coHosts.map((p) => ({
                identity: p.identity,
                name: p.name ?? p.identity,
              }))}
              viewers={coHostCtrl.viewers.map((p) => ({
                identity: p.identity,
                name: p.name ?? p.identity,
              }))}
              pendingIdentity={coHostCtrl.pendingIdentity ?? kickingIdentity}
              error={coHostCtrl.error ?? kickError}
              onPromote={(id) => void coHostCtrl.promoteCoHost(id)}
              onDemote={(id) => void coHostCtrl.demoteCoHost(id)}
              onKick={isHost ? (id) => void handleKickViewer(id) : undefined}
              onClose={() => setShowCoHosts(false)}
              locale={locale}
            />
          )}
        </div>

        {/* Controls */}
        <div style={{ borderTop: `1px solid ${lkTheme.border}`, flexShrink: 0, position: 'relative', zIndex: 20, paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          <Bar variant="docked" style={{ width: '100%', borderRadius: 0 }}>
            <Mic locale={locale} />
            <Camera locale={locale} />
            <ScreenShareBtn locale={locale} />

            {isHost && (
              <button
                type="button"
                data-testid="lk-cohosts-btn"
                aria-pressed={showCoHosts}
                aria-label={`${t.coHosts} (${coHostCtrl.coHosts.length})`}
                onClick={() => setShowCoHosts((prev) => !prev)}
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                  backgroundColor: showCoHosts ? lkTheme.primary : lkTheme.secondary,
                  color: showCoHosts ? lkTheme.primaryText : lkTheme.secondaryText,
                  whiteSpace: 'nowrap',
                  touchAction: 'manipulation',
                }}
              >
                {renderLiveKitIcon(resolvedIcons.people)}
                <span>{t.coHosts}</span>
                {coHostCtrl.coHosts.length > 0 && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: 18,
                      height: 18,
                      padding: '0 5px',
                      borderRadius: 999,
                      backgroundColor: showCoHosts ? lkTheme.overlay : lkTheme.primary,
                      color: showCoHosts ? lkTheme.overlayText : lkTheme.primaryText,
                      fontSize: 10,
                      fontWeight: 700,
                      lineHeight: 1,
                    }}
                  >
                    {coHostCtrl.coHosts.length}
                  </span>
                )}
              </button>
            )}

            {/* Recording */}
            <button
              type="button"
              onClick={isRecording ? () => void stopRecording() : () => void startRecording(slug)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 12px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                backgroundColor: isRecording ? lkTheme.danger : lkTheme.success,
                color: isRecording ? lkTheme.dangerText : lkTheme.successText,
                whiteSpace: 'nowrap',
              }}
            >
              {renderLiveKitIcon(isRecording ? resolvedIcons.stopRecord : resolvedIcons.record)}
              <span>{isRecording ? t.stopRecording : t.record}</span>
            </button>

            <Leave
              isHost={isHost}
              locale={locale}
              onLeave={() => {
                if (onLeave) onLeave()
                else if (onLeaveUrl) window.location.href = onLeaveUrl
              }}
              onAfterEndForAll={() => {
                onRoomEnded?.()
                if (onLeaveUrl) window.location.href = onLeaveUrl
              }}
            />
          </Bar>
        </div>
      </div>
    </div>
  )
}

export function LiveStreamStudio({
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
}: LiveStreamStudioProps) {
  return (
    <LiveKitUIProvider
      theme={theme}
      icons={icons}
      strings={strings}
      components={components}
      locale={locale}
    >
      <LiveRoomProvider slug={slug} token={token} serverUrl={serverUrl} onRoomEnded={onRoomEnded}>
        <StudioInner slug={slug} onRoomEnded={onRoomEnded} locale={locale} {...rest} />
      </LiveRoomProvider>
    </LiveKitUIProvider>
  )
}
