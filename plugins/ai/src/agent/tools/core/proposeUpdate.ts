import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const proposeUpdate = defineAITool({
  name: 'core_proposeUpdate',
  kind: 'propose',
  description: 'Propose updating one or more documents in a Payload collection',
  input: z.object({
    collection: z.string(),
    items: z.array(
      z.object({
        id: z.string(),
        patch: z.record(z.string(), z.unknown()),
        expectedBefore: z.record(z.string(), z.unknown()).optional(),
      }),
    ),
    goal: z
      .string()
      .optional()
      .describe('Clear intended goal or expected outcome of this change for the admin reviewer'),
    rationale: z
      .string()
      .describe('Why this change is being raised and what evidence or user request triggered it'),
    scheduledFor: z.string().optional(),
  }),
  execute: async (input, ctx) => ctx.propose.update(input),
})
