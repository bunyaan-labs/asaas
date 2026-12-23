'use client'
import React, { useState } from 'react'
import { useLiveRoomContext } from './LiveRoomProvider'

export interface LeaveButtonProps {
  onLeave?: () => void
  confirmLeave?: boolean
  isHost?: boolean
  className?: string
}

export function LeaveButton({ onLeave, confirmLeave = true, isHost = false, className }: LeaveButtonProps) {
  const ctx = useLiveRoomContext()
  const [confirming, setConfirming] = useState(false)

  const doLeave = async () => {
    await ctx.disconnect()
    onLeave?.()
  }

  if (confirming) {
    return (
      <div style={{ display: 'flex', gap: 8 }}>
        {isHost && (
          <button type="button" onClick={() => void doLeave()} style={{ padding: '6px 14px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13 }}>
            End for All
          </button>
        )}
        <button type="button" onClick={() => void doLeave()} style={{ padding: '6px 14px', backgroundColor: '#f97316', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13 }}>
          Just Me
        </button>
        <button type="button" onClick={() => setConfirming(false)} style={{ padding: '6px 14px', backgroundColor: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13 }}>
          Cancel
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={confirmLeave ? () => setConfirming(true) : () => void doLeave()}
      className={className}
      title="Leave room"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        padding: '8px 16px', backgroundColor: '#ef4444', color: '#fff',
        border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13,
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
      Leave
    </button>
  )
}
