'use client'
import React from 'react'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface WaitingRoomViewProps {
  hostName?: string
  message?: string
  className?: string
  style?: React.CSSProperties
  locale?: LiveKitLocale
}

export function WaitingRoomView({
  hostName,
  message,
  className,
  style,
  locale,
}: WaitingRoomViewProps) {
  const { dir, locale: resolvedLocale } = useLiveKitLocale(locale)
  const isAr = resolvedLocale === 'ar'
  return (
    <div
      dir={dir}
      role="status"
      aria-live="polite"
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 320,
        padding: 40,
        backgroundColor: lkTheme.surface,
        border: `1px solid ${lkTheme.border}`,
        borderRadius: 20,
        color: lkTheme.surfaceText,
        fontFamily: lkTheme.fontSans,
        textAlign: 'center',
        gap: 16,
        ...style,
      }}
    >
      {/* Animated ring */}
      <div
        aria-hidden="true"
        style={{
          width: 80,
          height: 80,
          borderRadius: '50%',
          border: `3px solid ${lkTheme.primary}`,
          borderTopColor: 'transparent',
          animation: 'spin 1.2s linear infinite',
          marginBlockEnd: 8,
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
        {isAr ? 'يرجى الانتظار…' : 'Please wait…'}
      </h2>
      <p style={{ margin: 0, color: lkTheme.textMuted, fontSize: 15, maxWidth: 320 }}>
        {message ??
          (hostName
            ? isAr
              ? `سيقبل ${hostName} دخولك قريباً.`
              : `${hostName} will admit you shortly.`
            : isAr
              ? 'سيقبل المضيف دخولك قريباً.'
              : 'The host will admit you shortly.')}
      </p>
    </div>
  )
}
