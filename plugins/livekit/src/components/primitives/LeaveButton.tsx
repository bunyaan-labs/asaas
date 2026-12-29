'use client'
import React, { useState } from 'react'
import { useLiveRoomContext } from './LiveRoomProvider'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface LeaveButtonProps {
  onLeave?: () => void
  confirmLeave?: boolean
  isHost?: boolean
  className?: string
  locale?: LiveKitLocale
}

export function LeaveButton({ onLeave, confirmLeave = true, isHost = false, className, locale }: LeaveButtonProps) {
  const ctx = useLiveRoomContext()
  const { t, locale: resolvedLocale } = useLiveKitLocale(locale)
  const [confirming, setConfirming] = useState(false)

  const doLeave = async () => {
    await ctx.disconnect()
    onLeave?.()
  }

  if (confirming) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6, position: 'relative', zIndex: 1 }}>
        {isHost && (
          <button
            type="button"
            onClick={() => void doLeave()}
            style={{ padding: '6px 12px', backgroundColor: lkTheme.danger, color: lkTheme.text, border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
          >
            {resolvedLocale === 'ar' ? 'إنهاء للجميع' : 'End for All'}
          </button>
        )}
        <button
          type="button"
          onClick={() => void doLeave()}
          style={{ padding: '6px 12px', backgroundColor: '#f97316', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
        >
          {resolvedLocale === 'ar' ? 'مغادرة فقط' : 'Just Me'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          style={{ padding: '6px 12px', backgroundColor: lkTheme.surfaceSubtle, color: lkTheme.text, border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
        >
          {t.cancel}
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={confirmLeave ? () => setConfirming(true) : () => void doLeave()}
      className={className ? `lk-leave-btn ${className}` : 'lk-leave-btn'}
      title={t.leave}
      aria-label={t.leave}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        padding: '8px 14px', backgroundColor: lkTheme.danger, color: lkTheme.text,
        border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13,
        touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
        userSelect: 'none',
        position: 'relative',
        zIndex: 1,
      }}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
      <span className="lk-leave-label">{t.leave}</span>
    </button>
  )
}
