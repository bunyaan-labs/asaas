import 'only-server'
import type { Payload } from 'payload'
import type { AuthenticatedUser, ProposalRecord } from '../trust/types'
import { getAIPluginOptions } from '../plugin/options'
import { resolveSchedule } from './resolveSchedule'
import { notifyProposalEvent } from './notifyProposalEvent.service'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RescheduleProposalArgs {
  payload: Payload
  proposalId: string
  actor: AuthenticatedUser
  newScheduledFor: string
  timezone: string
}

export interface RescheduleProposalResult {
  ok: boolean
  error?: string
  scheduleDisplay?: string
  jobId?: string
}

// ---------------------------------------------------------------------------
// rescheduleProposal — §14.6
// ---------------------------------------------------------------------------

/**
 * Reschedules a scheduled proposal to a new time.
 *
 * - Only the approver or an admin can reschedule
 * - Cancels the existing job(s)
 * - Updates `scheduledFor` and queues a new job
 * - Appends a `rescheduled` timeline event
 */
export async function rescheduleProposal(
  args: RescheduleProposalArgs,
): Promise<RescheduleProposalResult> {
  const { payload, proposalId, actor, newScheduledFor, timezone } = args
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
    approvedBy?: string | { id?: string }
  }

  if (!proposal) {
    return { ok: false, error: 'Proposal not found' }
  }

  // 2. State check — only scheduled proposals can be rescheduled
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
    return { ok: false, error: 'Only the approver or an admin can reschedule this proposal' }
  }

  // 4. Validate the new schedule time
  let resolved: ReturnType<typeof resolveSchedule>
  try {
    resolved = resolveSchedule(newScheduledFor, timezone, {
      maxHorizonDays: opts.scheduling.maxHorizonDays,
    })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }

  // 5. Cancel existing jobs
  if (proposal.jobId) {
    await cancelJob(payload, proposal.jobId)
  }

  if (proposal.reminderJobId) {
    await cancelJob(payload, proposal.reminderJobId)
  }

  // 6. Queue new jobs
  const { applyJobId, reminderJobId } = await queueScheduledJobs(
    payload,
    proposalId,
    resolved.at,
    opts.scheduling,
  )

  // 7. Update the proposal
  const existing = proposal.timeline ?? []
  const newTimeline = [
    ...existing,
    {
      event: 'rescheduled',
      at: new Date().toISOString(),
      actor: actorId,
      detail: {
        oldScheduledFor: proposal.scheduledFor,
        newScheduledFor: resolved.at.toISOString(),
      },
    },
  ]

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
  await payload.update({
    collection: 'ai-change-proposals' as any,
    id: proposalId,
    data: {
      scheduledFor: resolved.at.toISOString(),
      jobId: applyJobId,
      reminderJobId: reminderJobId ?? null,
      timeline: newTimeline,
    },
    overrideAccess: true,
  })

  // 8. Send notification
  await notifyProposalEvent(payload, proposalId, 'rescheduled', {
    scheduleDisplay: resolved.display,
    newScheduledFor: resolved.at.toISOString(),
    oldScheduledFor: proposal.scheduledFor ?? undefined,
  })

  return {
    ok: true,
    scheduleDisplay: resolved.display,
    jobId: applyJobId,
  }
}

// ---------------------------------------------------------------------------
// Helper: cancel a job by ID
// ---------------------------------------------------------------------------

async function cancelJob(payload: Payload, jobId: string): Promise<void> {
  try {
    if (typeof payload.jobs?.cancelByID === 'function') {
      await payload.jobs.cancelByID({ id: jobId })
    }
  } catch (err) {
    console.log(
      `[ai:scheduling] Job cancellation for ${jobId}:`,
      err instanceof Error ? err.message : err,
    )
  }
}

// ---------------------------------------------------------------------------
// Helper: queue jobs for a scheduled proposal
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
  const reminderMinutes =
    typeof reminderMinutesBefore === 'number' ? reminderMinutesBefore : 0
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
