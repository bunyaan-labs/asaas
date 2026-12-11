import type { Endpoint } from 'payload'
import { isAgentAdmin } from '../../utils/config'
import { sendAgentHeartbeat } from '../jobs/heartbeatTask'

/**
 * Admin-only endpoint on a Spoke allowing an admin in `/admin` to immediately
 * push a signed heartbeat + posture audit to the Hub and inspect the result.
 */
export function createHeartbeatNowEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/heartbeat-now',
    method: 'post',
    handler: async (req) => {
      if (!req.user || !isAgentAdmin(req.payload, req.user)) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const result = await sendAgentHeartbeat(req.payload)
      return Response.json(
        {
          ok: result.sent,
          sent: result.sent,
          liveViewerActive: Boolean(result.liveViewerActive),
          error: result.error ?? null,
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'private, no-store' },
        },
      )
    },
  }
}
