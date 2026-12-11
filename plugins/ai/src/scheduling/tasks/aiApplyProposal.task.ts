import 'only-server'
import type { TaskConfig } from 'payload'
import type { ResolvedAIOptions } from '../../plugin/options'
import type { ProposalRecord } from '../../trust/types'
import { transitionProposal } from '../../trust/stateMachine'
import { applyProposal } from '../../trust/applyProposal.service'
import { notifyProposalEvent } from '../notifyProposalEvent.service'

// ---------------------------------------------------------------------------
// Task input/output types
// ---------------------------------------------------------------------------

export interface ApplyProposalInput {
  proposalId: string
}

export interface ApplyProposalOutput {
  status: string
}

// ---------------------------------------------------------------------------
// aiApplyProposal task — §14.3
// ---------------------------------------------------------------------------

/**
 * Applies an approved proposal at the scheduled time.
 *
 * Trigger: `waitUntil = scheduledFor`
 *
 * Flow:
 * 1. Fetch the proposal
 * 2. Verify state is `scheduled` (skip if already cancelled/applied)
 * 3. Load the approver and check `canUseAI`
 * 4. Send `started` notification
 * 5. Apply the proposal
 * 6. Send `completed`/`failed` notification
 *
 * Retries: 2 attempts with exponential backoff (30s delay)
 */
export function aiApplyProposalTask(
  opts: ResolvedAIOptions,
): TaskConfig<{ input: ApplyProposalInput; output: ApplyProposalOutput }> {
  return {
    slug: 'aiApplyProposal',
    label: 'AI · Apply approved proposal',
    retries: { attempts: 2, backoff: { type: 'exponential', delay: 30_000 } },
    inputSchema: [{ name: 'proposalId', type: 'text', required: true }],
    outputSchema: [{ name: 'status', type: 'text', required: true }],
    handler: async ({ input, req }) => {
      const { payload } = req
      const { proposalId } = input

      // 1. Fetch the proposal
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
      const raw = await payload.findByID({
        collection: 'ai-change-proposals' as any,
        id: proposalId,
        overrideAccess: true,
      })
      const proposal = raw as unknown as ProposalRecord & {
        approvedBy?: string | { id?: string }
      }

      if (!proposal) {
        return { output: { status: 'skipped:not-found' } }
      }

      // 2. State guard — skip if not scheduled
      if (proposal.state !== 'scheduled') {
        return { output: { status: `skipped:${proposal.state}` } }
      }

      // 3. Load the approver and check permissions
      const approverId =
        typeof proposal.approvedBy === 'object'
          ? String((proposal.approvedBy as { id?: unknown })?.id ?? proposal.approvedBy)
          : String(proposal.approvedBy ?? '')

      const approver = await loadUser(payload, opts.usersCollection, approverId)

      if (!approver || !opts.canUseAI(approver)) {
        // Approver no longer has AI/admin access
        await transitionProposal(payload, proposalId, ['scheduled'], 'failed', {
          error: 'Approver no longer has AI/admin access',
        })
        await notifyProposalEvent(payload, proposalId, 'failed', {
          error: 'Approver no longer has AI/admin access',
        })
        return { output: { status: 'failed:access-revoked' } }
      }

      // 4. Send started notification
      await notifyProposalEvent(payload, proposalId, 'started')

      // 5. Apply the proposal
      try {
        const result = await applyProposal({
          payload,
          proposalId,
          actingUser: {
            id: approverId,
            email: (approver as { email?: string }).email ?? '',
            name: (approver as { name?: string }).name,
          },
        })

        // 6. Send completion notification
        if (result.status === 'applied' || result.status === 'applied_as_draft') {
          await notifyProposalEvent(payload, proposalId, 'completed')
        } else if (result.status === 'stale') {
          await notifyProposalEvent(payload, proposalId, 'stale')
        } else if (result.status === 'failed') {
          await notifyProposalEvent(payload, proposalId, 'failed', {
            error: result.error,
          })
        }

        return { output: { status: result.status } }
      } catch (err) {
        // Unexpected error — transition to failed
        const errorMsg = err instanceof Error ? err.message : String(err)
        await transitionProposal(payload, proposalId, ['scheduled', 'applying'], 'failed', {
          error: errorMsg,
        })
        await notifyProposalEvent(payload, proposalId, 'failed', { error: errorMsg })
        return { output: { status: 'failed' } }
      }
    },
  }
}

// ---------------------------------------------------------------------------
// Helper: load user by ID
// ---------------------------------------------------------------------------

async function loadUser(
  payload: {
    findByID: (args: {
      collection: string
      id: string
      overrideAccess: boolean
    }) => Promise<unknown>
  },
  usersCollection: string,
  userId: string,
): Promise<Record<string, unknown> | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic collection
    const user = await payload.findByID({
      collection: usersCollection as any,
      id: userId,
      overrideAccess: true,
    })
    return user as Record<string, unknown> | null
  } catch {
    return null
  }
}
