'use client'
import React, { useEffect, useRef, useState } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomProvider, useLiveRoomContext } from '../primitives/LiveRoomProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { ScreenShareView } from '../primitives/ScreenShareView'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { ReactionOverlay } from '../primitives/ReactionOverlay'
import { BroadcastScoreboard } from '../primitives/BroadcastScoreboard'
import { BroadcastViewersList } from '../primitives/BroadcastViewersList'
import { DeviceSettingsModal } from '../primitives/DeviceSettingsModal'
import { ControlBar } from '../primitives/ControlBar'
import { MicToggle } from '../primitives/MicToggle'
import { CameraToggle } from '../primitives/CameraToggle'
import { ScreenShareToggle } from '../primitives/ScreenShareToggle'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveCoHosts } from '../../hooks/useLiveCoHosts'
import {
  formatRecordingDuration,
  useLocalRecording,
} from '../../hooks/useLocalRecording'
import {
  decodeDataPacket,
  LIVEKIT_DATA_TOPICS,
  type ChatControlDataPacket,
} from '../../sdk/protocol'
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
  slug,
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
}: Omit<LiveStreamPlayerProps, 'token' | 'serverUrl' | 'theme' | 'icons' | 'strings' | 'components'>) {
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
  const SettingsModal = slots.DeviceSettingsModal ?? DeviceSettingsModal
  const ChatBox = slots.LiveChatBox ?? LiveChatBox
  const ReactionsLayer = slots.ReactionOverlay ?? ReactionOverlay
  const RoomEnded = slots.RoomEndedView
  const themeVars = themeToCssVars(uiCtx.theme)
  const { room, roomEnded, removedFromRoom, localParticipant } = useLiveRoomContext()
  const { participants, remoteParticipants } = useLiveParticipants()
  const { toggleScreenShare } = useLiveMedia()
  const coHostCtrl = useLiveCoHosts({ isHost: false, hostId })
  const localRecording = useLocalRecording({
    enabled: true,
    isHost: false,
    hostId,
    roomSlug: slug,
  })
  const [recordingStartedBannerDismissed, setRecordingStartedBannerDismissed] = useState(false)
  const prevRemoteRecordingRef = useRef(false)
  const [showAllReactions, setShowAllReactions] = useState(false)
  const [showViewers, setShowViewers] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [chatHiddenByHost, setChatHiddenByHost] = useState(false)
  const viewersContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    if (localRecording.isRemoteRecording && !prevRemoteRecordingRef.current) {
      setRecordingStartedBannerDismissed(false)
      timer = setTimeout(() => {
        setRecordingStartedBannerDismissed(true)
      }, 8000)
    } else if (!localRecording.isRemoteRecording) {
      setRecordingStartedBannerDismissed(false)
    }
    prevRemoteRecordingRef.current = localRecording.isRemoteRecording
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [localRecording.isRemoteRecording])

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

  useEffect(() => {
    if (!room) return
    const handleChatControl = (
      payload: Uint8Array,
      participant?: { identity?: string; metadata?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== LIVEKIT_DATA_TOPICS.chat) return
      const data = decodeDataPacket<ChatControlDataPacket>(payload)
      if (!data || data.type !== 'chat_control' || typeof data.chatHidden !== 'boolean') return
      if (!isHostParticipant(participant, { hostId })) return
      setChatHiddenByHost(data.chatHidden)
    }
    room.on(RoomEvent.DataReceived, handleChatControl as any)
    return () => {
      room.off(RoomEvent.DataReceived, handleChatControl as any)
    }
  }, [hostId, room])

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
    topAwardedReactions,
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

      {/* Dedicated top bar separating LIVE / Viewers / Co-Host badge / Scoreboard from Host tile badges */}
      <div className="lk-broadcast-topbar" data-testid="lk-broadcast-topbar">
        <div className="lk-broadcast-topbar-left">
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
          {localRecording.isRemoteRecording && (
            <span
              data-testid="lk-recording-indicator"
              role="status"
              aria-live="polite"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                backgroundColor: lkTheme.danger,
                color: lkTheme.dangerText,
                padding: '2px 8px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              <span
                className="lk-rec-dot"
                aria-hidden="true"
                style={{ backgroundColor: lkTheme.dangerText }}
              />
              <span>REC</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatRecordingDuration(localRecording.durationSeconds)}
              </span>
            </span>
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
            inline
            totalPoints={totalPoints}
            totalReactions={totalReactions}
            breakdown={reactionBreakdown}
            topAwarded={topAwardedReactions}
            rank={broadcastRank}
            reactionOptions={allReactions}
            locale={locale}
          />
        )}
      </div>

      {localRecording.isRemoteRecording && !recordingStartedBannerDismissed && (
        <div
          data-testid="lk-recording-started-notice"
          role="alert"
          aria-live="assertive"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 14px',
            backgroundColor: lkTheme.danger,
            color: lkTheme.dangerText,
            fontSize: 13,
            fontWeight: 600,
            flexShrink: 0,
            position: 'relative',
            zIndex: 32,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span
              className="lk-rec-dot"
              aria-hidden="true"
              style={{ backgroundColor: lkTheme.dangerText, flexShrink: 0 }}
            />
            <span style={{ minWidth: 0 }}>
              {t.recordingStartedTitle}:{' '}
              {localRecording.recordingHostName
                ? `${localRecording.recordingHostName} ${t.recordingStartedBy}`
                : t.recordingStartedMsg}
            </span>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setRecordingStartedBannerDismissed(true)}
            style={{
              border: 'none',
              background: 'transparent',
              color: lkTheme.dangerText,
              cursor: 'pointer',
              fontSize: 14,
              padding: '0 4px',
              flexShrink: 0,
            }}
          >
            {renderLiveKitIcon(resolvedIcons.close)}
          </button>
        </div>
      )}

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
            className="lk-conference-stage lk-studio-grid lk-studio-grid--multi"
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

        {((enableChat && !chatHiddenByHost) || enableReactions) && (
          <div className="lk-broadcast-overlay" data-testid="lk-broadcast-overlay">
            {enableChat && !chatHiddenByHost ? (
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

        {/* Co-Host invitation prompt — viewer must accept before streaming live */}
        {coHostCtrl.pendingInvite && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.coHostInviteTitle}
            data-testid="lk-cohost-invite-prompt"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 50,
              backgroundColor: lkTheme.overlay,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              backdropFilter: 'blur(6px)',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: 360,
                borderRadius: 16,
                backgroundColor: lkTheme.surfaceElevated,
                color: lkTheme.surfaceElevatedText,
                border: `1px solid ${lkTheme.border}`,
                padding: 20,
                boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                textAlign: 'center',
              }}
            >
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{t.coHostInviteTitle}</h3>
              <p style={{ margin: 0, fontSize: 13, color: lkTheme.textMuted, lineHeight: 1.5 }}>
                {t.coHostInviteMsg}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, paddingTop: 4 }}>
                <button
                  type="button"
                  data-testid="lk-cohost-invite-accept"
                  onClick={() => void coHostCtrl.acceptCoHostInvite()}
                  style={{
                    padding: '9px 16px',
                    borderRadius: 8,
                    border: 'none',
                    backgroundColor: lkTheme.primary,
                    color: lkTheme.primaryText,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                  }}
                >
                  {t.coHostInviteAccept}
                </button>
                <button
                  type="button"
                  data-testid="lk-cohost-invite-decline"
                  onClick={() => coHostCtrl.declineCoHostInvite()}
                  style={{
                    padding: '9px 16px',
                    borderRadius: 8,
                    border: `1px solid ${lkTheme.border}`,
                    backgroundColor: lkTheme.secondary,
                    color: lkTheme.secondaryText,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                  }}
                >
                  {t.coHostInviteDecline}
                </button>
              </div>
            </div>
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
              data-testid="lk-settings-btn"
              className="lk-control-btn"
              aria-label={t.deviceSettings}
              title={t.deviceSettings}
              onClick={() => setShowSettings(true)}
              style={{
                borderRadius: '50%',
                border: 'none',
                backgroundColor: lkTheme.secondary,
                color: lkTheme.secondaryText,
                cursor: 'pointer',
                fontSize: 16,
              }}
            >
              {renderLiveKitIcon(resolvedIcons.settings)}
            </button>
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

      <SettingsModal open={showSettings} onOpenChange={setShowSettings} locale={locale} />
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
        <PlayerInner slug={slug} onRoomEnded={onRoomEnded} locale={locale} {...rest} />
      </LiveRoomProvider>
    </LiveKitUIProvider>
  )
}
