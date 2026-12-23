'use client'
import React from 'react'
import type { CallType } from '../../types'

export interface CallRingingDialogProps {
  caller?: { name: string; avatar?: string }
  callee?: { name: string }
  callType: CallType
  direction: 'incoming' | 'outgoing'
  onAccept?: () => void
  onDecline?: () => void
  onCancel?: () => void
}

export function CallRingingDialog({ caller, callee, callType, direction, onAccept, onDecline, onCancel }: CallRingingDialogProps) {
  const isIncoming = direction === 'incoming'
  const party = isIncoming ? caller : callee

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
      <div style={{ backgroundColor: '#0f172a', borderRadius: 24, padding: 32, minWidth: 300, textAlign: 'center', color: '#fff', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}>
        {/* Avatar */}
        <div style={{ width: 80, height: 80, borderRadius: '50%', backgroundColor: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, fontWeight: 700, margin: '0 auto 16px' }}>
          {party?.name?.[0]?.toUpperCase() ?? '?'}
        </div>

        {/* Name */}
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{party?.name}</div>

        {/* Status */}
        <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 32 }}>
          {isIncoming
            ? `Incoming ${callType === 'video' ? 'video' : 'voice'} call…`
            : `Calling${callType === 'video' ? ' (video)' : ''}…`}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 24 }}>
          {isIncoming ? (
            <>
              <button type="button" onClick={onDecline} title="Decline" style={{ width: 60, height: 60, borderRadius: '50%', backgroundColor: '#ef4444', border: 'none', color: '#fff', cursor: 'pointer', fontSize: 22 }}>📵</button>
              <button type="button" onClick={onAccept} title="Accept" style={{ width: 60, height: 60, borderRadius: '50%', backgroundColor: '#22c55e', border: 'none', color: '#fff', cursor: 'pointer', fontSize: 22 }}>📞</button>
            </>
          ) : (
            <button type="button" onClick={onCancel} title="Cancel" style={{ width: 60, height: 60, borderRadius: '50%', backgroundColor: '#ef4444', border: 'none', color: '#fff', cursor: 'pointer', fontSize: 22 }}>📵</button>
          )}
        </div>
      </div>
    </div>
  )
}
