import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const searchDocuments = defineAITool({
  name: 'core_searchDocuments',
  kind: 'read',
  description:
    'Search, list, or browse documents in a collection. ' +
    'IMPORTANT: The "collection" parameter MUST match what the user asked about. ' +
    'If the user asks "show me users", set collection="users". ' +
    'If the user asks "list products", set collection="products". ' +
    "Do NOT default to any collection — extract it from the user's question. " +
    'Returns paginated results with total count. Default limit is 10.',
  input: z.object({
    collection: z.string().describe('The collection slug, e.g. "users", "products", "orders"'),
    where: z
      .record(z.string(), z.unknown())
      .optional()
      .describe('Optional Payload where filter. Example: { "role": { "equals": "admin" } }'),
    limit: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe('Max documents to return (default 10, max 100)'),
    sort: z
      .string()
      .optional()
      .describe('Sort field, prefix with - for descending. Example: "-createdAt"'),
    page: z.number().int().min(1).optional().describe('Page number for pagination'),
  }),
  execute: async (input, ctx) => {
    const result = await ctx.read.find(input)
    // Echo back query parameters so the model can verify it searched the right collection
    return {
      queriedCollection: input.collection,
      appliedFilter: input.where ?? null,
      requestedLimit: input.limit ?? 10,
      requestedPage: input.page ?? 1,
      ...result,
    }
  },
})
