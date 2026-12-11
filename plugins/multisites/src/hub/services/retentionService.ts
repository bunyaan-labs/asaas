import type { Payload } from 'payload'

export interface PruneHistoryResult {
  deletedHealthChecks: number
  deletedEvents: number
  deletedAuditLogs: number
}

export async function pruneMultisitesHistory(payload: Payload): Promise<PruneHistoryResult> {
  let healthRetentionDays = 30
  let eventsRetentionDays = 90
  let auditLogsRetentionDays = 365

  try {
    const settings = (await (payload.findGlobal as any)({
      slug: 'multisites-hub-settings',
      overrideAccess: true,
    })) as Record<string, any> | null

    if (typeof settings?.retentionDays?.healthChecks === 'number') {
      healthRetentionDays = Math.max(1, settings.retentionDays.healthChecks)
    }
    if (typeof settings?.retentionDays?.events === 'number') {
      eventsRetentionDays = Math.max(1, settings.retentionDays.events)
    }
    if (typeof settings?.retentionDays?.auditLogs === 'number') {
      auditLogsRetentionDays = Math.max(7, settings.retentionDays.auditLogs)
    }
  } catch {
    // Use defaults
  }

  const healthCutoff = new Date(Date.now() - healthRetentionDays * 86_400_000).toISOString()
  const eventsCutoff = new Date(Date.now() - eventsRetentionDays * 86_400_000).toISOString()
  const auditLogsCutoff = new Date(Date.now() - auditLogsRetentionDays * 86_400_000).toISOString()

  let deletedHealthChecks = 0
  let deletedEvents = 0
  let deletedAuditLogs = 0

  try {
    const res = await (payload.delete as any)({
      collection: 'multisites-health-checks',
      where: { checkedAt: { less_than: healthCutoff } },
      overrideAccess: true,
    })
    deletedHealthChecks = Array.isArray(res?.docs) ? res.docs.length : 0
  } catch {
    deletedHealthChecks = 0
  }

  try {
    const res = await (payload.delete as any)({
      collection: 'multisites-events',
      where: { occurredAt: { less_than: eventsCutoff } },
      overrideAccess: true,
    })
    deletedEvents = Array.isArray(res?.docs) ? res.docs.length : 0
  } catch {
    deletedEvents = 0
  }

  try {
    const res = await (payload.delete as any)({
      collection: 'multisites-audit-logs',
      where: { executedAt: { less_than: auditLogsCutoff } },
      overrideAccess: true,
    })
    deletedAuditLogs = Array.isArray(res?.docs) ? res.docs.length : 0
  } catch {
    deletedAuditLogs = 0
  }

  return { deletedHealthChecks, deletedEvents, deletedAuditLogs }
}
