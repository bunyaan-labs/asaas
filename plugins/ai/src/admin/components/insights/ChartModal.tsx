'use client'

import { useCallback, useEffect } from 'react'
import type { ChartSpec } from '../../../insights/chartSpec'
import { ChartDataTable } from './ChartDataTable'
import { formatAIDate } from '../../../utils/dateDisplay'

export interface ChartModalProps {
  spec: ChartSpec
  locale: string
  dateLocale?: string
  dateFormat?: string
  isRTL: boolean
  onClose: () => void
  renderChart: (spec: ChartSpec) => React.ReactNode
}

/**
 * Expanded modal view of a chart.
 */
export function ChartModal({
  spec,
  locale,
  dateLocale,
  dateFormat,
  isRTL,
  onClose,
  renderChart,
}: ChartModalProps) {
  // Close on Escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    },
    [onClose],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // Prevent body scroll when modal is open
  useEffect(() => {
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = originalOverflow
    }
  }, [])

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0, 0, 0, 0.5)',
        backdropFilter: 'blur(2px)',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      role="dialog"
      aria-modal="true"
      aria-label={spec.title}
    >
      <div
        style={{
          width: '90vw',
          maxWidth: '1200px',
          maxHeight: '90vh',
          background: 'var(--theme-bg, #fff)',
          borderRadius: '12px',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          direction: isRTL ? 'rtl' : 'ltr',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid var(--theme-elevation-200, #e5e7eb)',
            flexShrink: 0,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: '18px',
              fontWeight: 600,
              color: 'var(--theme-text, #111)',
            }}
          >
            {spec.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              borderRadius: '6px',
              border: 'none',
              background: 'transparent',
              color: 'var(--theme-elevation-500, #6b7280)',
              fontSize: '20px',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
          }}
        >
          {/* Chart */}
          <div
            style={{
              height: '400px',
              minHeight: '300px',
            }}
          >
            {renderChart(spec)}
          </div>

          {/* Data Table */}
          <div>
            <h3
              style={{
                margin: '0 0 12px 0',
                fontSize: '14px',
                fontWeight: 600,
                color: 'var(--theme-text, #111)',
              }}
            >
              Data
            </h3>
            <ChartDataTable
              spec={spec}
              locale={locale}
              dateLocale={dateLocale}
              dateFormat={dateFormat}
            />
          </div>
        </div>

        {/* Footer with badges */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--theme-elevation-200, #e5e7eb)',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            fontSize: '12px',
            color: 'var(--theme-elevation-500, #6b7280)',
          }}
        >
          {spec.meta.truncated && (
            <span
              style={{
                padding: '4px 8px',
                borderRadius: '4px',
                background: 'var(--theme-warning-100, #fef3c7)',
                color: 'var(--theme-warning-700, #a16207)',
              }}
            >
              ⚠️ Based on first {spec.meta.scannedDocs?.toLocaleString(locale) ?? '10,000'} records
            </span>
          )}
          {spec.meta.source === 'model' && (
            <span
              style={{
                padding: '4px 8px',
                borderRadius: '4px',
                background: 'var(--theme-info-100, #dbeafe)',
                color: 'var(--theme-info-700, #1d4ed8)',
              }}
            >
              🤖 AI-computed: verify before use
            </span>
          )}
          <span>
            Generated at{' '}
            {formatAIDate(spec.meta.generatedAt, {
              dateLocale: dateLocale ?? locale,
              dateFormat: dateFormat ?? 'auto',
              fallbackLocale: locale,
              timeZone: spec.meta.timezone,
            })}
          </span>
        </div>
      </div>
    </div>
  )
}
