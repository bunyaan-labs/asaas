'use client'
import React from 'react'
import { ConnectionState, Track } from 'livekit-client'
import { LiveRoomProvider, useLiveRoomContext } from '../primitives/LiveRoomProvider'
import { AudioVisualizer } from '../primitives/AudioVisualizer'
import { ControlBar } from '../primitives/ControlBar'
import { MicToggle } from '../primitives/MicToggle'
import { LeaveButton } from '../primitives/LeaveButton'
import { HandRaiseButton } from '../primitives/HandRaiseButton'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveHandRaise } from '../../hooks/useLiveHandRaise'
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

export interface LiveAudioRoomProps extends LiveKitUICustomizationProps {
  slug: string
  token?: string
  serverUrl?: string
  isHost?: boolean
  onLeaveUrl?: string
  onLeave?: () => void
  onRoomEnded?: () => void
  locale?: LiveKitLocale
}

function AudioRoomInner({
  isHost = false,
  onLeaveUrl,
  onLeave,
  onRoomEnded,
  locale: explicitLocale,
  className,
  style,
}: Pick<LiveAudioRoomProps, 'isHost' | 'onLeaveUrl' | 'onLeave' | 'onRoomEnded' | 'locale' | 'className' | 'style'>) {
  const { dir, t, locale } = useLiveKitLocale(explicitLocale)
  const uiCtx = useLiveKitUI()
  const resolvedIcons = useLiveKitIcons()
  const slots = useLiveKitComponents()
  const Bar = slots.ControlBar ?? ControlBar
  const Mic = slots.MicToggle ?? MicToggle
  const HandRaise = slots.HandRaiseButton ?? HandRaiseButton
  const Leave = slots.LeaveButton ?? LeaveButton
  const Visualizer = slots.AudioVisualizer ?? AudioVisualizer
  const RoomEnded = slots.RoomEndedView
  const RoomLeft = slots.RoomLeftView
  const themeVars = themeToCssVars(uiCtx.theme)
  const { participants } = useLiveParticipants()
  const {
    raisedByIdentity,
    isLocalHandRaised,
    localHandOrder,
    totalRaisedHands,
    toggleHandRaise,
  } = useLiveHandRaise({ enabled: true, isHost })
  const showHandRaiseOrder = totalRaisedHands > 1
  const { connectionState, error, mediaError, setMediaError, roomEnded, leftRoom, rejoin } =
    useLiveRoomContext()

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
          minHeight: 320,
          width: '100%',
          padding: 24,
          boxSizing: 'border-box',
          backgroundColor: lkTheme.bg,
          color: lkTheme.text,
          fontFamily: lkTheme.fontSans,
          borderRadius: 16,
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
          minHeight: 320,
          width: '100%',
          padding: 24,
          boxSizing: 'border-box',
          backgroundColor: lkTheme.bg,
          color: lkTheme.text,
          fontFamily: lkTheme.fontSans,
          borderRadius: 16,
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
      className={className ? `lk-audio-room ${className}` : 'lk-audio-room'}
      style={{
        ...themeVars,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 320,
        boxSizing: 'border-box',
        backgroundColor: lkTheme.surface,
        border: `1px solid ${lkTheme.border}`,
        borderRadius: 16,
        color: lkTheme.surfaceText,
        fontFamily: lkTheme.fontSans,
        ...style,
      }}
    >
      <style>{LIVEKIT_RESPONSIVE_CSS}</style>
      <h2 style={{ textAlign: 'center', margin: '0 0 20px', fontSize: 20, flexShrink: 0 }}>{t.audioRoom}</h2>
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
            marginBottom: 12,
            borderRadius: 8,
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
          overflowY: 'auto',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 16,
          justifyContent: 'center',
          alignContent: 'flex-start',
          marginBottom: 16,
        }}
      >
        {participants.map((p) => {
          const audioPub = p.getTrackPublication(Track.Source.Microphone)
          const audioTrack = audioPub?.audioTrack
          const raised = raisedByIdentity[p.identity]
          return (
            <div
              key={p.identity}
              style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, minWidth: 80 }}
            >
              <div
                style={{
                  position: 'relative',
                  width: 60,
                  height: 60,
                  borderRadius: '50%',
                  backgroundColor: lkTheme.primary,
                  color: lkTheme.primaryText,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 20,
                }}
              >
                {(p.name ?? p.identity)?.[0]?.toUpperCase()}
                {raised && (
                  <span
                    className="lk-hand-badge"
                    data-testid="lk-hand-badge"
                    aria-label={showHandRaiseOrder ? `${t.handRaised} #${raised.order}` : t.handRaised}
                    style={{
                      position: 'absolute',
                      top: -4,
                      insetInlineEnd: -6,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 2,
                      padding: '1px 5px',
                      borderRadius: 999,
                      backgroundColor: lkTheme.warning,
                      color: lkTheme.warningText,
                      fontSize: 10,
                      fontWeight: 700,
                      lineHeight: 1.3,
                      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.3)',
                    }}
                  >
                    {renderLiveKitIcon(resolvedIcons.handRaise)}
                    {showHandRaiseOrder && (
                      <span data-testid="lk-hand-order">#{raised.order}</span>
                    )}
                  </span>
                )}
              </div>
              {audioTrack && <Visualizer track={audioTrack as any} barCount={10} style={{ width: 60 }} />}
              <span
                style={{
                  fontSize: 11,
                  color: lkTheme.textMuted,
                  textAlign: 'center',
                  maxWidth: 80,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {p.name ?? p.identity}
              </span>
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', flexShrink: 0, position: 'relative', zIndex: 20, paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <Bar variant="floating">
          <Mic locale={locale} />
          <HandRaise
            isRaised={isLocalHandRaised}
            queueOrder={localHandOrder}
            showQueueOrder={showHandRaiseOrder}
            onToggle={toggleHandRaise}
            locale={locale}
          />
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
  )
}

export function LiveAudioRoom({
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
}: LiveAudioRoomProps) {
  return (
    <LiveKitUIProvider
      theme={theme}
      icons={icons}
      strings={strings}
      components={components}
      locale={locale}
    >
      <LiveRoomProvider slug={slug} token={token} serverUrl={serverUrl} onRoomEnded={onRoomEnded}>
        <AudioRoomInner onRoomEnded={onRoomEnded} locale={locale} {...rest} />
      </LiveRoomProvider>
    </LiveKitUIProvider>
  )
}
