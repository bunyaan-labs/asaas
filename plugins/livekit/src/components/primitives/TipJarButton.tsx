'use client'
import React from 'react'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface TipJarButtonProps {
  onClick: () => void
  className?: string
  label?: string
  locale?: LiveKitLocale
}

export function TipJarButton({ onClick, className, label, locale }: TipJarButtonProps) {
  const { t } = useLiveKitLocale(locale)
  const resolvedLabel = label ?? t.sendSuperChat
  return (
    <button
      type="button"
      onClick={onClick}
      className={className}
      title={resolvedLabel}
      aria-label={resolvedLabel}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '8px 16px',
        backgroundColor: lkTheme.accent,
        color: lkTheme.accentText,
        border: `1px solid ${lkTheme.border}`,
        fontFamily: lkTheme.fontSans,
        borderRadius: 20,
        cursor: 'pointer',
        fontWeight: 700,
        fontSize: 13,
      }}
    >
      <span aria-hidden="true">💛</span>
      <span>{resolvedLabel}</span>
    </button>
  )
}
