'use client'
import React from 'react'
import { LiveRoomProvider } from '../primitives/LiveRoomProvider'
import { MicToggle } from '../primitives/MicToggle'
import { CameraToggle } from '../primitives/CameraToggle'
import { LeaveButton } from '../primitives/LeaveButton'
import { useLiveParticipants } from '../../hooks/useLiveParticipants'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { LIVEKIT_RESPONSIVE_CSS } from '../responsiveStyles'

export interface VoiceCallWidgetProps {
  roomSlug: string
  token: string
  serverUrl: string
  onEnd?: () => void
  locale?: LiveKitLocale
}

function WidgetInner({ onEnd, locale: explicitLocale }: Pick<VoiceCallWidgetProps, 'onEnd' | 'locale'>) {
  const { dir, t, locale } = useLiveKitLocale(explicitLocale)
  const { participants } = useLiveParticipants()
  const remotes = participants.filter((p) => !p.isLocal)

  return (
    <div
      dir={dir}
      role="region"
      aria-label={t.onACallWith}
      style={{
        position: 'fixed',
        bottom: 12,
        insetInlineEnd: 12,
        width: 'min(260px, calc(100vw - 24px))',
        boxSizing: 'border-box',
        backgroundColor: lkTheme.surface,
        borderRadius: 16,
        padding: 16,
        boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
        border: `1px solid ${lkTheme.border}`,
        color: lkTheme.surfaceText,
        fontFamily: lkTheme.fontSans,
        zIndex: 9000,
      }}
    >
      <style>{LIVEKIT_RESPONSIVE_CSS}</style>
      <div style={{ fontSize: 12, color: lkTheme.textMuted, marginBottom: 10 }}>{t.onACallWith}</div>
      {remotes.map((p) => (
        <div key={p.identity} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              backgroundColor: lkTheme.primary,
              color: lkTheme.primaryText,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
            }}
          >
            {(p.name ?? p.identity)?.[0]?.toUpperCase()}
          </div>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{p.name ?? p.identity}</span>
        </div>
      ))}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        <MicToggle locale={locale} />
        <CameraToggle locale={locale} />
        <LeaveButton onLeave={onEnd} confirmLeave={false} locale={locale} />
      </div>
    </div>
  )
}

export function VoiceCallWidget({ roomSlug, token, serverUrl, onEnd, locale }: VoiceCallWidgetProps) {
  return (
    <LiveRoomProvider slug={roomSlug} token={token} serverUrl={serverUrl}>
      <WidgetInner onEnd={onEnd} locale={locale} />
    </LiveRoomProvider>
  )
}
