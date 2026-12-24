'use client'
import React, { useState } from 'react'
import { Track } from 'livekit-client'
import { LiveRoomProvider } from '../primitives/LiveRoomProvider'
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
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'

export interface LiveConferenceProps {
  slug: string
  token?: string
  serverUrl?: string
  enableScreenShare?: boolean
  enableChat?: boolean
  enableParticipantList?: boolean
  layout?: 'grid' | 'speaker'
  onLeaveUrl?: string
  locale?: LiveKitLocale
  className?: string
}

function ConferenceInner({
  enableScreenShare,
  enableChat,
  enableParticipantList,
  layout,
  onLeaveUrl,
  locale: explicitLocale,
}: Omit<LiveConferenceProps, 'slug' | 'token' | 'serverUrl' | 'className'>) {
  const { dir, t, locale } = useLiveKitLocale(explicitLocale)
  const [showChat, setShowChat] = useState(false)
  const [showPeople, setShowPeople] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const { participants, remoteParticipants, activeSpeaker } = useLiveParticipants()

  const screenSharer = remoteParticipants.find((p) => p.getTrackPublication(Track.Source.ScreenShare))
  const activeSpeakerOrFirst =
    layout === 'speaker' ? (activeSpeaker ?? remoteParticipants[0] ?? null) : null

  return (
    <div
      dir={dir}
      style={{
        display: 'flex',
        height: '100%',
        backgroundColor: lkTheme.bg,
        color: lkTheme.text,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Main area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div style={{ flex: 1, padding: 12, overflow: 'hidden' }}>
          {screenSharer ? (
            <div style={{ display: 'flex', gap: 8, height: '100%' }}>
              <ScreenShareView participant={screenSharer} style={{ flex: 1, minHeight: 0 }} />
              <div style={{ width: 160, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
                {participants.map((p) => (
                  <ParticipantTile key={p.identity} participant={p} locale={locale} style={{ aspectRatio: '4/3' }} />
                ))}
              </div>
            </div>
          ) : layout === 'speaker' && activeSpeakerOrFirst ? (
            <div style={{ display: 'flex', gap: 8, height: '100%' }}>
              <ParticipantTile
                participant={activeSpeakerOrFirst}
                isActiveSpeaker
                locale={locale}
                style={{ flex: 1, aspectRatio: undefined, height: '100%' }}
              />
              <div style={{ width: 160, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
                {participants
                  .filter((p) => p.identity !== activeSpeakerOrFirst.identity)
                  .map((p) => (
                    <ParticipantTile key={p.identity} participant={p} locale={locale} style={{ aspectRatio: '4/3' }} />
                  ))}
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(Math.max(participants.length, 1), 3)}, 1fr)`,
                gap: 8,
                height: '100%',
              }}
            >
              {participants.map((p) => (
                <ParticipantTile
                  key={p.identity}
                  participant={p}
                  locale={locale}
                  isActiveSpeaker={activeSpeaker?.identity === p.identity}
                />
              ))}
            </div>
          )}
        </div>

        {/* Control bar */}
        <div style={{ padding: '0 12px 12px', display: 'flex', justifyContent: 'center' }}>
          <ControlBar variant="floating">
            <MicToggle locale={locale} />
            <CameraToggle locale={locale} />
            {enableScreenShare && <ScreenShareToggle locale={locale} />}
            {enableChat && (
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
            )}
            {enableParticipantList && (
              <button
                type="button"
                aria-label={t.people}
                aria-pressed={showPeople}
                onClick={() => setShowPeople(!showPeople)}
                style={{
                  width: 44,
                  height: 44,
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
              aria-label={t.settings}
              onClick={() => setShowSettings(true)}
              style={{
                width: 44,
                height: 44,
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

      {/* Sidebar */}
      {(showChat || showPeople) && (
        <aside
          aria-label={showChat ? t.chat : t.people}
          style={{
            width: 300,
            borderInlineStart: `1px solid ${lkTheme.border}`,
            backgroundColor: lkTheme.surface,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ display: 'flex', borderBottom: `1px solid ${lkTheme.border}` }}>
            {enableChat && (
              <button
                type="button"
                onClick={() => {
                  setShowChat(true)
                  setShowPeople(false)
                }}
                style={{
                  flex: 1,
                  padding: '10px',
                  border: 'none',
                  backgroundColor: showChat ? lkTheme.surfaceSubtle : 'transparent',
                  color: lkTheme.text,
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                {t.chat}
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
          </div>
          <div style={{ flex: 1, overflow: 'hidden' }}>
            {showChat && <LiveChatBox locale={locale} style={{ height: '100%' }} />}
            {showPeople && (
              <ParticipantListSheet
                participants={participants}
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

export function LiveConference({ slug, token, serverUrl, ...rest }: LiveConferenceProps) {
  return (
    <LiveRoomProvider slug={slug} token={token} serverUrl={serverUrl}>
      <ConferenceInner {...rest} />
    </LiveRoomProvider>
  )
}
