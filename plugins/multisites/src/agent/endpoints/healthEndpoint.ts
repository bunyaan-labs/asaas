import type { Endpoint } from 'payload'
import { collectSiteHealth } from '../collectors/systemCollector'
import { authenticateAgentRequest } from './authGuard'

export function createHealthEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/health',
    method: 'get',
    handler: async (req) => {
      const auth = await authenticateAgentRequest(req)
      if (!auth.ok) return auth.response

      const report = await collectSiteHealth(req.payload, auth.context.siteId, {
        includeVersions: true,
      })
      return Response.json(report, {
        status: 200,
        headers: { 'Cache-Control': 'private, no-store' },
      })
    },
  }
}
