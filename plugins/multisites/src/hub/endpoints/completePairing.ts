import type { Endpoint } from 'payload'
import { sha256Hex } from '../../security/hmac'
import { getDefaultNonceStore } from '../../security/nonceStore'
import { generateSigningSecret } from '../../security/secrets'
import { PairingExchangeRequestSchema } from '../../types'
import { extractClientIp, readRequestBody } from '../../utils/requestBody'

const PAIRING_RATE_WINDOW_MS = 60_000
const PAIRING_RATE_LIMIT_MAX = 15
const pairingIpAttempts = new Map<string, number[]>()

function checkPairingRateLimit(ip: string): boolean {
  const now = Date.now()
  const cutoff = now - PAIRING_RATE_WINDOW_MS
  const existing = (pairingIpAttempts.get(ip) ?? []).filter((ts) => ts >= cutoff)
  if (existing.length >= PAIRING_RATE_LIMIT_MAX) {
    pairingIpAttempts.set(ip, existing)
    return false
  }
  existing.push(now)
  pairingIpAttempts.set(ip, existing)
  if (pairingIpAttempts.size > 2000) {
    for (const [k, list] of pairingIpAttempts.entries()) {
      const pruned = list.filter((ts) => ts >= cutoff)
      if (pruned.length === 0) pairingIpAttempts.delete(k)
      else pairingIpAttempts.set(k, pruned)
    }
  }
  return true
}

export function resetPairingRateLimitForTest(): void {
  pairingIpAttempts.clear()
}

/**
 * Public (token-authenticated) Hub endpoint called once by a Spoke during
 * interactive pairing to exchange a 10-minute `ms_pair_*` token for its
 * long-lived `signingSecret` and `siteId`.
 */
export function createCompletePairingEndpoint(): Omit<Endpoint, 'root'> {
  return {
    path: '/multisites/hub/pair/exchange',
    method: 'post',
    handler: async (req) => {
      const clientIp = extractClientIp(req) ?? 'unknown'
      if (!checkPairingRateLimit(clientIp)) {
        return Response.json(
          { error: 'Too many pairing attempts. Please try again shortly.' },
          { status: 429 },
        )
      }

      const { json } = await readRequestBody(req)
      const parsed = PairingExchangeRequestSchema.safeParse(json)
      if (!parsed.success) {
        return Response.json(
          { error: 'Invalid pairing exchange payload.' },
          { status: 400 },
        )
      }

      const tokenHash = sha256Hex(parsed.data.pairingToken.trim())
      const sitesRes = await req.payload.find({
        collection: 'multisites-sites' as any,
        where: { pairingTokenHash: { equals: tokenHash } },
        limit: 1,
        overrideAccess: true,
        context: { multisitesDecrypt: true },
      })

      const siteDoc = sitesRes?.docs?.[0] as Record<string, any> | undefined
      if (!siteDoc) {
        return Response.json({ error: 'Invalid pairing token.' }, { status: 401 })
      }

      const expiresAt = siteDoc.pairingTokenExpiresAt
        ? new Date(String(siteDoc.pairingTokenExpiresAt)).getTime()
        : 0
      if (!expiresAt || expiresAt < Date.now()) {
        return Response.json({ error: 'Pairing token has expired.' }, { status: 401 })
      }

      // Atomically claim the one-time token to prevent concurrent replay races
      const claimed = await getDefaultNonceStore().consume('pair', tokenHash, 600)
      if (!claimed) {
        return Response.json({ error: 'Pairing token has already been used.' }, { status: 401 })
      }

      const freshSecret = generateSigningSecret()
      const nowIso = new Date().toISOString()

      await (req.payload.update as any)({
        collection: 'multisites-sites',
        id: siteDoc.id,
        data: {
          signingSecretEncrypted: freshSecret,
          pairingTokenHash: '',
          pairingTokenExpiresAt: null,
          secretRotatedAt: nowIso,
          status: siteDoc.status === 'pending' ? 'online' : siteDoc.status,
          lastSeenAt: nowIso,
          ...(parsed.data.siteUrl && !siteDoc.url ? { url: parsed.data.siteUrl } : {}),
          ...(parsed.data.versions ? { installedVersions: parsed.data.versions } : {}),
        },
        overrideAccess: true,
      })

      return Response.json({
        ok: true,
        siteId: String(siteDoc.siteId),
        signingSecret: freshSecret,
        hubUrl: process.env.NEXT_PUBLIC_SERVER_URL || undefined,
      })
    },
  }
}
