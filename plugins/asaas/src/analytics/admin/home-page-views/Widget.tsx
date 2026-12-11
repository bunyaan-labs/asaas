'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Eye, TrendingDown, TrendingUp } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { HomePageViewsResponse } from './types'
import { i18n } from '../../i18n'
import { useTranslation } from '@payloadcms/ui'

type PeriodKey = 'last7Days' | 'last4Weeks' | 'last12Months'

const calcChangePct = (current: number, previous: number): number | null => {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return 0
  if (previous <= 0) {
    if (current <= 0) return 0
    return null
  }
  return ((current - previous) / previous) * 100
}

export const HomePageViewsWidget: React.FC = () => {
  const [data, setData] = useState<HomePageViewsResponse | undefined>()
  const [error, setError] = useState<string | undefined>()
  const [loading, setLoading] = useState(true)
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodKey>('last7Days')

  const { i18n: payloadI18n } = useTranslation()
  const locale = payloadI18n?.language === 'ar' ? 'ar' : 'en'
  const dir = locale === 'ar' ? 'rtl' : 'ltr'

  const dict = (i18n as any)[locale] ?? (i18n as any).en
  const labels = (dict?.homePageViews ?? (i18n as any).en.homePageViews) as {
    loading: string
    failed: string
    title: string
    todayTraffic: string
    vsYesterday: string
    views: string
    disabled: string
  }
  const periodLabels = ((dict?.analyticsPeriods ?? (i18n as any).en.analyticsPeriods) ||
    {}) as Record<string, string>

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      try {
        setLoading(true)
        setError(undefined)

        const res = await fetch('/api/analytics/home-page-views', {
          credentials: 'include',
          headers: { Accept: 'application/json' },
        })

        if (!res.ok) {
          const text = await res.text().catch(() => '')
          const parsed = (() => {
            try {
              return text ? (JSON.parse(text) as { error?: string }) : undefined
            } catch {
              return undefined
            }
          })()
          throw new Error(parsed?.error || text || `Request failed (${res.status})`)
        }

        const json = (await res.json()) as HomePageViewsResponse
        if (!cancelled) setData(json)
      } catch (e) {
        const message = e instanceof Error ? e.message : labels.failed
        if (!cancelled) setError(message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [labels.failed])

  const periods: { key: PeriodKey; label: string }[] = [
    { key: 'last7Days', label: periodLabels.last7Days || 'Last 7 Days' },
    { key: 'last4Weeks', label: periodLabels.last4Weeks || 'Last 4 Weeks' },
    { key: 'last12Months', label: periodLabels.last12Months || 'Last 12 Months' },
  ]

  const { metricValue, changePct, subtitle, comparisonLabel, chartSeries } = useMemo(() => {
    if (!data) {
      return {
        metricValue: 0,
        changePct: null as number | null,
        subtitle: labels.todayTraffic,
        comparisonLabel: labels.vsYesterday,
        chartSeries: [] as { label: string; v: number }[],
      }
    }

    if (selectedPeriod === 'last4Weeks') {
      const l4w = data.last4Weeks ?? []
      const total = l4w.reduce((acc, p) => acc + (p.views || 0), 0)
      const series = l4w.map((p, idx) => ({
        label: p.key ? p.key.slice(5) : `W${idx + 1}`,
        v: p.views,
      }))
      return {
        metricValue: total,
        changePct: null,
        subtitle: periodLabels.last4WeeksTraffic || 'Last 4 weeks traffic',
        comparisonLabel: '',
        chartSeries: series,
      }
    }

    if (selectedPeriod === 'last12Months') {
      const l12m = data.last12Months ?? []
      const total = l12m.reduce((acc, p) => acc + (p.views || 0), 0)
      const series = l12m.map((p) => {
        let label = p.key
        if (typeof p.key === 'string' && p.key.includes('-')) {
          const parts = p.key.split('-')
          label = `${parts[1]}/${parts[0].slice(2)}`
        }
        return {
          label,
          v: p.views,
        }
      })
      return {
        metricValue: total,
        changePct: null,
        subtitle: periodLabels.last12MonthsTraffic || 'Last 12 months traffic',
        comparisonLabel: '',
        chartSeries: series,
      }
    }

    // Default: last7Days (with today traffic vs yesterday indicator)
    const l7 = data.last7Days ?? []
    const total = l7.reduce((acc, p) => acc + (p.views || 0), 0)
    const vToday = data.today?.views ?? 0
    const vYest = data.yesterday?.views ?? 0
    const chg = calcChangePct(vToday, vYest)
    const series = l7.map((p) => ({
      label: p.key ? p.key.slice(5) : '',
      v: p.views,
    }))

    return {
      metricValue: total,
      changePct: chg,
      subtitle: periodLabels.last7DaysTraffic || 'Last 7 days traffic',
      comparisonLabel: labels.vsYesterday || 'vs yesterday',
      chartSeries:
        series.length > 0
          ? series
          : (data.chartData ?? []).map((p) => ({ label: p.label, v: p.views })),
    }
  }, [data, selectedPeriod, labels, periodLabels])

  const positive = typeof changePct === 'number' ? changePct >= 0 : metricValue > 0

  if (loading) {
    return (
      <div
        style={{
          fontSize: 13,
          opacity: 0.7,
          padding: 16,
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: 12,
        }}
      >
        {labels.loading}
      </div>
    )
  }

  if (error) {
    const isDisabled = error === (i18n.en.homePageViews as any).disabled
    return (
      <div
        style={{
          fontSize: 13,
          padding: 16,
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: 12,
          color: isDisabled ? 'var(--theme-text-400)' : 'var(--theme-error-500)',
          textAlign: dir === 'rtl' ? 'right' : 'left',
          background: 'var(--theme-elevation-50)',
        }}
      >
        {isDisabled ? labels.disabled : error}
      </div>
    )
  }

  const shellStyle: React.CSSProperties = {
    border: '1px solid var(--theme-elevation-150)',
    borderRadius: 12,
    overflow: 'hidden',
    background: 'var(--theme-elevation-0)',
  }

  const headerStyle: React.CSSProperties = {
    padding: '18px 20px',
    borderBottom: '1px solid var(--theme-elevation-100)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    flexWrap: 'wrap',
  }

  const titleStyle: React.CSSProperties = {
    fontSize: 16,
    fontWeight: 700,
    color: 'var(--theme-text)',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  }

  const muted: React.CSSProperties = {
    color: 'var(--theme-text-400)',
  }

  return (
    <div style={shellStyle}>
      <div style={headerStyle}>
        <div style={{ minWidth: 0 }}>
          <div style={titleStyle}>
            <Eye size={18} />
            {labels.title}
          </div>
          <div style={{ ...muted, marginTop: 4, fontSize: 12 }}>{subtitle}</div>
        </div>

        {/* Period Selector Tabs */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            background: 'var(--theme-elevation-50, #f8fafc)',
            border: '1px solid var(--theme-elevation-150, #e2e8f0)',
            borderRadius: 8,
            padding: 3,
            gap: 2,
            flexWrap: 'wrap',
          }}
        >
          {periods.map((p) => {
            const isSelected = selectedPeriod === p.key
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setSelectedPeriod(p.key)}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  fontWeight: isSelected ? 600 : 500,
                  borderRadius: 6,
                  border: 'none',
                  background: isSelected ? 'var(--theme-text, #0f172a)' : 'transparent',
                  color: isSelected
                    ? 'var(--theme-elevation-0, #ffffff)'
                    : 'var(--theme-text-400, #64748b)',
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                  lineHeight: '16px',
                  whiteSpace: 'nowrap',
                }}
              >
                {p.label}
              </button>
            )
          })}
        </div>

        <div style={{ textAlign: dir === 'rtl' ? 'left' : 'right', flex: '0 0 auto' }}>
          <div
            style={{
              fontSize: 18,
              fontWeight: 800,
              color: 'var(--theme-text)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {metricValue.toLocaleString()}
          </div>
          {typeof changePct === 'number' && (
            <div
              style={{
                marginTop: 4,
                fontSize: 12,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                color: positive ? '#16a34a' : '#ef4444',
                justifyContent: dir === 'rtl' ? 'flex-start' : 'flex-end',
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
              }}
            >
              {positive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {typeof changePct === 'number'
                ? `${positive ? '+' : '-'}${Math.abs(changePct).toFixed(1)}%`
                : '—'}
              <span style={{ ...muted }}>{comparisonLabel}</span>
            </div>
          )}
        </div>
      </div>

      <div style={{ height: 260, padding: 12 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartSeries} margin={{ top: 12, right: 16, left: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="homeViewsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity={0.25} />
                <stop offset="75%" stopColor="#2563eb" stopOpacity={0.05} />
                <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--theme-elevation-100)"
            />
            <XAxis
              dataKey="label"
              tick={{ fill: 'var(--theme-text-400)', fontSize: 11 }}
              axisLine={{ stroke: 'var(--theme-elevation-150)' }}
              tickLine={false}
              interval={0}
              minTickGap={0}
              tickMargin={8}
              tickFormatter={(value) => {
                if (typeof value !== 'string') return String(value)
                const parts = value.split(/\s+/)
                return parts.length > 1 ? parts[1] : value
              }}
            />
            <YAxis
              tick={{ fill: 'var(--theme-text-400)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={34}
            />

            <Tooltip
              contentStyle={{
                background: 'var(--theme-elevation-0)',
                border: '1px solid var(--theme-elevation-150)',
                borderRadius: 10,
              }}
              labelStyle={{ color: 'var(--theme-text)' }}
              formatter={(value) => [Number(value).toLocaleString(), labels.views]}
            />

            <Area
              type="monotone"
              dataKey="v"
              stroke="#2563eb"
              strokeWidth={2.5}
              fill="url(#homeViewsFill)"
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 4 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
