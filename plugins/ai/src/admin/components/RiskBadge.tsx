'use client'

import type React from 'react'
import type { RiskLevel } from '../../trust/types'

export interface RiskBadgeProps {
  level: RiskLevel
  reasons?: string[]
}

const RISK_STYLES: Record<RiskLevel, { bg: string; color: string; border: string }> = {
  low: {
    bg: 'var(--theme-success-50, #f0fdf4)',
    color: 'var(--theme-success-700, #15803d)',
    border: 'var(--theme-success-200, #bbf7d0)',
  },
  medium: {
    bg: 'var(--theme-warning-50, #fffbeb)',
    color: 'var(--theme-warning-700, #b45309)',
    border: 'var(--theme-warning-200, #fde68a)',
  },
  high: {
    bg: 'var(--theme-error-50, #fef2f2)',
    color: 'var(--theme-error-700, #b91c1c)',
    border: 'var(--theme-error-200, #fecaca)',
  },
  critical: {
    bg: 'var(--theme-error-100, #fee2e2)',
    color: 'var(--theme-error-800, #991b1b)',
    border: 'var(--theme-error-300, #fca5a5)',
  },
}

export function RiskBadge({ level, reasons }: RiskBadgeProps) {
  const safeLevel: RiskLevel = RISK_STYLES[level] ? level : 'low'
  const palette = RISK_STYLES[safeLevel]
  const label = safeLevel.charAt(0).toUpperCase() + safeLevel.slice(1)
  const style: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '2px 8px',
    borderRadius: '999px',
    fontSize: '11px',
    fontWeight: 600,
    lineHeight: 1.4,
    whiteSpace: 'nowrap',
    background: palette.bg,
    color: palette.color,
    border: `1px solid ${palette.border}`,
  }

  return (
    <span
      className={`ai-risk-badge ai-risk-badge--${safeLevel}`}
      title={reasons?.join('; ')}
      style={style}
    >
      {label} risk
    </span>
  )
}
