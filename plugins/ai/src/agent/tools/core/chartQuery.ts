import { z } from 'zod'
import { defineAITool } from '../defineTool'
import { ChartType } from '../../../insights/chartSpec'

export const chartQuery = defineAITool({
  name: 'core_chartQuery',
  kind: 'read',
  description:
    'Render a chart from live data. Use for trends, breakdowns and comparisons. The server computes all values; ' +
    'never invent numbers. Use exact field names from core_describeCollection.',
  input: z.object({
    collection: z.string().describe('Collection slug to aggregate'),
    where: z
      .record(z.string(), z.unknown())
      .optional()
      .describe('Payload where filter (same as core_searchDocuments)'),
    useCurrentListFilter: z
      .boolean()
      .optional()
      .describe('Reuse the filter of the list the admin is viewing'),
    groupBy: z.object({
      field: z.string().describe('Field to group by (date, category, or relationship)'),
      bucket: z
        .enum(['none', 'hour', 'day', 'week', 'month', 'quarter', 'year'])
        .default('none')
        .describe('Time bucket for date fields'),
    }),
    metric: z.object({
      op: z.enum(['count', 'sum', 'avg', 'min', 'max']).describe('Aggregation operation'),
      field: z.string().optional().describe('Field to aggregate (required for sum/avg/min/max)'),
    }),
    splitBy: z
      .string()
      .optional()
      .describe('Optional 2nd dimension for multiple series (max 6, rest merged into "Other")'),
    range: z
      .object({
        from: z.string().describe('ISO datetime with offset (start of range)'),
        to: z.string().describe('ISO datetime with offset (end of range)'),
      })
      .optional()
      .describe('Date range filter for time-based grouping'),
    chartType: ChartType.optional().describe(
      'Chart type (line, area, bar, stacked-bar, pie, donut, kpi, table). Server picks a sensible default if omitted.',
    ),
    title: z.string().max(120).describe('Chart title'),
  }),
  isAvailable: (ctx) => ctx.channel === 'admin' || ctx.channel === 'mcp',
  async execute(input, ctx) {
    // Build the query object for storage and refresh
    const query = {
      collection: input.collection,
      where: input.where,
      groupBy: input.groupBy,
      metric: input.metric,
      splitBy: input.splitBy,
      range: input.range,
      chartType: input.chartType,
      title: input.title,
    }

    // Handle useCurrentListFilter - merge with pageContext's list filter
    let where = input.where
    if (input.useCurrentListFilter && ctx.pageContext?.collection === input.collection) {
      // The list filter would be in pageContext.list.where from PageContextV2
      // For now, we just use the provided where clause
      // TODO: Implement list filter merging when PageContextV2 is available
    }

    // Run aggregation
    const result = await ctx.read.aggregate({
      collection: input.collection,
      where,
      groupBy: input.groupBy,
      metric: input.metric,
      splitBy: input.splitBy,
      range: input.range,
    })

    // Import buildChartSpec dynamically to avoid circular imports
    const { buildChartSpec } = await import('../../../insights/buildChartSpec')

    const chart = buildChartSpec(query, result, {
      timezone: ctx.timezone,
      locale: ctx.locale,
      source: 'query',
      tool: 'core_chartQuery',
    })

    return { chart }
  },
})
