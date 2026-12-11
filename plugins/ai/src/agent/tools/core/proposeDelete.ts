import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const proposeDelete = defineAITool({
  name: 'core_proposeDelete',
  kind: 'propose',
  description: 'Propose deleting one or more documents from a Payload collection',
  input: z.object({
    collection: z.string(),
    items: z.array(
      z.object({
        id: z.string(),
      }),
    ),
    goal: z
      .string()
      .optional()
      .describe('Clear intended goal or expected outcome of deleting these document(s)'),
    rationale: z
      .string()
      .describe('Why this deletion is being raised and what evidence or user request triggered it'),
  }),
  execute: async (input, ctx) => ctx.propose.delete_(input),
})
