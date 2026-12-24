'use client'
import React, { useState } from 'react'
import { Track } from 'livekit-client'
import { LiveRoomProvider, useLiveRoomContext } from '../primitives/LiveRoomProvider'
import { AudioVisualizer } from '../primitives/AudioVisualizer'
import { MicToggle } from '../primitives/MicToggle'
import { LeaveButton } from '../primitives/LeaveButton'
import { HandRaiseButton } from '../primitives/HandRaiseButton'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'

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
      style={{
        padding: 24,
        backgroundColor: lkTheme.surface,
        borderRadius: 16,
        color: lkTheme.text,
        minHeight: 400,
      }}
    >
      <h2 style={{ textAlign: 'center', marginBottom: 24, fontSize: 20 }}>{t.audioRoom}</h2>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 16,
          justifyContent: 'center',
          marginBottom: 32,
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
      <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
        <MicToggle locale={locale} />
        <HandRaiseButton isRaised={handRaised} onToggle={() => setHandRaised(!handRaised)} locale={locale} />
        <LeaveButton
          locale={locale}
          onLeave={() => {
            if (onLeaveUrl) window.location.href = onLeaveUrl
          }}
        />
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
