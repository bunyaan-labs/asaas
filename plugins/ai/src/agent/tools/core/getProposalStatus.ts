import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const getProposalStatus = defineAITool({
  name: 'core_getProposalStatus',
  kind: 'read',
  description: 'Get the current status and details of a change proposal',
  input: z.object({
    proposalId: z.string(),
  }),
  execute: async (input, ctx) => ({ status: await ctx.getProposalStatus(input.proposalId) }),
})
