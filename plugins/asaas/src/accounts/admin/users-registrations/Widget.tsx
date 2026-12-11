'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Users,
  TrendingUp,
  TrendingDown,
  Clock,
} from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'

import type { RegistrationsResponse } from './types'
import { i18n } from '@/essentials/i18n'
import { useTranslation } from '@payloadcms/ui'

type StatCardProps = {
  icon: React.ElementType
  label: string
  value: string
  change: number
  data: { v: number }[]
  color: string
}

const StatCard = ({ icon: Icon, label, value, change, data, color }: StatCardProps) => {
  const positive = change >= 0
  const changeText = Number.isFinite(change) ? Math.abs(change).toFixed(2) : '0.00'

  return (
    <div
      style={{
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: 12,
        overflow: 'hidden',
        background: 'var(--theme-elevation-0)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: 140,
      }}
    >
      <div style={{ padding: 20, paddingBottom: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            marginBottom: 16,
            gap: 12,
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              backgroundColor: `${color}15`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: '0 0 auto',
            }}
          >
            <Icon size={18} color={color} />
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              borderRadius: 999,
              padding: '3px 10px',
              fontSize: 12,
              fontWeight: 600,
              color: '#fff',
              background: positive ? '#2563eb' : '#ef4444',
              lineHeight: '16px',
              whiteSpace: 'nowrap',
              flex: '0 0 auto',
            }}
          >
            {positive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {changeText}%
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 6 }}>{label}</div>
          <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.01em' }}>{value}</div>
        </div>
      </div>

      <div style={{ height: 48, width: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
            <Area
              type="monotone"
              dataKey="v"
              baseValue="dataMin"
              stroke={color}
              strokeWidth={2.5}
              fill={color}
              fillOpacity={0.15}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export const UsersRegisteredWidget: React.FC = () => {
  const [data, setData] = useState<RegistrationsResponse | undefined>()
  const [error, setError] = useState<string | undefined>()
  const [loading, setLoading] = useState(true)

  const { i18n: payloadI18n } = useTranslation()
  const locale = payloadI18n?.language === 'ar' ? 'ar' : 'en'
  const dir = locale === 'ar' ? 'rtl' : 'ltr'
  const dict = (i18n as any)[locale] ?? (i18n as any).en
  const labels = (dict?.usersRegistrations ?? (i18n as any).en.usersRegistrations) as {
    title: string
    loading: string
    failed: string
    newUsersToday: string
    last24Hours: string
    thisWeek: string
    thisMonth: string
    disabled: string
  }

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      try {
        setLoading(true)
        setError(undefined)

        const res = await fetch('/api/analytics/users-registrations', {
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

        const json = (await res.json()) as RegistrationsResponse
        if (!cancelled) setData(json)
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Failed to load analytics'
        if (!cancelled) setError(message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [])

  const sparkLast7 = useMemo(() => {
    const series = data?.chartData?.slice(-7) ?? []
    return series.map((d) => ({ v: d.users }))
  }, [data])

  const sparkTodayHourly = useMemo(() => {
    return (data?.sparkTodayHourly ?? Array.from({ length: 24 }, () => 0)).map((v) => ({ v }))
  }, [data])

  const sparkLast24Hourly = useMemo(() => {
    return (data?.sparkLast24Hourly ?? Array.from({ length: 24 }, () => 0)).map((v) => ({ v }))
  }, [data])

  const sparkLast30 = useMemo(() => {
    const series = data?.chartData?.slice(-30) ?? []
    return series.map((d) => ({ v: d.users }))
  }, [data])

  const calcChangePct = useCallback((current: number, previous: number): number => {
    if (!Number.isFinite(current) || !Number.isFinite(previous)) return 0
    if (previous <= 0) {
      if (current <= 0) return 0
      return 100
    }
    return ((current - previous) / previous) * 100
  }, [])

  const change24h = useMemo(() => {
    return data ? calcChangePct(data.last24Hours, data.prev24Hours) : 0
  }, [data, calcChangePct])

  const changeWeek = useMemo(() => {
    return data ? calcChangePct(data.lastWeek, data.prevWeek) : 0
  }, [data, calcChangePct])

  const changeMonth = useMemo(() => {
    return data ? calcChangePct(data.lastMonth, data.prevMonth) : 0
  }, [data, calcChangePct])

  const changeToday = useMemo(() => {
    if (!data) return 0
    const todayPrev = data.prev24Hours - data.today
    return calcChangePct(data.today, Math.max(0, todayPrev))
  }, [data, calcChangePct])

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

  return (
    <div className="users-registrations">
      <div className="users-registrations__title">{labels.title}</div>
      <div className="users-registrations__grid">
        <StatCard
          icon={Users}
          label={labels.newUsersToday}
          value={typeof data?.today === 'number' ? data.today.toLocaleString(locale) : '0'}
          change={changeToday}
          data={sparkTodayHourly}
          color="hsl(220 90% 50%)"
        />
        <StatCard
          icon={Clock}
          label={labels.last24Hours}
          value={
            typeof data?.last24Hours === 'number' ? data.last24Hours.toLocaleString(locale) : '0'
          }
          change={change24h}
          data={sparkLast24Hourly}
          color="hsl(145 70% 45%)"
        />
        <StatCard
          icon={TrendingUp}
          label={labels.thisWeek}
          value={typeof data?.lastWeek === 'number' ? data.lastWeek.toLocaleString(locale) : '0'}
          change={changeWeek}
          data={sparkLast7}
          color="hsl(280 80% 55%)"
        />
        <StatCard
          icon={TrendingDown}
          label={labels.thisMonth}
          value={typeof data?.lastMonth === 'number' ? data.lastMonth.toLocaleString(locale) : '0'}
          change={changeMonth}
          data={sparkLast30}
          color="hsl(35 90% 50%)"
        />
      </div>
    </div>
  )
}
