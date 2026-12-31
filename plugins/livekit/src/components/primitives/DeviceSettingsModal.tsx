'use client'
import React, { useEffect, useRef } from 'react'
import { useLiveDevices } from '../../hooks/useLiveDevices'
import { useLiveRoomContext } from './LiveRoomProvider'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { useEscapeKey, useFocusTrap } from '../a11y'

export interface DeviceSettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  locale?: LiveKitLocale
}

export function DeviceSettingsModal({
  open,
  onOpenChange,
  locale: explicitLocale,
}: DeviceSettingsModalProps) {
  const ctx = useLiveRoomContext()
  const { dir, t } = useLiveKitLocale(explicitLocale)
  const {
    microphones,
    cameras,
    speakers,
    activeMicrophoneId,
    activeCameraId,
    activeSpeakerId,
    setMicrophone,
    setCamera,
    setSpeaker,
    refresh,
  } = useLiveDevices(ctx.room)

  useEffect(() => {
    if (open) void refresh()
  }, [open, refresh])

  const dialogRef = useRef<HTMLDivElement>(null)
  useEscapeKey(open, () => onOpenChange(false))
  useFocusTrap(open, dialogRef)

  if (!open) return null

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t.deviceSettings}
      dir={dir}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: lkTheme.overlay,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        boxSizing: 'border-box',
        zIndex: 9999,
      }}
    >
      <div
        style={{
          backgroundColor: lkTheme.surfaceElevated,
          borderRadius: 16,
          padding: 20,
          minWidth: 0,
          maxWidth: 480,
          width: '100%',
          maxHeight: '90dvh',
          overflowY: 'auto',
          boxSizing: 'border-box',
          color: lkTheme.surfaceElevatedText,
          fontFamily: lkTheme.fontSans,
          border: `1px solid ${lkTheme.border}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 20,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{t.deviceSettings}</h3>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => onOpenChange(false)}
            style={{ background: 'none', border: 'none', color: lkTheme.textMuted, cursor: 'pointer', fontSize: 18 }}
          >
            ✕
          </button>
        </div>
        {[
          { label: t.microphone, devices: microphones, activeId: activeMicrophoneId, onChange: setMicrophone },
          { label: t.camera, devices: cameras, activeId: activeCameraId, onChange: setCamera },
          { label: t.speaker, devices: speakers, activeId: activeSpeakerId, onChange: setSpeaker },
        ].map(({ label, devices, activeId, onChange }) => (
          <div key={label} style={{ marginBottom: 16 }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: lkTheme.textMuted,
                display: 'block',
                marginBottom: 6,
              }}
            >
              {label.toUpperCase()}
            </label>
            <select
              value={activeId ?? ''}
              aria-label={label}
              onChange={(e) => void onChange(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: lkTheme.bg,
                border: `1px solid ${lkTheme.input}`,
                borderRadius: 8,
                color: lkTheme.text,
                fontSize: 13,
              }}
            >
              {devices.map((d) => (
                <option
                  key={d.deviceId}
                  value={d.deviceId}
                  style={{
                    backgroundColor: lkTheme.surfaceElevated,
                    color: lkTheme.surfaceElevatedText,
                  }}
                >
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        ))}
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          style={{
            width: '100%',
            padding: '10px',
            backgroundColor: lkTheme.primary,
            color: lkTheme.primaryText,
            border: 'none',
            borderRadius: 8,
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          {t.done}
        </button>
      </div>
    </div>
  )
}
