import type { Endpoint } from 'payload'
import { NetworkEventInputSchema } from '../../types'
import { getMultisitesOptions } from '../../utils/config'
import { dispatchMultisitesAlert } from '../realtime/alertDispatcher'
import { MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel } from '../realtime/channels'
import { liveBroadcaster } from '../realtime/liveBroadcaster'
import { applyMetricsDeltaToSummary, computeFleetTotals } from '../services/summaryAggregator'
import { hasActiveHubViewers } from '../services/viewerTracker'
import { authenticateSpokeRequest } from './verifySpokeRequest'

export function createIngestEventEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/events',
    method: 'post',
    handler: async (req) => {
      const auth = await authenticateSpokeRequest(req)
      if (!auth.ok) return auth.response

      const parsed = NetworkEventInputSchema.safeParse(auth.context.json)
      if (!parsed.success) {
        return Response.json(
          { error: 'Invalid event payload', details: parsed.error.issues },
          { status: 400 },
        )
      }

      const event = parsed.data
      const { siteDoc, siteId } = auth.context
      const siteDocId = siteDoc.id as string | number
      const siteName = String(siteDoc.name ?? siteId)
      const occurredAt = event.occurredAt ?? new Date().toISOString()

      const created = (await (req.payload.create as any)({
        collection: 'multisites-events',
        data: {
          site: siteDocId,
          category: event.category,
          eventType: event.eventType,
          severity: event.severity,
          title: event.title,
          summary: event.summary,
          actor: event.actor,
          entityCollection: event.entityCollection,
          entityId: event.entityId,
          deepLinkPath: event.deepLinkPath,
          metricsDelta: event.metricsDelta,
          metadata: event.metadata,
          occurredAt,
          acknowledged: false,
        },
        overrideAccess: true,
      })) as Record<string, unknown>

      let updatedSummary: Record<string, unknown> | undefined
      if (event.metricsDelta) {
        updatedSummary = applyMetricsDeltaToSummary(siteDoc.latestSummary, event.metricsDelta)
        await (req.payload.update as any)({
          collection: 'multisites-sites',
          id: siteDocId,
          data: {
            lastSeenAt: occurredAt,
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
        const fleetTotals = computeFleetTotals(
          (sitesRes?.docs ?? []) as Array<Record<string, unknown>>,
        )
        const opts = getMultisitesOptions(req.payload)

        liveBroadcaster.queueMetricsDelta(req.payload, {
          siteId,
          siteName,
          delta: event.metricsDelta,
          latestSummary: updatedSummary,
          fleetTotals,
          coalesceWindowMs: opts?.hub.realtime.coalesceWindowMs ?? 1000,
        })
      }

      await liveBroadcaster.broadcastEvent(req.payload, {
        event: 'multisites.event.created',
        channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
        data: {
          eventId: created.id,
          siteId,
          siteName,
          category: event.category,
          eventType: event.eventType,
          severity: event.severity,
          title: event.title,
          summary: event.summary,
          deepLinkPath: event.deepLinkPath,
          occurredAt,
        },
      })

      if (event.notifyAdmins || event.severity === 'error') {
        await dispatchMultisitesAlert(req.payload, {
          kind: 'network_event',
          siteId,
          siteName,
          siteDocId,
          siteUrl: String(siteDoc.url ?? ''),
          title: `[${siteName}] ${event.title}`,
          body: event.summary ?? event.title,
          severity: event.severity === 'error' ? 'high' : 'info',
          forceNotify: Boolean(event.notifyAdmins),
          alertChannelOverrides: Array.isArray(siteDoc.alertChannelOverrides)
            ? (siteDoc.alertChannelOverrides as string[])
            : undefined,
          deepLinkUrl: `/admin/multisites/events`,
        })
      }

      return Response.json({
        ok: true,
        id: created.id,
        liveViewerActive: hasActiveHubViewers(),
      })
    },
  }
}
