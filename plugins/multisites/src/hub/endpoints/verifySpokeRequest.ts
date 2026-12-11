import type { PayloadRequest } from 'payload'
import { MULTISITES_HEADER_SITE_ID, readHeader, verifyMultisitesRequest } from '../../security/hmac'
import { readRequestBody } from '../../utils/requestBody'
import { decryptSiteSecret, getManagedSiteDecrypted } from '../services/spokeClient'

export interface VerifiedSpokeRequestContext {
  siteDoc: Record<string, unknown>
  siteId: string
  rawBody: string
  json: Record<string, unknown> | null
}

export async function authenticateSpokeRequest(
  req: PayloadRequest,
): Promise<
  | { ok: true; context: VerifiedSpokeRequestContext }
  | { ok: false; response: Response }
> {
  const siteIdHeader = readHeader(req.headers, MULTISITES_HEADER_SITE_ID)?.trim()
  if (!siteIdHeader) {
    return {
      ok: false,
      response: Response.json({ error: 'Missing X-Multisites-Site-Id header.' }, { status: 401 }),
    }
  }

  const siteDoc = await getManagedSiteDecrypted(req.payload, siteIdHeader)
  if (!siteDoc) {
    return {
      ok: false,
      response: Response.json({ error: `Unknown managed site '${siteIdHeader}'.` }, { status: 401 }),
    }
  }

  const secrets = [
    decryptSiteSecret(siteDoc.signingSecretEncrypted as string | undefined),
    decryptSiteSecret(siteDoc.previousSecretEncrypted as string | undefined),
  ].filter((s): s is string => Boolean(s))

  if (secrets.length === 0) {
    return {
      ok: false,
      response: Response.json({ error: 'Managed site has no active signing secret.' }, { status: 401 }),
    }
  }

  const { rawBody, json } = await readRequestBody(req)
  let pathname = '/api/multisites/hub'
  try {
    pathname = new URL(req.url || '', 'http://localhost').pathname
  } catch {
    pathname = '/api/multisites/hub'
  }

  const verified = await verifyMultisitesRequest({
    method: req.method || 'POST',
    pathname,
    headers: req.headers,
    rawBody,
    expectedSiteId: String(siteDoc.siteId),
    secrets,
  })

  if (!verified.valid) {
    return {
      ok: false,
      response: Response.json(
        { error: verified.reason, code: verified.code },
        { status: 401 },
      ),
    }
  }

  return {
    ok: true,
    context: {
      siteDoc,
      siteId: String(siteDoc.siteId),
      rawBody,
      json,
    },
  }
}
