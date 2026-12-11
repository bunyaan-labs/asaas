import 'only-server'
import type { Payload } from 'payload'
import type { ProposalContext, ProposalWriter, ProposalResult } from './types'
import { createProposal } from './createProposal.service'
import { transitionProposal } from './stateMachine'
import {
  applyDirectProposalRevision,
  resolvePendingProposalId,
  reviseProposalWithAI,
} from './reviseProposal.service'

/**
 * Extracts the ProposalResult subset from the richer ProposalRecord+summaryText
 * returned by createProposal.
 */
function extractResult(
  record: Awaited<ReturnType<typeof createProposal>>,
): ProposalResult {
  return {
    id: record.id,
    shortId: record.shortId,
    summaryText: record.summaryText,
    risk: { level: record.risk.level, reasons: record.risk.reasons },
    allowedModes: record.allowedModes,
  }
}

/**
 * Creates a ProposalWriter bound to the given context and Payload instance.
 *
 * Imports only from trust/ and payload — never from agent/.
 * ProposalContext is structurally assignable from AgentContext so callers
 * need no cast.
 */
export function createProposalWriter(ctx: ProposalContext, payload: Payload): ProposalWriter {
  return {
    async update({ collection, items, goal, rationale, scheduledFor }) {
      const record = await createProposal(payload, ctx, {
        operation: 'update',
        collection,
        items,
        goal,
        rationale,
        scheduledFor,
      })
      return extractResult(record)
    },

    async create({ collection, items, goal, rationale }) {
      const record = await createProposal(payload, ctx, {
        operation: 'create',
        collection,
        items,
        goal,
        rationale,
      })
      return extractResult(record)
    },

    async delete_({ collection, items, goal, rationale }) {
      const record = await createProposal(payload, ctx, {
        operation: 'delete',
        collection,
        items,
        goal,
        rationale,
      })
      return extractResult(record)
    },

    async publish({ collection, items, goal, rationale }) {
      const record = await createProposal(payload, ctx, {
        operation: 'publish',
        collection,
        items,
        goal,
        rationale,
      })
      return extractResult(record)
    },

    async cancel({ proposalId }) {
      try {
        const result = await transitionProposal(
          payload,
          proposalId,
          ['scheduled', 'pending'],
          'cancelled',
        )
        return { ok: result !== null }
      } catch {
        // pending → cancelled is not in the state machine; treat as non-fatal
        return { ok: false }
      }
    },

    async revise(args) {
      const originChannel =
        ctx.channel === 'whatsapp' || ctx.channel === 'telegram' ? ctx.channel : 'admin'

      const hasDirectChanges =
        (args.items && args.items.length > 0) ||
        args.title !== undefined ||
        args.goal !== undefined ||
        args.rationale !== undefined

      if (hasDirectChanges) {
        return applyDirectProposalRevision({
          payload,
          proposalId: args.proposalId,
          shortId: args.shortId,
          conversationId: ctx.conversationId,
          actor: ctx.user,
          title: args.title,
          goal: args.goal,
          rationale: args.rationale,
          revisionSummary: args.revisionSummary,
          note: args.feedback,
          items: args.items,
          mergeExistingPatch: true,
          originChannel,
        })
      }

      if (args.feedback?.trim()) {
        const targetId = await resolvePendingProposalId({
          payload,
          proposalId: args.proposalId,
          shortId: args.shortId,
          conversationId: ctx.conversationId,
          actorId: ctx.user.id,
        })
        if (!targetId) {
          return { ok: false, error: 'No pending change proposal was found to revise.' }
        }
        return reviseProposalWithAI({
          payload,
          proposalId: targetId,
          actor: ctx.user,
          feedback: args.feedback,
          originChannel,
        })
      }

      return {
        ok: false,
        error:
          'Provide updated field values in items[].patch, updated proposal metadata (title/goal/rationale), or feedback describing what to change.',
      }
    },
  }
}
