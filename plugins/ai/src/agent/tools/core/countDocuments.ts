import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const countDocuments = defineAITool({
  name: 'core_countDocuments',
  kind: 'read',
  description:
    'Count the number of documents in a collection. ' +
    'IMPORTANT: The "collection" parameter MUST match what the user asked about. ' +
    'If the user asks "how many users?", set collection="users". ' +
    'If the user asks "how many products?", set collection="products". ' +
    "Do NOT default to any collection — extract it from the user's question. " +
    'Pass a `where` filter to narrow the count (e.g. { "role": { "equals": "member" } }).',
  input: z.object({
    collection: z.string().describe('The collection slug to count, e.g. "users", "products"'),
    where: z
      .record(z.string(), z.unknown())
      .optional()
      .describe('Optional Payload where filter. Example: { "role": { "equals": "member" } }'),
  }),
  execute: async (input, ctx) => {
    const count = await ctx.read.count(input)
    // Echo back query parameters so the model can verify it queried the right collection
    return {
      queriedCollection: input.collection,
      appliedFilter: input.where ?? null,
      count,
    }
  },
})
