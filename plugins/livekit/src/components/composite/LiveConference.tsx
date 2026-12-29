'use client'
import React, { useState } from 'react'
import { ConnectionState, Track } from 'livekit-client'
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
import { ParticipantListSheet } from '../primitives/ParticipantListSheet'
import { DeviceSettingsModal } from '../primitives/DeviceSettingsModal'
import { WaitingRoomView } from '../primitives/WaitingRoomView'
import { LobbyHostQueue } from '../primitives/LobbyHostQueue'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveChat } from '../../hooks/useLiveChat'
import { useLiveLobby } from '../../hooks/useLiveLobby'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { LIVEKIT_RESPONSIVE_CSS } from '../responsiveStyles'

export interface LiveConferenceProps {
  slug: string
  token?: string
  serverUrl?: string
  /** Set true when the token was issued with restricted waiting-room grants. */
  inWaitingRoom?: boolean
  /** Set true for room hosts/admins to display and manage the lobby queue. */
  isHost?: boolean
  /** Room creator user ID so every participant can identify the host badge. */
  hostId?: string
  enableScreenShare?: boolean
  enableChat?: boolean
  enableParticipantList?: boolean
  layout?: 'grid' | 'speaker'
  onLeaveUrl?: string
  locale?: LiveKitLocale
  className?: string
}

function ConferenceInner({
  isHost = false,
  hostId,
  enableScreenShare,
  enableChat,
  enableParticipantList,
  layout,
  onLeaveUrl,
  locale: explicitLocale,
}: Omit<LiveConferenceProps, 'slug' | 'token' | 'serverUrl' | 'inWaitingRoom' | 'className'>) {
  const { dir, t, locale } = useLiveKitLocale(explicitLocale)
  const client = useLiveKitClient()
  const {
    roomSlug,
    connectionState,
    error,
    mediaError,
    setMediaError,
    inWaitingRoom: ctxInWaitingRoom,
  } = useLiveRoomContext()
  const lobby = useLiveLobby({ isHost })
  const [showChat, setShowChat] = useState(false)
  const [showPeople, setShowPeople] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const { participants, remoteParticipants, activeSpeaker } = useLiveParticipants()
  const { unreadCount } = useLiveChat()
  const showUnreadBadge = !showChat && unreadCount > 0
  const unreadLabel = unreadCount > 99 ? '99+' : String(unreadCount)

  const handleMuteParticipant = async (identity: string, explicitTrackSid?: string) => {
    if (!isHost || !roomSlug) return
    const target = remoteParticipants.find((p) => p.identity === identity)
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
    if (onLeaveUrl) window.location.href = onLeaveUrl
  }

  // Declined lobby state — never reveal participants or controls
  if (lobby.lobbyStatus === 'declined') {
    return (
      <div
        dir={dir}
        data-testid="lk-lobby-declined"
        style={{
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
          textAlign: 'center',
          gap: 16,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{t.joinRequestDeclined}</h2>
        <p style={{ margin: 0, color: lkTheme.textMuted, fontSize: 15, maxWidth: 340 }}>
          {t.joinRequestDeclinedMsg}
        </p>
        <LeaveButton locale={locale} confirmLeave={false} onLeave={handleLeave} />
      </div>
    )
  }

  // Waiting room gate — hide all conference participants, chat, and media controls until admitted
  if (lobby.inWaitingRoom || ctxInWaitingRoom) {
    return (
      <div
        dir={dir}
        data-testid="lk-waiting-room-gate"
        style={{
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
          gap: 20,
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
              color: lkTheme.text,
              fontSize: 12,
              textAlign: 'center',
            }}
          >
            {error.message}
          </div>
        )}
        <WaitingRoomView
          locale={locale}
          style={{ width: '100%', maxWidth: 420, minHeight: 260 }}
        />
        <LeaveButton locale={locale} confirmLeave={false} onLeave={handleLeave} />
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

  const screenSharer = remoteParticipants.find((p) =>
    p.getTrackPublication(Track.Source.ScreenShare),
  )
  const activeSpeakerOrFirst =
    layout === 'speaker' ? (activeSpeaker ?? remoteParticipants[0] ?? null) : null

  const desktopCols = Math.min(Math.max(participants.length, 1), 3)
  const mobileCols = participants.length <= 2 ? 1 : 2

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
      style={{
        display: 'flex',
        height: '100%',
        width: '100%',
        maxWidth: '100%',
        backgroundColor: lkTheme.bg,
        color: lkTheme.text,
        overflow: 'hidden',
        position: 'relative',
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
              color: lkTheme.text,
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
                ✕
              </button>
            )}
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
            <LobbyHostQueue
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
          style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}
        >
          {screenSharer ? (
            <div className="lk-conference-split">
              <ScreenShareView
                participant={screenSharer}
                className="lk-conference-split-main"
              />
              <div className="lk-conference-filmstrip">
                {participants.map((p) => (
                  <ParticipantTile
                    key={p.identity}
                    participant={p}
                    hostId={hostId}
                    isHost={p.isLocal && isHost ? true : undefined}
                    canMute={isHost}
                    onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                    locale={locale}
                    style={{ aspectRatio: '4/3' }}
                  />
                ))}
              </div>
            </div>
          ) : layout === 'speaker' && activeSpeakerOrFirst ? (
            <div className="lk-conference-split">
              <ParticipantTile
                participant={activeSpeakerOrFirst}
                isActiveSpeaker
                hostId={hostId}
                isHost={activeSpeakerOrFirst.isLocal && isHost ? true : undefined}
                canMute={isHost}
                onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                locale={locale}
                className="lk-conference-split-main"
                style={{ aspectRatio: undefined, height: '100%' }}
              />
              <div className="lk-conference-filmstrip">
                {participants
                  .filter((p) => p.identity !== activeSpeakerOrFirst.identity)
                  .map((p) => (
                    <ParticipantTile
                      key={p.identity}
                      participant={p}
                      hostId={hostId}
                      isHost={p.isLocal && isHost ? true : undefined}
                      canMute={isHost}
                      onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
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
              {participants.map((p) => (
                <ParticipantTile
                  key={p.identity}
                  participant={p}
                  hostId={hostId}
                  isHost={p.isLocal && isHost ? true : undefined}
                  canMute={isHost}
                  onMute={(id, trackSid) => void handleMuteParticipant(id, trackSid)}
                  locale={locale}
                  isActiveSpeaker={activeSpeaker?.identity === p.identity}
                />
              ))}
            </div>
          )}
        </div>

        {/* Control bar — wraps cleanly and shrinks buttons on phones so nothing clips */}
        <div
          style={{
            padding: '0 8px max(10px, env(safe-area-inset-bottom, 0px))',
            display: 'flex',
            justifyContent: 'center',
            width: '100%',
            boxSizing: 'border-box',
            flexShrink: 0,
            position: 'relative',
            zIndex: 20,
          }}
        >
          <ControlBar variant="floating">
            <MicToggle locale={locale} />
            <CameraToggle locale={locale} />
            {enableScreenShare && <ScreenShareToggle locale={locale} />}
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
                  backgroundColor: showChat ? lkTheme.primary : lkTheme.surfaceSubtle,
                  color: showChat ? lkTheme.primaryText : lkTheme.text,
                  cursor: 'pointer',
                  fontSize: 18,
                }}
              >
                <span aria-hidden="true">💬</span>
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
                      color: '#fff',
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
                aria-label={t.people}
                aria-pressed={showPeople}
                onClick={togglePeople}
                style={{
                  borderRadius: '50%',
                  border: 'none',
                  backgroundColor: showPeople ? lkTheme.primary : lkTheme.surfaceSubtle,
                  color: showPeople ? lkTheme.primaryText : lkTheme.text,
                  cursor: 'pointer',
                  fontSize: 18,
                }}
              >
                <span aria-hidden="true">👥</span>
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
                backgroundColor: lkTheme.surfaceSubtle,
                color: lkTheme.text,
                cursor: 'pointer',
                fontSize: 18,
              }}
            >
              <span aria-hidden="true">⚙️</span>
            </button>
            <LeaveButton
              locale={locale}
              onLeave={() => {
                if (onLeaveUrl) window.location.href = onLeaveUrl
              }}
            />
          </ControlBar>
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
                  backgroundColor: showChat ? lkTheme.surfaceSubtle : 'transparent',
                  color: lkTheme.text,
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
                  backgroundColor: showPeople ? lkTheme.surfaceSubtle : 'transparent',
                  color: lkTheme.text,
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                {t.people} ({participants.length})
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
              ✕
            </button>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
            {showChat && <LiveChatBox locale={locale} style={{ height: '100%' }} />}
            {showPeople && (
              <ParticipantListSheet
                participants={participants}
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

      <DeviceSettingsModal open={showSettings} onOpenChange={setShowSettings} locale={locale} />
    </div>
  )
}

export function LiveConference({
  slug,
  token,
  serverUrl,
  inWaitingRoom,
  ...rest
}: LiveConferenceProps) {
  return (
    <LiveRoomProvider
      slug={slug}
      token={token}
      serverUrl={serverUrl}
      inWaitingRoom={inWaitingRoom}
    >
      <ConferenceInner {...rest} />
    </LiveRoomProvider>
  )
}
