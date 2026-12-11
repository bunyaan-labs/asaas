import type { Payload, TaskConfig } from 'payload'
import { resolveAgentCredentials } from '../../utils/agentCredentials'
import { getMultisitesOptions } from '../../utils/config'
import { collectFullSiteSummary } from '../collectors'
import { runPostureAudit } from '../security/postureScanner'
import { pushToHub } from '../services/hubPushClient'

export const MULTISITES_HEARTBEAT_TASK_SLUG = 'multisites:heartbeat' as const
export const MULTISITES_AGENT_QUEUE = 'multisites-agent' as const

export async function sendAgentHeartbeat(payload: Payload): Promise<{
  sent: boolean
  liveViewerActive?: boolean
  error?: string
}> {
  const creds = await resolveAgentCredentials(payload)
  if (!creds.hubUrl || !creds.siteId || !creds.signingSecret) {
    return { sent: false, error: 'Agent not paired/configured' }
  }

  const [summary, audit] = await Promise.all([
    collectFullSiteSummary(payload, creds.siteId),
    runPostureAudit(payload, creds.siteId),
  ])

  const res = await pushToHub(payload, '/api/multisites/hub/heartbeat', {
    siteId: creds.siteId,
    sentAt: new Date().toISOString(),
    health: summary.health,
    versions: summary.versions,
    metrics: summary.metrics,
    securityScore: audit.score,
    openPostureIssues: audit.findings.length,
    findings: audit.findings,
  })

  const opts = getMultisitesOptions(payload)
  if (opts?.agent.useDbConfig !== false) {
    try {
      await (payload.updateGlobal as any)({
        slug: 'multisites-agent-settings',
        data: {
          lastHeartbeatAt: new Date().toISOString(),
          lastHeartbeatStatus: res.ok ? 'ok' : `error: ${res.error ?? res.status ?? 'unknown'}`,
        },
        overrideAccess: true,
      })
    } catch {
      // Ignore if DB global isn't ready
    }
  }

  return {
    sent: res.ok,
    liveViewerActive: Boolean(res.data?.liveViewerActive),
    error: res.error,
  }
}

export function buildHeartbeatTask(intervalMinutes = 5): TaskConfig<any> {
  const safeMinutes = Math.max(1, Math.min(59, Math.floor(intervalMinutes)))
  const cron = safeMinutes === 1 ? '* * * * *' : `*/${safeMinutes} * * * *`

  return {
    slug: MULTISITES_HEARTBEAT_TASK_SLUG,
    interfaceName: 'TaskMultisitesHeartbeat',
    label: 'Multisites · Send Agent Heartbeat to Hub',
    schedule: [
      {
        cron,
        queue: MULTISITES_AGENT_QUEUE,
      },
    ],
    inputSchema: [],
    outputSchema: [
      { name: 'sent', type: 'checkbox' },
      { name: 'error', type: 'text' },
    ],
    handler: async ({ req }) => {
      const result = await sendAgentHeartbeat(req.payload)
      return {
        output: {
          sent: result.sent,
          error: result.error ?? null,
        },
      }
    },
  }
}
