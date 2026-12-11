import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const reviseProposal = defineAITool({
  name: 'core_reviseProposal',
  kind: 'propose',
  description:
    'Revise an existing pending change proposal in-place when the user asks to edit, refine, or change a proposal. ' +
    'Prefer passing the updated field values in `items[].patch` (unchanged fields in the proposal item are preserved automatically), ' +
    'or pass `feedback` describing the requested changes to update the stored proposal directly. ' +
    'If `proposalId` is omitted, targets `shortId` or the latest pending proposal in the current conversation.',
  input: z.object({
    proposalId: z
      .string()
      .optional()
      .describe(
        'Proposal ID to revise. If omitted, resolves by shortId or latest pending proposal in this conversation.',
      ),
    shortId: z
      .string()
      .optional()
      .describe('Optional short ID (e.g. AB12 or P-AB12) of the pending proposal to revise.'),
    items: z
      .array(
        z.object({
          documentId: z.string().nullable().optional(),
          patch: z.record(z.string(), z.unknown()),
        }),
      )
      .optional()
      .describe(
        'Updated field patches per item. Unchanged fields from the existing proposal item are kept automatically.',
      ),
    feedback: z
      .string()
      .optional()
      .describe(
        'Revision instructions to apply against the stored proposal when not providing explicit items[].patch.',
      ),
    title: z.string().optional().describe('Optional updated proposal title.'),
    goal: z.string().optional().describe('Optional updated intended goal.'),
    rationale: z.string().optional().describe('Optional updated rationale.'),
    revisionSummary: z
      .string()
      .optional()
      .describe('Short 1-2 sentence summary describing what changed in the proposal.'),
  }),
  execute: async (input, ctx) => {
    if (!ctx.propose.revise) {
      return { ok: false, error: 'Proposal revision is not available in this context.' }
    }
    return ctx.propose.revise(input)
  },
})
