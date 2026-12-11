// Insights module barrel export

// Schema - client/server safe
export {
  ChartSpec,
  ChartSeries,
  ChartXAxis,
  ChartMeta,
  ChartRow,
  ChartType,
  ChartQuery,
  BucketType,
  MetricOp,
} from './chartSpec'
export type {
  ChartSpec as ChartSpecType,
  ChartSeries as ChartSeriesType,
  ChartXAxis as ChartXAxisType,
  ChartMeta as ChartMetaType,
  ChartRow as ChartRowType,
  ChartType as ChartTypeValue,
  ChartQuery as ChartQueryType,
  BucketType as BucketTypeValue,
  MetricOp as MetricOpValue,
} from './chartSpec'

// Server-only exports - these should only be imported in server contexts
// aggregateDocuments and buildChartSpec are intentionally not exported here
// to avoid 'only-server' issues. Import them directly from their files.

// Actions
export { refreshChartAction } from './refreshChartAction'
export type { RefreshChartResult } from './refreshChartAction'
