import type { Endpoint } from 'payload'
import { SecurityFindingSchema } from '../../types'
import { upsertSecurityIncident } from '../services/incidentDeduplicator'
import { hasActiveHubViewers } from '../services/viewerTracker'
import { authenticateSpokeRequest } from './verifySpokeRequest'

export function createIngestIncidentEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/incidents',
    method: 'post',
    handler: async (req) => {
      const auth = await authenticateSpokeRequest(req)
      if (!auth.ok) return auth.response

      const rawFinding = auth.context.json?.finding ?? auth.context.json
      const parsed = SecurityFindingSchema.safeParse(rawFinding)
      if (!parsed.success) {
        return Response.json(
          { error: 'Invalid security finding payload', details: parsed.error.issues },
          { status: 400 },
        )
      }

      const result = await upsertSecurityIncident(req.payload, {
        siteDoc: auth.context.siteDoc,
        finding: parsed.data,
      })

      return Response.json({
        ok: true,
        action: result.action,
        incidentId: result.incident.id,
        openIncidents: result.openIncidentsCount,
        liveViewerActive: hasActiveHubViewers(),
      })
    },
  }
}
