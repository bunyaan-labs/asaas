'use client'
import React from 'react'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface MicToggleProps {
  variant?: 'icon' | 'button'
  className?: string
  locale?: LiveKitLocale
}

export function MicToggle({ variant = 'icon', className, locale }: MicToggleProps) {
  const { isMicEnabled, isTogglingMic, error, toggleMic } = useLiveMedia()
  const { t } = useLiveKitLocale(locale)
  const label = isMicEnabled ? t.mute : t.unmute
  return (
    <button
      type="button"
      disabled={isTogglingMic}
      onClick={() => void toggleMic()}
      title={error || label}
      aria-label={label}
      aria-pressed={!isMicEnabled}
      aria-busy={isTogglingMic}
      className={
        variant === 'icon'
          ? className
            ? `lk-control-btn ${className}`
            : 'lk-control-btn'
          : className
      }
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: variant === 'icon' ? 44 : undefined,
        height: variant === 'icon' ? 44 : undefined,
        padding: variant === 'button' ? '8px 16px' : undefined,
        gap: variant === 'button' ? 6 : undefined,
        borderRadius: variant === 'icon' ? '50%' : 8,
        border: 'none',
        backgroundColor: isMicEnabled ? lkTheme.secondary : lkTheme.danger,
        color: isMicEnabled ? lkTheme.secondaryText : lkTheme.dangerText,
        cursor: isTogglingMic ? 'wait' : 'pointer',
        opacity: isTogglingMic ? 0.6 : 1,
        touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
        userSelect: 'none',
        position: 'relative',
        zIndex: 1,
        transition: 'background-color 0.15s, opacity 0.15s',
      }}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        {isMicEnabled ? (
          <>
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="23" />
            <line x1="8" y1="23" x2="16" y2="23" />
          </>
        ) : (
          <>
            <line x1="1" y1="1" x2="23" y2="23" />
            <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
            <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
            <line x1="12" y1="19" x2="12" y2="23" />
            <line x1="8" y1="23" x2="16" y2="23" />
          </>
        )}
      </svg>
      {variant === 'button' && <span>{label}</span>}
    </button>
  )
}
