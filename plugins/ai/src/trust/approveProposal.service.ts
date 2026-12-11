import 'only-server'
import type { Payload } from 'payload'
import type { AuthenticatedUser, ApproveResult, ExecutionMode, ProposalRecord } from './types'
import { transitionProposal } from './stateMachine'
import { applyProposal } from './applyProposal.service'
import { getAIPluginOptions } from '../plugin/options'
import { RANK } from './riskScoring'

// ---------------------------------------------------------------------------
// ApproveArgs
// ---------------------------------------------------------------------------

export interface ApproveArgs {
  payload: Payload
  approver: AuthenticatedUser
  channel: 'admin' | 'whatsapp' | 'telegram'
  proposalId: string
  mode: ExecutionMode
  scheduledFor?: string
  itemIds?: string[]
  confirmationCode?: string
}

// ---------------------------------------------------------------------------
// approveProposal — §10.7
// ---------------------------------------------------------------------------

export async function approveProposal(args: ApproveArgs): Promise<ApproveResult> {
  const { payload, approver, channel, proposalId, mode, scheduledFor, itemIds, confirmationCode } =
    args

  const opts = getAIPluginOptions(payload)

  // Helper to return a denial without throwing
  const deny = (error: string): ApproveResult => ({ ok: false, error })

  // 1. Check the approver is allowed to use AI
  if (!opts.canUseAI(approver)) {
    return deny('User is not permitted to use the AI')
  }

  // 2. Fetch the proposal
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
  const raw = await payload.findByID({
    collection: 'ai-change-proposals' as any,
    id: proposalId,
    overrideAccess: true,
  })
  const p = raw as unknown as ProposalRecord

  // 3. State check
  if (p.state !== 'pending') {
    return deny(`Proposal is not pending (current state: ${p.state})`)
  }

  // 4. Expiry check
  if (new Date(p.expiresAt) < new Date()) {
    await transitionProposal(payload, proposalId, ['pending'], 'expired')
    return deny('Proposal has expired')
  }

  // 5. Mode allowed check
  if (!p.allowedModes.includes(mode)) {
    return deny(
      `Execution mode '${mode}' is not allowed for this proposal. Allowed: ${p.allowedModes.join(', ')}`,
    )
  }

  // 6. External channel risk check
  const externalChannelMaxRisk = opts.trust.externalChannelMaxRisk
  if (channel !== 'admin' && RANK[p.risk.level] > RANK[externalChannelMaxRisk]) {
    return deny('Approve in admin panel')
  }

  // 7. Confirmation code check
  // ProposalRecord.risk does not include requiresCode in its base type; cast to access it
  const riskWithCode = p.risk as { level: string; reasons: string[]; requiresCode?: boolean }
  if (riskWithCode.requiresCode && (!confirmationCode || confirmationCode.length !== 6)) {
    return deny('Confirmation code required')
  }

  // 7.5 Subset item selection (for bulk/multi-document proposals)
  let itemsPatch: { items: ProposalRecord['items'] } | undefined
  if (itemIds && itemIds.length > 0 && Array.isArray(p.items)) {
    const idSet = new Set(itemIds)
    const updatedItems = p.items.map((item) => ({
      ...item,
      selected: Boolean(item.documentId && idSet.has(item.documentId)),
    }))
    if (!updatedItems.some((item) => item.selected)) {
      return deny('Select at least one item to approve')
    }
    itemsPatch = { items: updatedItems }
  }

  // 8. Scheduled branch
  if (scheduledFor) {
    const updated = await transitionProposal(payload, proposalId, ['pending'], 'scheduled', {
      approvedBy: approver.id,
      approvalChannel: channel,
      executionMode: mode,
      scheduledFor,
      ...(itemsPatch ?? {}),
    })

    if (!updated) {
      return deny('Proposal state changed concurrently — please retry')
    }

    // Queue the apply and reminder jobs
    const { applyJobId, reminderJobId } = await queueScheduledJobs(
      payload,
      proposalId,
      new Date(scheduledFor),
      opts.scheduling,
    )

    // Update proposal with job IDs
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
    await payload.update({
      collection: 'ai-change-proposals' as any,
      id: proposalId,
      data: {
        jobId: applyJobId || undefined,
        reminderJobId: reminderJobId || undefined,
      },
      overrideAccess: true,
    })

    return { ok: true, state: 'scheduled', jobId: applyJobId }
  }

  // 9. Staged branch
  if (mode === 'staged') {
    const updated = await transitionProposal(payload, proposalId, ['pending'], 'staged', {
      approvedBy: approver.id,
      approvalChannel: channel,
      executionMode: mode,
      ...(itemsPatch ?? {}),
    })

    if (!updated) {
      return deny('Proposal state changed concurrently — please retry')
    }

    return { ok: true, state: 'staged' }
  }

  // 10. Immediate approval → transition to approved then apply
  const updated = await transitionProposal(payload, proposalId, ['pending'], 'approved', {
    approvedBy: approver.id,
    approvalChannel: channel,
    executionMode: mode,
    ...(itemsPatch ?? {}),
  })

  if (!updated) {
    return deny('Proposal state changed concurrently — please retry')
  }

  const result = await applyProposal({ payload, proposalId, actingUser: approver })

  return {
    ok: result.status === 'applied' || result.status === 'applied_as_draft',
    state: result.status as ApproveResult['state'],
    error: result.error,
  }
}

// ---------------------------------------------------------------------------
// Helper: queue scheduled jobs
// ---------------------------------------------------------------------------

async function queueScheduledJobs(
  payload: Payload,
  proposalId: string,
  at: Date,
  schedulingOpts: { queue: string; reminderMinutesBefore: number | false },
): Promise<{ applyJobId: string; reminderJobId?: string }> {
  const { queue, reminderMinutesBefore } = schedulingOpts

  // Queue the apply job
  let applyJobId = ''
  try {
    const applyJob = await payload.jobs.queue({
      task: 'aiApplyProposal',
      input: { proposalId },
      queue,
      waitUntil: at,
    })
    applyJobId = String(applyJob.id)
  } catch (err) {
    console.warn(
      `[ai:scheduling] Failed to queue apply job:`,
      err instanceof Error ? err.message : err,
    )
  }

  // Queue the reminder job (if enabled and > 30 min away)
  let reminderJobId: string | undefined
  const reminderMinutes = typeof reminderMinutesBefore === 'number' ? reminderMinutesBefore : 0
  const msUntilScheduled = at.getTime() - Date.now()
  const thirtyMinutesMs = 30 * 60 * 1000

  if (reminderMinutes > 0 && msUntilScheduled > thirtyMinutesMs) {
    const reminderTime = new Date(at.getTime() - reminderMinutes * 60 * 1000)
    try {
      const reminderJob = await payload.jobs.queue({
        task: 'aiProposalReminder',
        input: { proposalId },
        queue,
        waitUntil: reminderTime,
      })
      reminderJobId = String(reminderJob.id)
    } catch (err) {
      console.warn(
        `[ai:scheduling] Failed to queue reminder job:`,
        err instanceof Error ? err.message : err,
      )
    }
  }

  return { applyJobId, reminderJobId }
}
