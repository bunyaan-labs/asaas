'use client'
import React, { useState } from 'react'
import { useLiveRoomContext } from './LiveRoomProvider'
import { useLiveKitClient } from './LiveKitClientProvider'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'
import { renderLiveKitIcon, type LiveKitIconSlot } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'

export interface LeaveButtonProps {
  onLeave?: () => void
  onEndForAll?: () => Promise<void> | void
  onAfterEndForAll?: () => void
  confirmLeave?: boolean
  isHost?: boolean
  /** When true (broadcast mode), leaving as host always ends the session for everyone. */
  endOnHostLeave?: boolean
  className?: string
  style?: React.CSSProperties
  icon?: LiveKitIconSlot
  locale?: LiveKitLocale
}

export function LeaveButton({
  onLeave,
  onEndForAll,
  onAfterEndForAll,
  confirmLeave = true,
  isHost = false,
  endOnHostLeave = false,
  className,
  style,
  icon,
  locale,
}: LeaveButtonProps) {
  const ctx = useLiveRoomContext()
  const client = useLiveKitClient()
  const { t } = useLiveKitLocale(locale)
  const resolvedIcons = useLiveKitIcons()
  const [confirming, setConfirming] = useState(false)
  const [ending, setEnding] = useState(false)

  const doLeave = async () => {
    await ctx.disconnect()
    onLeave?.()
  }

  const doEndForAll = async () => {
    setEnding(true)
    try {
      if (onEndForAll) {
        await onEndForAll()
      } else if (ctx.roomSlug) {
        try {
          await client.endRoom(ctx.roomSlug)
        } catch {
          // Room may already be ended on the server; still disconnect cleanly
        }
      }
      await ctx.disconnect({ endedForAll: true })
      if (onAfterEndForAll) {
        onAfterEndForAll()
      } else {
        onLeave?.()
      }
    } finally {
      setEnding(false)
    }
  }

  if (confirming) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6, position: 'relative', zIndex: 1 }}>
        {isHost && (
          <button
            type="button"
            data-testid="lk-leave-end-for-all"
            disabled={ending}
            onClick={() => void doEndForAll()}
            style={{ padding: '6px 12px', backgroundColor: lkTheme.danger, color: lkTheme.dangerText, border: 'none', borderRadius: 8, cursor: ending ? 'wait' : 'pointer', opacity: ending ? 0.65 : 1, fontSize: 12, whiteSpace: 'nowrap', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
          >
            {t.endForAll}
          </button>
        )}
        {!(isHost && endOnHostLeave) && (
          <button
            type="button"
            data-testid="lk-leave-only"
            disabled={ending}
            onClick={() => void doLeave()}
            style={{ padding: '6px 12px', backgroundColor: lkTheme.secondary, color: lkTheme.secondaryText, border: 'none', borderRadius: 8, cursor: ending ? 'wait' : 'pointer', opacity: ending ? 0.65 : 1, fontSize: 12, whiteSpace: 'nowrap', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
          >
            {t.leaveOnly}
          </button>
        )}
        <button
          type="button"
          data-testid="lk-leave-cancel"
          disabled={ending}
          onClick={() => setConfirming(false)}
          style={{ padding: '6px 12px', backgroundColor: lkTheme.surfaceSubtle, color: lkTheme.text, border: `1px solid ${lkTheme.border}`, borderRadius: 8, cursor: ending ? 'wait' : 'pointer', opacity: ending ? 0.65 : 1, fontSize: 12, whiteSpace: 'nowrap', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
        >
          {t.cancel}
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={
        confirmLeave
          ? () => setConfirming(true)
          : isHost && endOnHostLeave
            ? () => void doEndForAll()
            : () => void doLeave()
      }
      className={className ? `lk-leave-btn ${className}` : 'lk-leave-btn'}
      title={isHost && endOnHostLeave ? t.endBroadcast : t.leave}
      aria-label={isHost && endOnHostLeave ? t.endBroadcast : t.leave}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        padding: '8px 14px', backgroundColor: lkTheme.danger, color: lkTheme.dangerText,
        border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13,
        touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
        userSelect: 'none',
        position: 'relative',
        zIndex: 1,
        ...style,
      }}
    >
      {renderLiveKitIcon(icon ?? resolvedIcons.leave)}
      <span className="lk-leave-label">{isHost && endOnHostLeave ? t.endBroadcast : t.leave}</span>
    </button>
  )
}
