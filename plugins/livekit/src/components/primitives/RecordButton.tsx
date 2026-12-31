'use client'
import React from 'react'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'
import { renderLiveKitIcon, type LiveKitIconOverrides } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'
import { formatRecordingDuration } from '../../hooks/useLocalRecording'

export interface RecordButtonProps {
  isRecording: boolean
  durationSeconds?: number
  disabled?: boolean
  onToggle: () => void
  className?: string
  style?: React.CSSProperties
  icons?: Pick<LiveKitIconOverrides, 'record' | 'stopRecord'>
  locale?: LiveKitLocale
}

export function RecordButton({
  isRecording,
  durationSeconds = 0,
  disabled = false,
  onToggle,
  className,
  style,
  icons,
  locale,
}: RecordButtonProps) {
  const { t } = useLiveKitLocale(locale)
  const resolvedIcons = useLiveKitIcons(icons)
  const label = isRecording ? t.stopRecording : t.record

  return (
    <button
      type="button"
      data-testid="lk-record-btn"
      disabled={disabled}
      aria-pressed={isRecording}
      aria-label={
        isRecording ? `${label} (${formatRecordingDuration(durationSeconds)})` : label
      }
      title={disabled ? t.recordingUnsupported : label}
      onClick={onToggle}
      className={className ? `lk-leave-btn ${className}` : 'lk-leave-btn'}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        minWidth: 44,
        height: 44,
        padding: isRecording ? '0 12px' : '0 10px',
        borderRadius: isRecording ? 999 : '50%',
        border: 'none',
        backgroundColor: isRecording ? lkTheme.danger : lkTheme.secondary,
        color: isRecording ? lkTheme.dangerText : lkTheme.secondaryText,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        fontSize: 13,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
        userSelect: 'none',
        position: 'relative',
        zIndex: 1,
        transition: 'background-color 0.15s, opacity 0.15s',
        ...style,
      }}
    >
      {renderLiveKitIcon(isRecording ? resolvedIcons.stopRecord : resolvedIcons.record)}
      {isRecording && <span>{formatRecordingDuration(durationSeconds)}</span>}
    </button>
  )
}
