'use client'

import { Component, useCallback, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import type { ChartSpec } from '../../../insights/chartSpec'
import { refreshChartAction } from '../../../insights/refreshChartAction'
import { ChartDataTable } from './ChartDataTable'
import { ChartModal } from './ChartModal'
import { useAIDateFormat } from '../../hooks/useAIDateFormat'
import { isRtlLocale } from '@bunyaan/locale-utils'

// ─── Minimal ErrorBoundary to prevent chart errors from crashing the panel ───

interface ErrorBoundaryState {
  hasError: boolean
}

class ChartErrorBoundary extends Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[ChartCard] Chart render error:', error, info)
    }
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div
            style={{
              height: '200px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--theme-elevation-400, #9ca3af)',
              fontSize: '13px',
            }}
          >
            Chart unavailable
          </div>
        )
      )
    }
    return this.props.children
  }
}

// Lazy load recharts to keep bundle size small
const RechartsComponents = dynamic(
  () => import('./RechartsWrapper').then((mod) => mod.RechartsWrapper),
  {
    ssr: false,
    loading: () => (
      <div
        style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        className="animate-pulse bg-muted/20 rounded"
      >
        <span className="text-muted-foreground text-sm">Loading chart…</span>
      </div>
    ),
  },
)

export interface ChartCardProps {
  spec: ChartSpec
  locale?: string
}

/**
 * ChartCard renders a chart from a ChartSpec.
 * Uses Payload CSS variables for theming, supports RTL and light/dark modes.
 */
export function ChartCard({ spec: initialSpec, locale: propLocale }: ChartCardProps) {
  const [spec, setSpec] = useState(initialSpec)
  const [showData, setShowData] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Detect locale from document or prop
  const { effectiveLocale: dateLocale, dateFormat } = useAIDateFormat()
  const locale =
    propLocale ?? ((typeof document !== 'undefined' ? document.documentElement.lang : 'en') || 'en')
  const isRTL = isRtlLocale(locale)

  // Build formatters
  const formatters = useMemo(() => {
    const fmts: Record<string, Intl.NumberFormat> = {}
    for (const s of spec.series) {
      if (s.format === 'currency' && s.currency) {
        fmts[s.key] = new Intl.NumberFormat(locale, {
          style: 'currency',
          currency: s.currency,
        })
      } else if (s.format === 'percent') {
        fmts[s.key] = new Intl.NumberFormat(locale, {
          style: 'percent',
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
      } else {
        fmts[s.key] = new Intl.NumberFormat(locale, {
          maximumFractionDigits: 2,
        })
      }
    }
    return fmts
  }, [spec.series, locale])

  // Compute summary statistics
  const summary = useMemo(() => {
    if (spec.rows.length === 0) return null

    const stats: Record<string, { min: number; max: number; total: number }> = {}
    for (const s of spec.series) {
      let min = Infinity
      let max = -Infinity
      let total = 0

      for (const row of spec.rows) {
        const val = row[s.key]
        if (typeof val === 'number') {
          if (val < min) min = val
          if (val > max) max = val
          total += val
        }
      }

      if (min !== Infinity) {
        stats[s.key] = { min, max, total }
      }
    }

    return stats
  }, [spec])

  // Refresh handler
  const handleRefresh = useCallback(async () => {
    if (!spec.meta.query) return
    setRefreshing(true)
    setError(null)

    try {
      const result = await refreshChartAction(spec.meta)
      if (result.ok) {
        setSpec(result.chart)
      } else {
        setError(result.error)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refresh failed')
    } finally {
      setRefreshing(false)
    }
  }, [spec.meta])

  // Download CSV
  const handleDownloadCSV = useCallback(() => {
    const headers = [spec.x.label, ...spec.series.map((s) => s.label)]
    const csvRows = [
      headers.join(','),
      ...spec.rows.map((row) => {
        const xVal = row[spec.x.key]
        const values = [xVal, ...spec.series.map((s) => row[s.key])]
        return values.map((v) => (typeof v === 'string' ? `"${v}"` : (v ?? ''))).join(',')
      }),
    ]
    const csv = csvRows.join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${spec.title.replace(/[^a-z0-9]/gi, '_')}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }, [spec])

  // Copy as markdown table
  const handleCopyMarkdown = useCallback(async () => {
    const headers = [spec.x.label, ...spec.series.map((s) => s.label)]
    const separator = headers.map(() => '---')
    const rows = spec.rows.map((row) => {
      const xVal = row[spec.x.key] ?? ''
      const values = [xVal, ...spec.series.map((s) => row[s.key] ?? '')]
      return values.map(String)
    })

    const table = [
      `| ${headers.join(' | ')} |`,
      `| ${separator.join(' | ')} |`,
      ...rows.map((r) => `| ${r.join(' | ')} |`),
    ].join('\n')

    await navigator.clipboard.writeText(table)
  }, [spec])

  // Render the actual chart
  const renderChart = useCallback(
    (chartSpec: ChartSpec) => (
      <RechartsComponents
        spec={chartSpec}
        locale={locale}
        dateLocale={dateLocale}
        dateFormat={dateFormat}
        isRTL={isRTL}
        formatters={formatters}
      />
    ),
    [locale, dateLocale, dateFormat, isRTL, formatters],
  )

  return (
    <div
      style={{
        background: 'var(--theme-elevation-0, #fff)',
        border: '1px solid var(--theme-elevation-200, #e5e7eb)',
        borderRadius: '8px',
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
          padding: '12px 16px',
          borderBottom: '1px solid var(--theme-elevation-100, #f3f4f6)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <h3
            style={{
              margin: 0,
              fontSize: '14px',
              fontWeight: 600,
              color: 'var(--theme-text, #111)',
            }}
          >
            {spec.title}
          </h3>
          {/* Badges */}
          {spec.meta.truncated && (
            <span
              title={`Based on first ${spec.meta.scannedDocs?.toLocaleString(locale) ?? '10,000'} records`}
              style={{
                padding: '2px 6px',
                borderRadius: '4px',
                background: 'var(--theme-warning-100, #fef3c7)',
                color: 'var(--theme-warning-700, #a16207)',
                fontSize: '11px',
              }}
            >
              ⚠️ Truncated
            </span>
          )}
          {spec.meta.source === 'model' && (
            <span
              title="AI-computed: verify before use"
              style={{
                padding: '2px 6px',
                borderRadius: '4px',
                background: 'var(--theme-info-100, #dbeafe)',
                color: 'var(--theme-info-700, #1d4ed8)',
                fontSize: '11px',
              }}
            >
              🤖 AI-computed
            </span>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            title="Expand"
            style={actionButtonStyle}
          >
            ⤢
          </button>
          {Boolean(spec.meta.query) && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              title="Refresh"
              style={{ ...actionButtonStyle, opacity: refreshing ? 0.5 : 1 }}
            >
              {refreshing ? '⏳' : '↻'}
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadCSV}
            title="Download CSV"
            style={actionButtonStyle}
          >
            📥
          </button>
          <button
            type="button"
            onClick={handleCopyMarkdown}
            title="Copy as Markdown"
            style={actionButtonStyle}
          >
            📋
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          style={{
            padding: '8px 16px',
            background: 'var(--theme-error-50, #fef2f2)',
            color: 'var(--theme-error-600, #dc2626)',
            fontSize: '13px',
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {/* Chart */}
      <div
        style={{
          height: spec.type === 'kpi' ? '100px' : '250px',
          padding: '16px',
        }}
      >
        <ChartErrorBoundary>{renderChart(spec)}</ChartErrorBoundary>
      </div>

      {/* Summary */}
      {summary && Object.keys(summary).length > 0 && (
        <div
          style={{
            padding: '8px 16px',
            borderTop: '1px solid var(--theme-elevation-100, #f3f4f6)',
            fontSize: '12px',
            color: 'var(--theme-elevation-500, #6b7280)',
            display: 'flex',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          {spec.series.map((s) => {
            const stats = summary[s.key]
            if (!stats) return null
            const fmt = formatters[s.key]
            return (
              <span key={s.key}>
                {s.label}: Min {fmt?.format(stats.min) ?? stats.min}, Max{' '}
                {fmt?.format(stats.max) ?? stats.max}, Total{' '}
                {fmt?.format(stats.total) ?? stats.total}
              </span>
            )
          })}
        </div>
      )}

      {/* Show Data toggle */}
      <div
        style={{
          padding: '8px 16px',
          borderTop: '1px solid var(--theme-elevation-100, #f3f4f6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <button
          type="button"
          onClick={() => setShowData(!showData)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 8px',
            borderRadius: '4px',
            border: 'none',
            background: 'transparent',
            color: 'var(--theme-elevation-500, #6b7280)',
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          <span>{showData ? '▼' : '▶'}</span>
          <span>Show data</span>
        </button>
        <span
          style={{
            fontSize: '11px',
            color: 'var(--theme-elevation-400, #9ca3af)',
          }}
        >
          {String(spec.rows.length)} rows
        </span>
      </div>

      {/* Data Table */}
      {showData && (
        <div
          style={{
            padding: '0 16px 16px 16px',
            maxHeight: '300px',
            overflow: 'auto',
          }}
        >
          <ChartDataTable
            spec={spec}
            locale={locale}
            dateLocale={dateLocale}
            dateFormat={dateFormat}
          />
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <ChartModal
          spec={spec}
          locale={locale}
          dateLocale={dateLocale}
          dateFormat={dateFormat}
          isRTL={isRTL}
          onClose={() => setShowModal(false)}
          renderChart={renderChart}
        />
      )}
    </div>
  )
}

const actionButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '28px',
  borderRadius: '4px',
  border: 'none',
  background: 'transparent',
  color: 'var(--theme-elevation-500, #6b7280)',
  fontSize: '14px',
  cursor: 'pointer',
}
