'use client'
import React from 'react'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'
import { renderLiveKitIcon, type LiveKitIconOverrides } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'

export interface ScreenShareToggleProps {
  variant?: 'icon' | 'button'
  className?: string
  style?: React.CSSProperties
  icons?: Pick<LiveKitIconOverrides, 'screenShare' | 'screenShareStop'>
  locale?: LiveKitLocale
}

export function ScreenShareToggle({ variant = 'icon', className, style, icons, locale }: ScreenShareToggleProps) {
  const { isScreenSharing, isTogglingScreenShare, error, toggleScreenShare } = useLiveMedia()
  const { t } = useLiveKitLocale(locale)
  const resolvedIcons = useLiveKitIcons(icons)
  const label = isScreenSharing ? t.stopShare : t.shareScreen
  return (
    <button
      type="button"
      disabled={isTogglingScreenShare}
      onClick={() => void toggleScreenShare()}
      title={error || label}
      aria-label={label}
      aria-pressed={isScreenSharing}
      aria-busy={isTogglingScreenShare}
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
        backgroundColor: isScreenSharing ? lkTheme.primary : lkTheme.secondary,
        color: isScreenSharing ? lkTheme.primaryText : lkTheme.secondaryText,
        cursor: isTogglingScreenShare ? 'wait' : 'pointer',
        opacity: isTogglingScreenShare ? 0.6 : 1,
        touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
        userSelect: 'none',
        position: 'relative',
        zIndex: 1,
        transition: 'background-color 0.15s, opacity 0.15s',
        ...style,
      }}
    >
      {renderLiveKitIcon(isScreenSharing ? resolvedIcons.screenShareStop : resolvedIcons.screenShare)}
      {variant === 'button' && <span>{label}</span>}
    </button>
  )
}
