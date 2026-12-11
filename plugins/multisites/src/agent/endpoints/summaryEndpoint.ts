import type { Endpoint } from 'payload'
import { collectFullSiteSummary } from '../collectors'
import { runPostureAudit } from '../security/postureScanner'
import { authenticateAgentRequest } from './authGuard'

export function createSummaryEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/summary',
    method: 'get',
    handler: async (req) => {
      const auth = await authenticateAgentRequest(req)
      if (!auth.ok) return auth.response

      const [summary, audit] = await Promise.all([
        collectFullSiteSummary(req.payload, auth.context.siteId),
        runPostureAudit(req.payload, auth.context.siteId),
      ])

      return Response.json(
        {
          ...summary,
          securityScore: audit.score,
          openPostureIssues: audit.findings.length,
          postureFindings: audit.findings,
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'private, no-store' },
        },
      )
    },
  }
}
