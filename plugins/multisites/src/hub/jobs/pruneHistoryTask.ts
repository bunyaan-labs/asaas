import type { TaskConfig } from 'payload'
import { pruneMultisitesHistory } from '../services/retentionService'
import { MULTISITES_HUB_QUEUE } from './pollSitesTask'

export const MULTISITES_PRUNE_TASK_SLUG = 'multisites:prune-history' as const

export function buildPruneHistoryTask(): TaskConfig<any> {
  return {
    slug: MULTISITES_PRUNE_TASK_SLUG,
    interfaceName: 'TaskMultisitesPruneHistory',
    label: 'Multisites · Prune Retention History',
    schedule: [
      {
        cron: '15 3 * * *',
        queue: MULTISITES_HUB_QUEUE,
      },
    ],
    inputSchema: [],
    outputSchema: [
      { name: 'deletedHealthChecks', type: 'number' },
      { name: 'deletedEvents', type: 'number' },
      { name: 'deletedAuditLogs', type: 'number' },
    ],
    handler: async ({ req }) => {
      const res = await pruneMultisitesHistory(req.payload)
      return { output: res }
    },
  }
}
