'use client'
import React from 'react'
import type { CallType } from '../../types'
import { useOptionalLiveCallContext } from '../primitives/LiveCallProvider'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'

export interface CallButtonProps {
  targetUserId: string
  targetName: string
  callType?: CallType
  label?: string
  variant?: 'primary' | 'secondary' | 'icon'
  locale?: LiveKitLocale
  onCallStarted?: (callId: string) => void
  className?: string
}

export function CallButton({
  targetUserId,
  targetName,
  callType = 'video',
  label,
  variant = 'primary',
  locale: explicitLocale,
  onCallStarted,
  className,
}: CallButtonProps) {
  const callCtx = useOptionalLiveCallContext()
  const { t } = useLiveKitLocale(explicitLocale)

  const start = async () => {
    if (callCtx) {
      const callId = await callCtx.startCall({ targetUserId, targetName, callType })
      if (callId) onCallStarted?.(callId)
      return
    }

    const res = await fetch('/api/livekit/call/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ targetUserId, callType }),
    })
    const data = (await res.json().catch(() => ({}))) as { callId?: string }
    if (res.ok && data.callId) onCallStarted?.(data.callId)
  }

  const icon = callType === 'video' ? '📹' : '📞'
  const defaultLabel = callType === 'video' ? t.videoCall : t.voiceCall

  return (
    <button
      type="button"
      onClick={() => void start()}
      className={className}
      aria-label={label ?? defaultLabel}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: variant === 'icon' ? '10px' : '8px 16px',
        borderRadius: variant === 'icon' ? '50%' : 8,
        border: 'none',
        cursor: 'pointer',
        fontWeight: 600,
        fontSize: 13,
        backgroundColor:
          variant === 'secondary' ? lkTheme.surfaceSubtle : lkTheme.success,
        color: variant === 'secondary' ? lkTheme.text : '#fff',
      }}
    >
      <span aria-hidden="true">{icon}</span>
      {variant !== 'icon' && <span>{label ?? defaultLabel}</span>}
    </button>
  )
}
