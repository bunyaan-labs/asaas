import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const proposeCreate = defineAITool({
  name: 'core_proposeCreate',
  kind: 'propose',
  description: 'Propose creating one or more new documents in a Payload collection',
  input: z.object({
    collection: z.string(),
    items: z.array(
      z.object({
        patch: z.record(z.string(), z.unknown()),
      }),
    ),
    goal: z
      .string()
      .optional()
      .describe('Clear intended goal or expected outcome of creating these document(s)'),
    rationale: z
      .string()
      .describe('Why this creation is being raised and what evidence or user request triggered it'),
  }),
  execute: async (input, ctx) => ctx.propose.create(input),
})
