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
  queueOrder?: number | null
  showQueueOrder?: boolean
  className?: string
  style?: React.CSSProperties
  icon?: LiveKitIconSlot
  locale?: LiveKitLocale
}

export function HandRaiseButton({
  isRaised,
  onToggle,
  queueOrder = null,
  showQueueOrder = false,
  className,
  style,
  icon,
  locale,
}: HandRaiseButtonProps) {
  const { t } = useLiveKitLocale(locale)
  const resolvedIcons = useLiveKitIcons()
  const showOrder =
    Boolean(isRaised && showQueueOrder && typeof queueOrder === 'number' && queueOrder > 0)
  const baseLabel = isRaised ? t.lowerHand : t.raiseHand
  const label = showOrder ? `${baseLabel} (#${queueOrder})` : baseLabel
  return (
    <button
      type="button"
      data-testid="lk-hand-raise-btn"
      onClick={onToggle}
      title={label}
      aria-label={label}
      aria-pressed={isRaised}
      className={className ? `lk-control-btn ${className}` : 'lk-control-btn'}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 44,
        height: 44,
        borderRadius: '50%',
        border: 'none',
        backgroundColor: isRaised ? lkTheme.accent : lkTheme.secondary,
        color: isRaised ? lkTheme.accentText : lkTheme.secondaryText,
        cursor: 'pointer',
        fontSize: 20,
        transition: 'background-color 0.15s',
        ...style,
      }}
    >
      {renderLiveKitIcon(icon ?? resolvedIcons.handRaise)}
      {showOrder && (
        <span
          data-testid="lk-hand-btn-order"
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: -3,
            insetInlineEnd: -3,
            minWidth: 18,
            height: 18,
            padding: '0 4px',
            borderRadius: 999,
            backgroundColor: lkTheme.primary,
            color: lkTheme.primaryText,
            fontSize: 10,
            fontWeight: 700,
            lineHeight: '18px',
            textAlign: 'center',
            boxSizing: 'border-box',
            pointerEvents: 'none',
          }}
        >
          #{queueOrder}
        </span>
      )}
    </button>
  )
}
