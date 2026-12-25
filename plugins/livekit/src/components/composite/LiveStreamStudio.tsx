'use client'
import React, { useState } from 'react'
import { LiveRoomProvider } from '../primitives/LiveRoomProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { ControlBar } from '../primitives/ControlBar'
import { MicToggle } from '../primitives/MicToggle'
import { CameraToggle } from '../primitives/CameraToggle'
import { ScreenShareToggle } from '../primitives/ScreenShareToggle'
import { LeaveButton } from '../primitives/LeaveButton'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveChat } from '../../hooks/useLiveChat'
import { useLiveEgress } from '../../hooks/useLiveEgress'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { LIVEKIT_RESPONSIVE_CSS } from '../responsiveStyles'

export interface LiveStreamStudioProps {
  slug: string
  token?: string
  serverUrl?: string
  allowMultistream?: boolean
  onLeaveUrl?: string
  locale?: LiveKitLocale
}

function StudioInner({
  slug,
  onLeaveUrl,
  locale: explicitLocale,
}: Omit<LiveStreamStudioProps, 'token' | 'serverUrl'>) {
  const { dir, t, locale } = useLiveKitLocale(explicitLocale)
  const { participants } = useLiveParticipants()
  const { unreadCount } = useLiveChat()
  const { isRecording, startRecording, stopRecording } = useLiveEgress()
  const [showChat, setShowChat] = useState(false)
  const showUnreadBadge = !showChat && unreadCount > 0
  const unreadLabel = unreadCount > 99 ? '99+' : String(unreadCount)

  return (
    <div
      dir={dir}
      style={{
        display: 'flex',
        height: '100%',
        width: '100%',
        backgroundColor: lkTheme.bg,
        color: lkTheme.text,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <style>{LIVEKIT_RESPONSIVE_CSS}</style>

      {/* Preview */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
        <div
          className="lk-conference-stage lk-studio-grid"
          style={
            {
              flex: 1,
              minHeight: 0,
              '--lk-cols-desktop': String(Math.min(participants.length || 1, 2)),
            } as React.CSSProperties
          }
        >
          {participants.map((p) => (
            <ParticipantTile key={p.identity} participant={p} locale={locale} />
          ))}
        </div>

        {/* Controls */}
        <div style={{ borderTop: `1px solid ${lkTheme.border}`, flexShrink: 0 }}>
          <ControlBar variant="docked" style={{ width: '100%', borderRadius: 0 }}>
            <MicToggle locale={locale} />
            <CameraToggle locale={locale} />
            <ScreenShareToggle locale={locale} />

            {/* Recording */}
            <button
              type="button"
              onClick={isRecording ? () => void stopRecording() : () => void startRecording(slug)}
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                backgroundColor: isRecording ? lkTheme.danger : lkTheme.success,
                color: '#fff',
                whiteSpace: 'nowrap',
              }}
            >
              {isRecording ? `⏹ ${t.stopRecording}` : `⏺ ${t.record}`}
            </button>

            <button
              type="button"
              className="lk-control-btn"
              aria-label={showUnreadBadge ? `${t.chat} (${unreadLabel})` : t.chat}
              aria-pressed={showChat}
              onClick={() => setShowChat(!showChat)}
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

            <LeaveButton
              locale={locale}
              onLeave={() => {
                if (onLeaveUrl) window.location.href = onLeaveUrl
              }}
            />
          </ControlBar>
        </div>
      </div>

      {/* Sidebar / mobile overlay */}
      {showChat && (
        <aside
          className="lk-sidebar"
          aria-label={t.liveChat}
          style={{
            borderInlineStart: `1px solid ${lkTheme.border}`,
            backgroundColor: lkTheme.surface,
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

export function LiveStreamStudio({ slug, token, serverUrl, ...rest }: LiveStreamStudioProps) {
  return (
    <LiveRoomProvider slug={slug} token={token} serverUrl={serverUrl}>
      <StudioInner slug={slug} {...rest} />
    </LiveRoomProvider>
  )
}
