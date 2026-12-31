'use client'
import React from 'react'
import { useLiveMedia } from '../../hooks/useLiveMedia'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'
import { renderLiveKitIcon, type LiveKitIconOverrides } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'

export interface CameraToggleProps {
  variant?: 'icon' | 'button'
  className?: string
  style?: React.CSSProperties
  icons?: Pick<LiveKitIconOverrides, 'cameraOn' | 'cameraOff'>
  locale?: LiveKitLocale
}

export function CameraToggle({ variant = 'icon', className, style, icons, locale }: CameraToggleProps) {
  const { isCameraEnabled, isTogglingCamera, error, toggleCamera } = useLiveMedia()
  const { t } = useLiveKitLocale(locale)
  const resolvedIcons = useLiveKitIcons(icons)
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
        ...style,
      }}
    >
      {renderLiveKitIcon(isCameraEnabled ? resolvedIcons.cameraOn : resolvedIcons.cameraOff)}
      {variant === 'button' && <span>{label}</span>}
    </button>
  )
}
