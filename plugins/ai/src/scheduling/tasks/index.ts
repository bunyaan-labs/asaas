import type { TaskConfig } from 'payload'
import type { ResolvedAIOptions } from '../../plugin/options'
import { ingestKnowledge } from '../../knowledge/ingest.service'
import { aiApplyProposalTask } from './aiApplyProposal.task'
import { aiProposalReminderTask } from './aiProposalReminder.task'
import { aiExpireProposalsTask } from './aiExpireProposals.task'
import { aiCleanupHistoryTask } from './aiCleanupHistory.task'
import { aiComputeSuggestionsTask } from './aiComputeSuggestions.task'

// ---------------------------------------------------------------------------
// Re-export individual task factories for external use
// ---------------------------------------------------------------------------

export { aiApplyProposalTask } from './aiApplyProposal.task'
export { aiProposalReminderTask } from './aiProposalReminder.task'
export { aiExpireProposalsTask } from './aiExpireProposals.task'
export { aiCleanupHistoryTask } from './aiCleanupHistory.task'
export { aiComputeSuggestionsTask } from './aiComputeSuggestions.task'

// ---------------------------------------------------------------------------
// aiTasks — returns all task configs for the AI plugin
// ---------------------------------------------------------------------------

/**
 * Returns the list of Payload task configs for the AI plugin.
 *
 * - aiApplyProposal      — applies approved proposals at scheduled time
 * - aiProposalReminder   — sends reminders before scheduled proposals
 * - aiExpireProposals    — expires stale pending proposals (cron)
 * - aiCleanupHistory     — cleans up old messages/audio (daily cron)
 * - aiComputeSuggestions — computes and delivers suggestion digest (daily cron)
 * - aiIngestKnowledge    — (re)builds the knowledge search index
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function aiTasks(options: ResolvedAIOptions): TaskConfig<any>[] {
  // Knowledge ingest task (retained from original implementation)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const aiIngestKnowledgeTask: TaskConfig<any> = {
    slug: 'aiIngestKnowledge',
    label: 'AI · Ingest knowledge packs',
    handler: async ({ req }) => {
      await ingestKnowledge(req.payload)
      return { output: {} }
    },
  }

  return [
    aiApplyProposalTask(options),
    aiProposalReminderTask(options),
    aiExpireProposalsTask(options),
    aiCleanupHistoryTask(options),
    aiComputeSuggestionsTask(options),
    aiIngestKnowledgeTask,
  ]
}
