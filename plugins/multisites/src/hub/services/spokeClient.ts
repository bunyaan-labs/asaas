import type { Payload } from 'payload'
import { signMultisitesRequest } from '../../security/hmac'
import { decryptMultisitesSecret, isEncryptedSecret } from '../../security/secrets'
import { assertSafeOutboundUrl } from '../../security/ssrf'
import { getMultisitesOptions } from '../../utils/config'
import { inspectTlsCertificate, type TlsInspectionResult } from '../../utils/tlsInspector'

export function decryptSiteSecret(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (isEncryptedSecret(trimmed)) {
    try {
      return decryptMultisitesSecret(trimmed)
    } catch {
      if (process.env.NODE_ENV !== 'production') {
        for (const legacyMasterKey of ['your-random-secret-here', 'replace-with-random-secret']) {
          try {
            return decryptMultisitesSecret(trimmed, legacyMasterKey)
          } catch {
            // Try next fallback key
          }
        }
      }
      return null
    }
  }
  return trimmed
}

async function ensureSiteSecretHealthy(
  payload: Payload,
  doc: Record<string, unknown> | null,
): Promise<Record<string, unknown> | null> {
  if (!doc) return null
  const raw = doc.signingSecretEncrypted as string | undefined
  let canDecryptDirectly = false
  if (raw && typeof raw === 'string' && raw.trim()) {
    if (isEncryptedSecret(raw.trim())) {
      try {
        canDecryptDirectly = Boolean(decryptMultisitesSecret(raw.trim()))
      } catch {
        canDecryptDirectly = false
      }
    } else {
      canDecryptDirectly = true
    }
  }

  if (canDecryptDirectly) return doc

  let recoveredSecret = decryptSiteSecret(raw)
  if (!recoveredSecret && process.env.NODE_ENV !== 'production') {
    const demoId = (process.env.MULTISITES_DEMO_SPOKE_ID || 'asaas-demo').trim().toLowerCase()
    if (String(doc.siteId ?? '').trim().toLowerCase() === demoId) {
      recoveredSecret =
        process.env.MULTISITES_DEMO_SPOKE_SECRET ||
        'ms_sec_local_dev_asaas_demo_spoke_secret_32c'
    }
  }

  if (recoveredSecret && doc.id) {
    try {
      await (payload.update as any)({
        collection: 'multisites-sites',
        id: doc.id,
        data: { signingSecretEncrypted: recoveredSecret },
        overrideAccess: true,
      })
      return {
        ...doc,
        signingSecretEncrypted: recoveredSecret,
      }
    } catch {
      return {
        ...doc,
        signingSecretEncrypted: recoveredSecret,
      }
    }
  }

  return doc
}

export async function getManagedSiteDecrypted(
  payload: Payload,
  idOrSiteId: string | number,
): Promise<Record<string, unknown> | null> {
  // Try lookup by document ID first
  try {
    const byId = await (payload.findByID as any)({
      collection: 'multisites-sites',
      id: idOrSiteId,
      overrideAccess: true,
      context: { multisitesDecrypt: true },
    })
    if (byId) return await ensureSiteSecretHealthy(payload, byId as Record<string, unknown>)
  } catch {
    // Fallback to siteId query
  }

  try {
    const bySiteId = await payload.find({
      collection: 'multisites-sites' as any,
      where: { siteId: { equals: String(idOrSiteId) } },
      limit: 1,
      overrideAccess: true,
      context: { multisitesDecrypt: true },
    })
    const doc = (bySiteId?.docs?.[0] as Record<string, unknown>) ?? null
    return await ensureSiteSecretHealthy(payload, doc)
  } catch {
    return null
  }
}

export interface SpokeHttpResult<T = Record<string, unknown>> {
  ok: boolean
  status: number
  latencyMs: number
  data?: T
  error?: string
  tls?: TlsInspectionResult
}

export async function callSpokeEndpoint<T = Record<string, unknown>>(
  payload: Payload,
  siteDoc: Record<string, unknown>,
  args: {
    method: 'GET' | 'POST'
    apiPath: string
    body?: unknown
    timeoutMs?: number
    inspectTls?: boolean
  },
): Promise<SpokeHttpResult<T>> {
  const startedAt = Date.now()
  const siteId = String(siteDoc.siteId ?? '')
  const rawUrl = String(siteDoc.url ?? '').trim()
  const activeSecret = decryptSiteSecret(siteDoc.signingSecretEncrypted as string | undefined)

  if (!siteId || !rawUrl || !activeSecret) {
    return {
      ok: false,
      status: 0,
      latencyMs: 0,
      error: 'Managed site is missing url, siteId, or signing secret.',
    }
  }

  try {
    const opts = getMultisitesOptions(payload)
    const baseUrl = await assertSafeOutboundUrl(rawUrl, {
      allowPrivateNetworks: Boolean(opts?.hub.allowPrivateNetworks),
    })

    const apiPrefix = String((payload.config as any)?.routes?.api || '/api').replace(/\/+$/, '')
    const normalizedPath = args.apiPath.startsWith('/api/')
      ? args.apiPath.replace(/^\/api/, apiPrefix)
      : args.apiPath.startsWith('/')
        ? args.apiPath
        : `/${args.apiPath}`

    const targetUrl = new URL(normalizedPath, `${baseUrl.origin}/`).toString()
    const pathname = new URL(targetUrl).pathname
    const rawBody = args.method === 'POST' ? JSON.stringify(args.body ?? {}) : ''

    const signed = signMultisitesRequest({
      siteId,
      secret: activeSecret,
      method: args.method,
      pathname,
      rawBody,
    })

    const tlsPromise = args.inspectTls
      ? inspectTlsCertificate(baseUrl.origin, 3500)
      : Promise.resolve(undefined)

    const fetchPromise = fetch(targetUrl, {
      method: args.method,
      headers: {
        ...(args.method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
        ...signed.headers,
      },
      ...(args.method === 'POST' ? { body: rawBody } : {}),
      signal: AbortSignal.timeout(args.timeoutMs ?? 8000),
    })

    const [response, tlsResult] = await Promise.all([fetchPromise, tlsPromise])
    const latencyMs = Math.max(1, Date.now() - startedAt)
    const data = (await response.json().catch(() => null)) as T | null

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        latencyMs,
        data: data ?? undefined,
        error:
          (data && typeof (data as any).error === 'string'
            ? (data as any).error
            : `Spoke responded with HTTP ${response.status}`),
        tls: tlsResult,
      }
    }

    return {
      ok: true,
      status: response.status,
      latencyMs,
      data: (data ?? {}) as T,
      tls: tlsResult,
    }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Math.max(1, Date.now() - startedAt),
      error: err instanceof Error ? err.message : String(err),
    }
  }
}
