'use client'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type PieLabelRenderProps,
  type TooltipContentProps,
} from 'recharts'
import type { ChartSpec } from '../../../insights/chartSpec'
import { formatAIDate } from '../../../utils/dateDisplay'

export interface RechartsWrapperProps {
  spec: ChartSpec
  locale: string
  dateLocale?: string
  dateFormat?: string
  isRTL: boolean
  formatters: Record<string, Intl.NumberFormat>
}

// Colors that work well in both light and dark modes
// Using Payload theme-compatible colors
const CHART_COLORS = [
  'var(--theme-success-500, #16a34a)',
  'var(--theme-info-500, #3b82f6)',
  'var(--theme-warning-500, #f59e0b)',
  'var(--theme-error-500, #ef4444)',
  '#8b5cf6', // Purple
  '#06b6d4', // Cyan
]

export function RechartsWrapper({
  spec,
  locale,
  dateLocale,
  dateFormat,
  isRTL,
  formatters,
}: RechartsWrapperProps) {
  const { type, x, series, rows } = spec
  const activeDateLocale = dateLocale ?? locale

  // Format x-axis values
  const formatXTick = (value: string | number) => {
    if (x.kind === 'time' && typeof value === 'string') {
      try {
        const date = new Date(value)
        // Choose format based on data granularity
        if (value.includes('T')) {
          return formatAIDate(date, {
            dateLocale: activeDateLocale,
            dateFormat: dateFormat ?? 'auto',
            fallbackLocale: locale,
            mode: 'datetime',
          })
        }
        if (value.match(/^\d{4}-\d{2}$/)) {
          return new Intl.DateTimeFormat(activeDateLocale, {
            month: 'short',
            year: '2-digit',
          }).format(date)
        }
        if (value.match(/^\d{4}$/)) {
          return value
        }
        return formatAIDate(date, {
          dateLocale: activeDateLocale,
          dateFormat: dateFormat ?? 'auto',
          fallbackLocale: locale,
          mode: 'date',
        })
      } catch {
        return value
      }
    }
    return String(value)
  }

  // Format Y-axis / tooltip values
  const formatValue = (key: string, value: number) => {
    const formatter = formatters[key]
    return formatter ? formatter.format(value) : value.toLocaleString(locale)
  }

  // Custom tooltip
  const CustomTooltip = ({ active, payload, label }: TooltipContentProps) => {
    if (!active || !payload?.length) return null

    return (
      <div
        style={{
          background: 'var(--theme-bg, #fff)',
          border: '1px solid var(--theme-elevation-200, #e5e7eb)',
          borderRadius: '6px',
          padding: '8px 12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          fontSize: '12px',
        }}
      >
        <div
          style={{
            fontWeight: 600,
            marginBottom: '4px',
            color: 'var(--theme-text, #111)',
          }}
        >
          {formatXTick(label ?? '')}
        </div>
        {payload.map((entry, idx) => {
          const dataKey = String(entry.dataKey ?? idx)
          const numericVal = typeof entry.value === 'number' ? entry.value : Number(entry.value ?? 0)
          return (
            <div
              key={dataKey}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: 'var(--theme-elevation-700, #374151)',
              }}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: entry.color,
                }}
              />
              <span>{entry.name}:</span>
              <span style={{ fontWeight: 500 }}>{formatValue(dataKey, numericVal)}</span>
            </div>
          )
        })}
      </div>
    )
  }

  // KPI (single value)
  if (type === 'kpi') {
    const value = rows[0]?.[series[0]?.key]
    const displayValue =
      typeof value === 'number' ? formatValue(series[0]?.key, value) : (value ?? '—')

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
        }}
      >
        <div
          style={{
            fontSize: '36px',
            fontWeight: 700,
            color: 'var(--theme-text, #111)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {displayValue}
        </div>
        <div
          style={{
            fontSize: '14px',
            color: 'var(--theme-elevation-500, #6b7280)',
            marginTop: '4px',
          }}
        >
          {series[0]?.label}
        </div>
      </div>
    )
  }

  // Table (use ChartDataTable instead, but provide basic fallback)
  if (type === 'table') {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: 'var(--theme-elevation-400, #9ca3af)',
        }}
      >
        Toggle "Show data" below to view the table.
      </div>
    )
  }

  // Pie / Donut
  if (type === 'pie' || type === 'donut') {
    const pieData = rows.map((row) => ({
      name: row[x.key] ?? '',
      value: typeof row[series[0]?.key] === 'number' ? row[series[0].key] : 0,
    }))

    return (
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={pieData}
            cx="50%"
            cy="50%"
            innerRadius={type === 'donut' ? '50%' : 0}
            outerRadius="80%"
            dataKey="value"
            nameKey="name"
            label={({ name, percent }: PieLabelRenderProps) =>
              `${name ?? ''} (${((percent ?? 0) * 100).toFixed(0)}%)`
            }
            labelLine={false}
          >
            {pieData.map((_, index) => (
              <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }: TooltipContentProps) => {
              if (!active || !payload?.length) return null
              const entry = payload[0]
              const numericVal =
                typeof entry.value === 'number' ? entry.value : Number(entry.value ?? 0)
              return (
                <div
                  style={{
                    background: 'var(--theme-bg, #fff)',
                    border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                    borderRadius: '6px',
                    padding: '8px 12px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                    fontSize: '12px',
                  }}
                >
                  <div style={{ fontWeight: 600 }}>{entry.name}</div>
                  <div>{formatValue(series[0]?.key ?? '', numericVal)}</div>
                </div>
              )
            }}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    )
  }

  // Line/Area/Bar charts
  const ChartComponent = type === 'area' ? AreaChart : type === 'line' ? LineChart : BarChart

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ChartComponent
        data={rows}
        layout="horizontal"
        margin={{ top: 5, right: isRTL ? 5 : 20, left: isRTL ? 20 : 5, bottom: 5 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-elevation-200, #e5e7eb)" />
        <XAxis
          dataKey={x.key}
          tickFormatter={formatXTick}
          tick={{ fill: 'var(--theme-elevation-500, #6b7280)', fontSize: 11 }}
          axisLine={{ stroke: 'var(--theme-elevation-200, #e5e7eb)' }}
          tickLine={{ stroke: 'var(--theme-elevation-200, #e5e7eb)' }}
          reversed={isRTL}
        />
        <YAxis
          orientation={isRTL ? 'right' : 'left'}
          tickFormatter={(value: number) => {
            // Use first series formatter for Y-axis
            const firstKey = series[0]?.key
            if (firstKey && formatters[firstKey]) {
              return formatters[firstKey].format(value)
            }
            return value.toLocaleString(locale)
          }}
          tick={{ fill: 'var(--theme-elevation-500, #6b7280)', fontSize: 11 }}
          axisLine={{ stroke: 'var(--theme-elevation-200, #e5e7eb)' }}
          tickLine={{ stroke: 'var(--theme-elevation-200, #e5e7eb)' }}
        />
        <Tooltip content={CustomTooltip} />
        <Legend />
        {series.map((s, idx) => {
          const color = CHART_COLORS[idx % CHART_COLORS.length]
          const commonProps = {
            dataKey: s.key,
            name: s.label,
            fill: color,
            stroke: color,
          }

          if (type === 'area') {
            return (
              <Area
                key={s.key}
                {...commonProps}
                type="monotone"
                fillOpacity={0.3}
                stackId={spec.type === 'stacked-bar' ? '1' : undefined}
              />
            )
          }
          if (type === 'line') {
            return <Line key={s.key} {...commonProps} type="monotone" dot={false} strokeWidth={2} />
          }
          // Bar
          return (
            <Bar
              key={s.key}
              {...commonProps}
              stackId={spec.type === 'stacked-bar' ? '1' : undefined}
            />
          )
        })}
      </ChartComponent>
    </ResponsiveContainer>
  )
}
