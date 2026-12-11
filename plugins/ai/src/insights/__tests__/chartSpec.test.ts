import { describe, it, expect } from 'vitest'
import {
  ChartSpec,
  ChartSeries,
  ChartXAxis,
  ChartMeta,
  ChartRow,
  ChartType,
  ChartQuery,
  BucketType,
  MetricOp,
} from '../chartSpec'

describe('ChartSpec schema', () => {
  describe('ChartSeries', () => {
    it('validates a minimal series', () => {
      const result = ChartSeries.safeParse({
        key: 'revenue',
        label: 'Revenue',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.format).toBe('number') // default
      }
    })

    it('validates a currency series', () => {
      const result = ChartSeries.safeParse({
        key: 'revenue',
        label: 'Revenue',
        format: 'currency',
        currency: 'USD',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.currency).toBe('USD')
      }
    })

    it('rejects key longer than 64 chars', () => {
      const result = ChartSeries.safeParse({
        key: 'a'.repeat(65),
        label: 'Test',
      })
      expect(result.success).toBe(false)
    })

    it('rejects label longer than 80 chars', () => {
      const result = ChartSeries.safeParse({
        key: 'test',
        label: 'a'.repeat(81),
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid currency code length', () => {
      const result = ChartSeries.safeParse({
        key: 'test',
        label: 'Test',
        format: 'currency',
        currency: 'US', // should be 3 chars
      })
      expect(result.success).toBe(false)
    })
  })

  describe('ChartXAxis', () => {
    it('validates time axis', () => {
      const result = ChartXAxis.safeParse({
        key: '_x',
        label: 'Date',
        kind: 'time',
      })
      expect(result.success).toBe(true)
    })

    it('validates category axis', () => {
      const result = ChartXAxis.safeParse({
        key: '_x',
        label: 'Category',
        kind: 'category',
      })
      expect(result.success).toBe(true)
    })

    it('validates number axis', () => {
      const result = ChartXAxis.safeParse({
        key: '_x',
        label: 'Value',
        kind: 'number',
      })
      expect(result.success).toBe(true)
    })

    it('rejects invalid kind', () => {
      const result = ChartXAxis.safeParse({
        key: '_x',
        label: 'Test',
        kind: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('ChartMeta', () => {
    it('validates query source', () => {
      const result = ChartMeta.safeParse({
        source: 'query',
        generatedAt: '2024-01-01T00:00:00Z',
        timezone: 'UTC',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.truncated).toBe(false) // default
      }
    })

    it('validates model source with truncated flag', () => {
      const result = ChartMeta.safeParse({
        source: 'model',
        generatedAt: '2024-01-01T00:00:00Z',
        timezone: 'America/New_York',
        truncated: true,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.truncated).toBe(true)
      }
    })

    it('validates domain source with tool and scannedDocs', () => {
      const result = ChartMeta.safeParse({
        source: 'domain',
        tool: 'analytics_salesSummary',
        generatedAt: '2024-01-01T00:00:00Z',
        timezone: 'UTC',
        scannedDocs: 5000,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('ChartRow', () => {
    it('validates row with string values', () => {
      const result = ChartRow.safeParse({
        _x: '2024-01',
        revenue: 1000,
        orders: 50,
      })
      expect(result.success).toBe(true)
    })

    it('validates row with null values', () => {
      const result = ChartRow.safeParse({
        _x: 'Category A',
        value: null,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('ChartType', () => {
    const chartTypes = [
      'line',
      'area',
      'bar',
      'stacked-bar',
      'pie',
      'donut',
      'kpi',
      'table',
    ] as const

    it.each(chartTypes)('validates %s type', (type: (typeof chartTypes)[number]) => {
      const result = ChartType.safeParse(type)
      expect(result.success).toBe(true)
    })

    it('rejects invalid type', () => {
      const result = ChartType.safeParse('scatter')
      expect(result.success).toBe(false)
    })
  })

  describe('ChartSpec (full)', () => {
    it('validates a complete chart spec', () => {
      const result = ChartSpec.safeParse({
        version: 1,
        type: 'line',
        title: 'Revenue Over Time',
        x: { key: '_x', label: 'Date', kind: 'time' },
        series: [{ key: 'revenue', label: 'Revenue', format: 'currency', currency: 'USD' }],
        rows: [
          { _x: '2024-01', revenue: 1000 },
          { _x: '2024-02', revenue: 1500 },
        ],
        meta: {
          source: 'query',
          generatedAt: '2024-03-01T00:00:00Z',
          timezone: 'UTC',
        },
      })
      expect(result.success).toBe(true)
    })

    it('validates a pie chart with categories', () => {
      const result = ChartSpec.safeParse({
        version: 1,
        type: 'pie',
        title: 'Sales by Category',
        x: { key: '_x', label: 'Category', kind: 'category' },
        series: [{ key: '_value', label: 'Sales' }],
        rows: [
          { _x: 'Electronics', _value: 5000 },
          { _x: 'Clothing', _value: 3000 },
          { _x: 'Food', _value: 2000 },
        ],
        meta: {
          source: 'query',
          generatedAt: '2024-03-01T00:00:00Z',
          timezone: 'UTC',
        },
      })
      expect(result.success).toBe(true)
    })

    it('rejects version other than 1', () => {
      const result = ChartSpec.safeParse({
        version: 2,
        type: 'line',
        title: 'Test',
        x: { key: '_x', label: 'X', kind: 'time' },
        series: [{ key: 'y', label: 'Y' }],
        rows: [],
        meta: {
          source: 'query',
          generatedAt: '2024-01-01T00:00:00Z',
          timezone: 'UTC',
        },
      })
      expect(result.success).toBe(false)
    })

    it('rejects title longer than 120 chars', () => {
      const result = ChartSpec.safeParse({
        version: 1,
        type: 'line',
        title: 'a'.repeat(121),
        x: { key: '_x', label: 'X', kind: 'time' },
        series: [{ key: 'y', label: 'Y' }],
        rows: [],
        meta: {
          source: 'query',
          generatedAt: '2024-01-01T00:00:00Z',
          timezone: 'UTC',
        },
      })
      expect(result.success).toBe(false)
    })

    it('rejects empty series array', () => {
      const result = ChartSpec.safeParse({
        version: 1,
        type: 'line',
        title: 'Test',
        x: { key: '_x', label: 'X', kind: 'time' },
        series: [],
        rows: [],
        meta: {
          source: 'query',
          generatedAt: '2024-01-01T00:00:00Z',
          timezone: 'UTC',
        },
      })
      expect(result.success).toBe(false)
    })

    it('rejects more than 6 series', () => {
      const result = ChartSpec.safeParse({
        version: 1,
        type: 'line',
        title: 'Test',
        x: { key: '_x', label: 'X', kind: 'time' },
        series: Array.from({ length: 7 }, (_, i) => ({ key: `s${i}`, label: `Series ${i}` })),
        rows: [],
        meta: {
          source: 'query',
          generatedAt: '2024-01-01T00:00:00Z',
          timezone: 'UTC',
        },
      })
      expect(result.success).toBe(false)
    })

    it('rejects more than 500 rows', () => {
      const result = ChartSpec.safeParse({
        version: 1,
        type: 'line',
        title: 'Test',
        x: { key: '_x', label: 'X', kind: 'time' },
        series: [{ key: 'y', label: 'Y' }],
        rows: Array.from({ length: 501 }, (_, i) => ({ _x: i, y: i })),
        meta: {
          source: 'query',
          generatedAt: '2024-01-01T00:00:00Z',
          timezone: 'UTC',
        },
      })
      expect(result.success).toBe(false)
    })
  })

  describe('BucketType', () => {
    const bucketTypes = ['none', 'hour', 'day', 'week', 'month', 'quarter', 'year'] as const

    it.each(bucketTypes)('validates %s bucket', (bucket: (typeof bucketTypes)[number]) => {
      const result = BucketType.safeParse(bucket)
      expect(result.success).toBe(true)
    })
  })

  describe('MetricOp', () => {
    const ops = ['count', 'sum', 'avg', 'min', 'max'] as const

    it.each(ops)('validates %s operation', (op: (typeof ops)[number]) => {
      const result = MetricOp.safeParse(op)
      expect(result.success).toBe(true)
    })
  })

  describe('ChartQuery', () => {
    it('validates a minimal query', () => {
      const result = ChartQuery.safeParse({
        collection: 'orders',
        groupBy: { field: 'createdAt', bucket: 'day' },
        metric: { op: 'count' },
        title: 'Orders per Day',
      })
      expect(result.success).toBe(true)
    })

    it('validates a full query with all options', () => {
      const result = ChartQuery.safeParse({
        collection: 'orders',
        where: { status: { equals: 'completed' } },
        groupBy: { field: 'createdAt', bucket: 'month' },
        metric: { op: 'sum', field: 'total' },
        splitBy: 'category',
        range: {
          from: '2024-01-01T00:00:00Z',
          to: '2024-12-31T23:59:59Z',
        },
        chartType: 'stacked-bar',
        title: 'Revenue by Category Over Time',
      })
      expect(result.success).toBe(true)
    })
  })
})
