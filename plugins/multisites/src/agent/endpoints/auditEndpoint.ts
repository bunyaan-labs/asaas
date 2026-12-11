import type { Endpoint } from 'payload'
import { runPostureAudit } from '../security/postureScanner'
import { authenticateAgentRequest } from './authGuard'

export function createAuditEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/audit',
    method: 'post',
    handler: async (req) => {
      const auth = await authenticateAgentRequest(req)
      if (!auth.ok) return auth.response

      const result = await runPostureAudit(req.payload, auth.context.siteId)
      return Response.json(result, {
        status: 200,
        headers: { 'Cache-Control': 'private, no-store' },
      })
    },
  }
}
