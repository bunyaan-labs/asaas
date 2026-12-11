import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const cancelProposal = defineAITool({
  name: 'core_cancelProposal',
  kind: 'propose',
  description: 'Cancel a pending or scheduled change proposal',
  input: z.object({
    proposalId: z.string(),
  }),
  execute: async (input, ctx) => ctx.propose.cancel(input),
})
