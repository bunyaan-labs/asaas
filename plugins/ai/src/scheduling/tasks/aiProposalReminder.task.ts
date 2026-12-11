import 'only-server'
import type { TaskConfig } from 'payload'
import type { ResolvedAIOptions } from '../../plugin/options'
import type { ProposalRecord } from '../../trust/types'
import { notifyProposalEvent } from '../notifyProposalEvent.service'
import { TZDate } from '@date-fns/tz'
import { format } from 'date-fns'

// ---------------------------------------------------------------------------
// Task input/output types
// ---------------------------------------------------------------------------

export interface ProposalReminderInput {
  proposalId: string
}

export interface ProposalReminderOutput {
  status: string
}

// ---------------------------------------------------------------------------
// aiProposalReminder task — §14.3
// ---------------------------------------------------------------------------

/**
 * Sends a reminder notification before a scheduled proposal is applied.
 *
 * Trigger: `waitUntil = scheduledFor - reminderMinutesBefore` (only if > 30 min away)
 *
 * Flow:
 * 1. Fetch the proposal
 * 2. Verify state is still `scheduled` (skip otherwise)
 * 3. Send "⏳ In 15 min..." notification via realtime + origin channel
 */
export function aiProposalReminderTask(
  _opts: ResolvedAIOptions,
): TaskConfig<{ input: ProposalReminderInput; output: ProposalReminderOutput }> {
  return {
    slug: 'aiProposalReminder',
    label: 'AI · Send proposal reminder',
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
      const proposal = raw as unknown as ProposalRecord

      if (!proposal) {
        return { output: { status: 'skipped:not-found' } }
      }

      // 2. State guard — skip if not scheduled
      if (proposal.state !== 'scheduled') {
        return { output: { status: `skipped:${proposal.state}` } }
      }

      // 3. Format the schedule time for the notification
      let scheduleDisplay: string | undefined
      if (proposal.scheduledFor) {
        try {
          const scheduledAt = new Date(proposal.scheduledFor)
          // Use UTC as fallback; in production this would use the user's timezone
          const local = new TZDate(scheduledAt, 'UTC')
          scheduleDisplay = format(local, 'HH:mm')
        } catch {
          // Ignore formatting errors
        }
      }

      // 4. Send reminder notification
      await notifyProposalEvent(payload, proposalId, 'reminder', {
        scheduleDisplay,
      })

      return { output: { status: 'sent' } }
    },
  }
}
