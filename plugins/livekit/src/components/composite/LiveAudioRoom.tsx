'use client'
import React, { useState } from 'react'
import { Track } from 'livekit-client'
import { LiveRoomProvider, useLiveRoomContext } from '../primitives/LiveRoomProvider'
import { AudioVisualizer } from '../primitives/AudioVisualizer'
import { ControlBar } from '../primitives/ControlBar'
import { MicToggle } from '../primitives/MicToggle'
import { LeaveButton } from '../primitives/LeaveButton'
import { HandRaiseButton } from '../primitives/HandRaiseButton'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { LIVEKIT_RESPONSIVE_CSS } from '../responsiveStyles'

export interface LiveAudioRoomProps {
  slug: string
  token?: string
  serverUrl?: string
  onLeaveUrl?: string
  locale?: LiveKitLocale
}

function AudioRoomInner({
  onLeaveUrl,
  locale: explicitLocale,
}: Pick<LiveAudioRoomProps, 'onLeaveUrl' | 'locale'>) {
  const { dir, t, locale } = useLiveKitLocale(explicitLocale)
  const { participants } = useLiveParticipants()
  const [handRaised, setHandRaised] = useState(false)
  useLiveRoomContext()

  return (
    <div
      dir={dir}
      className="lk-audio-room"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 320,
        boxSizing: 'border-box',
        backgroundColor: lkTheme.surface,
        borderRadius: 16,
        color: lkTheme.text,
      }}
    >
      <style>{LIVEKIT_RESPONSIVE_CSS}</style>
      <h2 style={{ textAlign: 'center', margin: '0 0 20px', fontSize: 20, flexShrink: 0 }}>{t.audioRoom}</h2>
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
          return (
            <div
              key={p.identity}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, minWidth: 80 }}
            >
              <div
                style={{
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
              </div>
              {audioTrack && <AudioVisualizer track={audioTrack as any} barCount={10} style={{ width: 60 }} />}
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
      <div style={{ display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
        <ControlBar variant="floating">
          <MicToggle locale={locale} />
          <HandRaiseButton isRaised={handRaised} onToggle={() => setHandRaised(!handRaised)} locale={locale} />
          <LeaveButton
            locale={locale}
            onLeave={() => {
              if (onLeaveUrl) window.location.href = onLeaveUrl
            }}
          />
        </ControlBar>
      </div>
    </div>
  )
}

export function LiveAudioRoom({ slug, token, serverUrl, ...rest }: LiveAudioRoomProps) {
  return (
    <LiveRoomProvider slug={slug} token={token} serverUrl={serverUrl}>
      <AudioRoomInner {...rest} />
    </LiveRoomProvider>
  )
}
