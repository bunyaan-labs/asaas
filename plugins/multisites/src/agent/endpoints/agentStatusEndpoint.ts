import type { Endpoint } from 'payload'
import { isBunyaanCloudHubUrl } from '../../constants'
import { resolveAgentCredentials } from '../../utils/agentCredentials'
import { getMultisitesOptions, isAgentAdmin } from '../../utils/config'

/**
 * Admin-only endpoint returning sanitized Spoke connection status and telemetry
 * (never returns plaintext or encrypted secret strings).
 */
export function createAgentStatusEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/agent-status',
    method: 'get',
    handler: async (req) => {
      if (!req.user || !isAgentAdmin(req.payload, req.user)) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const opts = getMultisitesOptions(req.payload)
      const creds = await resolveAgentCredentials(req.payload)

      let dbSettings: Record<string, unknown> | null = null
      if (opts?.agent.useDbConfig !== false) {
        try {
          dbSettings = (await (req.payload.findGlobal as any)({
            slug: 'multisites-agent-settings',
            overrideAccess: true,
          })) as Record<string, unknown> | null
        } catch {
          // Global may not exist if useDbConfig is disabled
        }
      }

      const isPaired = Boolean(creds.hubUrl && creds.siteId && creds.signingSecret)
      const hubProvider: 'bunyaan-cloud' | 'self-hosted' | null = creds.hubUrl
        ? isBunyaanCloudHubUrl(creds.hubUrl)
          ? 'bunyaan-cloud'
          : 'self-hosted'
        : null

      return Response.json(
        {
          ok: true,
          paired: isPaired,
          source: creds.source,
          hubProvider,
          hubUrl: creds.hubUrl,
          siteId: creds.siteId,
          hasSigningSecret: Boolean(creds.signingSecret),
          useDbConfig: opts?.agent.useDbConfig !== false,
          lastHeartbeatAt:
            typeof dbSettings?.lastHeartbeatAt === 'string' ? dbSettings.lastHeartbeatAt : null,
          lastHeartbeatStatus:
            typeof dbSettings?.lastHeartbeatStatus === 'string'
              ? dbSettings.lastHeartbeatStatus
              : null,
          lastSsoLoginAt:
            typeof dbSettings?.lastSsoLoginAt === 'string' ? dbSettings.lastSsoLoginAt : null,
          lastSsoActorEmail:
            typeof dbSettings?.lastSsoActorEmail === 'string'
              ? dbSettings.lastSsoActorEmail
              : null,
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'private, no-store' },
        },
      )
    },
  }
}
