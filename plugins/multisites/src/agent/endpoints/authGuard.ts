import type { PayloadRequest } from 'payload'
import { verifyMultisitesRequest } from '../../security/hmac'
import { getActiveAgentSecrets, resolveAgentCredentials } from '../../utils/agentCredentials'
import { extractClientIp, readRequestBody } from '../../utils/requestBody'
import { trackMultisitesAuthFailure } from '../security/detectors'

export interface VerifiedAgentRequestContext {
  siteId: string
  rawBody: string
  json: Record<string, unknown> | null
  pathname: string
}

export async function authenticateAgentRequest(
  req: PayloadRequest,
): Promise<
  | { ok: true; context: VerifiedAgentRequestContext }
  | { ok: false; response: Response }
> {
  const creds = await resolveAgentCredentials(req.payload)
  const secrets = getActiveAgentSecrets(creds)

  if (!creds.siteId || secrets.length === 0) {
    return {
      ok: false,
      response: Response.json(
        { error: 'Multisites agent is not configured or not paired yet.' },
        { status: 503 },
      ),
    }
  }

  const { rawBody, json } = await readRequestBody(req)
  let pathname = '/api/multisites'
  try {
    pathname = new URL(req.url || '', 'http://localhost').pathname
  } catch {
    pathname = '/api/multisites'
  }

  const verification = await verifyMultisitesRequest({
    method: req.method || 'GET',
    pathname,
    headers: req.headers,
    rawBody,
    expectedSiteId: creds.siteId,
    secrets,
  })

  if (!verification.valid) {
    trackMultisitesAuthFailure(req.payload, {
      code: verification.code,
      pathname,
      ip: extractClientIp(req),
    })
    return {
      ok: false,
      response: Response.json(
        { error: verification.reason, code: verification.code },
        { status: 401 },
      ),
    }
  }

  return {
    ok: true,
    context: {
      siteId: verification.siteId,
      rawBody,
      json,
      pathname,
    },
  }
}
