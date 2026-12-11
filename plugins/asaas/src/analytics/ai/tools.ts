import { z } from 'zod'
import { defineAITool } from '@bunyaan/payload-ai'
import type { AIToolDefinition } from '@bunyaan/payload-ai'

const analytics_salesSummary = defineAITool({
  name: 'analytics_salesSummary',
  kind: 'read',
  description: 'Returns the most recent orders, sorted by creation date descending.',
  input: z.object({
    limit: z.number().int().min(1).max(100).default(20),
  }),
  execute: async (input, ctx) => {
    const result = await ctx.read.find({
      collection: 'orders',
      where: {},
      limit: input.limit,
      sort: '-createdAt',
    })
    return { recentOrders: result.docs, totalDocs: result.totalDocs }
  },
})

const analytics_topProducts = defineAITool({
  name: 'analytics_topProducts',
  kind: 'read',
  description: 'Returns products sorted by sales count descending, useful for identifying bestsellers.',
  input: z.object({
    limit: z.number().int().min(1).max(50).default(10),
  }),
  execute: async (input, ctx) => {
    const result = await ctx.read.find({
      collection: 'products',
      where: {},
      limit: input.limit,
      sort: '-salesCount',
    })
    return { topProducts: result.docs, totalDocs: result.totalDocs }
  },
})

export const analyticsAITools: AIToolDefinition[] = [analytics_salesSummary, analytics_topProducts]
