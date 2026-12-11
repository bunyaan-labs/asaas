import type { Endpoint } from 'payload'
import { assertSafeOutboundUrl } from '../../security/ssrf'
import { mintSsoTicket, sanitizeSsoTargetPath } from '../../security/ssoTicket'
import { getMultisitesOptions, isHubSuperAdmin } from '../../utils/config'
import { extractClientIp, readRequestBody } from '../../utils/requestBody'
import { recordNetworkAuditLog } from '../services/auditLogger'
import { decryptSiteSecret, getManagedSiteDecrypted } from '../services/spokeClient'

export function createLaunchSsoEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/sites/:id/sso',
    method: 'post',
    handler: async (req) => {
      const startedAt = Date.now()
      const user = req.user as unknown as Record<string, unknown> | undefined
      const actorEmail = typeof user?.email === 'string' ? user.email : ''

      if (!(await isHubSuperAdmin(req)) || !actorEmail) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const idParam = (req.routeParams as Record<string, unknown> | undefined)?.id as
        | string
        | undefined
      if (!idParam) {
        return Response.json({ error: 'Missing site ID.' }, { status: 400 })
      }

      const siteDoc = await getManagedSiteDecrypted(req.payload, idParam)
      if (!siteDoc) {
        return Response.json({ error: 'Managed site not found.' }, { status: 404 })
      }

      let hubSettings: Record<string, any> | null = null
      try {
        hubSettings = (await (req.payload.findGlobal as any)({
          slug: 'multisites-hub-settings',
          overrideAccess: true,
        })) as Record<string, any> | null
      } catch {
        hubSettings = null
      }

      if (hubSettings?.sso?.enabled === false) {
        await recordNetworkAuditLog(req.payload, {
          siteDocId: siteDoc.id as string | number,
          actorId: user?.id as string | number | undefined,
          actorEmail,
          action: 'openAdminSso',
          result: 'denied',
          durationMs: Date.now() - startedAt,
          ipAddress: extractClientIp(req),
          errorMessage: 'Fleet Admin SSO is disabled in Hub settings.',
        })
        return Response.json(
          { error: 'Fleet Admin SSO is disabled in Hub settings.' },
          { status: 403 },
        )
      }

      if (siteDoc.ssoEnabled === false) {
        await recordNetworkAuditLog(req.payload, {
          siteDocId: siteDoc.id as string | number,
          actorId: user?.id as string | number | undefined,
          actorEmail,
          action: 'openAdminSso',
          result: 'denied',
          durationMs: Date.now() - startedAt,
          ipAddress: extractClientIp(req),
          errorMessage: 'SSO is disabled on this managed site record.',
        })
        return Response.json({ error: 'SSO is disabled for this managed site.' }, { status: 403 })
      }

      const signingSecret = decryptSiteSecret(siteDoc.signingSecretEncrypted as string | undefined)
      if (!signingSecret || !siteDoc.url) {
        return Response.json(
          { error: 'Site is missing URL or signing secret.' },
          { status: 400 },
        )
      }

      const { json } = await readRequestBody(req)
      const targetPath = sanitizeSsoTargetPath(
        typeof json?.targetPath === 'string' ? json.targetPath : '/admin',
      )

      const opts = getMultisitesOptions(req.payload)
      let siteOrigin: URL
      try {
        siteOrigin = await assertSafeOutboundUrl(String(siteDoc.url), {
          allowPrivateNetworks: Boolean(opts?.hub.allowPrivateNetworks),
        })
      } catch (err) {
        return Response.json(
          {
            error:
              err instanceof Error
                ? err.message
                : 'Target site URL failed SSRF validation.',
          },
          { status: 400 },
        )
      }

      const ttlSeconds =
        typeof hubSettings?.sso?.ticketTtlSeconds === 'number'
          ? Math.min(60, Math.max(10, hubSettings.sso.ticketTtlSeconds))
          : 30

      const hubUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'https://hub.multisites'
      const minted = mintSsoTicket({
        hubUrl,
        targetSiteId: String(siteDoc.siteId),
        email: actorEmail,
        targetPath,
        secret: signingSecret,
        ttlSeconds,
      })

      const apiRoute = String((req.payload.config as any)?.routes?.api || '/api').replace(/\/+$/, '')
      const callbackUrl = new URL(`${apiRoute}/multisites/sso/callback`, `${siteOrigin.origin}/`).toString()

      await recordNetworkAuditLog(req.payload, {
        siteDocId: siteDoc.id as string | number,
        actorId: user?.id as string | number | undefined,
        actorEmail,
        action: 'openAdminSso',
        params: { targetPath },
        result: 'success',
        durationMs: Date.now() - startedAt,
        ipAddress: extractClientIp(req),
      })

      return Response.json(
        {
          ok: true,
          callbackUrl,
          ticket: minted.ticket,
          expiresInSeconds: ttlSeconds,
          targetPath,
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'private, no-store' },
        },
      )
    },
  }
}
