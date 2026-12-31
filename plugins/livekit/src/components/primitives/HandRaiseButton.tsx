'use client'
import React from 'react'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'
import { renderLiveKitIcon, type LiveKitIconSlot } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'

export interface HandRaiseButtonProps {
  isRaised: boolean
  onToggle: () => void
  className?: string
  style?: React.CSSProperties
  icon?: LiveKitIconSlot
  locale?: LiveKitLocale
}

export function HandRaiseButton({ isRaised, onToggle, className, style, icon, locale }: HandRaiseButtonProps) {
  const { t } = useLiveKitLocale(locale)
  const resolvedIcons = useLiveKitIcons()
  const label = isRaised ? t.lowerHand : t.raiseHand
  return (
    <button
      type="button"
      onClick={onToggle}
      title={label}
      aria-label={label}
      aria-pressed={isRaised}
      className={className}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: 44, height: 44, borderRadius: '50%', border: 'none',
        backgroundColor: isRaised ? lkTheme.accent : lkTheme.secondary,
        color: isRaised ? lkTheme.accentText : lkTheme.secondaryText, cursor: 'pointer', fontSize: 20,
        transition: 'background-color 0.15s',
        ...style,
      }}
    >
      {renderLiveKitIcon(icon ?? resolvedIcons.handRaise)}
    </button>
  )
}
