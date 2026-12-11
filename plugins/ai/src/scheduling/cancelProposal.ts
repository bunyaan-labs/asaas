import 'only-server'
import type { Payload } from 'payload'
import type { AuthenticatedUser, ProposalRecord } from '../trust/types'
import { transitionProposal } from '../trust/stateMachine'
import { getAIPluginOptions } from '../plugin/options'
import { notifyProposalEvent } from './notifyProposalEvent.service'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CancelProposalArgs {
  payload: Payload
  proposalId: string
  actor: AuthenticatedUser
}

export interface CancelProposalResult {
  ok: boolean
  error?: string
}

// ---------------------------------------------------------------------------
// cancelProposal — §14.6
// ---------------------------------------------------------------------------

/**
 * Cancels a scheduled proposal.
 *
 * - Only the approver or an admin can cancel
 * - Transitions state from `scheduled` to `cancelled`
 * - Attempts to cancel the associated job via `payload.jobs.cancelByID()` if available
 * - The task's state guard makes cancellation safe even if the job still fires
 */
export async function cancelProposal(args: CancelProposalArgs): Promise<CancelProposalResult> {
  const { payload, proposalId, actor } = args
  const opts = getAIPluginOptions(payload)

  // 1. Fetch the proposal
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
  const raw = await payload.findByID({
    collection: 'ai-change-proposals' as any,
    id: proposalId,
    overrideAccess: true,
  })
  const proposal = raw as unknown as ProposalRecord & {
    jobId?: string
    reminderJobId?: string
  }

  if (!proposal) {
    return { ok: false, error: 'Proposal not found' }
  }

  // 2. State check — only scheduled proposals can be cancelled
  if (proposal.state !== 'scheduled') {
    return { ok: false, error: `Proposal is not scheduled (current state: ${proposal.state})` }
  }

  // 3. Permission check — only approver or admin
  const approverId =
    typeof proposal.approvedBy === 'object'
      ? String((proposal.approvedBy as { id?: unknown })?.id ?? proposal.approvedBy)
      : String(proposal.approvedBy ?? '')

  const actorId = String(actor.id)
  const isApprover = actorId === approverId
  const isAdmin = opts.isAdmin(actor)

  if (!isApprover && !isAdmin) {
    return { ok: false, error: 'Only the approver or an admin can cancel this proposal' }
  }

  // 4. Transition to cancelled
  const updated = await transitionProposal(payload, proposalId, ['scheduled'], 'cancelled')

  if (!updated) {
    return { ok: false, error: 'Proposal state changed concurrently — please retry' }
  }

  // 5. Attempt to cancel the jobs
  if (proposal.jobId) {
    await cancelJob(payload, proposal.jobId)
  }

  if (proposal.reminderJobId) {
    await cancelJob(payload, proposal.reminderJobId)
  }

  // 6. Send notification
  await notifyProposalEvent(payload, proposalId, 'cancelled')

  return { ok: true }
}

// ---------------------------------------------------------------------------
// Helper: cancel a job by ID
// ---------------------------------------------------------------------------

async function cancelJob(payload: Payload, jobId: string): Promise<void> {
  try {
    // Payload 3.x jobs API
    if (typeof payload.jobs?.cancelByID === 'function') {
      await payload.jobs.cancelByID({ id: jobId })
    }
  } catch (err) {
    // Job cancellation may fail if the job has already run or doesn't exist
    // This is not an error — the state guard in the task handler will prevent execution
    console.log(
      `[ai:scheduling] Job cancellation for ${jobId}:`,
      err instanceof Error ? err.message : err,
    )
  }
}
