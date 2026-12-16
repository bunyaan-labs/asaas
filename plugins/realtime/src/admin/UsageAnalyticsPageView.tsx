'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { isRtlLocale } from '@bunyaan/locale-utils'
import { Gutter, useStepNav } from '@payloadcms/ui'
import { MANAGED_BILLING_PORTAL_URL } from '../constants/managedPublic'
import type {
  AnalyticsChannelKey,
  AnalyticsPeriodKey,
  AnalyticsSeriesPoint,
  UsageAnalyticsResponse,
} from '../types'

// ─── Props & Constants ────────────────────────────────────────────────────────

export interface UsageAnalyticsPageViewProps {
  /** Base API path prefix for notifications endpoints. @default '/api/ws' */
  apiBase?: string
  /** Preferred locale code (e.g. 'en', 'ar'). Auto-detected from Payload cookie / html lang if omitted. */
  locale?: string
  /** Optional query parameters passed from Payload Server View. */
  searchParams?: Record<string, any>
}

const EXACT_GATE_MESSAGE =
  'This is only available to managed service, subscribe to one of our services to enable tracking usage and analytics in admin panel'

const CHANNEL_ORDER: readonly AnalyticsChannelKey[] = [
  'websocket',
  'push',
  'telegram',
  'whatsapp',
  'email',
  'sms',
]

const CHANNEL_META: Record<AnalyticsChannelKey, { color: string; en: string; ar: string }> = {
  websocket: { color: '#3b82f6', en: 'WebSockets (Soketi)', ar: 'مقابس الويب (WebSockets)' },
  push: { color: '#8b5cf6', en: 'Web Push Notifications', ar: 'إشعارات الدفع للويب' },
  telegram: { color: '#0ea5e9', en: 'Telegram', ar: 'تيليجرام' },
  whatsapp: { color: '#10b981', en: 'WhatsApp', ar: 'واتساب' },
  email: { color: '#f59e0b', en: 'Email', ar: 'البريد الإلكتروني' },
  sms: { color: '#ec4899', en: 'SMS', ar: 'الرسائل النصية (SMS)' },
}

const PERIOD_LABELS: Array<{ key: AnalyticsPeriodKey; en: string; ar: string }> = [
  { key: 'live', en: 'Live Tracking', ar: 'التتبع المباشر' },
  { key: 'today', en: 'Today', ar: 'اليوم' },
  { key: 'yesterday', en: 'Yesterday', ar: 'أمس' },
  { key: 'thisWeek', en: 'This Week', ar: 'هذا الأسبوع' },
  { key: 'lastWeek', en: 'Last Week', ar: 'الأسبوع الماضي' },
  { key: 'thisMonth', en: 'This Month', ar: 'هذا الشهر' },
  { key: 'thisYear', en: 'This Year', ar: 'هذه السنة' },
  { key: 'overall', en: 'Overall', ar: 'الإجمالي الكلي' },
]

// ─── Locale Helpers ───────────────────────────────────────────────────────────

function resolveLocale(propLocale?: string): string {
  if (propLocale) return propLocale
  if (typeof document !== 'undefined') {
    const cookieMatch = document.cookie.match(/(?:^|;\s*)payload-lng=([^;]+)/)
    if (cookieMatch?.[1]) return cookieMatch[1]
    if (document.documentElement.lang) return document.documentElement.lang
  }
  return 'en'
}

function fmt(n: number | undefined | null): string {
  return (n ?? 0).toLocaleString()
}

// ─── Reusable Pure-SVG Charts ─────────────────────────────────────────────────

interface DailyStackedChartProps {
  points: AnalyticsSeriesPoint[]
  metricMode: 'channels' | 'outcomes'
  isArabic: boolean
}

const DailyStackedChart: React.FC<DailyStackedChartProps> = ({ points, metricMode, isArabic }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const width = 760
  const height = 220
  const padL = 42
  const padR = 14
  const padT = 16
  const padB = 34
  const chartW = width - padL - padR
  const chartH = height - padT - padB

  const maxVal = useMemo(() => {
    const vals = points.map((p) =>
      metricMode === 'channels'
        ? p.totalSent
        : Math.max(p.totalSent, p.delivered + p.failed + p.throttled),
    )
    return Math.max(4, ...vals)
  }, [points, metricMode])

  const barStep = points.length > 0 ? chartW / points.length : chartW
  const barWidth = Math.max(6, Math.min(18, barStep * 0.68))

  const yTicks = [0, 0.25, 0.5, 0.75, 1]
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label={isArabic ? 'الرسم البياني للاستخدام اليومي (30 يوماً)' : '30-day usage chart'}
      >
        {yTicks.map((ratio) => {
          const y = padT + chartH - ratio * chartH
          const tickVal = Math.round(maxVal * ratio)
          return (
            <g key={ratio}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--theme-elevation-150, rgba(128,128,128,0.18))"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="var(--theme-elevation-500, #888)"
              >
                {tickVal >= 1000 ? `${(tickVal / 1000).toFixed(1)}k` : tickVal}
              </text>
            </g>
          )
        })}

        {points.map((pt, idx) => {
          const cx = padL + idx * barStep + (barStep - barWidth) / 2
          const segments: Array<{ key: string; value: number; color: string }> =
            metricMode === 'channels'
              ? CHANNEL_ORDER.map((ch) => ({
                  key: ch,
                  value: pt[ch],
                  color: CHANNEL_META[ch].color,
                }))
              : [
                  { key: 'delivered', value: pt.delivered, color: '#10b981' },
                  { key: 'failed', value: pt.failed, color: '#ef4444' },
                  { key: 'throttled', value: pt.throttled, color: '#f59e0b' },
                ]

          let yCursor = padT + chartH
          const showLabel = idx === 0 || idx === points.length - 1 || idx % 5 === 0

          return (
            <g
              key={pt.key}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={padL + idx * barStep}
                y={padT}
                width={barStep}
                height={chartH}
                fill={
                  hoveredIdx === idx
                    ? 'var(--theme-elevation-100, rgba(59,130,246,0.08))'
                    : 'transparent'
                }
              />
              {segments.map((seg) => {
                if (seg.value <= 0) return null
                const h = Math.max(1.5, (seg.value / maxVal) * chartH)
                yCursor -= h
                return (
                  <rect
                    key={seg.key}
                    x={cx}
                    y={yCursor}
                    width={barWidth}
                    height={h}
                    rx={1.5}
                    fill={seg.color}
                  />
                )
              })}
              {showLabel && (
                <text
                  x={cx + barWidth / 2}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--theme-elevation-500, #888)"
                >
                  {pt.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {hovered && (
        <div
          style={{
            marginTop: '8px',
            padding: '8px 12px',
            borderRadius: '6px',
            background: 'var(--theme-elevation-100, #f5f5f5)',
            border: '1px solid var(--theme-elevation-200, #ddd)',
            fontSize: '12px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            alignItems: 'center',
          }}
        >
          <strong>{hovered.key}</strong>
          <span>
            {isArabic ? 'مرسل:' : 'Sent:'} <strong>{fmt(hovered.totalSent)}</strong>
          </span>
          <span style={{ color: '#10b981' }}>
            {isArabic ? 'تم التسليم:' : 'Delivered:'} <strong>{fmt(hovered.delivered)}</strong>
          </span>
          <span style={{ color: '#ef4444' }}>
            {isArabic ? 'فشل:' : 'Failed:'} <strong>{fmt(hovered.failed)}</strong>
          </span>
          <span style={{ color: '#f59e0b' }}>
            {isArabic ? 'مقيد:' : 'Throttled:'} <strong>{fmt(hovered.throttled)}</strong>
          </span>
          <span style={{ opacity: 0.85 }}>
            WS:{hovered.websocket} · Push:{hovered.push} · TG:{hovered.telegram} · WA:
            {hovered.whatsapp} · Email:{hovered.email} · SMS:{hovered.sms}
          </span>
        </div>
      )}
    </div>
  )
}

interface MonthlyTrendChartProps {
  points: AnalyticsSeriesPoint[]
  isArabic: boolean
}

const MonthlyTrendChart: React.FC<MonthlyTrendChartProps> = ({ points, isArabic }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const width = 560
  const height = 210
  const padL = 42
  const padR = 14
  const padT = 16
  const padB = 34
  const chartW = width - padL - padR
  const chartH = height - padT - padB

  const maxVal = useMemo(
    () => Math.max(4, ...points.map((p) => Math.max(p.totalSent, p.delivered + p.failed))),
    [points],
  )

  const step = points.length > 0 ? chartW / points.length : chartW
  const singleBarW = Math.max(6, Math.min(14, step * 0.34))
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null

  return (
    <div style={{ width: '100%' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label={isArabic ? 'الاتجاه الشهري (12 شهراً)' : '12-month delivery trend'}
      >
        {[0, 0.5, 1].map((r) => {
          const y = padT + chartH - r * chartH
          const val = Math.round(maxVal * r)
          return (
            <g key={r}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--theme-elevation-150, rgba(128,128,128,0.18))"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="var(--theme-elevation-500, #888)"
              >
                {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
              </text>
            </g>
          )
        })}

        {points.map((pt, idx) => {
          const baseX = padL + idx * step + step * 0.16
          const delH = pt.delivered > 0 ? Math.max(2, (pt.delivered / maxVal) * chartH) : 0
          const failH =
            pt.failed + pt.throttled > 0
              ? Math.max(2, ((pt.failed + pt.throttled) / maxVal) * chartH)
              : 0

          return (
            <g
              key={pt.key}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={padL + idx * step}
                y={padT}
                width={step}
                height={chartH}
                fill={
                  hoveredIdx === idx
                    ? 'var(--theme-elevation-100, rgba(59,130,246,0.08))'
                    : 'transparent'
                }
              />
              {delH > 0 && (
                <rect
                  x={baseX}
                  y={padT + chartH - delH}
                  width={singleBarW}
                  height={delH}
                  rx={2}
                  fill="#10b981"
                />
              )}
              {failH > 0 && (
                <rect
                  x={baseX + singleBarW + 2}
                  y={padT + chartH - failH}
                  width={singleBarW}
                  height={failH}
                  rx={2}
                  fill="#ef4444"
                />
              )}
              <text
                x={padL + idx * step + step / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="9.5"
                fill="var(--theme-elevation-500, #888)"
              >
                {pt.label.slice(2)}
              </text>
            </g>
          )
        })}
      </svg>

      {hovered && (
        <div
          style={{
            marginTop: '8px',
            padding: '6px 10px',
            borderRadius: '6px',
            background: 'var(--theme-elevation-100, #f5f5f5)',
            fontSize: '12px',
            display: 'flex',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <strong>{hovered.label}</strong>
          <span>
            {isArabic ? 'إجمالي المرسل:' : 'Sent:'} {fmt(hovered.totalSent)}
          </span>
          <span style={{ color: '#10b981' }}>
            {isArabic ? 'مسلّم:' : 'Delivered:'} {fmt(hovered.delivered)}
          </span>
          <span style={{ color: '#ef4444' }}>
            {isArabic ? 'فشل:' : 'Failed:'} {fmt(hovered.failed)}
          </span>
          <span style={{ color: '#f59e0b' }}>
            {isArabic ? 'مقيد:' : 'Throttled:'} {fmt(hovered.throttled)}
          </span>
        </div>
      )}
    </div>
  )
}

interface ChannelDonutProps {
  channels: UsageAnalyticsResponse['periods'][AnalyticsPeriodKey]['channels']
  totalSent: number
  isArabic: boolean
}

const ChannelDistributionDonut: React.FC<ChannelDonutProps> = ({
  channels,
  totalSent,
  isArabic,
}) => {
  const radius = 56
  const strokeW = 16
  const circumference = 2 * Math.PI * radius
  let cumulativeFraction = 0

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'center' }}>
      <svg width="152" height="152" viewBox="0 0 152 152" style={{ flexShrink: 0 }}>
        <circle
          cx="76"
          cy="76"
          r={radius}
          fill="none"
          stroke="var(--theme-elevation-150, #e5e7eb)"
          strokeWidth={strokeW}
        />
        {totalSent > 0 &&
          CHANNEL_ORDER.map((ch) => {
            const val = channels[ch]?.sent || 0
            if (val <= 0) return null
            const fraction = val / totalSent
            const dashLength = fraction * circumference
            const dashOffset = -cumulativeFraction * circumference
            cumulativeFraction += fraction
            return (
              <circle
                key={ch}
                cx="76"
                cy="76"
                r={radius}
                fill="none"
                stroke={CHANNEL_META[ch].color}
                strokeWidth={strokeW}
                strokeDasharray={`${dashLength} ${circumference - dashLength}`}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 76 76)"
              />
            )
          })}
        <text
          x="76"
          y="72"
          textAnchor="middle"
          fontSize="18"
          fontWeight="700"
          fill="var(--theme-text, #111827)"
        >
          {totalSent >= 1000 ? `${(totalSent / 1000).toFixed(1)}k` : fmt(totalSent)}
        </text>
        <text
          x="76"
          y="90"
          textAnchor="middle"
          fontSize="11"
          fill="var(--theme-elevation-500, #6b7280)"
        >
          {isArabic ? 'رسالة' : 'Messages'}
        </text>
      </svg>

      <div
        style={{ flex: 1, minWidth: '180px', display: 'flex', flexDirection: 'column', gap: '8px' }}
      >
        {CHANNEL_ORDER.map((ch) => {
          const val = channels[ch]?.sent || 0
          const pct = totalSent > 0 ? Math.round((val / totalSent) * 100) : 0
          return (
            <div key={ch} style={{ fontSize: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '3px',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '999px',
                      background: CHANNEL_META[ch].color,
                      display: 'inline-block',
                    }}
                  />
                  {isArabic ? CHANNEL_META[ch].ar : CHANNEL_META[ch].en}
                </span>
                <span style={{ fontWeight: 600 }}>
                  {fmt(val)} ({pct}%)
                </span>
              </div>
              <div
                style={{
                  height: '5px',
                  borderRadius: '999px',
                  background: 'var(--theme-elevation-150, #e5e7eb)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: CHANNEL_META[ch].color,
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Main Admin View Component ────────────────────────────────────────────────

export const UsageAnalyticsPageView: React.FC<UsageAnalyticsPageViewProps> = ({
  apiBase = '/api/ws',
  locale: propLocale,
}) => {
  const isArabic = isRtlLocale(resolveLocale(propLocale))
  const normalizedBase = apiBase.replace(/\/+$/, '')

  let setStepNav: ((steps: Array<{ label: string; url?: string }>) => void) | undefined
  try {
    const stepNavCtx = useStepNav()
    setStepNav = stepNavCtx?.setStepNav
  } catch {
    setStepNav = undefined
  }

  useEffect(() => {
    setStepNav?.([
      {
        label: isArabic ? 'الاستخدام والتحليلات' : 'Usage & Analytics',
      },
    ])
  }, [setStepNav, isArabic])

  const [data, setData] = useState<UsageAnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedPeriod, setSelectedPeriod] = useState<AnalyticsPeriodKey>('thisMonth')
  const [chartMetricMode, setChartMetricMode] = useState<'channels' | 'outcomes'>('channels')
  const [autoRefresh, setAutoRefresh] = useState(true)

  const loadAnalytics = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      setError(null)
      try {
        const res = await fetch(`${normalizedBase}/billing/analytics`, {
          credentials: 'include',
        })
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }
        const json = (await res.json()) as UsageAnalyticsResponse
        setData(json)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load analytics telemetry')
      } finally {
        setLoading(false)
      }
    },
    [normalizedBase],
  )

  useEffect(() => {
    void loadAnalytics(false)
  }, [loadAnalytics])

  useEffect(() => {
    if (!autoRefresh || !data?.available) return
    const intervalMs = selectedPeriod === 'live' ? 15_000 : 60_000
    const id = setInterval(() => {
      void loadAnalytics(true)
    }, intervalMs)
    return () => clearInterval(id)
  }, [autoRefresh, data?.available, selectedPeriod, loadAnalytics])

  const activePeriodData = data?.periods?.[selectedPeriod]
  const activePeriodLabelObj =
    PERIOD_LABELS.find((p) => p.key === selectedPeriod) || PERIOD_LABELS[5]

  const cardStyle: React.CSSProperties = {
    background: 'var(--theme-elevation-50, #ffffff)',
    border: '1px solid var(--theme-elevation-150, #e5e7eb)',
    borderRadius: '10px',
    padding: '18px',
  }

  return (
    <Gutter>
      <div
        style={{
          direction: isArabic ? 'rtl' : 'ltr',
          padding: '24px 0 48px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        {/* Top Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 700 }}>
              {isArabic ? 'الاستخدام والتحليلات' : 'Usage & Analytics'}
            </h1>
            <p
              style={{
                margin: '4px 0 0',
                fontSize: '0.875rem',
                color: 'var(--theme-elevation-500, #6b7280)',
              }}
            >
              {isArabic
                ? 'مراقبة مباشرة وتاريخية لجميع القنوات، الاتصالات النشطة، الحصص، ومعدلات التسليم.'
                : 'Live and historical telemetry across all channels, active connections, quotas, and delivery outcomes.'}
            </p>
          </div>

          {data?.available && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 600,
                  background: 'rgba(16, 185, 129, 0.12)',
                  color: '#059669',
                }}
              >
                {data.plan} · {data.status.toUpperCase()}
              </span>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  background: 'var(--theme-elevation-100, #f3f4f6)',
                  color: 'var(--theme-elevation-600, #4b5563)',
                }}
              >
                {data.redisBackend}
              </span>
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid var(--theme-elevation-200, #d1d5db)',
                  background: autoRefresh ? 'var(--theme-elevation-800, #1f2937)' : 'transparent',
                  color: autoRefresh ? '#fff' : 'inherit',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                {autoRefresh
                  ? isArabic
                    ? `تحديث تلقائي (${selectedPeriod === 'live' ? '15ث' : '60ث'})`
                    : `Auto-Refresh (${selectedPeriod === 'live' ? '15s' : '60s'})`
                  : isArabic
                    ? 'تحديث تلقائي متوقف'
                    : 'Auto-Refresh Off'}
              </button>
              <button
                type="button"
                onClick={() => void loadAnalytics(false)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid var(--theme-elevation-200, #d1d5db)',
                  background: 'var(--theme-elevation-100, #f3f4f6)',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                {isArabic ? 'تحديث الآن' : 'Refresh'}
              </button>
              <a
                href={data.settingsUrl || '/admin/globals/notification-settings'}
                style={{
                  padding: '6px 14px',
                  borderRadius: '6px',
                  background: '#2563eb',
                  color: '#fff',
                  textDecoration: 'none',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                {isArabic ? 'إدارة الاشتراك' : 'Manage Subscription'}
              </a>
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading && !data && (
          <div style={{ ...cardStyle, textAlign: 'center', padding: '48px 20px' }}>
            {isArabic
              ? 'جاري تحميل بيانات الاستخدام والتحليلات...'
              : 'Loading usage & analytics telemetry...'}
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div
            style={{
              ...cardStyle,
              borderColor: 'rgba(239,68,68,0.4)',
              background: 'rgba(239,68,68,0.06)',
              color: '#dc2626',
            }}
          >
            <strong>{isArabic ? 'تعذر تحميل التحليلات:' : 'Failed to load analytics:'}</strong>{' '}
            {error}
          </div>
        )}

        {/* Managed Service Gate Screen */}
        {!loading && !error && data && !data.available && (
          <div
            style={{
              ...cardStyle,
              maxWidth: '720px',
              margin: '24px auto',
              padding: '36px 28px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '999px',
                background: 'rgba(37, 99, 235, 0.12)',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '26px',
              }}
              aria-hidden="true"
            >
              📊
            </div>
            <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 700 }}>
              {isArabic ? 'ميزة خاصة بالخدمة المُدارة' : 'Managed Service Required'}
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: '1rem',
                lineHeight: 1.6,
                maxWidth: '580px',
                color: 'var(--theme-text, #111827)',
              }}
            >
              {data.gateMessage || EXACT_GATE_MESSAGE}
            </p>
            {isArabic && (
              <p
                style={{
                  margin: 0,
                  fontSize: '0.9rem',
                  color: 'var(--theme-elevation-500, #6b7280)',
                }}
              >
                هذه اللوحة متاحة فقط لمشتركي الخدمة المُدارة. اشترك في إحدى باقاتنا لتفعيل تتبع
                الاستخدام والتحليلات من لوحة التحكم.
              </p>
            )}
            <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
              {isArabic ? 'الوضع الحالي:' : 'Current Mode:'} <strong>{data.mode}</strong> ·{' '}
              {isArabic ? 'الحالة:' : 'Status:'} <strong>{data.status}</strong>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '6px' }}>
              <a
                href={data.settingsUrl || '/admin/globals/notification-settings'}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  background: '#2563eb',
                  color: '#fff',
                  fontWeight: 600,
                  textDecoration: 'none',
                  fontSize: '0.9rem',
                }}
              >
                {isArabic
                  ? 'الذهاب إلى إعدادات الإشعارات والاشتراك'
                  : 'Subscribe / Configure Managed Service'}
              </a>
              <a
                href={data.billingPortalUrl || MANAGED_BILLING_PORTAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: '1px solid var(--theme-elevation-250, #d1d5db)',
                  color: 'inherit',
                  fontWeight: 600,
                  textDecoration: 'none',
                  fontSize: '0.9rem',
                }}
              >
                {isArabic ? 'عرض الباقات على bunyaan.io ↗' : 'View Managed Plans ↗'}
              </a>
            </div>
          </div>
        )}

        {/* Active Managed Dashboard */}
        {data?.available && activePeriodData && (
          <>
            {/* Warnings */}
            {data.warnings.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {data.warnings.map((w) => {
                  const isCrit = w.severity === 'critical'
                  return (
                    <div
                      key={w.id}
                      style={{
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: `1px solid ${isCrit ? 'rgba(239,68,68,0.4)' : 'rgba(245,158,11,0.4)'}`,
                        background: isCrit ? 'rgba(239,68,68,0.08)' : 'rgba(245,158,11,0.09)',
                        color: isCrit ? '#dc2626' : '#b45309',
                        fontSize: '13px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                      }}
                    >
                      <span>
                        <strong>{w.channel.toUpperCase()}:</strong> {w.message}
                      </span>
                      <a
                        href={data.settingsUrl || '/admin/globals/notification-settings'}
                        style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline' }}
                      >
                        {isArabic ? 'ترقية الباقة' : 'Upgrade Plan'}
                      </a>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Time Period Tabs */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {PERIOD_LABELS.map((tab) => {
                const isActive = tab.key === selectedPeriod
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSelectedPeriod(tab.key)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--theme-elevation-200, #d1d5db)',
                      background: isActive ? '#2563eb' : 'var(--theme-elevation-50, #ffffff)',
                      color: isActive ? '#ffffff' : 'inherit',
                      fontWeight: isActive ? 700 : 500,
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    {tab.key === 'live' ? '● ' : ''}
                    {isArabic ? tab.ar : tab.en}
                  </button>
                )
              })}
            </div>

            {/* 8 KPI Cards Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                gap: '12px',
              }}
            >
              <div style={cardStyle}>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'الاتصالات النشطة (Soketi)' : 'Active Connections (Live)'}
                </div>
                <div style={{ fontSize: '1.65rem', fontWeight: 700, margin: '6px 0 4px' }}>
                  {fmt(data.live.activeConnections)}
                </div>
                <div style={{ fontSize: '12px', color: '#3b82f6' }}>
                  {fmt(data.live.socketChannelsCount)}{' '}
                  {isArabic ? 'قناة نشطة' : 'active channel(s)'} ·{' '}
                  {data.live.soketiConnected ? 'Soketi Online' : 'Standby'}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic
                    ? `المرسل (${activePeriodLabelObj.ar})`
                    : `Sent (${activePeriodLabelObj.en})`}
                </div>
                <div style={{ fontSize: '1.65rem', fontWeight: 700, margin: '6px 0 4px' }}>
                  {fmt(activePeriodData.totalSent)}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'آخر 5 دقائق:' : 'Last 5m:'} {fmt(data.live.last5MinutesSent)}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'تم التسليم بنجاح' : 'Delivered'}
                </div>
                <div
                  style={{
                    fontSize: '1.65rem',
                    fontWeight: 700,
                    margin: '6px 0 4px',
                    color: '#10b981',
                  }}
                >
                  {fmt(activePeriodData.totalDelivered)}
                </div>
                <div style={{ fontSize: '12px', color: '#059669' }}>
                  {activePeriodData.deliveryRate}% {isArabic ? 'نسبة التسليم' : 'delivery rate'}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'فاشلة' : 'Failed Deliveries'}
                </div>
                <div
                  style={{
                    fontSize: '1.65rem',
                    fontWeight: 700,
                    margin: '6px 0 4px',
                    color: activePeriodData.totalFailed > 0 ? '#ef4444' : 'inherit',
                  }}
                >
                  {fmt(activePeriodData.totalFailed)}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'سجلات الأخطاء:' : 'Error logs:'}{' '}
                  {fmt(data.resources.recentFailedLogsCount)}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'المقيدة / حد المعدل' : 'Throttled / Burst Rate'}
                </div>
                <div
                  style={{
                    fontSize: '1.65rem',
                    fontWeight: 700,
                    margin: '6px 0 4px',
                    color: activePeriodData.totalThrottled > 0 ? '#f59e0b' : 'inherit',
                  }}
                >
                  {fmt(activePeriodData.totalThrottled)}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {fmt(data.live.currentMinuteRequests)} / {fmt(data.live.rateLimitPerMinute)}{' '}
                  req/min
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'أجهزة Web Push المسجلة' : 'Registered Push Devices'}
                </div>
                <div style={{ fontSize: '1.65rem', fontWeight: 700, margin: '6px 0 4px' }}>
                  {fmt(data.resources.activePushDevices)}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'اشتراكات المتصفح النشطة' : 'Active browser endpoints'}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'حسابات الدردشة المرتبطة' : 'Linked Chat Subscribers'}
                </div>
                <div style={{ fontSize: '1.65rem', fontWeight: 700, margin: '6px 0 4px' }}>
                  {fmt(data.resources.linkedTelegramUsers + data.resources.linkedWhatsAppUsers)}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  TG: {fmt(data.resources.linkedTelegramUsers)} · WA:{' '}
                  {fmt(data.resources.linkedWhatsAppUsers)}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #6b7280)' }}>
                  {isArabic ? 'التنبيهات داخل التطبيق' : 'In-App Alerts'}
                </div>
                <div style={{ fontSize: '1.65rem', fontWeight: 700, margin: '6px 0 4px' }}>
                  {fmt(data.resources.activeAlertsCount)}
                </div>
                <div style={{ fontSize: '12px', color: '#2563eb' }}>
                  {fmt(data.resources.unreadAlertsCount)} {isArabic ? 'غير مقروءة' : 'unread'}
                </div>
              </div>
            </div>

            {/* Chart 1: 30-Day Activity */}
            <div style={cardStyle}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>
                    {isArabic ? 'النشاط اليومي خلال آخر 30 يوماً' : '30-Day Multi-Channel Activity'}
                  </h3>
                  <p
                    style={{
                      margin: '2px 0 0',
                      fontSize: '12px',
                      color: 'var(--theme-elevation-500, #6b7280)',
                    }}
                  >
                    {isArabic
                      ? 'مرر المؤشر فوق أي يوم لعرض التفاصيل لكل قناة.'
                      : 'Hover any bar for exact daily totals and channel distribution.'}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setChartMetricMode('channels')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: '1px solid var(--theme-elevation-200, #d1d5db)',
                      background: chartMetricMode === 'channels' ? '#2563eb' : 'transparent',
                      color: chartMetricMode === 'channels' ? '#fff' : 'inherit',
                      fontSize: '12px',
                      cursor: 'pointer',
                    }}
                  >
                    {isArabic ? 'حسب القناة' : 'By Channel'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetricMode('outcomes')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: '1px solid var(--theme-elevation-200, #d1d5db)',
                      background: chartMetricMode === 'outcomes' ? '#2563eb' : 'transparent',
                      color: chartMetricMode === 'outcomes' ? '#fff' : 'inherit',
                      fontSize: '12px',
                      cursor: 'pointer',
                    }}
                  >
                    {isArabic ? 'مسلّم مقابل فشل' : 'Delivered vs Failed'}
                  </button>
                </div>
              </div>

              <DailyStackedChart
                points={data.daily30d}
                metricMode={chartMetricMode}
                isArabic={isArabic}
              />

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '14px',
                  marginTop: '10px',
                  fontSize: '12px',
                }}
              >
                {chartMetricMode === 'channels' ? (
                  CHANNEL_ORDER.map((ch) => (
                    <span
                      key={ch}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    >
                      <span
                        style={{
                          width: '9px',
                          height: '9px',
                          borderRadius: '2px',
                          background: CHANNEL_META[ch].color,
                          display: 'inline-block',
                        }}
                      />
                      {isArabic ? CHANNEL_META[ch].ar : CHANNEL_META[ch].en}
                    </span>
                  ))
                ) : (
                  <>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span
                        style={{
                          width: '9px',
                          height: '9px',
                          background: '#10b981',
                          display: 'inline-block',
                        }}
                      />
                      {isArabic ? 'تم التسليم' : 'Delivered'}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span
                        style={{
                          width: '9px',
                          height: '9px',
                          background: '#ef4444',
                          display: 'inline-block',
                        }}
                      />
                      {isArabic ? 'فشل' : 'Failed'}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span
                        style={{
                          width: '9px',
                          height: '9px',
                          background: '#f59e0b',
                          display: 'inline-block',
                        }}
                      />
                      {isArabic ? 'مقيد' : 'Throttled'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Chart 2 & Chart 3 Side-by-Side */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '16px',
              }}
            >
              <div style={cardStyle}>
                <h3 style={{ margin: '0 0 12px', fontSize: '1rem', fontWeight: 700 }}>
                  {isArabic
                    ? `حصة القنوات (${activePeriodLabelObj.ar})`
                    : `Channel Share (${activePeriodLabelObj.en})`}
                </h3>
                <ChannelDistributionDonut
                  channels={activePeriodData.channels}
                  totalSent={activePeriodData.totalSent}
                  isArabic={isArabic}
                />
              </div>

              <div style={cardStyle}>
                <h3 style={{ margin: '0 0 12px', fontSize: '1rem', fontWeight: 700 }}>
                  {isArabic
                    ? 'الأداء الشهري خلال 12 شهراً (مسلّم مقابل فشل)'
                    : '12-Month Delivery vs Failure Trend'}
                </h3>
                <MonthlyTrendChart points={data.monthly12m} isArabic={isArabic} />
              </div>
            </div>

            {/* Full 6-Channel Breakdown Table & Quota Progress */}
            <div style={cardStyle}>
              <h3 style={{ margin: '0 0 14px', fontSize: '1rem', fontWeight: 700 }}>
                {isArabic
                  ? `تفاصيل جميع القنوات والحصص (${activePeriodLabelObj.ar})`
                  : `All 6 Channels Breakdown & Monthly Quotas (${activePeriodLabelObj.en})`}
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '13px',
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        borderBottom: '1px solid var(--theme-elevation-200, #e5e7eb)',
                        textAlign: isArabic ? 'right' : 'left',
                      }}
                    >
                      <th style={{ padding: '10px 8px' }}>{isArabic ? 'القناة' : 'Channel'}</th>
                      <th style={{ padding: '10px 8px' }}>{isArabic ? 'مرسل' : 'Sent'}</th>
                      <th style={{ padding: '10px 8px' }}>{isArabic ? 'مسلّم' : 'Delivered'}</th>
                      <th style={{ padding: '10px 8px' }}>{isArabic ? 'فاشل' : 'Failed'}</th>
                      <th style={{ padding: '10px 8px' }}>{isArabic ? 'مقيّد' : 'Throttled'}</th>
                      <th style={{ padding: '10px 8px' }}>
                        {isArabic ? 'نسبة التسليم' : 'Delivery Rate'}
                      </th>
                      <th style={{ padding: '10px 8px', minWidth: '180px' }}>
                        {isArabic ? 'استهلاك الحصة الشهرية' : 'Monthly Quota'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.channelsSummary.map((summary) => {
                      const periodChannel = activePeriodData.channels[summary.channel]
                      const meta = CHANNEL_META[summary.channel]
                      const barColor =
                        summary.quotaPercent >= 100
                          ? '#ef4444'
                          : summary.quotaPercent >= 80
                            ? '#f59e0b'
                            : meta.color

                      let extraBadge: string | null = null
                      if (
                        summary.channel === 'websocket' &&
                        summary.activeConnections !== undefined
                      ) {
                        extraBadge = isArabic
                          ? `${fmt(summary.activeConnections)} اتصال نشط`
                          : `${fmt(summary.activeConnections)} live conn`
                      } else if (
                        summary.channel === 'push' &&
                        summary.registeredDevices !== undefined
                      ) {
                        extraBadge = isArabic
                          ? `${fmt(summary.registeredDevices)} جهاز`
                          : `${fmt(summary.registeredDevices)} devices`
                      } else if (
                        (summary.channel === 'telegram' || summary.channel === 'whatsapp') &&
                        summary.linkedUsers !== undefined
                      ) {
                        extraBadge = isArabic
                          ? `${fmt(summary.linkedUsers)} مستخدم مرتبط`
                          : `${fmt(summary.linkedUsers)} linked`
                      }

                      return (
                        <tr
                          key={summary.channel}
                          style={{
                            borderBottom: '1px solid var(--theme-elevation-100, #f3f4f6)',
                          }}
                        >
                          <td style={{ padding: '10px 8px', fontWeight: 600 }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <span
                                style={{
                                  width: '10px',
                                  height: '10px',
                                  borderRadius: '999px',
                                  background: meta.color,
                                  display: 'inline-block',
                                }}
                              />
                              <span>{isArabic ? meta.ar : meta.en}</span>
                              {extraBadge && (
                                <span
                                  style={{
                                    padding: '2px 7px',
                                    borderRadius: '999px',
                                    fontSize: '11px',
                                    fontWeight: 500,
                                    background: 'var(--theme-elevation-100, #f3f4f6)',
                                    color: 'var(--theme-elevation-600, #4b5563)',
                                  }}
                                >
                                  {extraBadge}
                                </span>
                              )}
                            </div>
                          </td>
                          <td style={{ padding: '10px 8px', fontWeight: 600 }}>
                            {fmt(periodChannel?.sent)}
                          </td>
                          <td style={{ padding: '10px 8px', color: '#10b981', fontWeight: 600 }}>
                            {fmt(periodChannel?.delivered)}
                          </td>
                          <td
                            style={{
                              padding: '10px 8px',
                              color: (periodChannel?.failed || 0) > 0 ? '#ef4444' : 'inherit',
                              fontWeight: (periodChannel?.failed || 0) > 0 ? 700 : 400,
                            }}
                          >
                            {fmt(periodChannel?.failed)}
                          </td>
                          <td
                            style={{
                              padding: '10px 8px',
                              color: (periodChannel?.throttled || 0) > 0 ? '#f59e0b' : 'inherit',
                            }}
                          >
                            {fmt(periodChannel?.throttled)}
                          </td>
                          <td style={{ padding: '10px 8px' }}>
                            {(periodChannel?.sent || 0) > 0
                              ? `${periodChannel.deliveryRate}%`
                              : '—'}
                          </td>
                          <td style={{ padding: '10px 8px' }}>
                            {summary.quotaLimit > 0 ? (
                              <div>
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    fontSize: '11.5px',
                                    marginBottom: '4px',
                                  }}
                                >
                                  <span>
                                    {fmt(summary.quotaUsed)} / {fmt(summary.quotaLimit)}
                                  </span>
                                  <strong>{summary.quotaPercent}%</strong>
                                </div>
                                <div
                                  style={{
                                    height: '6px',
                                    borderRadius: '999px',
                                    background: 'var(--theme-elevation-150, #e5e7eb)',
                                    overflow: 'hidden',
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${Math.min(100, summary.quotaPercent)}%`,
                                      height: '100%',
                                      background: barColor,
                                    }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <span
                                style={{
                                  fontSize: '12px',
                                  color: 'var(--theme-elevation-500, #6b7280)',
                                }}
                              >
                                {isArabic
                                  ? `${fmt(summary.quotaUsed)} (مزود خارجي)`
                                  : `${fmt(summary.quotaUsed)} (BYO / Unmetered)`}
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </Gutter>
  )
}

export default UsageAnalyticsPageView
