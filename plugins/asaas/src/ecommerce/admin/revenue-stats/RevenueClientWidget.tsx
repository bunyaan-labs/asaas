'use client'

import React, { useState } from 'react'
import { toSmallestUnit } from '../../../core/utils/currency'
import { formatAmount } from '../../../core/utils/formatPrice'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

type ChartDataPoint = {
  name: string
  completed: number
  pending: number
}

type StatPeriod = { amount: number; sales: number; newSubs: number; stoppedSubs: number }

type RevenueClientWidgetProps = {
  totalCompleted: number
  totalPending: number
  totalRefunded: number
  totalSales: number
  totalActiveSubscriptions: number
  totalBookingsRevenue?: number
  totalBookingsSales?: number
  unconvertedCount?: number
  unconvertedCurrencies?: string[]
  stats: {
    today: StatPeriod
    yesterday: StatPeriod
    thisWeek: StatPeriod
    lastWeek: StatPeriod
    thisMonth: StatPeriod
    lastMonth: StatPeriod
    thisYear: StatPeriod
    lastYear: StatPeriod
  }
  dailyData: ChartDataPoint[]
  weeklyData: ChartDataPoint[]
  monthlyData: ChartDataPoint[]
  dict: Record<string, string>
  locale: string
  defaultCurrency?: string
}

export const RevenueClientWidget: React.FC<RevenueClientWidgetProps> = ({
  totalCompleted,
  totalPending,
  totalRefunded,
  totalSales,
  totalActiveSubscriptions,
  totalBookingsRevenue = 0,
  totalBookingsSales = 0,
  unconvertedCount = 0,
  unconvertedCurrencies = [],
  stats,
  dailyData,
  weeklyData,
  monthlyData,
  dict,
  locale,
  defaultCurrency = 'USD',
}) => {
  const [chartView, setChartView] = useState<'daily' | 'weekly' | 'monthly'>('weekly')

  const activeCurrency = (defaultCurrency || 'USD').trim().toUpperCase()
  const formatCurrency = (val: number) => {
    const num = Number.isFinite(val) ? val : 0
    return formatAmount(toSmallestUnit(num, activeCurrency), activeCurrency, locale)
  }

  let chartData = weeklyData
  if (chartView === 'daily') chartData = dailyData
  if (chartView === 'monthly') chartData = monthlyData

  const breakdownStats = [
    { label: dict.today || 'Today', value: stats.today },
    { label: dict.yesterday || 'Yesterday', value: stats.yesterday },
    { label: dict.thisWeek || 'This Week', value: stats.thisWeek },
    { label: dict.lastWeek || 'Last Week', value: stats.lastWeek },
    { label: dict.thisMonth || 'This Month', value: stats.thisMonth },
    { label: dict.lastMonth || 'Last Month', value: stats.lastMonth },
    { label: dict.thisYear || 'This Year', value: stats.thisYear },
    { label: dict.lastYear || 'Last Year', value: stats.lastYear },
  ]

  return (
    <div className="asaas-dashboard" style={{ padding: '0 0 1rem' }}>
      <div className="asaas-dashboard__section" style={{ marginTop: 0 }}>
        <h2 className="asaas-dashboard__section-title">{dict.revenue || 'Revenue Overview'}</h2>

        {/* Top Summary */}
        <div
          style={{
            display: 'flex',
            gap: '1.5rem',
            padding: '1.5rem',
            background: 'var(--theme-elevation-0, #fff)',
            border: '1px solid var(--theme-border-color, #dde2ee)',
            borderRadius: '12px',
            marginBottom: '1.5rem',
            flexWrap: 'wrap',
          }}
        >
          {/* Main Revenue */}
          <div style={{ flex: '1 1 200px' }}>
            <div style={{ fontSize: '0.875rem', color: 'var(--theme-elevation-500)' }}>
              {dict.totalCompleted || 'Total Completed'}
            </div>
            <div
              style={{
                fontSize: '2.5rem',
                fontWeight: 800,
                color: '#10b981',
                lineHeight: 1,
                margin: '0.5rem 0',
              }}
            >
              {formatCurrency(totalCompleted)}
            </div>
            <div
              style={{
                fontSize: '0.875rem',
                color: 'var(--theme-elevation-500)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem',
              }}
            >
              <div>
                {dict.totalPending || 'Pending'}: {formatCurrency(totalPending)}
              </div>
              <div>
                {dict.totalRefunded || 'Refunded'}: {formatCurrency(totalRefunded)}
              </div>
              {unconvertedCount > 0 && (
                <div style={{ color: '#b45309', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                  {unconvertedCount} foreign transaction(s) ({unconvertedCurrencies.join(', ')})
                  excluded — missing {activeCurrency} rate/price.
                </div>
              )}
            </div>
          </div>

          {/* Secondary Stats */}
          <div
            style={{
              flex: '1 1 200px',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              borderLeft: '1px solid var(--theme-border-color, #dde2ee)',
              paddingLeft: '1.5rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.875rem', color: 'var(--theme-elevation-500)' }}>
                {dict.totalSales || 'Total Sales'}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--theme-text)' }}>
                {totalSales.toLocaleString(locale)}
              </div>
            </div>
            {totalBookingsRevenue > 0 && (
              <div>
                <div style={{ fontSize: '0.875rem', color: 'var(--theme-elevation-500)' }}>
                  📅 {dict.bookings || 'Bookings Revenue'} ({totalBookingsSales}{' '}
                  {dict.bookings || 'bookings'})
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#3b82f6' }}>
                  {formatCurrency(totalBookingsRevenue)}
                </div>
              </div>
            )}
            <div>
              <div style={{ fontSize: '0.875rem', color: 'var(--theme-elevation-500)' }}>
                {dict.totalActiveSubscriptions || 'Total Active Subscriptions'}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--theme-text)' }}>
                {totalActiveSubscriptions.toLocaleString(locale)}
              </div>
            </div>
          </div>
        </div>

        {/* Breakdown Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          {breakdownStats.map((stat, idx) => (
            <div
              key={idx}
              style={{
                padding: '1rem',
                background: 'var(--theme-elevation-0, #fff)',
                border: '1px solid var(--theme-border-color, #dde2ee)',
                borderRadius: '8px',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--theme-elevation-500)',
                  marginBottom: '0.25rem',
                }}
              >
                {stat.label}
              </div>
              <div
                style={{
                  fontSize: '1.125rem',
                  fontWeight: 600,
                  color: 'var(--theme-text)',
                  marginBottom: '0.5rem',
                }}
              >
                {formatCurrency(stat.value.amount)}
              </div>

              <div
                style={{
                  fontSize: '0.75rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 'auto',
                  borderTop: '1px solid var(--theme-border-color, #dde2ee)',
                  paddingTop: '0.5rem',
                }}
              >
                <div style={{ color: 'var(--theme-elevation-500)' }}>
                  {stat.value.sales.toLocaleString(locale)} {dict.sales || 'sales'}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <span style={{ color: '#10b981' }}>
                    +{stat.value.newSubs.toLocaleString(locale)} {dict.newSubs || 'subs'}
                  </span>
                  <span style={{ color: '#ef4444' }}>
                    -{stat.value.stoppedSubs.toLocaleString(locale)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Chart Section */}
        <div
          style={{
            background: 'var(--theme-elevation-0, #fff)',
            border: '1px solid var(--theme-border-color, #dde2ee)',
            borderRadius: '12px',
            padding: '1.5rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.5rem',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <h3
              style={{ fontSize: '1rem', margin: 0, fontWeight: 600, color: 'var(--theme-text)' }}
            >
              {dict.revenue || 'Revenue'} Trend
            </h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {(['daily', 'weekly', 'monthly'] as const).map((view) => (
                <button
                  key={view}
                  onClick={() => setChartView(view)}
                  style={{
                    padding: '0.25rem 0.75rem',
                    fontSize: '0.875rem',
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor:
                      chartView === view
                        ? 'var(--brand-600, #4f46e5)'
                        : 'var(--theme-border-color, #dde2ee)',
                    background: chartView === view ? 'var(--brand-50, #e0e7ff)' : 'transparent',
                    color:
                      chartView === view
                        ? 'var(--brand-700, #4338ca)'
                        : 'var(--theme-elevation-500)',
                    cursor: 'pointer',
                  }}
                >
                  {dict[view] || view.charAt(0).toUpperCase() + view.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div style={{ width: '100%', height: 350 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--theme-border-color, #dde2ee)"
                />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'var(--theme-elevation-500)' }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'var(--theme-elevation-500)' }}
                  tickFormatter={(value) => formatCurrency(Number(value) || 0)}
                  dx={-10}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid var(--theme-border-color, #dde2ee)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                  }}
                  formatter={(value) => formatCurrency(Number(value) || 0)}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                <Line
                  type="monotone"
                  name={dict.completed || 'Completed'}
                  dataKey="completed"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 4, strokeWidth: 2 }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  name={dict.pending || 'Pending'}
                  dataKey="pending"
                  stroke="#9ca3af"
                  strokeWidth={3}
                  dot={{ r: 4, strokeWidth: 2 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
