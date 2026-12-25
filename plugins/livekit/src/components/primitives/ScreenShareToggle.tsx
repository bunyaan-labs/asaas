'use client'
import React from 'react'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface ScreenShareToggleProps {
  variant?: 'icon' | 'button'
  className?: string
  locale?: LiveKitLocale
}

export function ScreenShareToggle({ variant = 'icon', className, locale }: ScreenShareToggleProps) {
  const { isScreenSharing, toggleScreenShare } = useLiveMedia()
  const { t } = useLiveKitLocale(locale)
  const label = isScreenSharing ? t.stopShare : t.shareScreen
  return (
    <button
      type="button"
      onClick={() => void toggleScreenShare()}
      title={label}
      aria-label={label}
      aria-pressed={isScreenSharing}
      className={
        variant === 'icon'
          ? className
            ? `lk-control-btn ${className}`
            : 'lk-control-btn'
          : className
      }
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: variant === 'icon' ? 44 : undefined, height: variant === 'icon' ? 44 : undefined,
        padding: variant === 'button' ? '8px 16px' : undefined, gap: variant === 'button' ? 6 : undefined,
        borderRadius: variant === 'icon' ? '50%' : 8, border: 'none',
        backgroundColor: isScreenSharing ? lkTheme.primary : lkTheme.surfaceSubtle,
        color: isScreenSharing ? lkTheme.primaryText : lkTheme.text,
        cursor: 'pointer', transition: 'background-color 0.15s',
      }}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
        <line x1="8" y1="21" x2="16" y2="21" />
        <line x1="12" y1="17" x2="12" y2="21" />
      </svg>
      {variant === 'button' && <span>{label}</span>}
    </button>
  )
}
