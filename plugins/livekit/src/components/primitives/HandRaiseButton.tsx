'use client'
import React from 'react'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface HandRaiseButtonProps {
  isRaised: boolean
  onToggle: () => void
  className?: string
  locale?: LiveKitLocale
}

export function HandRaiseButton({ isRaised, onToggle, className, locale }: HandRaiseButtonProps) {
  const { t } = useLiveKitLocale(locale)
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
        backgroundColor: isRaised ? '#f59e0b' : lkTheme.surfaceSubtle,
        color: lkTheme.text, cursor: 'pointer', fontSize: 20,
        transition: 'background-color 0.15s',
      }}
    >
      <span aria-hidden="true">✋</span>
    </button>
  )
}
