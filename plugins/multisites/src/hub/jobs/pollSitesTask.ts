import type { TaskConfig } from 'payload'
import { pollAllManagedSites } from '../services/pollingService'

export const MULTISITES_POLL_TASK_SLUG = 'multisites:poll-sites' as const
export const MULTISITES_HUB_QUEUE = 'multisites-hub' as const

export function buildPollSitesTask(intervalMinutes = 5): TaskConfig<any> {
  const safeMinutes = Math.max(1, Math.min(59, Math.floor(intervalMinutes)))
  const cron = safeMinutes === 1 ? '* * * * *' : `*/${safeMinutes} * * * *`

  return {
    slug: MULTISITES_POLL_TASK_SLUG,
    interfaceName: 'TaskMultisitesPollSites',
    label: 'Multisites · Poll Managed Sites Health & TLS',
    schedule: [
      {
        cron,
        queue: MULTISITES_HUB_QUEUE,
      },
    ],
    inputSchema: [
      {
        name: 'includeFullSummary',
        type: 'checkbox',
        defaultValue: false,
      },
    ],
    outputSchema: [
      { name: 'polled', type: 'number' },
      { name: 'online', type: 'number' },
      { name: 'offline', type: 'number' },
      { name: 'degraded', type: 'number' },
    ],
    handler: async ({ input, req }) => {
      const includeFullSummary = Boolean(
        (input as Record<string, unknown> | undefined)?.includeFullSummary,
      )
      const res = await pollAllManagedSites(req.payload, { includeFullSummary })
      return { output: res }
    },
  }
}
