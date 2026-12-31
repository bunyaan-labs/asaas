'use client'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ConnectionState, Track } from 'livekit-client'
import { LiveRoomProvider, useLiveRoomContext } from '../primitives/LiveRoomProvider'
import { useLiveKitClient } from '../primitives/LiveKitClientProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { ScreenShareView } from '../primitives/ScreenShareView'
import { ControlBar } from '../primitives/ControlBar'
import { MicToggle } from '../primitives/MicToggle'
import { CameraToggle } from '../primitives/CameraToggle'
import { ScreenShareToggle } from '../primitives/ScreenShareToggle'
import { HandRaiseButton } from '../primitives/HandRaiseButton'
import { RecordButton } from '../primitives/RecordButton'
import { LeaveButton } from '../primitives/LeaveButton'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { ParticipantListSheet } from '../primitives/ParticipantListSheet'
import { DeviceSettingsModal } from '../primitives/DeviceSettingsModal'
import { WaitingRoomView } from '../primitives/WaitingRoomView'
import { LobbyHostQueue } from '../primitives/LobbyHostQueue'
import { ReactionOverlay } from '../primitives/ReactionOverlay'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveChat } from '../../hooks/useLiveChat'
import { useLiveLobby } from '../../hooks/useLiveLobby'
import { LIVEKIT_REACTIONS, useLiveReactions } from '../../hooks/useLiveReactions'
import { useLiveHandRaise } from '../../hooks/useLiveHandRaise'
import { formatRecordingDuration, useLocalRecording } from '../../hooks/useLocalRecording'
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
import { isWaitingRoomParticipant } from '../../utils/participantRole'
import { findActiveScreenSharer } from '../../utils/screenShare'
import { playLobbyJoinSound, playRoomJoinSound } from '../../utils/notificationSound'

export interface LiveConferenceProps extends LiveKitUICustomizationProps {
  slug: string
  token?: string
  serverUrl?: string
  /** Set true when the token was issued with restricted waiting-room grants. */
  inWaitingRoom?: boolean
  /** Set true when the room has waiting room / lobby enabled (controls join sound). */
  enableWaitingRoom?: boolean
  /** Set true for room hosts/admins to display and manage the lobby queue. */
  isHost?: boolean
  /** Room creator user ID so every participant can identify the host badge. */
  hostId?: string
  enableScreenShare?: boolean
  enableChat?: boolean
  enableParticipantList?: boolean
  enableReactions?: boolean
  enableHandRaise?: boolean
  enableRecording?: boolean
  layout?: 'grid' | 'speaker'
  onLeaveUrl?: string
  onLeave?: () => void
  onRoomEnded?: () => void
  locale?: LiveKitLocale
}

function ConferenceInner({
  isHost = false,
  hostId,
  enableWaitingRoom = false,
  enableScreenShare,
  enableChat,
  enableParticipantList,
  enableReactions = true,
  enableHandRaise = true,
  enableRecording = true,
  layout,
  onLeaveUrl,
  onLeave,
  onRoomEnded,
  locale: explicitLocale,
  className,
  style,
}: Omit<LiveConferenceProps, 'slug' | 'token' | 'serverUrl' | 'inWaitingRoom' | 'theme' | 'icons' | 'strings' | 'components'>) {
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
  const HandRaise = slots.HandRaiseButton ?? HandRaiseButton
  const RecordBtn = slots.RecordButton ?? RecordButton
  const Leave = slots.LeaveButton ?? LeaveButton
  const ChatBox = slots.LiveChatBox ?? LiveChatBox
  const ParticipantsSheet = slots.ParticipantListSheet ?? ParticipantListSheet
  const SettingsModal = slots.DeviceSettingsModal ?? DeviceSettingsModal
  const WaitingRoom = slots.WaitingRoomView ?? WaitingRoomView
  const LobbyQueue = slots.LobbyHostQueue ?? LobbyHostQueue
  const ReactionsLayer = slots.ReactionOverlay ?? ReactionOverlay
  const RoomEnded = slots.RoomEndedView
  const RoomLeft = slots.RoomLeftView
  const themeVars = themeToCssVars(uiCtx.theme)
  const client = useLiveKitClient()
  const {
    roomSlug,
    connectionState,
    localParticipant,
    error,
    mediaError,
    setMediaError,
    roomEnded,
    leftRoom,
    rejoin,
    inWaitingRoom: ctxInWaitingRoom,
  } = useLiveRoomContext()
  const { toggleScreenShare } = useLiveMedia()
  const lobby = useLiveLobby({ isHost })
  const [showChat, setShowChat] = useState(false)
  const [showPeople, setShowPeople] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showReactions, setShowReactions] = useState(false)
  const reactionControlsRef = useRef<HTMLDivElement | null>(null)
  const {
    participants,
    remoteParticipants,
    activeSpeaker,
    pinnedParticipant,
    pinParticipant,
  } = useLiveParticipants()
  const { unreadCount } = useLiveChat()
  const showUnreadBadge = !showChat && unreadCount > 0
  const unreadLabel = unreadCount > 99 ? '99+' : String(unreadCount)

  const isInWaitingRoom = Boolean(lobby.inWaitingRoom || ctxInWaitingRoom)
  const { reactions, activeByParticipant, sendReaction } = useLiveReactions({
    enabled: enableReactions && !isInWaitingRoom,
  })
  const {
    raisedByIdentity,
    isLocalHandRaised,
    localHandOrder,
    totalRaisedHands,
    toggleHandRaise,
    lowerParticipantHand,
  } = useLiveHandRaise({
    enabled: enableHandRaise && !isInWaitingRoom,
    isHost,
    hostId,
  })
  const showHandRaiseOrder = totalRaisedHands > 1
  const localRecording = useLocalRecording({
    enabled: enableRecording && !isInWaitingRoom,
    isHost,
    hostId,
    roomSlug,
  })
  const showRecordingIndicator =
    localRecording.isRecording || localRecording.isRemoteRecording
  const [recordingStartedBannerDismissed, setRecordingStartedBannerDismissed] = useState(false)
  const prevShowRecordingRef = useRef(false)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    if (showRecordingIndicator && !prevShowRecordingRef.current) {
      setRecordingStartedBannerDismissed(false)
      timer = setTimeout(() => {
        setRecordingStartedBannerDismissed(true)
      }, 8000)
    } else if (!showRecordingIndicator) {
      setRecordingStartedBannerDismissed(false)
    }
    prevShowRecordingRef.current = showRecordingIndicator
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [showRecordingIndicator])

  useEffect(() => {
    if (!showReactions) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowReactions(false)
    }
    const handlePointerDown = (e: PointerEvent) => {
      const container = reactionControlsRef.current
      if (container && e.target instanceof Node && !container.contains(e.target)) {
        setShowReactions(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [showReactions])

  // Belt-and-suspenders: exclude any waiting/lobby guests from conference tiles & People count
  const waitingIdentitySet = useMemo(
    () => new Set(lobby.waitingParticipants.map((w) => w.identity)),
    [lobby.waitingParticipants],
  )
  const visibleRemoteParticipants = useMemo(
    () =>
      remoteParticipants.filter(
        (p) => !waitingIdentitySet.has(p.identity) && !isWaitingRoomParticipant(p),
      ),
    [remoteParticipants, waitingIdentitySet],
  )
  const visibleParticipants = useMemo(
    () =>
      participants.filter(
        (p) =>
          p.isLocal ||
          (!waitingIdentitySet.has(p.identity) && !isWaitingRoomParticipant(p)),
      ),
    [participants, waitingIdentitySet],
  )

  const screenSharer = findActiveScreenSharer(visibleRemoteParticipants, localParticipant)
  const prevScreenSharerIdRef = useRef<string | null>(null)
  useEffect(() => {
    const nextId = screenSharer?.identity ?? null
    if (nextId && nextId !== prevScreenSharerIdRef.current) {
      pinParticipant(null)
    }
    prevScreenSharerIdRef.current = nextId
  }, [screenSharer?.identity, pinParticipant])

  // Notification sound 1: soft doorbell knock when a new participant enters the lobby (host only)
  const knownWaitingIdsRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    const currentIds = new Set(lobby.waitingParticipants.map((w) => w.identity))
    if (isHost && !isInWaitingRoom) {
      let hasNewWaiting = false
      for (const id of currentIds) {
        if (!knownWaitingIdsRef.current.has(id)) {
          hasNewWaiting = true
          break
        }
      }
      if (hasNewWaiting) {
        playLobbyJoinSound()
      }
    }
    knownWaitingIdsRef.current = currentIds
  }, [isHost, isInWaitingRoom, lobby.waitingParticipants])

  // Notification sound 2: distinct 3-note chime when someone joins the room directly (no lobby)
  const knownRoomIdsRef = useRef<Set<string>>(new Set())
  const roomJoinSeededRef = useRef(false)
  useEffect(() => {
    if (connectionState !== ConnectionState.Connected) {
      roomJoinSeededRef.current = false
      knownRoomIdsRef.current = new Set()
      return
    }
    if (isInWaitingRoom) return

    const currentIds = new Set(visibleRemoteParticipants.map((p) => p.identity))
    if (!roomJoinSeededRef.current) {
      knownRoomIdsRef.current = currentIds
      roomJoinSeededRef.current = true
      return
    }

    if (!enableWaitingRoom) {
      let hasNewJoin = false
      for (const id of currentIds) {
        if (!knownRoomIdsRef.current.has(id)) {
          hasNewJoin = true
          break
        }
      }
      if (hasNewJoin) {
        playRoomJoinSound()
      }
    }
    knownRoomIdsRef.current = currentIds
  }, [connectionState, enableWaitingRoom, isInWaitingRoom, visibleRemoteParticipants])

  const handleMuteParticipant = async (identity: string, explicitTrackSid?: string) => {
    if (!isHost || !roomSlug) return
    const target = visibleRemoteParticipants.find((p) => p.identity === identity)
    const trackSid =
      explicitTrackSid || target?.getTrackPublication(Track.Source.Microphone)?.trackSid || ''
    if (!trackSid) return
    try {
      await client.muteParticipant(roomSlug, { identity, trackSid, muted: true })
    } catch (err) {
      setMediaError?.(err instanceof Error ? err.message : 'Failed to mute participant.')
    }
  }

  const handleLeave = () => {
    if (onLeave) onLeave()
    else if (onLeaveUrl) window.location.href = onLeaveUrl
  }

  // Host ended room for all participants (overrides waiting room & active stage)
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

  // Declined lobby state — never reveal participants or controls
  if (lobby.lobbyStatus === 'declined') {
    return (
      <div
        dir={dir}
        data-testid="lk-lobby-declined"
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
          gap: 16,
          ...style,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{t.joinRequestDeclined}</h2>
        <p style={{ margin: 0, color: lkTheme.textMuted, fontSize: 15, maxWidth: 340 }}>
          {t.joinRequestDeclinedMsg}
        </p>
        <Leave locale={locale} confirmLeave={false} onLeave={handleLeave} />
      </div>
    )
  }

  // Waiting room gate — hide all conference participants, chat, and media controls until admitted
  if (lobby.inWaitingRoom || ctxInWaitingRoom) {
    return (
      <div
        dir={dir}
        data-testid="lk-waiting-room-gate"
        className={className}
        style={{
          ...themeVars,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          width: '100%',
          padding: '24px 16px max(24px, env(safe-area-inset-bottom, 0px))',
          boxSizing: 'border-box',
          backgroundColor: lkTheme.bg,
          color: lkTheme.text,
          fontFamily: lkTheme.fontSans,
          gap: 20,
          ...style,
        }}
      >
        {error && (
          <div
            data-testid="lk-status-banner"
            role="alert"
            style={{
              maxWidth: 420,
              width: '100%',
              padding: '8px 12px',
              borderRadius: 8,
              backgroundColor: lkTheme.danger,
              color: lkTheme.dangerText,
              fontSize: 12,
              textAlign: 'center',
            }}
          >
            {error.message}
          </div>
        )}
        <WaitingRoom
          locale={locale}
          style={{ width: '100%', maxWidth: 420, minHeight: 260 }}
        />
        <Leave locale={locale} confirmLeave={false} onLeave={handleLeave} />
      </div>
    )
  }

  const statusText = error
    ? error.message
    : mediaError
      ? mediaError
      : localRecording.error
        ? localRecording.error
        : connectionState === ConnectionState.Connecting
          ? t.connecting
          : connectionState === ConnectionState.Reconnecting
            ? t.reconnecting
            : connectionState === ConnectionState.Disconnected
              ? t.disconnected
              : null
  const isErrorBanner = Boolean(error || mediaError || localRecording.error)

  const expandedParticipant =
    pinnedParticipant &&
    visibleParticipants.some((p) => p.identity === pinnedParticipant.identity)
      ? pinnedParticipant
      : null
  const handleToggleExpand = (identity: string) => {
    pinParticipant(expandedParticipant?.identity === identity ? null : identity)
  }
  const activeSpeakerOrFirst =
    layout === 'speaker' ? (activeSpeaker ?? visibleRemoteParticipants[0] ?? null) : null

  const desktopCols = Math.min(Math.max(visibleParticipants.length, 1), 3)
  const mobileCols = visibleParticipants.length <= 2 ? 1 : 2

  const toggleChat = () => {
    setShowChat((prev) => {
      const next = !prev
      if (next) setShowPeople(false)
      return next
    })
  }

  const togglePeople = () => {
    setShowPeople((prev) => {
      const next = !prev
      if (next) setShowChat(false)
      return next
    })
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
        maxWidth: '100%',
        backgroundColor: lkTheme.bg,
        color: lkTheme.text,
        fontFamily: lkTheme.fontSans,
        overflow: 'hidden',
        position: 'relative',
        ...style,
      }}
    >
      <style>{LIVEKIT_RESPONSIVE_CSS}</style>

      {/* Main area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          minHeight: 0,
        }}
      >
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
        {showRecordingIndicator && (
          <div
            data-testid="lk-recording-indicator"
            role="status"
            aria-live="polite"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '6px 12px',
              backgroundColor: lkTheme.surfaceElevated,
              color: lkTheme.surfaceElevatedText,
              borderBottom: `1px solid ${lkTheme.border}`,
              fontSize: 12,
              fontWeight: 600,
              flexShrink: 0,
              position: 'relative',
              zIndex: 31,
            }}
          >
            <span
              className="lk-rec-dot"
              aria-hidden="true"
              style={{ backgroundColor: lkTheme.danger }}
            />
            <span>REC</span>
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatRecordingDuration(localRecording.durationSeconds)}
            </span>
            <span style={{ color: lkTheme.textMuted, fontWeight: 500 }}>
              {localRecording.isRemoteRecording && localRecording.recordingHostName
                ? `${localRecording.recordingHostName} ${t.recordingStartedBy} — ${t.recordingActive}`
                : `${t.recordingStartedTitle} — ${t.recordingActive}`}
            </span>
            {localRecording.isRecording && localRecording.isStreamingToDisk && (
              <span style={{ color: lkTheme.textMuted, fontSize: 11, fontWeight: 500 }}>
                ({t.recordingStreamingToDisk})
              </span>
            )}
          </div>
        )}
        {showRecordingIndicator && !recordingStartedBannerDismissed && (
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
                {localRecording.isRemoteRecording && localRecording.recordingHostName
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
        {isHost && !localRecording.isRecording && localRecording.lastRecording && (
          <div
            data-testid="lk-recording-saved"
            role="status"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              padding: '6px 12px',
              backgroundColor: lkTheme.surfaceElevated,
              color: lkTheme.surfaceElevatedText,
              borderBottom: `1px solid ${lkTheme.border}`,
              fontSize: 12,
              flexShrink: 0,
              position: 'relative',
              zIndex: 31,
            }}
          >
            <span>
              {t.recordingSaved} ({localRecording.lastRecording.filename})
            </span>
            {Boolean(localRecording.lastRecording.downloadUrl) && (
              <a
                href={localRecording.lastRecording.downloadUrl}
                download={localRecording.lastRecording.filename}
                style={{
                  padding: '3px 10px',
                  borderRadius: 6,
                  backgroundColor: lkTheme.primary,
                  color: lkTheme.primaryText,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                {t.downloadRecording}
              </a>
            )}
            <button
              type="button"
              aria-label={t.close}
              onClick={localRecording.clearLastRecording}
              style={{
                border: 'none',
                background: 'transparent',
                color: lkTheme.textMuted,
                cursor: 'pointer',
                fontSize: 14,
                padding: '0 4px',
              }}
            >
              {renderLiveKitIcon(resolvedIcons.close)}
            </button>
          </div>
        )}
        {isHost && lobby.waitingParticipants.length > 0 && (
          <div
            style={{
              padding: '8px 12px 0',
              flexShrink: 0,
              position: 'relative',
              zIndex: 35,
            }}
          >
            <LobbyQueue
              waitingParticipants={lobby.waitingParticipants}
              onAdmit={lobby.admitParticipant}
              onAdmitAll={lobby.admitAll}
              onDecline={lobby.declineParticipant}
              error={lobby.error}
              locale={locale}
            />
          </div>
        )}
        <div
          className="lk-conference-stage"
          style={{ flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative' }}
        >
          {enableReactions && (
            <ReactionsLayer
              reactions={reactions.map((r) => ({
                id: r.id,
                emoji: r.emoji,
                sender: r.senderName,
                lanePercent: r.lanePercent,
                swayPx: r.swayPx,
              }))}
            />
          )}
          {expandedParticipant ? (
            <div className="lk-conference-split" data-testid="lk-conference-spotlight">
              <Tile
                participant={expandedParticipant}
                isActiveSpeaker={activeSpeaker?.identity === expandedParticipant.identity}
                hostId={hostId}
                isHost={expandedParticipant.isLocal && isHost ? true : undefined}
                isCoHost={false}
                canMute={isHost}
                onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                activeReaction={activeByParticipant[expandedParticipant.identity] ?? null}
                isHandRaised={Boolean(raisedByIdentity[expandedParticipant.identity])}
                handRaiseOrder={raisedByIdentity[expandedParticipant.identity]?.order ?? null}
                showHandRaiseOrder={showHandRaiseOrder}
                isExpanded
                onToggleExpand={handleToggleExpand}
                locale={locale}
                className="lk-conference-split-main"
                style={{ aspectRatio: undefined, height: '100%' }}
              />
              {visibleParticipants.length > 1 && (
                <div className="lk-conference-filmstrip" data-testid="lk-conference-filmstrip">
                  {visibleParticipants
                    .filter((p) => p.identity !== expandedParticipant.identity)
                    .map((p) => (
                      <Tile
                        key={p.identity}
                        participant={p}
                        hostId={hostId}
                        isHost={p.isLocal && isHost ? true : undefined}
                        isCoHost={false}
                        canMute={isHost}
                        onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                        activeReaction={activeByParticipant[p.identity] ?? null}
                        isHandRaised={Boolean(raisedByIdentity[p.identity])}
                        handRaiseOrder={raisedByIdentity[p.identity]?.order ?? null}
                        showHandRaiseOrder={showHandRaiseOrder}
                        isExpanded={false}
                        onToggleExpand={handleToggleExpand}
                        locale={locale}
                        style={{ aspectRatio: '4/3' }}
                      />
                    ))}
                </div>
              )}
            </div>
          ) : screenSharer ? (
            <div className="lk-conference-split">
              <ScreenShare
                participant={screenSharer}
                locale={locale}
                onStopSharing={screenSharer.isLocal ? () => void toggleScreenShare() : undefined}
                className="lk-conference-split-main"
              />
              <div className="lk-conference-filmstrip">
                {visibleParticipants.map((p) => (
                  <Tile
                    key={p.identity}
                    participant={p}
                    hostId={hostId}
                    isHost={p.isLocal && isHost ? true : undefined}
                    isCoHost={false}
                    canMute={isHost}
                    onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                    activeReaction={activeByParticipant[p.identity] ?? null}
                    isHandRaised={Boolean(raisedByIdentity[p.identity])}
                    handRaiseOrder={raisedByIdentity[p.identity]?.order ?? null}
                    showHandRaiseOrder={showHandRaiseOrder}
                    isExpanded={false}
                    onToggleExpand={handleToggleExpand}
                    locale={locale}
                    style={{ aspectRatio: '4/3' }}
                  />
                ))}
              </div>
            </div>
          ) : layout === 'speaker' && activeSpeakerOrFirst ? (
            <div className="lk-conference-split">
              <Tile
                participant={activeSpeakerOrFirst}
                isActiveSpeaker
                hostId={hostId}
                isHost={activeSpeakerOrFirst.isLocal && isHost ? true : undefined}
                isCoHost={false}
                canMute={isHost}
                onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                activeReaction={activeByParticipant[activeSpeakerOrFirst.identity] ?? null}
                isHandRaised={Boolean(raisedByIdentity[activeSpeakerOrFirst.identity])}
                handRaiseOrder={raisedByIdentity[activeSpeakerOrFirst.identity]?.order ?? null}
                showHandRaiseOrder={showHandRaiseOrder}
                isExpanded={false}
                onToggleExpand={handleToggleExpand}
                locale={locale}
                className="lk-conference-split-main"
                style={{ aspectRatio: undefined, height: '100%' }}
              />
              <div className="lk-conference-filmstrip">
                {visibleParticipants
                  .filter((p) => p.identity !== activeSpeakerOrFirst.identity)
                  .map((p) => (
                    <Tile
                      key={p.identity}
                      participant={p}
                      hostId={hostId}
                      isHost={p.isLocal && isHost ? true : undefined}
                      isCoHost={false}
                      canMute={isHost}
                      onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                      activeReaction={activeByParticipant[p.identity] ?? null}
                      isHandRaised={Boolean(raisedByIdentity[p.identity])}
                      handRaiseOrder={raisedByIdentity[p.identity]?.order ?? null}
                      showHandRaiseOrder={showHandRaiseOrder}
                      isExpanded={false}
                      onToggleExpand={handleToggleExpand}
                      locale={locale}
                      style={{ aspectRatio: '4/3' }}
                    />
                  ))}
              </div>
            </div>
          ) : (
            <div
              className="lk-conference-grid"
              style={
                {
                  '--lk-cols-desktop': String(desktopCols),
                  '--lk-cols-mobile': String(mobileCols),
                } as React.CSSProperties
              }
            >
              {visibleParticipants.map((p) => (
                <Tile
                  key={p.identity}
                  participant={p}
                  hostId={hostId}
                  isHost={p.isLocal && isHost ? true : undefined}
                  isCoHost={false}
                  canMute={isHost}
                  onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                  activeReaction={activeByParticipant[p.identity] ?? null}
                  isHandRaised={Boolean(raisedByIdentity[p.identity])}
                  handRaiseOrder={raisedByIdentity[p.identity]?.order ?? null}
                  showHandRaiseOrder={showHandRaiseOrder}
                  isExpanded={false}
                  onToggleExpand={handleToggleExpand}
                  locale={locale}
                  isActiveSpeaker={activeSpeaker?.identity === p.identity}
                />
              ))}
            </div>
          )}
        </div>

        {/* Control bar — wraps cleanly and shrinks buttons on phones so nothing clips */}
        <div
          ref={reactionControlsRef}
          style={{
            padding: '0 8px max(10px, env(safe-area-inset-bottom, 0px))',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            boxSizing: 'border-box',
            flexShrink: 0,
            position: 'relative',
            zIndex: 20,
          }}
        >
          {enableReactions && showReactions && (
            <div
              data-testid="lk-reaction-picker"
              role="menu"
              aria-label={t.reactions}
              className="lk-reaction-picker"
            >
              {LIVEKIT_REACTIONS.map((item) => {
                const label = locale === 'ar' ? item.labelAr : item.labelEn
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="menuitem"
                    className="lk-reaction-picker-btn"
                    title={label}
                    aria-label={`${t.reactWith} ${label}`}
                    onClick={() => sendReaction(item.emoji)}
                  >
                    {item.emoji}
                  </button>
                )
              })}
            </div>
          )}
          <Bar variant="floating">
            <Mic locale={locale} />
            <Camera locale={locale} />
            {enableScreenShare && <ScreenShareBtn locale={locale} />}
            {enableHandRaise && (
              <HandRaise
                isRaised={isLocalHandRaised}
                queueOrder={localHandOrder}
                showQueueOrder={showHandRaiseOrder}
                onToggle={toggleHandRaise}
                locale={locale}
              />
            )}
            {isHost && enableRecording && (
              <RecordBtn
                isRecording={localRecording.isRecording}
                durationSeconds={localRecording.durationSeconds}
                disabled={!localRecording.isSupported}
                onToggle={() => void localRecording.toggleRecording()}
                locale={locale}
              />
            )}
            {enableReactions && (
              <button
                type="button"
                data-testid="lk-reactions-btn"
                className="lk-control-btn"
                aria-label={t.reactions}
                aria-expanded={showReactions}
                aria-pressed={showReactions}
                onClick={() => setShowReactions((prev) => !prev)}
                style={{
                  borderRadius: '50%',
                  border: 'none',
                  backgroundColor: showReactions ? lkTheme.primary : lkTheme.secondary,
                  color: showReactions ? lkTheme.primaryText : lkTheme.secondaryText,
                  cursor: 'pointer',
                  fontSize: 18,
                }}
              >
                {renderLiveKitIcon(resolvedIcons.reactions)}
              </button>
            )}
            {enableChat && (
              <button
                type="button"
                className="lk-control-btn"
                aria-label={showUnreadBadge ? `${t.chat} (${unreadLabel})` : t.chat}
                aria-pressed={showChat}
                onClick={toggleChat}
                style={{
                  position: 'relative',
                  borderRadius: '50%',
                  border: 'none',
                  backgroundColor: showChat ? lkTheme.primary : lkTheme.secondary,
                  color: showChat ? lkTheme.primaryText : lkTheme.secondaryText,
                  cursor: 'pointer',
                  fontSize: 18,
                }}
              >
                {renderLiveKitIcon(resolvedIcons.chat)}
                {showUnreadBadge && (
                  <span
                    data-testid="lk-chat-unread-badge"
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: -2,
                      insetInlineEnd: -2,
                      minWidth: 18,
                      height: 18,
                      padding: '0 5px',
                      borderRadius: 999,
                      backgroundColor: lkTheme.danger,
                      color: lkTheme.dangerText,
                      fontSize: 10,
                      fontWeight: 700,
                      lineHeight: '18px',
                      textAlign: 'center',
                      boxSizing: 'border-box',
                      pointerEvents: 'none',
                    }}
                  >
                    {unreadLabel}
                  </span>
                )}
              </button>
            )}
            {enableParticipantList && (
              <button
                type="button"
                className="lk-control-btn"
                aria-label={
                  !showPeople && totalRaisedHands > 0
                    ? `${t.people} (${totalRaisedHands} ${t.raisedHands})`
                    : t.people
                }
                aria-pressed={showPeople}
                onClick={togglePeople}
                style={{
                  position: 'relative',
                  borderRadius: '50%',
                  border: 'none',
                  backgroundColor: showPeople ? lkTheme.primary : lkTheme.secondary,
                  color: showPeople ? lkTheme.primaryText : lkTheme.secondaryText,
                  cursor: 'pointer',
                  fontSize: 18,
                }}
              >
                {renderLiveKitIcon(resolvedIcons.people)}
                {!showPeople && totalRaisedHands > 0 && (
                  <span
                    data-testid="lk-people-hand-badge"
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: -2,
                      insetInlineEnd: -2,
                      minWidth: 18,
                      height: 18,
                      padding: '0 5px',
                      borderRadius: 999,
                      backgroundColor: lkTheme.warning,
                      color: lkTheme.warningText,
                      fontSize: 10,
                      fontWeight: 700,
                      lineHeight: '18px',
                      textAlign: 'center',
                      boxSizing: 'border-box',
                      pointerEvents: 'none',
                    }}
                  >
                    {totalRaisedHands}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              className="lk-control-btn"
              aria-label={t.settings}
              onClick={() => setShowSettings(true)}
              style={{
                borderRadius: '50%',
                border: 'none',
                backgroundColor: lkTheme.secondary,
                color: lkTheme.secondaryText,
                cursor: 'pointer',
                fontSize: 18,
              }}
            >
              {renderLiveKitIcon(resolvedIcons.settings)}
            </button>
            <Leave
              isHost={isHost}
              locale={locale}
              onLeave={() => {
                if (localRecording.isRecording) {
                  void localRecording.stopRecording()
                }
                if (onLeave) onLeave()
                else if (onLeaveUrl) window.location.href = onLeaveUrl
              }}
              onAfterEndForAll={() => {
                if (localRecording.isRecording) {
                  void localRecording.stopRecording()
                }
                onRoomEnded?.()
                if (onLeaveUrl) window.location.href = onLeaveUrl
              }}
            />
          </Bar>
        </div>
      </div>

      {/* Sidebar (desktop) / full-screen overlay drawer (mobile < 768px) */}
      {(showChat || showPeople) && (
        <aside
          className="lk-sidebar"
          aria-label={showChat ? t.chat : t.people}
          style={{
            borderInlineStart: `1px solid ${lkTheme.border}`,
            backgroundColor: lkTheme.surface,
            color: lkTheme.surfaceText,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              borderBottom: `1px solid ${lkTheme.border}`,
              flexShrink: 0,
            }}
          >
            {enableChat && (
              <button
                type="button"
                aria-label={showUnreadBadge ? `${t.chat} (${unreadLabel})` : t.chat}
                onClick={() => {
                  setShowChat(true)
                  setShowPeople(false)
                }}
                style={{
                  flex: 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '10px',
                  border: 'none',
                  borderBottom: showChat ? `2px solid ${lkTheme.primary}` : '2px solid transparent',
                  backgroundColor: showChat ? lkTheme.bg : 'transparent',
                  color: showChat ? lkTheme.text : lkTheme.textMuted,
                  fontWeight: showChat ? 600 : 400,
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <span>{t.chat}</span>
                {showUnreadBadge && (
                  <span
                    data-testid="lk-chat-tab-badge"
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
            {enableParticipantList && (
              <button
                type="button"
                onClick={() => {
                  setShowPeople(true)
                  setShowChat(false)
                }}
                style={{
                  flex: 1,
                  padding: '10px',
                  border: 'none',
                  borderBottom: showPeople ? `2px solid ${lkTheme.primary}` : '2px solid transparent',
                  backgroundColor: showPeople ? lkTheme.bg : 'transparent',
                  color: showPeople ? lkTheme.text : lkTheme.textMuted,
                  fontWeight: showPeople ? 600 : 400,
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                {t.people} ({visibleParticipants.length})
              </button>
            )}
            <button
              type="button"
              className="lk-sidebar-close"
              aria-label={t.close}
              onClick={() => {
                setShowChat(false)
                setShowPeople(false)
              }}
              style={{
                width: 40,
                height: 40,
                border: 'none',
                background: 'transparent',
                color: lkTheme.textMuted,
                cursor: 'pointer',
                fontSize: 18,
                flexShrink: 0,
              }}
            >
              {renderLiveKitIcon(resolvedIcons.close)}
            </button>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
            {showChat && <ChatBox locale={locale} style={{ height: '100%' }} />}
            {showPeople && (
              <ParticipantsSheet
                participants={visibleParticipants}
                raisedHands={raisedByIdentity}
                totalRaisedHands={totalRaisedHands}
                onLowerHand={isHost ? lowerParticipantHand : undefined}
                isHost={isHost}
                hostId={hostId}
                onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                locale={locale}
                style={{ padding: 12, height: '100%' }}
              />
            )}
          </div>
        </aside>
      )}

      <SettingsModal open={showSettings} onOpenChange={setShowSettings} locale={locale} />
    </div>
  )
}

export function LiveConference({
  slug,
  token,
  serverUrl,
  inWaitingRoom,
  onRoomEnded,
  theme,
  icons,
  strings,
  components,
  locale,
  ...rest
}: LiveConferenceProps) {
  return (
    <LiveKitUIProvider
      theme={theme}
      icons={icons}
      strings={strings}
      components={components}
      locale={locale}
    >
      <LiveRoomProvider
        slug={slug}
        token={token}
        serverUrl={serverUrl}
        inWaitingRoom={inWaitingRoom}
        onRoomEnded={onRoomEnded}
      >
        <ConferenceInner onRoomEnded={onRoomEnded} locale={locale} {...rest} />
      </LiveRoomProvider>
    </LiveKitUIProvider>
  )
}
