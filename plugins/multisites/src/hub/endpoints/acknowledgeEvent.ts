import type { Endpoint } from 'payload'
import { isHubSuperAdmin } from '../../utils/config'
import { readRequestBody } from '../../utils/requestBody'

/**
 * Hub Super Admin endpoint to mark a network event as acknowledged (or unacknowledged).
 */
export function createAcknowledgeEventEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/events/:id',
    method: 'patch',
    handler: async (req) => {
      if (!(await isHubSuperAdmin(req))) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const eventId = (req.routeParams as Record<string, unknown> | undefined)?.id as
        | string
        | undefined
      if (!eventId) {
        return Response.json({ error: 'Missing event ID.' }, { status: 400 })
      }

      const { json } = await readRequestBody(req)
      const acknowledged =
        typeof json?.acknowledged === 'boolean' ? json.acknowledged : true

      const existing = (await (req.payload.findByID as any)({
        collection: 'multisites-events',
        id: eventId,
        depth: 0,
        overrideAccess: true,
      }).catch(() => null)) as Record<string, unknown> | null

      if (!existing) {
        return Response.json({ error: 'Event not found.' }, { status: 404 })
      }

      const updated = (await (req.payload.update as any)({
        collection: 'multisites-events',
        id: eventId,
        data: {
          acknowledged,
          acknowledgedBy: acknowledged ? (req.user as any)?.id ?? null : null,
        },
        overrideAccess: true,
      })) as Record<string, unknown>

      return Response.json({ ok: true, event: updated })
    },
  }
}
