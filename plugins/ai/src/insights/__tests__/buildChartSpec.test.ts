import { describe, it, expect, vi, beforeEach } from 'vitest'
import { buildChartSpec, buildInlineChartSpec } from '../buildChartSpec'
import type { ChartQuery } from '../chartSpec'
import type { AggregateResult } from '../aggregateDocuments'

describe('buildChartSpec', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-03-15T10:00:00Z'))
  })

  const baseQuery: ChartQuery = {
    collection: 'orders',
    groupBy: { field: 'createdAt', bucket: 'day' },
    metric: { op: 'count' },
    title: 'Orders per Day',
  }

  const baseResult: AggregateResult = {
    rows: [
      { _x: '2024-03-01', _value: 10 },
      { _x: '2024-03-02', _value: 15 },
      { _x: '2024-03-03', _value: 8 },
    ],
    xKey: '_x',
    xKind: 'time',
    xLabel: 'createdAt',
    series: [{ key: '_value', label: 'Count', format: 'number' }],
    scannedDocs: 33,
    truncated: false,
  }

  const baseOpts = {
    timezone: 'UTC',
    locale: 'en' as const,
  }

  it('builds a valid chart spec from query and result', () => {
    const spec = buildChartSpec(baseQuery, baseResult, baseOpts)

    expect(spec.version).toBe(1)
    expect(spec.title).toBe('Orders per Day')
    expect(spec.x.key).toBe('_x')
    expect(spec.x.kind).toBe('time')
    expect(spec.series).toHaveLength(1)
    expect(spec.rows).toHaveLength(3)
    expect(spec.meta.source).toBe('query')
    expect(spec.meta.query).toEqual(baseQuery)
    expect(spec.meta.timezone).toBe('UTC')
    expect(spec.meta.scannedDocs).toBe(33)
    expect(spec.meta.truncated).toBe(false)
  })

  it('infers line chart for time-based single series', () => {
    const spec = buildChartSpec(baseQuery, baseResult, baseOpts)
    expect(spec.type).toBe('line')
  })

  it('infers area chart for time-based multiple series', () => {
    const result: AggregateResult = {
      ...baseResult,
      series: [
        { key: 'completed', label: 'Completed', format: 'number' },
        { key: 'pending', label: 'Pending', format: 'number' },
      ],
      rows: [
        { _x: '2024-03-01', completed: 8, pending: 2 },
        { _x: '2024-03-02', completed: 12, pending: 3 },
      ],
    }
    const spec = buildChartSpec(baseQuery, result, baseOpts)
    expect(spec.type).toBe('area')
  })

  it('infers bar chart for category-based single series', () => {
    const query: ChartQuery = {
      ...baseQuery,
      groupBy: { field: 'status', bucket: 'none' },
    }
    const result: AggregateResult = {
      ...baseResult,
      xKind: 'category',
      rows: [
        { _x: 'Completed', _value: 100 },
        { _x: 'Pending', _value: 50 },
        { _x: 'Cancelled', _value: 10 },
        { _x: 'Processing', _value: 25 },
        { _x: 'Shipped', _value: 40 },
        { _x: 'Delivered', _value: 80 },
      ],
    }
    const spec = buildChartSpec(query, result, baseOpts)
    expect(spec.type).toBe('bar')
  })

  it('infers pie chart for category with few items', () => {
    const query: ChartQuery = {
      ...baseQuery,
      groupBy: { field: 'status', bucket: 'none' },
    }
    const result: AggregateResult = {
      ...baseResult,
      xKind: 'category',
      rows: [
        { _x: 'Completed', _value: 100 },
        { _x: 'Pending', _value: 50 },
        { _x: 'Cancelled', _value: 10 },
      ],
    }
    const spec = buildChartSpec(query, result, baseOpts)
    expect(spec.type).toBe('pie')
  })

  it('infers stacked-bar for category with multiple series', () => {
    const query: ChartQuery = {
      ...baseQuery,
      groupBy: { field: 'category', bucket: 'none' },
      splitBy: 'status',
    }
    const result: AggregateResult = {
      ...baseResult,
      xKind: 'category',
      series: [
        { key: 'completed', label: 'Completed', format: 'number' },
        { key: 'pending', label: 'Pending', format: 'number' },
      ],
      rows: [
        { _x: 'Electronics', completed: 80, pending: 20 },
        { _x: 'Clothing', completed: 60, pending: 15 },
      ],
    }
    const spec = buildChartSpec(query, result, baseOpts)
    expect(spec.type).toBe('stacked-bar')
  })

  it('infers KPI for single row single series', () => {
    const result: AggregateResult = {
      ...baseResult,
      rows: [{ _x: 'Total', _value: 1000 }],
    }
    const spec = buildChartSpec(baseQuery, result, baseOpts)
    expect(spec.type).toBe('kpi')
  })

  it('respects explicit chartType from query', () => {
    const query: ChartQuery = {
      ...baseQuery,
      chartType: 'bar',
    }
    const spec = buildChartSpec(query, baseResult, baseOpts)
    expect(spec.type).toBe('bar')
  })

  it('includes source option in meta', () => {
    const spec = buildChartSpec(baseQuery, baseResult, {
      ...baseOpts,
      source: 'domain',
      tool: 'analytics_salesSummary',
    })
    expect(spec.meta.source).toBe('domain')
    expect(spec.meta.tool).toBe('analytics_salesSummary')
  })

  it('handles truncated result', () => {
    const result: AggregateResult = {
      ...baseResult,
      scannedDocs: 10000,
      truncated: true,
    }
    const spec = buildChartSpec(baseQuery, result, baseOpts)
    expect(spec.meta.truncated).toBe(true)
    expect(spec.meta.scannedDocs).toBe(10000)
  })

  it('preserves currency format in series', () => {
    const result: AggregateResult = {
      ...baseResult,
      series: [{ key: '_value', label: 'Revenue', format: 'currency', currency: 'USD' }],
    }
    const spec = buildChartSpec(baseQuery, result, baseOpts)
    expect(spec.series[0].format).toBe('currency')
    expect(spec.series[0].currency).toBe('USD')
  })
})

describe('buildInlineChartSpec', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-03-15T10:00:00Z'))
  })

  it('builds a valid inline chart spec', () => {
    const spec = buildInlineChartSpec(
      {
        type: 'bar',
        title: 'AI Computed Values',
        xKey: 'category',
        xLabel: 'Category',
        xKind: 'category',
        series: [{ key: 'value', label: 'Value' }],
        rows: [
          { category: 'A', value: 100 },
          { category: 'B', value: 200 },
        ],
      },
      { timezone: 'UTC', locale: 'en' },
    )

    expect(spec.version).toBe(1)
    expect(spec.type).toBe('bar')
    expect(spec.title).toBe('AI Computed Values')
    expect(spec.meta.source).toBe('model')
    expect(spec.meta.truncated).toBe(false)
    expect(spec.rows).toHaveLength(2)
  })

  it('sets source to model for inline charts', () => {
    const spec = buildInlineChartSpec(
      {
        type: 'line',
        title: 'Projection',
        xKey: 'month',
        xLabel: 'Month',
        xKind: 'time',
        series: [{ key: 'projected', label: 'Projected Revenue', format: 'currency', currency: 'EUR' }],
        rows: [{ month: '2024-04', projected: 5000 }],
      },
      { timezone: 'Europe/London', locale: 'en' },
    )

    expect(spec.meta.source).toBe('model')
    expect(spec.meta.timezone).toBe('Europe/London')
    expect(spec.series[0].format).toBe('currency')
    expect(spec.series[0].currency).toBe('EUR')
  })

  it('defaults series format to number', () => {
    const spec = buildInlineChartSpec(
      {
        type: 'pie',
        title: 'Distribution',
        xKey: 'name',
        xLabel: 'Name',
        xKind: 'category',
        series: [{ key: 'count', label: 'Count' }],
        rows: [{ name: 'A', count: 50 }],
      },
      { timezone: 'UTC', locale: 'en' },
    )

    expect(spec.series[0].format).toBe('number')
  })
})
