import type { Endpoint } from 'payload'
import { isHubSuperAdmin } from '../../utils/config'
import { getBunyaanRealtimeCloudStatus } from '../realtime/cloudBridge'
import { markHubViewerActive } from '../services/viewerTracker'

export function createViewerPingEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/viewer-ping',
    method: 'post',
    handler: async (req) => {
      if (!(await isHubSuperAdmin(req))) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const userKey = String((req.user as any)?.id || (req.user as any)?.email || 'admin')
      const activeViewers = markHubViewerActive(userKey, 45_000)
      const cloudStatus = await getBunyaanRealtimeCloudStatus(req.payload)

      return Response.json({
        ok: true,
        activeViewers,
        realtimeCloudActive: cloudStatus.active,
      })
    },
  }
}
