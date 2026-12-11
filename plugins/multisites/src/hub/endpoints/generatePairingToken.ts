import type { Endpoint } from 'payload'
import { sha256Hex } from '../../security/hmac'
import { generatePairingToken } from '../../security/secrets'
import { isHubSuperAdmin } from '../../utils/config'
import { getManagedSiteDecrypted } from '../services/spokeClient'

export function createGeneratePairingTokenEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/sites/:id/pairing-token',
    method: 'post',
    handler: async (req) => {
      if (!(await isHubSuperAdmin(req))) {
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

      const pairingToken = generatePairingToken()
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()

      await (req.payload.update as any)({
        collection: 'multisites-sites',
        id: siteDoc.id,
        data: {
          pairingTokenHash: sha256Hex(pairingToken),
          pairingTokenExpiresAt: expiresAt,
        },
        overrideAccess: true,
      })

      return Response.json({
        ok: true,
        siteId: siteDoc.siteId,
        pairingToken,
        expiresAt,
        ttlSeconds: 600,
      })
    },
  }
}
