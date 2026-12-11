import type { Endpoint } from 'payload'
import { getMultisitesOptions, isHubSuperAdmin } from '../../utils/config'
import { MULTISITES_FLEET_CHANNEL, MULTISITES_PRESENCE_CHANNEL, getMultisitesSiteChannel } from '../realtime/channels'
import { getBunyaanRealtimeCloudStatus } from '../realtime/cloudBridge'
import { pollAllManagedSites, pollSiteById } from '../services/pollingService'
import { computeFleetTotals } from '../services/summaryAggregator'
import { markHubViewerActive } from '../services/viewerTracker'

export function createLiveSnapshotEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/live-snapshot',
    method: 'get',
    handler: async (req) => {
      if (!(await isHubSuperAdmin(req))) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const userKey = String((req.user as any)?.id || (req.user as any)?.email || 'admin')
      markHubViewerActive(userKey, 45_000)

      let since: string | null = null
      let siteIdFilter: string | null = null
      let forcePoll = false
      try {
        const sp = new URL(req.url || '', 'http://localhost').searchParams
        since = sp.get('since')
        siteIdFilter = sp.get('siteId')
        forcePoll = sp.get('poll') === '1'
      } catch {
        // ignore URL parse error
      }

      if (forcePoll) {
        try {
          if (siteIdFilter) {
            await pollSiteById(req.payload, siteIdFilter, { includeFullSummary: true })
          } else {
            await pollAllManagedSites(req.payload, { includeFullSummary: true, force: true })
          }
        } catch {
          // Non-blocking: still return current DB snapshot if live poll throws
        }
      }

      const [cloudStatus, hubSettings, sitesRes] = await Promise.all([
        getBunyaanRealtimeCloudStatus(req.payload),
        (req.payload.findGlobal as any)({
          slug: 'multisites-hub-settings',
          overrideAccess: true,
        }).catch(() => ({})),
        req.payload.find({
          collection: 'multisites-sites' as any,
          limit: 1000,
          sort: 'name',
          depth: 0,
          overrideAccess: true,
        }),
      ])

      const allSites = (sitesRes?.docs ?? []) as Array<Record<string, unknown>>
      const sslWarningDays = Number((hubSettings as any)?.sslWarningDays ?? 14)
      const fleetTotals = computeFleetTotals(allSites, sslWarningDays)

      const eventWhere: Record<string, any> = {}
      if (since) eventWhere.occurredAt = { greater_than: since }
      let matchedSite: Record<string, unknown> | undefined
      if (siteIdFilter) {
        matchedSite = allSites.find(
          (s) => String(s.id) === siteIdFilter || String(s.siteId) === siteIdFilter,
        )
        if (matchedSite) eventWhere.site = { equals: matchedSite.id }
      }

      const [eventsRes, incidentsRes] = await Promise.all([
        req.payload.find({
          collection: 'multisites-events' as any,
          where: Object.keys(eventWhere).length > 0 ? eventWhere : undefined,
          sort: '-occurredAt',
          limit: 50,
          depth: 1,
          overrideAccess: true,
        }),
        req.payload.find({
          collection: 'multisites-security-incidents' as any,
          where: {
            status: { in: ['open', 'investigating'] },
          },
          sort: '-lastSeenAt',
          limit: 50,
          depth: 1,
          overrideAccess: true,
        }),
      ])

      let criticalCount = (incidentsRes?.docs ?? []).filter(
        (d: any) => d.severity === 'critical',
      ).length
      try {
        const criticalWhere: any = {
          and: [
            { status: { in: ['open', 'investigating'] } },
            { severity: { equals: 'critical' } },
          ],
        }
        if (typeof (req.payload as any).count === 'function') {
          const countRes = await (req.payload as any).count({
            collection: 'multisites-security-incidents',
            where: criticalWhere,
            overrideAccess: true,
          })
          if (typeof countRes?.totalDocs === 'number') {
            criticalCount = countRes.totalDocs
          }
        } else if ((incidentsRes?.totalDocs ?? 0) > (incidentsRes?.docs?.length ?? 0)) {
          const critFind = await req.payload.find({
            collection: 'multisites-security-incidents' as any,
            where: criticalWhere,
            limit: 1,
            depth: 0,
            overrideAccess: true,
          })
          if (typeof critFind?.totalDocs === 'number') {
            criticalCount = critFind.totalDocs
          }
        }
      } catch {
        // Fallback to critical count computed from fetched incidents
      }
      fleetTotals.criticalIncidents = criticalCount

      const opts = getMultisitesOptions(req.payload)
      const sanitizedSites = allSites.map((s) => ({
        id: s.id,
        name: s.name,
        siteId: s.siteId,
        url: s.url,
        thumbnailUrl: s.thumbnailUrl,
        environment: s.environment,
        clientGroup: s.clientGroup,
        status: s.status,
        lastSeenAt: s.lastSeenAt,
        lastLatencyMs: s.lastLatencyMs,
        sslExpiresAt: s.sslExpiresAt,
        sslDaysRemaining: s.sslDaysRemaining,
        ssoEnabled: s.ssoEnabled,
        installedVersions: s.installedVersions,
        versionStatus: s.versionStatus,
        securityScore: s.securityScore,
        openPostureIssues: s.openPostureIssues,
        openIncidents: s.openIncidents,
        latestSummary: s.latestSummary,
      }))

      const channels: string[] = [MULTISITES_FLEET_CHANNEL]
      if (opts?.hub.realtime.enablePresence !== false) {
        channels.push(MULTISITES_PRESENCE_CHANNEL)
      }
      if (siteIdFilter) {
        channels.push(
          getMultisitesSiteChannel(
            matchedSite?.siteId ? String(matchedSite.siteId) : siteIdFilter,
          ),
        )
      }

      return Response.json(
        {
          serverTime: new Date().toISOString(),
          isReconnectDiff: Boolean(since),
          realtimeCloudActive: cloudStatus.active,
          notificationMode: cloudStatus.notificationMode,
          subscriptionStatus: cloudStatus.subscriptionStatus,
          realtimeReason: cloudStatus.reason,
          wsConfig: cloudStatus.active && cloudStatus.clientWsConfig
            ? {
                ...cloudStatus.clientWsConfig,
                channels,
              }
            : null,
          fleetTotals,
          sites: sanitizedSites,
          recentEvents: eventsRes?.docs ?? [],
          openIncidents: incidentsRes?.docs ?? [],
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'private, no-store' },
        },
      )
    },
  }
}
