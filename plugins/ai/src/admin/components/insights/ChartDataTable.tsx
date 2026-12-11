'use client'

import { useMemo } from 'react'
import type { ChartSpec } from '../../../insights/chartSpec'
import { formatAIDate } from '../../../utils/dateDisplay'

export interface ChartDataTableProps {
  spec: ChartSpec
  locale: string
  dateLocale?: string
  dateFormat?: string
}

/**
 * Tabular view of chart rows - accessible alternative to visual chart.
 */
export function ChartDataTable({ spec, locale, dateLocale, dateFormat }: ChartDataTableProps) {
  const { x, series, rows, meta } = spec

  // Build formatters for each series
  const formatters = useMemo(() => {
    const fmts: Record<string, Intl.NumberFormat> = {}
    for (const s of series) {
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
  }, [series, locale])

  const formatValue = (key: string, value: unknown): string => {
    if (value === null || value === undefined) return '—'
    if (typeof value === 'number') {
      const formatter = formatters[key]
      return formatter ? formatter.format(value) : String(value)
    }
    return String(value)
  }

  const formatXValue = (value: unknown): string => {
    if (value === null || value === undefined) return '—'
    if (x.kind === 'time' && typeof value === 'string') {
      return formatAIDate(value, {
        dateLocale: dateLocale ?? locale,
        dateFormat: dateFormat ?? 'auto',
        fallbackLocale: locale,
        timeZone: meta.timezone,
      })
    }
    return String(value)
  }

  return (
    <div
      style={{
        overflowX: 'auto',
        fontSize: '13px',
      }}
    >
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          textAlign: 'left',
        }}
        role="table"
        aria-label={spec.title}
      >
        <thead>
          <tr>
            <th
              style={{
                padding: '8px 12px',
                borderBottom: '2px solid var(--theme-elevation-200, #e5e7eb)',
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              {x.label}
            </th>
            {series.map((s) => (
              <th
                key={s.key}
                style={{
                  padding: '8px 12px',
                  borderBottom: '2px solid var(--theme-elevation-200, #e5e7eb)',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  textAlign: 'right',
                }}
              >
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr
              key={idx}
              style={{
                background:
                  idx % 2 === 0 ? 'transparent' : 'var(--theme-elevation-50, #f9fafb)',
              }}
            >
              <td
                style={{
                  padding: '8px 12px',
                  borderBottom: '1px solid var(--theme-elevation-100, #f3f4f6)',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatXValue(row[x.key])}
              </td>
              {series.map((s) => (
                <td
                  key={s.key}
                  style={{
                    padding: '8px 12px',
                    borderBottom: '1px solid var(--theme-elevation-100, #f3f4f6)',
                    textAlign: 'right',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatValue(s.key, row[s.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
