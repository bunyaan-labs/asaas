'use client'
import React, { useState } from 'react'
import { LiveRoomProvider, useLiveRoomContext } from '../primitives/LiveRoomProvider'
import { AudioVisualizer } from '../primitives/AudioVisualizer'
import { MicToggle } from '../primitives/MicToggle'
import { LeaveButton } from '../primitives/LeaveButton'
import { HandRaiseButton } from '../primitives/HandRaiseButton'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { Track } from 'livekit-client'

export interface LiveAudioRoomProps {
  slug: string
  token?: string
  serverUrl?: string
  onLeaveUrl?: string
}

function AudioRoomInner({ onLeaveUrl }: Pick<LiveAudioRoomProps, 'onLeaveUrl'>) {
  const { participants } = useLiveParticipants()
  const [handRaised, setHandRaised] = useState(false)
  // ensure we're inside a room context (no-op reference to satisfy the hook rule)
  useLiveRoomContext()

  return (
    <div style={{ padding: 24, backgroundColor: '#0f172a', borderRadius: 16, color: '#fff', minHeight: 400 }}>
      <h2 style={{ textAlign: 'center', marginBottom: 24, fontSize: 20 }}>Audio Room</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'center', marginBottom: 32 }}>
        {participants.map((p) => {
          const audioPub = p.getTrackPublication(Track.Source.Microphone)
          const audioTrack = audioPub?.audioTrack
          return (
            <div key={p.identity} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, minWidth: 80 }}>
              <div style={{ width: 60, height: 60, borderRadius: '50%', backgroundColor: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 20 }}>
                {(p.name ?? p.identity)?.[0]?.toUpperCase()}
              </div>
              {audioTrack && <AudioVisualizer track={audioTrack as any} barCount={10} style={{ width: 60 }} />}
              <span style={{ fontSize: 11, color: '#94a3b8', textAlign: 'center', maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {p.name ?? p.identity}
              </span>
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
        <MicToggle />
        <HandRaiseButton isRaised={handRaised} onToggle={() => setHandRaised(!handRaised)} />
        <LeaveButton onLeave={() => { if (onLeaveUrl) window.location.href = onLeaveUrl }} />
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
