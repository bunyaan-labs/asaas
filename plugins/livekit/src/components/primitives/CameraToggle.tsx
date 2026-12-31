'use client'
import React from 'react'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface CameraToggleProps {
  variant?: 'icon' | 'button'
  className?: string
  locale?: LiveKitLocale
}

export function CameraToggle({ variant = 'icon', className, locale }: CameraToggleProps) {
  const { isCameraEnabled, isTogglingCamera, error, toggleCamera } = useLiveMedia()
  const { t } = useLiveKitLocale(locale)
  const label = isCameraEnabled ? t.stopVideo : t.startVideo
  return (
    <button
      type="button"
      disabled={isTogglingCamera}
      onClick={() => void toggleCamera()}
      title={error || label}
      aria-label={label}
      aria-pressed={!isCameraEnabled}
      aria-busy={isTogglingCamera}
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
        backgroundColor: isCameraEnabled ? lkTheme.secondary : lkTheme.danger,
        color: isCameraEnabled ? lkTheme.secondaryText : lkTheme.dangerText,
        cursor: isTogglingCamera ? 'wait' : 'pointer',
        opacity: isTogglingCamera ? 0.6 : 1,
        touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
        userSelect: 'none',
        position: 'relative',
        zIndex: 1,
        transition: 'background-color 0.15s, opacity 0.15s',
      }}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        {isCameraEnabled ? (
          <>
            <polygon points="23 7 16 12 23 17 23 7" />
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
          </>
        ) : (
          <>
            <line x1="1" y1="1" x2="23" y2="23" />
            <path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34m-7.72-2.06a4 4 0 1 1-5.56-5.56" />
          </>
        )}
      </svg>
      {variant === 'button' && <span>{label}</span>}
    </button>
  )
}
