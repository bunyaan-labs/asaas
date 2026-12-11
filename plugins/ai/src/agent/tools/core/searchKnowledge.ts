import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const searchKnowledge = defineAITool({
  name: 'core_searchKnowledge',
  kind: 'read',
  description: 'Search the knowledge base for relevant information',
  input: z.object({
    query: z.string(),
    k: z.number().int().min(1).max(20).optional(),
  }),
  execute: async (input, ctx) => ({ hits: await ctx.knowledge.search(input.query, input.k) }),
})
