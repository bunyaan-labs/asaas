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

export interface LiveStreamStudioProps {
  slug: string
  token?: string
  serverUrl?: string
  allowMultistream?: boolean
  onLeaveUrl?: string
}

function StudioInner({ slug, allowMultistream, onLeaveUrl }: Omit<LiveStreamStudioProps, 'token' | 'serverUrl'>) {
  const { participants } = useLiveParticipants()
  const { isRecording, isMultistreaming, startRecording, stopRecording } = useLiveEgress()
  const [showChat, setShowChat] = useState(true)

  return (
    <div style={{ display: 'flex', height: '100%', backgroundColor: '#020617', color: '#fff' }}>
      {/* Preview */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, padding: 12, display: 'grid', gridTemplateColumns: `repeat(${Math.min(participants.length || 1, 2)}, 1fr)`, gap: 8 }}>
          {participants.map((p) => <ParticipantTile key={p.identity} participant={p} />)}
        </div>

        {/* Controls */}
        <div style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <MicToggle />
          <CameraToggle />
          <ScreenShareToggle />

          {/* Recording */}
          <button type="button"
            onClick={isRecording ? () => void stopRecording() : () => void startRecording(slug)}
            style={{ padding: '8px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, backgroundColor: isRecording ? '#ef4444' : '#22c55e', color: '#fff' }}>
            {isRecording ? '⏹ Stop Recording' : '⏺ Record'}
          </button>

          <button type="button" onClick={() => setShowChat(!showChat)}
            style={{ width: 44, height: 44, borderRadius: '50%', border: 'none', backgroundColor: showChat ? '#4f46e5' : 'rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', fontSize: 18 }}>
            💬
          </button>

          <div style={{ marginLeft: 'auto' }}>
            <LeaveButton onLeave={() => { if (onLeaveUrl) window.location.href = onLeaveUrl }} />
          </div>
        </div>
      </div>

      {/* Sidebar */}
      {showChat && (
        <div style={{ width: 300, borderLeft: '1px solid rgba(255,255,255,0.08)', backgroundColor: '#0f172a' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)', fontWeight: 700, fontSize: 14 }}>Live Chat</div>
          <LiveChatBox style={{ height: 'calc(100% - 48px)' }} />
        </div>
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
