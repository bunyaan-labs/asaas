// ChartSpec schema — shared between client and server
// No 'only-server' import — safe for both environments

import { z } from 'zod'

// ---------------------------------------------------------------------------
// Series
// ---------------------------------------------------------------------------

export const ChartSeries = z.object({
  key: z.string().max(64),
  label: z.string().max(80),
  format: z.enum(['number', 'currency', 'percent']).default('number'),
  currency: z.string().length(3).optional(), // ISO 4217, set by server/domain tool, never guessed
})
export type ChartSeries = z.infer<typeof ChartSeries>

// ---------------------------------------------------------------------------
// X-Axis
// ---------------------------------------------------------------------------

export const ChartXAxis = z.object({
  key: z.string(),
  label: z.string().max(80),
  kind: z.enum(['time', 'category', 'number']),
})
export type ChartXAxis = z.infer<typeof ChartXAxis>

// ---------------------------------------------------------------------------
// Meta
// ---------------------------------------------------------------------------

export const ChartMeta = z.object({
  source: z.enum(['query', 'domain', 'model']), // 'model' ⇒ AI-computed badge
  query: z.unknown().optional(), // stored ChartQuery → enables Refresh
  tool: z.string().optional(),
  generatedAt: z.string(),
  timezone: z.string(),
  scannedDocs: z.number().optional(),
  truncated: z.boolean().default(false), // hit maxScanDocs → UI shows a warning
})
export type ChartMeta = z.infer<typeof ChartMeta>

// ---------------------------------------------------------------------------
// Row
// ---------------------------------------------------------------------------

export const ChartRow = z.record(z.string(), z.union([z.string(), z.number(), z.null()]))
export type ChartRow = z.infer<typeof ChartRow>

// ---------------------------------------------------------------------------
// ChartSpec — main schema
// ---------------------------------------------------------------------------

export const ChartType = z.enum([
  'line',
  'area',
  'bar',
  'stacked-bar',
  'pie',
  'donut',
  'kpi',
  'table',
])
export type ChartType = z.infer<typeof ChartType>

export const ChartSpec = z.object({
  version: z.literal(1),
  type: ChartType,
  title: z.string().max(120),
  x: ChartXAxis,
  series: z.array(ChartSeries).min(1).max(6),
  rows: z.array(ChartRow).max(500),
  meta: ChartMeta,
})
export type ChartSpec = z.infer<typeof ChartSpec>

// ---------------------------------------------------------------------------
// ChartQuery — stored in meta.query for refresh
// ---------------------------------------------------------------------------

export const BucketType = z.enum(['none', 'hour', 'day', 'week', 'month', 'quarter', 'year'])
export type BucketType = z.infer<typeof BucketType>

export const MetricOp = z.enum(['count', 'sum', 'avg', 'min', 'max'])
export type MetricOp = z.infer<typeof MetricOp>

export const ChartQuery = z.object({
  collection: z.string(),
  where: z.record(z.string(), z.unknown()).optional(),
  groupBy: z.object({
    field: z.string(),
    bucket: BucketType.default('none'),
  }),
  metric: z.object({
    op: MetricOp,
    field: z.string().optional(),
  }),
  splitBy: z.string().optional(),
  range: z
    .object({
      from: z.string(), // ISO datetime with offset
      to: z.string(),
    })
    .optional(),
  chartType: ChartType.optional(),
  title: z.string().max(120),
})
export type ChartQuery = z.infer<typeof ChartQuery>
