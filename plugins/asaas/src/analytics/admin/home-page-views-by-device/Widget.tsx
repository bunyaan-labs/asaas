'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  Laptop,
  Monitor,
  Smartphone,
  Tablet,
} from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

import type { DeviceType, HomePageViewsByDeviceResponse, PeriodKey } from './types'
import { i18n } from '../../i18n'
import { useTranslation } from '@payloadcms/ui'

const DEVICE_COLORS: Record<DeviceType, string> = {
  desktop: '#2563eb',
  mobile: '#10b981',
  tablet: '#f59e0b',
  other: '#8b5cf6',
}

const getDeviceIcon = (device: DeviceType) => {
  switch (device) {
    case 'desktop':
      return <Monitor size={16} />
    case 'mobile':
      return <Smartphone size={16} />
    case 'tablet':
      return <Tablet size={16} />
    default:
      return <Laptop size={16} />
  }
}

export const HomePageViewsByDeviceWidget: React.FC = () => {
  const [data, setData] = useState<HomePageViewsByDeviceResponse | undefined>()
  const [error, setError] = useState<string | undefined>()
  const [loading, setLoading] = useState(true)
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodKey>('last7Days')

  const { i18n: payloadI18n } = useTranslation()
  const locale = payloadI18n?.language === 'ar' ? 'ar' : 'en'
  const dir = locale === 'ar' ? 'rtl' : 'ltr'
  const dict = (i18n as any)[locale] ?? (i18n as any).en

  const labels = {
    title: locale === 'ar' ? 'المشاهدات حسب نوع الجهاز' : 'Views by Device',
    topDevices: locale === 'ar' ? 'أبرز الأجهزة' : 'Top devices',
    topDevicesByViews: locale === 'ar' ? 'أبرز الأجهزة حسب المشاهدات' : 'Top Devices by Views',
    loading: locale === 'ar' ? 'جاري تحميل الإحصائيات...' : 'Loading analytics...',
    failed: locale === 'ar' ? 'فشل تحميل إحصائيات الأجهزة' : 'Failed to load device analytics',
    disabled:
      locale === 'ar' ? 'تم تعطيل التحليلات بواسطة المسؤول' : 'Analytics are disabled by admin',
    noData:
      locale === 'ar' ? 'لا توجد مشاهدات مسجلة لهذه الفترة' : 'No views recorded for this period',
    viewsUnit: locale === 'ar' ? 'مشاهدة' : 'views',
  }

  const periodLabels = ((dict?.analyticsPeriods ?? (i18n as any).en.analyticsPeriods) ||
    {}) as Record<string, string>

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      try {
        setLoading(true)
        setError(undefined)

        const res = await fetch('/api/analytics/home-page-views/by-device', {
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

        const json = (await res.json()) as HomePageViewsByDeviceResponse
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

  const activeDevices = useMemo(() => {
    if (!data) return []
    if (data.byPeriod && data.byPeriod[selectedPeriod]) {
      return data.byPeriod[selectedPeriod]
    }
    return data.devices ?? []
  }, [data, selectedPeriod])

  const totalPeriodViews = useMemo(() => {
    return activeDevices.reduce((acc, d) => acc + (d.views || 0), 0)
  }, [activeDevices])

  if (loading) {
    return <div style={{ ...shellStyle, ...contentStyle }}>{labels.loading}</div>
  }

  if (error) {
    const isDisabled = error === (i18n.en.homePageViews as any)?.disabled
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

  const pieData = activeDevices
    .filter((d) => d.views > 0)
    .map((d) => ({ name: d.label, value: d.views, color: DEVICE_COLORS[d.device] || '#2563eb' }))
  const max = activeDevices[0]?.views ?? 0

  const subtitle =
    selectedPeriod === 'today'
      ? periodLabels.todayTraffic || 'Today traffic'
      : selectedPeriod === 'yesterday'
        ? periodLabels.yesterdayTraffic || 'Yesterday traffic'
        : selectedPeriod === 'last4Weeks'
          ? periodLabels.last4WeeksTraffic || 'Last 4 weeks traffic'
          : selectedPeriod === 'last12Months'
            ? periodLabels.last12MonthsTraffic || 'Last 12 months traffic'
            : labels.topDevices

  return (
    <div className="views-by-device" style={shellStyle}>
      <div style={headerStyle}>
        <div>
          <div style={titleStyle}>
            <Monitor size={18} />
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
        {activeDevices.length === 0 || totalPeriodViews === 0 ? (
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
            <Monitor size={28} strokeWidth={1.5} style={{ opacity: 0.4 }} />
            <div>{labels.noData}</div>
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
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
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
                  marginBottom: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>{labels.topDevicesByViews}</span>
                <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--theme-text-400)' }}>
                  {totalPeriodViews.toLocaleString()} {labels.viewsUnit}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {activeDevices.map((d) => {
                  const pct = totalPeriodViews > 0 ? (d.views / totalPeriodViews) * 100 : 0
                  const color = DEVICE_COLORS[d.device] || '#2563eb'

                  return (
                    <div
                      key={d.device}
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
                          <div style={{ color, display: 'flex', alignItems: 'center' }}>
                            {getDeviceIcon(d.device)}
                          </div>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: 'var(--theme-text)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {d.label}
                          </div>
                        </div>

                        <div
                          style={{
                            fontSize: 13,
                            color: 'var(--theme-text-400)',
                            fontVariantNumeric: 'tabular-nums',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <span style={{ fontWeight: 600, color: 'var(--theme-text)' }}>
                            {d.views.toLocaleString()}
                          </span>
                          <span>({pct.toFixed(1)}%)</span>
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
