import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const describeCollection = defineAITool({
  name: 'core_describeCollection',
  kind: 'read',
  description: 'Get a schema description of a Payload collection or global',
  input: z.object({
    slug: z.string(),
  }),
  execute: async (input, ctx) => ({ description: await ctx.schema.describe(input.slug) }),
})
