import 'only-server'
import { randomBytes } from 'node:crypto'
import type { Payload } from 'payload'
import type { AuthenticatedUser, ApplyResult, ProposalRecord, ProposalOperation } from './types'
import { applyProposal } from './applyProposal.service'
import { getAIPluginOptions } from '../plugin/options'
import { transitionProposal } from './stateMachine'
import { ToolUserError } from '../errors'

/**
 * Generate a cryptographically secure short ID (4 uppercase alphanumeric chars).
 */
function generateShortId(): string {
  return randomBytes(3).toString('hex').slice(0, 4).toUpperCase()
}

// ---------------------------------------------------------------------------
// revertProposal — §10.11
// ---------------------------------------------------------------------------

export async function revertProposal(
  payload: Payload,
  proposalId: string,
  actor: AuthenticatedUser,
): Promise<ApplyResult> {
  const opts = getAIPluginOptions(payload)

  // 1. Fetch original proposal
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
  const raw = await payload.findByID({
    collection: 'ai-change-proposals' as any,
    id: proposalId,
    overrideAccess: true,
  })
  const original = raw as unknown as ProposalRecord

  // 2. Validate state — must be applied or published
  if (original.state !== 'applied' && original.state !== 'published') {
    throw new ToolUserError(
      `Cannot revert a proposal in state '${original.state}'. Only 'applied' or 'published' proposals can be reverted.`,
    )
  }

  // 3. Check undo window
  const undoWindowDays = opts.trust.undoWindowDays
  const appliedAt = (original as unknown as Record<string, unknown>).appliedAt as string | undefined
  const undoDeadline = appliedAt
    ? new Date(new Date(appliedAt).getTime() + undoWindowDays * 24 * 60 * 60 * 1000)
    : null

  if (undoDeadline && undoDeadline < new Date()) {
    throw new ToolUserError(
      `The undo window (${undoWindowDays} day${undoWindowDays === 1 ? '' : 's'}) for this proposal has closed.`,
    )
  }

  // 4. Build reverse patch per item
  const reverseItems = (original.items ?? []).map((item) => {
    const patch: Record<string, unknown> = {}
    for (const change of item.changes ?? []) {
      patch[change.path] = change.before
    }
    return {
      id: item.documentId ?? undefined,
      patch,
    }
  })

  // 5. Determine revert operation (create → delete; anything else → update)
  const revertOperation: ProposalOperation = original.operation === 'create' ? 'delete' : 'update'

  // 6. Create a new reversal proposal already in 'approved' state so it can be applied immediately
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
  const newProposalRaw = await payload.create({
    collection: 'ai-change-proposals' as any,
    overrideAccess: true,
    data: {
      shortId: generateShortId(),
      title: `Revert: ${original.title}`,
      state: 'approved',
      operation: revertOperation,
      targetCollection: original.targetCollection,
      items: reverseItems.map((ri) => ({
        documentId: ri.id ?? null,
        documentTitle: null,
        patch: ri.patch,
        changes: [],
        expectedBefore: null,
        baseVersionUpdatedAt: null,
        selected: true,
        result: null,
      })),
      rationale: `Automatic revert of proposal ${original.shortId}`,
      risk: { level: 'medium', reasons: ['revert operation'] },
      allowedModes: ['live'],
      executionMode: 'live',
      scheduledFor: null,
      requestedBy: actor.id,
      revertOf: proposalId,
      expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(), // 10-minute TTL
      timeline: [
        {
          event: 'proposed',
          at: new Date().toISOString(),
          actor: `user:${actor.id}`,
        },
        {
          event: 'approved',
          at: new Date().toISOString(),
          actor: `user:${actor.id}`,
        },
      ],
    },
  })

  const newProposal = newProposalRaw as unknown as ProposalRecord

  // 7. Apply the reversal proposal
  const applyResult = await applyProposal({
    payload,
    proposalId: newProposal.id,
    actingUser: actor,
  })

  // 8. Mark the original proposal as reverted
  await transitionProposal(payload, proposalId, ['applied', 'published'], 'reverted')

  return applyResult
}
