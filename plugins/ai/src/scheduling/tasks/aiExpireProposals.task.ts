import 'only-server'
import type { TaskConfig } from 'payload'
import type { ResolvedAIOptions } from '../../plugin/options'
import { transitionProposal } from '../../trust/stateMachine'
import { notifyProposalEvent } from '../notifyProposalEvent.service'

// ---------------------------------------------------------------------------
// Task output type
// ---------------------------------------------------------------------------

export interface ExpireProposalsOutput {
  expiredCount: number
}

// ---------------------------------------------------------------------------
// aiExpireProposals task — §14.3
// ---------------------------------------------------------------------------

/**
 * Cron task that expires stale proposals.
 *
 * Schedule: cron every 10 minutes on queue 'ai'
 *
 * Flow:
 * 1. Find all pending proposals past their expiresAt
 * 2. Transition each to expired
 * 3. Send expiration notification
 */
export function aiExpireProposalsTask(
  opts: ResolvedAIOptions,
): TaskConfig<{ input: Record<string, never>; output: ExpireProposalsOutput }> {
  return {
    slug: 'aiExpireProposals',
    label: 'AI · Expire stale proposals',
    schedule: [{ cron: '*/10 * * * *', queue: opts.scheduling.queue }],
    outputSchema: [{ name: 'expiredCount', type: 'number', required: true }],
    handler: async ({ req }) => {
      const { payload } = req
      const now = new Date().toISOString()

      // 1. Find all pending proposals past their expiration
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
      const expiredProposals = await payload.find({
        collection: 'ai-change-proposals' as any,
        where: {
          and: [{ state: { equals: 'pending' } }, { expiresAt: { less_than: now } }],
        },
        limit: 100, // Process in batches
        overrideAccess: true,
      })

      let expiredCount = 0

      // 2. Transition each to expired
      for (const doc of expiredProposals.docs) {
        const proposal = doc as unknown as { id: string }

        try {
          const updated = await transitionProposal(payload, proposal.id, ['pending'], 'expired')

          if (updated) {
            expiredCount++
            // 3. Send notification (but don't send to origin channel to avoid spam)
            await notifyProposalEvent(payload, proposal.id, 'expired')
          }
        } catch (err) {
          console.warn(
            `[ai:scheduling] Failed to expire proposal ${proposal.id}:`,
            err instanceof Error ? err.message : err,
          )
        }
      }

      return { output: { expiredCount } }
    },
  }
}
