'use client'
import React, { useRef } from 'react'
import type { CallType } from '../../types'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { useEscapeKey, useFocusTrap } from '../a11y'

export interface CallRingingDialogProps {
  caller?: { name: string; avatar?: string }
  callee?: { name: string }
  callType: CallType
  direction: 'incoming' | 'outgoing'
  locale?: LiveKitLocale
  onAccept?: () => void
  onDecline?: () => void
  onCancel?: () => void
}

export function CallRingingDialog({
  caller,
  callee,
  callType,
  direction,
  locale: explicitLocale,
  onAccept,
  onDecline,
  onCancel,
}: CallRingingDialogProps) {
  const { dir, t } = useLiveKitLocale(explicitLocale)
  const isIncoming = direction === 'incoming'
  const party = isIncoming ? caller : callee

  const dialogRef = useRef<HTMLDivElement>(null)
  useEscapeKey(true, () => {
    if (isIncoming) onDecline?.()
    else onCancel?.()
  })
  useFocusTrap(true, dialogRef)

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={party?.name ?? t.calling}
      dir={dir}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: lkTheme.overlay,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
      }}
    >
      <div
        style={{
          backgroundColor: lkTheme.surface,
          borderRadius: 24,
          padding: 32,
          minWidth: 300,
          textAlign: 'center',
          color: lkTheme.surfaceText,
          fontFamily: lkTheme.fontSans,
          border: `1px solid ${lkTheme.border}`,
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
        }}
      >
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            backgroundColor: lkTheme.primary,
            color: lkTheme.primaryText,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 32,
            fontWeight: 700,
            margin: '0 auto 16px',
          }}
        >
          {party?.name?.[0]?.toUpperCase() ?? '?'}
        </div>

        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{party?.name}</div>

        <div style={{ fontSize: 13, color: lkTheme.textMuted, marginBottom: 32 }}>
          {isIncoming
            ? callType === 'video'
              ? t.incomingVideoCall
              : t.incomingVoiceCall
            : callType === 'video'
              ? t.callingVideo
              : t.calling}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 24 }}>
          {isIncoming ? (
            <>
              <button
                type="button"
                onClick={onDecline}
                aria-label={t.decline}
                title={t.decline}
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: '50%',
                  backgroundColor: lkTheme.danger,
                  border: 'none',
                  color: lkTheme.dangerText,
                  cursor: 'pointer',
                  fontSize: 22,
                }}
              >
                <span aria-hidden="true">📵</span>
              </button>
              <button
                type="button"
                onClick={onAccept}
                aria-label={t.accept}
                title={t.accept}
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: '50%',
                  backgroundColor: lkTheme.success,
                  border: 'none',
                  color: lkTheme.successText,
                  cursor: 'pointer',
                  fontSize: 22,
                }}
              >
                <span aria-hidden="true">📞</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onCancel}
              aria-label={t.cancel}
              title={t.cancel}
              style={{
                width: 60,
                height: 60,
                borderRadius: '50%',
                backgroundColor: lkTheme.danger,
                border: 'none',
                color: lkTheme.dangerText,
                cursor: 'pointer',
                fontSize: 22,
              }}
            >
              <span aria-hidden="true">📵</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
