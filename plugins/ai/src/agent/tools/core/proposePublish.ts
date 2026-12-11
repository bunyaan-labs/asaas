import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const proposePublish = defineAITool({
  name: 'core_proposePublish',
  kind: 'propose',
  description: 'Propose publishing one or more draft documents in a Payload collection',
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
      .describe('Clear intended goal or expected outcome of publishing these document(s)'),
    rationale: z
      .string()
      .describe('Why this publish action is being raised and what evidence or user request triggered it'),
  }),
  execute: async (input, ctx) => ctx.propose.publish(input),
})
