import type { Endpoint } from 'payload'
import { isHubSuperAdmin } from '../../utils/config'
import { readRequestBody } from '../../utils/requestBody'
import { MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel } from '../realtime/channels'
import { liveBroadcaster } from '../realtime/liveBroadcaster'
import { refreshSiteOpenIncidentCount } from '../services/incidentDeduplicator'

export function createTriageIncidentEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/incidents/:id',
    method: 'patch',
    handler: async (req) => {
      if (!(await isHubSuperAdmin(req))) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const incidentId = (req.routeParams as Record<string, unknown> | undefined)?.id as
        | string
        | undefined
      if (!incidentId) {
        return Response.json({ error: 'Missing incident ID.' }, { status: 400 })
      }

      const { json } = await readRequestBody(req)
      const validStatuses = new Set(['open', 'investigating', 'resolved', 'muted'])

      if (json?.status !== undefined) {
        if (typeof json.status !== 'string' || !validStatuses.has(json.status)) {
          return Response.json(
            {
              error: `Invalid incident status. Expected one of: open, investigating, resolved, muted.`,
            },
            { status: 400 },
          )
        }
      }

      if (json?.resolutionNote !== undefined && typeof json.resolutionNote !== 'string') {
        return Response.json({ error: 'resolutionNote must be a string.' }, { status: 400 })
      }

      if (
        json?.assignedTo !== undefined &&
        json.assignedTo !== null &&
        typeof json.assignedTo !== 'string' &&
        typeof json.assignedTo !== 'number'
      ) {
        return Response.json(
          { error: 'assignedTo must be a user ID or null.' },
          { status: 400 },
        )
      }

      const status = typeof json?.status === 'string' ? json.status : undefined
      const resolutionNote = typeof json?.resolutionNote === 'string' ? json.resolutionNote : undefined
      const assignedTo = json?.assignedTo as string | number | null | undefined
      const muteDays = typeof json?.muteDays === 'number' ? Math.max(1, json.muteDays) : 7

      const updateData: Record<string, unknown> = {}
      if (status) {
        updateData.status = status
        if (status === 'resolved') {
          updateData.resolvedBy = (req.user as any)?.id
          updateData.resolvedAt = new Date().toISOString()
        } else if (status === 'muted') {
          updateData.mutedUntil = new Date(Date.now() + muteDays * 86_400_000).toISOString()
        } else {
          updateData.mutedUntil = null
        }
      }
      if (resolutionNote !== undefined) updateData.resolutionNote = resolutionNote
      if (assignedTo !== undefined) updateData.assignedTo = assignedTo

      if (Object.keys(updateData).length === 0) {
        return Response.json(
          { error: 'No valid triage fields provided (status, resolutionNote, or assignedTo).' },
          { status: 400 },
        )
      }

      const existing = (await (req.payload.findByID as any)({
        collection: 'multisites-security-incidents',
        id: incidentId,
        depth: 1,
        overrideAccess: true,
      }).catch(() => null)) as Record<string, any> | null

      if (!existing) {
        return Response.json({ error: 'Incident not found.' }, { status: 404 })
      }

      const updated = (await (req.payload.update as any)({
        collection: 'multisites-security-incidents',
        id: incidentId,
        data: updateData,
        overrideAccess: true,
      })) as Record<string, unknown>

      const siteDoc = typeof existing.site === 'object' && existing.site ? existing.site : null
      const siteDocId = siteDoc ? siteDoc.id : existing.site
      const siteId = siteDoc?.siteId ? String(siteDoc.siteId) : String(siteDocId)

      const openIncidents = await refreshSiteOpenIncidentCount(req.payload, siteDocId)

      await liveBroadcaster.broadcastEvent(req.payload, {
        event:
          updateData.status === 'resolved' || updateData.status === 'muted'
            ? 'multisites.incident.resolved'
            : 'multisites.incident.escalated',
        channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
        data: {
          incidentId: updated.id,
          siteId,
          status: updated.status,
          openIncidents,
        },
      })

      return Response.json({ ok: true, incident: updated, openIncidents })
    },
  }
}
