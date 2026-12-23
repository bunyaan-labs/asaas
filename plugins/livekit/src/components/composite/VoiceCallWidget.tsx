'use client'
import React from 'react'
import { LiveRoomProvider } from '../primitives/LiveRoomProvider'
import { MicToggle } from '../primitives/MicToggle'
import { CameraToggle } from '../primitives/CameraToggle'
import { LeaveButton } from '../primitives/LeaveButton'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'

export interface VoiceCallWidgetProps {
  roomSlug: string
  token: string
  serverUrl: string
  onEnd?: () => void
}

function WidgetInner({ onEnd }: Pick<VoiceCallWidgetProps, 'onEnd'>) {
  const { participants } = useLiveParticipants()
  const remotes = participants.filter((p) => !p.isLocal)

  return (
    <div style={{
      position: 'fixed', bottom: 20, right: 20,
      width: 220, backgroundColor: '#0f172a',
      borderRadius: 16, padding: 16, boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
      border: '1px solid rgba(255,255,255,0.1)', color: '#fff', zIndex: 9000,
    }}>
      <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>On a call with</div>
      {remotes.map((p) => (
        <div key={p.identity} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
            {(p.name ?? p.identity)?.[0]?.toUpperCase()}
          </div>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{p.name ?? p.identity}</span>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        <MicToggle />
        <CameraToggle />
        <LeaveButton onLeave={onEnd} confirmLeave={false} />
      </div>
    </div>
  )
}

export function VoiceCallWidget({ roomSlug, token, serverUrl, onEnd }: VoiceCallWidgetProps) {
  return (
    <LiveRoomProvider slug={roomSlug} token={token} serverUrl={serverUrl}>
      <WidgetInner onEnd={onEnd} />
    </LiveRoomProvider>
  )
}
