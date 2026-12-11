'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Globe } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

import type { HomePageViewsByCountryResponse, PeriodKey } from './types'
import { Card } from '@/ui'
import { i18n } from '../../i18n'
import { useTranslation } from '@payloadcms/ui'

const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#a855f7', '#ef4444']

export const HomePageViewsByCountryWidget: React.FC = () => {
  const [data, setData] = useState<HomePageViewsByCountryResponse | undefined>()
  const [error, setError] = useState<string | undefined>()
  const [loading, setLoading] = useState(true)
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodKey>('last7Days')

  const { i18n: payloadI18n } = useTranslation()
  const locale = payloadI18n?.language === 'ar' ? 'ar' : 'en'
  const dir = locale === 'ar' ? 'rtl' : 'ltr'
  const dict = (i18n as any)[locale] ?? (i18n as any).en
  const labels = (dict?.homePageViewsByCountry ?? (i18n as any).en.homePageViewsByCountry) as {
    loading: string
    failed: string
    title: string
    topCountries: string
    topCountriesByViews: string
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

        const res = await fetch('/api/analytics/home-page-views/by-country', {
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

        const json = (await res.json()) as HomePageViewsByCountryResponse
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

  const contentStyle: React.CSSProperties = {
    padding: 20,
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

  const periods: { key: PeriodKey; label: string }[] = [
    { key: 'today', label: periodLabels.today || 'Today' },
    { key: 'yesterday', label: periodLabels.yesterday || 'Yesterday' },
    { key: 'last7Days', label: periodLabels.last7Days || 'Last 7 Days' },
    { key: 'last4Weeks', label: periodLabels.last4Weeks || 'Last 4 Weeks' },
    { key: 'last12Months', label: periodLabels.last12Months || 'Last 12 Months' },
  ]

  const activeCountries = useMemo(() => {
    if (!data) return []
    if (data.byPeriod && data.byPeriod[selectedPeriod]) {
      return data.byPeriod[selectedPeriod]
    }
    return data.countries ?? []
  }, [data, selectedPeriod])

  const totalPeriodViews = useMemo(() => {
    return activeCountries.reduce((acc, c) => acc + (c.views || 0), 0)
  }, [activeCountries])

  if (loading) {
    return <div style={{ ...shellStyle, ...contentStyle }}>{labels.loading}</div>
  }

  if (error) {
    const isDisabled = error === (i18n.en.homePageViews as any).disabled
    return (
      <div
        style={{
          ...shellStyle,
          ...contentStyle,
          color: isDisabled ? 'var(--theme-text-400)' : 'var(--theme-error-500)',
          textAlign: dir === 'rtl' ? 'right' : 'left',
          direction: dir,
          background: 'var(--theme-elevation-50)',
        }}
      >
        {isDisabled ? labels.disabled : error}
      </div>
    )
  }

  const top5 = activeCountries.slice(0, 5)
  const pieData = top5.map((c) => ({ name: c.country, value: c.views }))
  const max = activeCountries[0]?.views ?? 0

  const subtitle =
    selectedPeriod === 'today'
      ? periodLabels.todayTraffic || 'Today traffic'
      : selectedPeriod === 'yesterday'
        ? periodLabels.yesterdayTraffic || 'Yesterday traffic'
        : selectedPeriod === 'last4Weeks'
          ? periodLabels.last4WeeksTraffic || 'Last 4 weeks traffic'
          : selectedPeriod === 'last12Months'
            ? periodLabels.last12MonthsTraffic || 'Last 12 months traffic'
            : labels.topCountries

  return (
    <div className="views-by-country" style={shellStyle}>
      <div style={headerStyle}>
        <div>
          <div style={titleStyle}>
            <Globe size={18} />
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
      </div>

      <div style={contentStyle}>
        {activeCountries.length === 0 || totalPeriodViews === 0 ? (
          <div
            style={{
              padding: '36px 16px',
              textAlign: 'center',
              color: 'var(--theme-text-400)',
              fontSize: 13,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Globe size={28} strokeWidth={1.5} style={{ opacity: 0.4 }} />
            <div>{periodLabels.noDataForPeriod || 'No views recorded for this period'}</div>
          </div>
        ) : (
          <div className="views-by-country__content-grid">
            <div className="views-by-country__chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: 'var(--theme-elevation-0)',
                      border: '1px solid var(--theme-elevation-150)',
                      borderRadius: 10,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: 'var(--theme-text)',
                  marginBottom: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>{labels.topCountriesByViews}</span>
                <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--theme-text-400)' }}>
                  {totalPeriodViews.toLocaleString()} {locale === 'ar' ? 'مشاهدة' : 'views'}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {activeCountries.map((c, i) => {
                  const pct = max > 0 ? (c.views / max) * 100 : 0
                  const color = PIE_COLORS[i % PIE_COLORS.length]

                  return (
                    <div
                      key={`${c.country}-${i}`}
                      style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <div style={{ fontSize: 16, lineHeight: '16px' }}>{c.flag || '🌐'}</div>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: 'var(--theme-text)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                            title={c.country}
                          >
                            {c.country}
                          </div>
                        </div>

                        <div
                          style={{
                            fontSize: 13,
                            color: 'var(--theme-text-400)',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {c.views.toLocaleString()}
                        </div>
                      </div>

                      <div
                        style={{
                          height: 6,
                          background: 'var(--theme-elevation-50)',
                          borderRadius: 999,
                          overflow: 'hidden',
                          border: '1px solid var(--theme-elevation-100)',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${pct}%`,
                            background: color,
                            borderRadius: 999,
                            transition: 'width 160ms ease',
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
