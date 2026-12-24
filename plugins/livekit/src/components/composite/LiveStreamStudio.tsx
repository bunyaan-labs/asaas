'use client'
import React, { useState } from 'react'
import { LiveRoomProvider } from '../primitives/LiveRoomProvider'
import { ParticipantTile } from '../primitives/ParticipantTile'
import { MicToggle } from '../primitives/MicToggle'
import { CameraToggle } from '../primitives/CameraToggle'
import { ScreenShareToggle } from '../primitives/ScreenShareToggle'
import { LeaveButton } from '../primitives/LeaveButton'
import { LiveChatBox } from '../primitives/LiveChatBox'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { useLiveEgress } from '../../hooks/useLiveEgress'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'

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
  const { isRecording, startRecording, stopRecording } = useLiveEgress()
  const [showChat, setShowChat] = useState(true)

  return (
    <div
      dir={dir}
      style={{
        display: 'flex',
        height: '100%',
        backgroundColor: lkTheme.bg,
        color: lkTheme.text,
      }}
    >
      {/* Preview */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div
          style={{
            flex: 1,
            padding: 12,
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.min(participants.length || 1, 2)}, 1fr)`,
            gap: 8,
          }}
        >
          {participants.map((p) => (
            <ParticipantTile key={p.identity} participant={p} locale={locale} />
          ))}
        </div>

        {/* Controls */}
        <div
          style={{
            padding: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            borderTop: `1px solid ${lkTheme.border}`,
          }}
        >
          <MicToggle locale={locale} />
          <CameraToggle locale={locale} />
          <ScreenShareToggle locale={locale} />

          {/* Recording */}
          <button
            type="button"
            onClick={isRecording ? () => void stopRecording() : () => void startRecording(slug)}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: 'none',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: 600,
              backgroundColor: isRecording ? lkTheme.danger : lkTheme.success,
              color: '#fff',
            }}
          >
            {isRecording ? `⏹ ${t.stopRecording}` : `⏺ ${t.record}`}
          </button>

          <button
            type="button"
            aria-label={t.chat}
            aria-pressed={showChat}
            onClick={() => setShowChat(!showChat)}
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              border: 'none',
              backgroundColor: showChat ? lkTheme.primary : lkTheme.surfaceSubtle,
              color: showChat ? lkTheme.primaryText : lkTheme.text,
              cursor: 'pointer',
              fontSize: 18,
            }}
          >
            <span aria-hidden="true">💬</span>
          </button>

          <div style={{ marginInlineStart: 'auto' }}>
            <LeaveButton
              locale={locale}
              onLeave={() => {
                if (onLeaveUrl) window.location.href = onLeaveUrl
              }}
            />
          </div>
        </div>
      </div>

      {/* Sidebar */}
      {showChat && (
        <aside
          aria-label={t.liveChat}
          style={{
            width: 300,
            borderInlineStart: `1px solid ${lkTheme.border}`,
            backgroundColor: lkTheme.surface,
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

export function LiveStreamStudio({ slug, token, serverUrl, ...rest }: LiveStreamStudioProps) {
  return (
    <LiveRoomProvider slug={slug} token={token} serverUrl={serverUrl}>
      <StudioInner slug={slug} {...rest} />
    </LiveRoomProvider>
  )
}
