// ChartSpec builder — converts aggregation results to validated ChartSpec
// No 'only-server' import needed — works in both environments

import type { ChartSpec, ChartQuery, ChartType } from './chartSpec'
import type { AggregateResult } from './aggregateDocuments'
import { ChartSpec as ChartSpecSchema } from './chartSpec'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BuildChartSpecOptions {
  timezone: string
  locale: 'en' | 'ar'
  source?: 'query' | 'domain' | 'model'
  tool?: string
}

// ---------------------------------------------------------------------------
// Chart type inference
// ---------------------------------------------------------------------------

function inferChartType(
  xKind: 'time' | 'category' | 'number',
  seriesCount: number,
  rowCount: number,
  requestedType?: ChartType,
): ChartType {
  if (requestedType) return requestedType

  // Single KPI value
  if (rowCount === 1 && seriesCount === 1) {
    return 'kpi'
  }

  // Time-based data
  if (xKind === 'time') {
    return seriesCount > 1 ? 'area' : 'line'
  }

  // Category data
  if (xKind === 'category') {
    if (rowCount <= 5 && seriesCount === 1) {
      return 'pie'
    }
    return seriesCount > 1 ? 'stacked-bar' : 'bar'
  }

  // Number-based x-axis (scatter-like)
  return 'line'
}

// ---------------------------------------------------------------------------
// Main builder function
// ---------------------------------------------------------------------------

export function buildChartSpec(
  query: ChartQuery,
  result: AggregateResult,
  opts: BuildChartSpecOptions,
): ChartSpec {
  const chartType = inferChartType(
    result.xKind,
    result.series.length,
    result.rows.length,
    query.chartType,
  )

  const spec: ChartSpec = {
    version: 1,
    type: chartType,
    title: query.title,
    x: {
      key: result.xKey,
      label: result.xLabel,
      kind: result.xKind,
    },
    series: result.series.map((s) => ({
      key: s.key,
      label: s.label,
      format: s.format,
      currency: s.currency,
    })),
    rows: result.rows,
    meta: {
      source: opts.source ?? 'query',
      query,
      tool: opts.tool,
      generatedAt: new Date().toISOString(),
      timezone: opts.timezone,
      scannedDocs: result.scannedDocs,
      truncated: result.truncated,
    },
  }

  // Validate and return
  return ChartSpecSchema.parse(spec)
}

// ---------------------------------------------------------------------------
// Builder for model-generated data (inline charts)
// ---------------------------------------------------------------------------

export interface InlineChartInput {
  type: ChartType
  title: string
  xKey: string
  xLabel: string
  xKind: 'time' | 'category' | 'number'
  series: Array<{
    key: string
    label: string
    format?: 'number' | 'currency' | 'percent'
    currency?: string
  }>
  rows: Array<Record<string, string | number | null>>
}

export function buildInlineChartSpec(
  input: InlineChartInput,
  opts: BuildChartSpecOptions,
): ChartSpec {
  const spec: ChartSpec = {
    version: 1,
    type: input.type,
    title: input.title,
    x: {
      key: input.xKey,
      label: input.xLabel,
      kind: input.xKind,
    },
    series: input.series.map((s) => ({
      key: s.key,
      label: s.label,
      format: s.format ?? 'number',
      currency: s.currency,
    })),
    rows: input.rows,
    meta: {
      source: 'model',
      generatedAt: new Date().toISOString(),
      timezone: opts.timezone,
      truncated: false,
    },
  }

  // Validate and return
  return ChartSpecSchema.parse(spec)
}
