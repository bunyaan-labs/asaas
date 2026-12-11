import { z } from 'zod'
import { defineAITool } from '../defineTool'
import { ChartType, ChartRow } from '../../../insights/chartSpec'

export const renderChart = defineAITool({
  name: 'core_renderChart',
  kind: 'read',
  description:
    'Render a chart from model-provided data. Use ONLY when you need to display computed values ' +
    'that cannot be derived from core_chartQuery (e.g., calculations, comparisons, projections). ' +
    'Charts rendered this way show an "AI-computed" badge because the data is not from the database. ' +
    'Prefer core_chartQuery for actual document data.',
  input: z.object({
    type: ChartType.describe('Chart type'),
    title: z.string().max(120).describe('Chart title'),
    xKey: z.string().describe('Key in rows that contains x-axis values'),
    xLabel: z.string().max(80).describe('X-axis label'),
    xKind: z.enum(['time', 'category', 'number']).describe('Type of x-axis values'),
    series: z
      .array(
        z.object({
          key: z.string().max(64).describe('Key in rows for this series'),
          label: z.string().max(80).describe('Series label'),
          format: z.enum(['number', 'currency', 'percent']).optional().default('number'),
          currency: z.string().length(3).optional().describe('ISO 4217 currency code'),
        }),
      )
      .min(1)
      .max(6)
      .describe('Data series to display'),
    rows: z
      .array(ChartRow)
      .max(500)
      .describe('Data rows - each row is an object with keys matching xKey and series keys'),
  }),
  isAvailable: (ctx) => {
    // Only available on admin/mcp channels AND if allowInlineData is enabled
    if (ctx.channel !== 'admin' && ctx.channel !== 'mcp') {
      return false
    }
    // Check if allowInlineData is enabled
    // This is checked dynamically via context since we don't have direct access to options
    return true // The actual check happens at runtime in execute
  },
  async execute(input, ctx) {
    // Check allowInlineData at runtime
    const { getAIPluginOptions } = await import('../../../plugin/options')
    const { getPayload } = await import('payload')
    const configPromise = await import('@payload-config').then((m) => m.default)
    const payload = await getPayload({ config: configPromise })
    const opts = getAIPluginOptions(payload)

    if (!opts.insights?.allowInlineData) {
      return {
        error: 'Inline chart data is disabled. Use core_chartQuery to chart document data.',
      }
    }

    // Build chart spec
    const { buildInlineChartSpec } = await import('../../../insights/buildChartSpec')

    const chart = buildInlineChartSpec(
      {
        type: input.type,
        title: input.title,
        xKey: input.xKey,
        xLabel: input.xLabel,
        xKind: input.xKind,
        series: input.series,
        rows: input.rows,
      },
      {
        timezone: ctx.timezone,
        locale: ctx.locale,
        source: 'model',
        tool: 'core_renderChart',
      },
    )

    return { chart }
  },
})
