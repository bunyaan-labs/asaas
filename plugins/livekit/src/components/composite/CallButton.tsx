'use client'
import React from 'react'
import type { CallType } from '../../types'
import { useOptionalLiveCallContext } from '../primitives/LiveCallProvider'
import { useLiveKitClient } from '../primitives/LiveKitClientProvider'
import type { LiveKitApiClient } from '../../sdk/client'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'

export interface CallButtonProps {
  targetUserId: string
  targetName: string
  callType?: CallType
  label?: string
  variant?: 'primary' | 'secondary' | 'icon'
  locale?: LiveKitLocale
  client?: LiveKitApiClient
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
  client: clientOverride,
  onCallStarted,
  className,
}: CallButtonProps) {
  const callCtx = useOptionalLiveCallContext()
  const client = useLiveKitClient(clientOverride)
  const { t } = useLiveKitLocale(explicitLocale)

  const start = async () => {
    if (callCtx) {
      const callId = await callCtx.startCall({ targetUserId, targetName, callType })
      if (callId) onCallStarted?.(callId)
      return
    }

    try {
      const data = await client.startCall({ targetUserId, callType })
      if (data.callId) onCallStarted?.(data.callId)
    } catch {
      /* caller handles errors via LiveCallProvider when attached */
    }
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
          variant === 'secondary' ? lkTheme.secondary : lkTheme.primary,
        color: variant === 'secondary' ? lkTheme.secondaryText : lkTheme.primaryText,
        fontFamily: lkTheme.fontSans,
      }}
    >
      <span aria-hidden="true">{icon}</span>
      {variant !== 'icon' && <span>{label ?? defaultLabel}</span>}
    </button>
  )
}
