import type { Endpoint } from 'payload'
import {
  HeartbeatPayloadSchema,
  SecurityFindingSchema,
  type BaselineVersions,
  type SecurityAdvisory,
  type SecurityFinding,
  type SiteStatus,
} from '../../types'
import { MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel } from '../realtime/channels'
import { dispatchMultisitesAlert } from '../realtime/alertDispatcher'
import { liveBroadcaster } from '../realtime/liveBroadcaster'
import { syncPostureFindingsForSite } from '../services/pollingService'
import { applyMetricsDeltaToSummary, computeFleetTotals } from '../services/summaryAggregator'
import { evaluateSiteVersions } from '../services/versionEvaluator'
import { hasActiveHubViewers } from '../services/viewerTracker'
import { authenticateSpokeRequest } from './verifySpokeRequest'

export function createIngestHeartbeatEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/heartbeat',
    method: 'post',
    handler: async (req) => {
      const auth = await authenticateSpokeRequest(req)
      if (!auth.ok) return auth.response

      const parsed = HeartbeatPayloadSchema.safeParse(auth.context.json)
      if (!parsed.success) {
        return Response.json(
          { error: 'Invalid heartbeat payload', details: parsed.error.issues },
          { status: 400 },
        )
      }

      const data = parsed.data
      const { siteDoc, siteId } = auth.context
      const siteDocId = siteDoc.id as string | number
      const siteName = String(siteDoc.name ?? siteId)
      const nowIso = new Date().toISOString()
      const liveViewerActive = hasActiveHubViewers()

      // Lightweight 30s active-visitor pulse (no full DB history bloat)
      if (data.isPulseOnly) {
        const activeVisitors =
          typeof data.activeVisitors === 'number'
            ? data.activeVisitors
            : data.health.activeVisitors ?? 0

        const updatedSummary = applyMetricsDeltaToSummary(siteDoc.latestSummary, {
          activeVisitors,
        })

        await (req.payload.update as any)({
          collection: 'multisites-sites',
          id: siteDocId,
          data: {
            lastSeenAt: nowIso,
            latestSummary: updatedSummary,
          },
          overrideAccess: true,
        })

        const sitesRes = await req.payload.find({
          collection: 'multisites-sites' as any,
          limit: 500,
          depth: 0,
          overrideAccess: true,
        })
        const fleetTotals = computeFleetTotals((sitesRes?.docs ?? []) as Array<Record<string, unknown>>)

        liveBroadcaster.queueMetricsDelta(req.payload, {
          siteId,
          siteName,
          delta: { activeVisitors },
          latestSummary: updatedSummary,
          fleetTotals,
        })

        return Response.json({ ok: true, liveViewerActive })
      }

      // Full periodic heartbeat
      let hubSettings: Record<string, unknown> = {}
      try {
        hubSettings =
          ((await (req.payload.findGlobal as any)({
            slug: 'multisites-hub-settings',
            overrideAccess: true,
          })) as Record<string, unknown>) ?? {}
      } catch {
        hubSettings = {}
      }

      const previousStatus = String(siteDoc.status ?? 'pending') as SiteStatus
      const nextStatus: SiteStatus =
        previousStatus === 'paused'
          ? 'paused'
          : data.health.maintenanceMode
            ? 'maintenance'
            : data.health.dbOk
              ? 'online'
              : 'degraded'

      const resolvedSsoEnabled =
        siteDoc.ssoEnabled === false ? false : data.health.ssoEnabled

      const versionEval = evaluateSiteVersions(
        data.versions ?? (siteDoc.installedVersions as any),
        (hubSettings.baselineVersions as BaselineVersions) ?? {},
        Array.isArray(hubSettings.securityAdvisories)
          ? (hubSettings.securityAdvisories as SecurityAdvisory[])
          : [],
      )

      const extraJson = auth.context.json as Record<string, unknown> | null
      const securityScore =
        typeof extraJson?.securityScore === 'number' ? extraJson.securityScore : siteDoc.securityScore
      const openPostureIssues =
        typeof extraJson?.openPostureIssues === 'number'
          ? extraJson.openPostureIssues
          : siteDoc.openPostureIssues

      const latestSummary = {
        siteId,
        collectedAt: data.sentAt,
        health: data.health,
        versions: data.versions ?? siteDoc.installedVersions,
        metrics: data.metrics ?? {},
        securityScore,
        openPostureIssues,
      }

      await (req.payload.update as any)({
        collection: 'multisites-sites',
        id: siteDocId,
        data: {
          status: nextStatus,
          lastSeenAt: nowIso,
          consecutiveFailures: 0,
          ssoEnabled: resolvedSsoEnabled,
          versionStatus: versionEval.versionStatus,
          latestSummary,
          ...(data.versions ? { installedVersions: data.versions } : {}),
          ...(typeof securityScore === 'number' ? { securityScore } : {}),
          ...(typeof openPostureIssues === 'number' ? { openPostureIssues } : {}),
        },
        overrideAccess: true,
      })

      await (req.payload.create as any)({
        collection: 'multisites-health-checks',
        data: {
          site: siteDocId,
          checkedAt: nowIso,
          source: 'heartbeat',
          status: nextStatus,
          dbOk: data.health.dbOk,
          storageOk: data.health.storageOk ?? true,
          memoryRssMb: data.health.memoryRssMb,
          uptimeSeconds: data.health.uptimeSeconds,
        },
        overrideAccess: true,
      })

      // Sync posture findings & advisory findings, auto-resolving any stale findings in scope
      const hasSpokeFindings = Array.isArray(extraJson?.findings)
      const incomingFindings: SecurityFinding[] = [...versionEval.advisoryFindings]
      if (hasSpokeFindings) {
        for (const f of extraJson.findings as unknown[]) {
          const parsedFinding = SecurityFindingSchema.safeParse(f)
          if (parsedFinding.success) incomingFindings.push(parsedFinding.data)
        }
      }
      await syncPostureFindingsForSite(
        req.payload,
        siteDoc,
        incomingFindings,
        true,
        hasSpokeFindings ? 'heartbeat' : 'advisories',
      )

      await liveBroadcaster.broadcastEvent(req.payload, {
        event: 'multisites.summary.refreshed',
        channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
        data: {
          siteId,
          siteName,
          status: nextStatus,
          latestSummary,
          installedVersions: data.versions,
          versionStatus: versionEval.versionStatus,
          securityScore,
          checkedAt: nowIso,
        },
      })

      if (nextStatus !== previousStatus) {
        await liveBroadcaster.broadcastEvent(req.payload, {
          event: 'multisites.site.status_changed',
          channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
          data: {
            siteId,
            siteName,
            previousStatus,
            status: nextStatus,
            checkedAt: nowIso,
          },
        })

        if (previousStatus === 'offline' && nextStatus === 'online') {
          await dispatchMultisitesAlert(req.payload, {
            kind: 'site_recovered',
            siteId,
            siteName,
            siteDocId,
            siteUrl: String(siteDoc.url ?? ''),
            severity: 'info',
            alertChannelOverrides: Array.isArray(siteDoc.alertChannelOverrides)
              ? (siteDoc.alertChannelOverrides as string[])
              : undefined,
            vars: { latencyMs: 0 },
          })
        }
      }

      return Response.json({
        ok: true,
        status: nextStatus,
        liveViewerActive,
      })
    },
  }
}
