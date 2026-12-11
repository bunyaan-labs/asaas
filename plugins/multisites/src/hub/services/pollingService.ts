import type { Payload } from 'payload'
import type {
  BaselineVersions,
  InstalledVersions,
  PostureAuditResult,
  SecurityAdvisory,
  SecurityFinding,
  SiteStatus,
  SiteSummaryPayload,
} from '../../types'
import { dispatchMultisitesAlert } from '../realtime/alertDispatcher'
import { MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel } from '../realtime/channels'
import { liveBroadcaster } from '../realtime/liveBroadcaster'
import {
  computeIncidentFingerprint,
  refreshSiteOpenIncidentCount,
  upsertSecurityIncident,
} from './incidentDeduplicator'
import { callSpokeEndpoint, getManagedSiteDecrypted } from './spokeClient'
import { evaluateSiteVersions } from './versionEvaluator'

export type PostureSyncScope = 'hub' | 'spoke' | 'heartbeat' | 'advisories' | 'all'

const SSL_ALERT_COOLDOWN_MS = 24 * 60 * 60 * 1000
const sslAlertCooldowns = new Map<
  string,
  { sentAt: number; severity: 'critical' | 'high'; days: number }
>()

export function resetSslAlertCooldowns(): void {
  sslAlertCooldowns.clear()
}

function isPostureCodeInScope(code: string, scope: PostureSyncScope): boolean {
  if (scope === 'all') return true
  if (scope === 'hub') return code === 'SEC_SSL_EXPIRING' || code === 'SEC_PACKAGE_ADVISORY'
  if (scope === 'advisories') return code === 'SEC_PACKAGE_ADVISORY'
  if (scope === 'spoke') return code !== 'SEC_SSL_EXPIRING' && code !== 'SEC_PACKAGE_ADVISORY'
  // 'heartbeat' includes spoke posture findings + package advisories, excluding Hub-probed TLS
  return code !== 'SEC_SSL_EXPIRING'
}

function getSiteAlertOverrides(siteDoc: Record<string, unknown>): string[] | undefined {
  return Array.isArray(siteDoc.alertChannelOverrides)
    ? (siteDoc.alertChannelOverrides as string[])
    : undefined
}

async function readHubSettings(payload: Payload): Promise<Record<string, unknown>> {
  try {
    return (
      ((await (payload.findGlobal as any)({
        slug: 'multisites-hub-settings',
        overrideAccess: true,
      })) as Record<string, unknown>) ?? {}
    )
  } catch {
    return {}
  }
}

export async function syncPostureFindingsForSite(
  payload: Payload,
  siteDoc: Record<string, unknown>,
  findings: SecurityFinding[],
  suppressAlerts = false,
  managedScope: PostureSyncScope = 'all',
): Promise<void> {
  const siteId = String(siteDoc.siteId)
  const siteDocId = siteDoc.id as string | number
  const activeFingerprints = new Set<string>()

  for (const finding of findings) {
    activeFingerprints.add(computeIncidentFingerprint(siteId, finding.code, finding.keyDimension))
    await upsertSecurityIncident(payload, {
      siteDoc,
      finding,
      suppressAlert: suppressAlerts,
    })
  }

  // Auto-resolve stale open/investigating posture findings within this caller's scope
  try {
    const existingRes = await payload.find({
      collection: 'multisites-security-incidents' as any,
      where: {
        and: [
          { site: { equals: siteDocId } },
          { kind: { equals: 'posture' } },
          { status: { in: ['open', 'investigating'] } },
        ],
      },
      limit: 500,
      depth: 0,
      overrideAccess: true,
    })

    const nowIso = new Date().toISOString()
    const resolvedIds: Array<string | number> = []

    for (const doc of (existingRes?.docs ?? []) as Array<Record<string, unknown>>) {
      const code = String(doc.code ?? '')
      if (!isPostureCodeInScope(code, managedScope)) continue
      const fingerprint = String(doc.fingerprint ?? '')
      if (activeFingerprints.has(fingerprint)) continue

      await (payload.update as any)({
        collection: 'multisites-security-incidents',
        id: doc.id,
        data: {
          status: 'resolved',
          resolvedAt: nowIso,
          resolutionNote: 'Auto-resolved: finding no longer present in latest posture check.',
        },
        overrideAccess: true,
      })
      resolvedIds.push(doc.id as string | number)
    }

    if (resolvedIds.length > 0) {
      const openIncidents = await refreshSiteOpenIncidentCount(payload, siteDocId)
      for (const incidentId of resolvedIds) {
        await liveBroadcaster.broadcastEvent(payload, {
          event: 'multisites.incident.resolved',
          channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
          data: {
            incidentId,
            siteId,
            status: 'resolved',
            openIncidents,
            autoResolved: true,
          },
        })
      }
    }
  } catch {
    // Non-fatal: do not fail heartbeat/polling if auto-resolution query fails
  }
}

export async function pollSiteById(
  payload: Payload,
  idOrSiteId: string | number,
  options: { includeFullSummary?: boolean } = {},
): Promise<{
  ok: boolean
  siteId: string
  status: SiteStatus
  latencyMs?: number
  error?: string
}> {
  const siteDoc = await getManagedSiteDecrypted(payload, idOrSiteId)
  if (!siteDoc) {
    return { ok: false, siteId: String(idOrSiteId), status: 'offline', error: 'Site not found' }
  }

  const hubSettings = await readHubSettings(payload)
  const offlineThreshold = Math.max(1, Number(hubSettings.offlineFailureThreshold ?? 2))
  const sslWarningDays = Math.max(1, Number(hubSettings.sslWarningDays ?? 14))
  const baselineVersions = (hubSettings.baselineVersions as BaselineVersions) ?? {}
  const advisories = Array.isArray(hubSettings.securityAdvisories)
    ? (hubSettings.securityAdvisories as SecurityAdvisory[])
    : []

  const previousStatus = String(siteDoc.status ?? 'pending') as SiteStatus
  const siteId = String(siteDoc.siteId)
  const siteName = String(siteDoc.name ?? siteId)
  const siteDocId = siteDoc.id as string | number
  const nowIso = new Date().toISOString()

  const apiPath = options.includeFullSummary ? '/api/multisites/summary' : '/api/multisites/health'
  const probe = await callSpokeEndpoint<Record<string, unknown>>(payload, siteDoc, {
    method: 'GET',
    apiPath,
    inspectTls: true,
  })

  if (!probe.ok || !probe.data) {
    const nextFailures = (Number(siteDoc.consecutiveFailures) || 0) + 1
    const nextStatus: SiteStatus =
      previousStatus === 'paused'
        ? 'paused'
        : nextFailures >= offlineThreshold
          ? 'offline'
          : previousStatus === 'pending'
            ? 'pending'
            : 'degraded'

    await (payload.update as any)({
      collection: 'multisites-sites',
      id: siteDocId,
      data: {
        status: nextStatus,
        lastLatencyMs: probe.latencyMs,
        consecutiveFailures: nextFailures,
      },
      overrideAccess: true,
    })

    await (payload.create as any)({
      collection: 'multisites-health-checks',
      data: {
        site: siteDocId,
        checkedAt: nowIso,
        source: 'poll',
        status: nextStatus,
        httpStatus: probe.status,
        latencyMs: probe.latencyMs,
        dbOk: false,
        sslDaysRemaining: probe.tls?.daysRemaining,
        errorMessage: probe.error,
      },
      overrideAccess: true,
    })

    if (nextStatus !== previousStatus) {
      await liveBroadcaster.broadcastEvent(payload, {
        event: 'multisites.site.status_changed',
        channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
        data: {
          siteId,
          siteName,
          previousStatus,
          status: nextStatus,
          latencyMs: probe.latencyMs,
          reason: probe.error,
          checkedAt: nowIso,
        },
      })

      if (nextStatus === 'offline') {
        await dispatchMultisitesAlert(payload, {
          kind: 'site_offline',
          siteId,
          siteName,
          siteDocId,
          siteUrl: String(siteDoc.url ?? ''),
          severity: 'critical',
          alertChannelOverrides: getSiteAlertOverrides(siteDoc),
          vars: {
            failures: nextFailures,
            error: probe.error ?? `HTTP ${probe.status}`,
          },
        })
      }
    }

    return {
      ok: false,
      siteId,
      status: nextStatus,
      latencyMs: probe.latencyMs,
      error: probe.error,
    }
  }

  const healthObj =
    options.includeFullSummary && probe.data.health
      ? (probe.data.health as Record<string, unknown>)
      : probe.data

  const dbOk = healthObj.dbOk !== false
  const maintenanceMode = healthObj.maintenanceMode === true
  const rawVersions = (
    options.includeFullSummary ? probe.data.versions : healthObj.versions ?? siteDoc.installedVersions
  ) as InstalledVersions | undefined

  const versionEval = evaluateSiteVersions(rawVersions, baselineVersions, advisories)

  const sslDaysRemaining = probe.tls?.daysRemaining
  const sslExpiresAt = probe.tls?.expiresAt

  const nextStatus: SiteStatus =
    previousStatus === 'paused'
      ? 'paused'
      : maintenanceMode
        ? 'maintenance'
        : dbOk
          ? 'online'
          : 'degraded'

  const updateFields: Record<string, unknown> = {
    status: nextStatus,
    lastSeenAt: nowIso,
    lastLatencyMs: probe.latencyMs,
    consecutiveFailures: 0,
    versionStatus: versionEval.versionStatus,
    ...(rawVersions ? { installedVersions: rawVersions } : {}),
    ...(sslExpiresAt ? { sslExpiresAt } : {}),
    ...(typeof sslDaysRemaining === 'number' ? { sslDaysRemaining } : {}),
  }

  let spokePostureFindings: SecurityFinding[] | null = null
  if (options.includeFullSummary) {
    const summaryData = probe.data as unknown as SiteSummaryPayload & {
      postureFindings?: SecurityFinding[]
    }
    updateFields.latestSummary = summaryData
    if (typeof summaryData.securityScore === 'number') {
      updateFields.securityScore = summaryData.securityScore
    }
    if (typeof summaryData.openPostureIssues === 'number') {
      updateFields.openPostureIssues = summaryData.openPostureIssues
    }
    if (Array.isArray(summaryData.postureFindings)) {
      spokePostureFindings = summaryData.postureFindings
    }
  }

  await (payload.update as any)({
    collection: 'multisites-sites',
    id: siteDocId,
    data: updateFields,
    overrideAccess: true,
  })

  await (payload.create as any)({
    collection: 'multisites-health-checks',
    data: {
      site: siteDocId,
      checkedAt: nowIso,
      source: 'poll',
      status: nextStatus,
      httpStatus: probe.status,
      latencyMs: probe.latencyMs,
      dbOk,
      storageOk: healthObj.storageOk !== false,
      memoryRssMb: healthObj.memoryRssMb,
      uptimeSeconds: healthObj.uptimeSeconds,
      sslDaysRemaining,
    },
    overrideAccess: true,
  })

  // Check SSL expiry & package advisories
  const hubPostureFindings: SecurityFinding[] = [...versionEval.advisoryFindings]
  if (typeof sslDaysRemaining === 'number' && sslDaysRemaining <= sslWarningDays) {
    const sslSeverity: 'critical' | 'high' = sslDaysRemaining < 5 ? 'critical' : 'high'
    hubPostureFindings.push({
      code: 'SEC_SSL_EXPIRING',
      kind: 'posture',
      severity: sslSeverity,
      title: `TLS certificate expiring in ${sslDaysRemaining} day(s)`,
      description: `The SSL certificate for ${siteDoc.url} expires at ${sslExpiresAt ?? 'soon'}.`,
      recommendation: 'Verify automated ACME / Let’s Encrypt certificate renewal immediately.',
      keyDimension: 'tls',
      evidence: { sslDaysRemaining, sslExpiresAt, issuer: probe.tls?.issuer },
    })

    const prevCooldown = sslAlertCooldowns.get(siteId)
    const nowMs = Date.now()
    const shouldDispatchSslAlert =
      !prevCooldown ||
      nowMs - prevCooldown.sentAt >= SSL_ALERT_COOLDOWN_MS ||
      (prevCooldown.severity !== 'critical' && sslSeverity === 'critical') ||
      (sslDaysRemaining <= 1 && prevCooldown.days > 1)

    if (shouldDispatchSslAlert) {
      sslAlertCooldowns.set(siteId, {
        sentAt: nowMs,
        severity: sslSeverity,
        days: sslDaysRemaining,
      })
      await dispatchMultisitesAlert(payload, {
        kind: 'ssl_expiring',
        siteId,
        siteName,
        siteDocId,
        siteUrl: String(siteDoc.url ?? ''),
        severity: sslSeverity,
        alertChannelOverrides: getSiteAlertOverrides(siteDoc),
        vars: { days: sslDaysRemaining },
      })
    }
  } else if (typeof sslDaysRemaining === 'number' && sslDaysRemaining > sslWarningDays) {
    sslAlertCooldowns.delete(siteId)
  }

  const combinedFindings = spokePostureFindings
    ? [...hubPostureFindings, ...spokePostureFindings]
    : hubPostureFindings
  const syncScope: PostureSyncScope = spokePostureFindings
    ? typeof sslDaysRemaining === 'number'
      ? 'all'
      : 'heartbeat'
    : typeof sslDaysRemaining === 'number'
      ? 'hub'
      : 'advisories'

  await syncPostureFindingsForSite(
    payload,
    siteDoc,
    combinedFindings,
    false,
    syncScope,
  )

  await liveBroadcaster.broadcastEvent(payload, {
    event: 'multisites.site.health_tick',
    channels: [getMultisitesSiteChannel(siteId)],
    data: {
      siteId,
      checkedAt: nowIso,
      latencyMs: probe.latencyMs,
      dbOk,
      memoryRssMb: healthObj.memoryRssMb,
      uptimeSeconds: healthObj.uptimeSeconds,
      sslDaysRemaining,
    },
  })

  if (options.includeFullSummary) {
    await liveBroadcaster.broadcastEvent(payload, {
      event: 'multisites.summary.refreshed',
      channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
      data: {
        siteId,
        latestSummary: updateFields.latestSummary,
        installedVersions: rawVersions,
        versionStatus: versionEval.versionStatus,
        securityScore: updateFields.securityScore ?? siteDoc.securityScore,
        checkedAt: nowIso,
      },
    })
  }

  if (nextStatus !== previousStatus) {
    await liveBroadcaster.broadcastEvent(payload, {
      event: 'multisites.site.status_changed',
      channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
      data: {
        siteId,
        siteName,
        previousStatus,
        status: nextStatus,
        latencyMs: probe.latencyMs,
        sslDaysRemaining,
        checkedAt: nowIso,
      },
    })

    if (previousStatus === 'offline' && nextStatus === 'online') {
      await dispatchMultisitesAlert(payload, {
        kind: 'site_recovered',
        siteId,
        siteName,
        siteDocId,
        siteUrl: String(siteDoc.url ?? ''),
        severity: 'info',
        alertChannelOverrides: getSiteAlertOverrides(siteDoc),
        vars: { latencyMs: probe.latencyMs },
      })
    } else if (nextStatus === 'degraded' && previousStatus === 'online') {
      await dispatchMultisitesAlert(payload, {
        kind: 'site_degraded',
        siteId,
        siteName,
        siteDocId,
        siteUrl: String(siteDoc.url ?? ''),
        severity: 'warning',
        alertChannelOverrides: getSiteAlertOverrides(siteDoc),
        vars: { reason: !dbOk ? 'Database probe failed' : 'Health degraded' },
      })
    }
  }

  return {
    ok: true,
    siteId,
    status: nextStatus,
    latencyMs: probe.latencyMs,
  }
}

export async function runRemoteAuditForSite(
  payload: Payload,
  idOrSiteId: string | number,
): Promise<{ ok: boolean; audit?: PostureAuditResult; error?: string }> {
  const siteDoc = await getManagedSiteDecrypted(payload, idOrSiteId)
  if (!siteDoc) return { ok: false, error: 'Site not found' }

  const res = await callSpokeEndpoint<PostureAuditResult>(payload, siteDoc, {
    method: 'POST',
    apiPath: '/api/multisites/audit',
  })

  if (!res.ok || !res.data) {
    return { ok: false, error: res.error ?? 'Audit failed' }
  }

  await (payload.update as any)({
    collection: 'multisites-sites',
    id: siteDoc.id,
    data: {
      securityScore: res.data.score,
      openPostureIssues: res.data.findings.length,
    },
    overrideAccess: true,
  })

  await syncPostureFindingsForSite(payload, siteDoc, res.data.findings, true, 'spoke')

  return { ok: true, audit: res.data }
}

export async function pollAllManagedSites(
  payload: Payload,
  options: { includeFullSummary?: boolean; force?: boolean } = {},
): Promise<{ polled: number; online: number; offline: number; degraded: number }> {
  const [hubSettings, sitesRes] = await Promise.all([
    readHubSettings(payload),
    payload.find({
      collection: 'multisites-sites' as any,
      where: {
        and: [{ pollEnabled: { not_equals: false } }, { status: { not_equals: 'paused' } }],
      },
      limit: 500,
      depth: 0,
      overrideAccess: true,
    }),
  ])

  const defaultIntervalMin = Math.max(1, Number(hubSettings.defaultPollIntervalMinutes ?? 5))
  const nowMs = Date.now()
  const allSites = (sitesRes?.docs ?? []) as Array<Record<string, unknown>>
  const dueSites = options.force
    ? allSites
    : allSites.filter((site) => {
        const intervalMin = Math.max(1, Number(site.pollIntervalMinutes ?? defaultIntervalMin))
        const lastSeenMs = site.lastSeenAt ? new Date(String(site.lastSeenAt)).getTime() : 0
        if (!lastSeenMs || Number.isNaN(lastSeenMs)) return true
        return nowMs - lastSeenMs >= intervalMin * 60_000 - 15_000
      })

  let online = 0
  let offline = 0
  let degraded = 0

  for (let i = 0; i < dueSites.length; i += 4) {
    const batch = dueSites.slice(i, i + 4)
    const results = await Promise.all(
      batch.map((site) =>
        pollSiteById(payload, site.id as string | number, {
          includeFullSummary: options.includeFullSummary,
        }),
      ),
    )
    for (const r of results) {
      if (r.status === 'online' || r.status === 'maintenance') online += 1
      else if (r.status === 'offline') offline += 1
      else degraded += 1
    }
  }

  return {
    polled: dueSites.length,
    online,
    offline,
    degraded,
  }
}
