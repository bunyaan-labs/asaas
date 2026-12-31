'use client'
import React from 'react'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'
import { renderLiveKitIcon, type LiveKitIconOverrides } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'

export interface MicToggleProps {
  variant?: 'icon' | 'button'
  className?: string
  style?: React.CSSProperties
  icons?: Pick<LiveKitIconOverrides, 'micOn' | 'micOff'>
  locale?: LiveKitLocale
}

export function MicToggle({ variant = 'icon', className, style, icons, locale }: MicToggleProps) {
  const { isMicEnabled, isTogglingMic, error, toggleMic } = useLiveMedia()
  const { t } = useLiveKitLocale(locale)
  const resolvedIcons = useLiveKitIcons(icons)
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
        ...style,
      }}
    >
      {renderLiveKitIcon(isMicEnabled ? resolvedIcons.micOn : resolvedIcons.micOff)}
      {variant === 'button' && <span>{label}</span>}
    </button>
  )
}
