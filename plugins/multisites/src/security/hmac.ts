import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { getDefaultNonceStore, type NonceStore } from './nonceStore'

export const MULTISITES_HEADER_SITE_ID = 'x-multisites-site-id'
export const MULTISITES_HEADER_TIMESTAMP = 'x-multisites-timestamp'
export const MULTISITES_HEADER_NONCE = 'x-multisites-nonce'
export const MULTISITES_HEADER_SIGNATURE = 'x-multisites-signature'

const SIGNATURE_VERSION = 'v1'

export interface CanonicalSignatureInput {
  method: string
  pathname: string
  timestamp: string
  nonce: string
  rawBody: string
}

export function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex')
}

export function buildCanonicalString(input: CanonicalSignatureInput): string {
  const normalizedMethod = input.method.toUpperCase()
  const normalizedPath = input.pathname.startsWith('/') ? input.pathname : `/${input.pathname}`
  const bodyHash = sha256Hex(input.rawBody)
  return `${normalizedMethod}\n${normalizedPath}\n${input.timestamp}\n${input.nonce}\n${bodyHash}`
}

export function computeHmacSignature(secret: string, canonical: string): string {
  const digest = createHmac('sha256', secret).update(canonical, 'utf8').digest('hex')
  return `${SIGNATURE_VERSION}=${digest}`
}

export interface SignMultisitesRequestInput {
  siteId: string
  secret: string
  method: string
  pathname: string
  rawBody?: string
  timestamp?: number
  nonce?: string
}

export interface SignedMultisitesHeaders {
  headers: Record<string, string>
  timestamp: string
  nonce: string
  signature: string
}

export function signMultisitesRequest(input: SignMultisitesRequestInput): SignedMultisitesHeaders {
  const timestamp = String(input.timestamp ?? Math.floor(Date.now() / 1000))
  const nonce = input.nonce ?? randomBytes(16).toString('hex')
  const rawBody = input.rawBody ?? ''

  const canonical = buildCanonicalString({
    method: input.method,
    pathname: input.pathname,
    timestamp,
    nonce,
    rawBody,
  })
  const signature = computeHmacSignature(input.secret, canonical)

  return {
    timestamp,
    nonce,
    signature,
    headers: {
      'X-Multisites-Site-Id': input.siteId,
      'X-Multisites-Timestamp': timestamp,
      'X-Multisites-Nonce': nonce,
      'X-Multisites-Signature': signature,
    },
  }
}

export type HeaderLookup =
  | Headers
  | Record<string, string | string[] | undefined>
  | { get(name: string): string | null }

export function readHeader(headers: HeaderLookup, name: string): string | null {
  if (typeof (headers as Headers).get === 'function') {
    return (headers as Headers).get(name)
  }
  const lower = name.toLowerCase()
  const record = headers as Record<string, string | string[] | undefined>
  for (const [k, v] of Object.entries(record)) {
    if (k.toLowerCase() === lower) {
      if (Array.isArray(v)) return v[0] ?? null
      return typeof v === 'string' ? v : null
    }
  }
  return null
}

function safeCompareSignature(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8')
  const actualBuf = Buffer.from(actual, 'utf8')
  if (expectedBuf.length !== actualBuf.length) {
    return false
  }
  return timingSafeEqual(expectedBuf, actualBuf)
}

export type VerifySignatureFailureCode =
  | 'MISSING_HEADERS'
  | 'INVALID_TIMESTAMP'
  | 'TIMESTAMP_SKEW'
  | 'INVALID_SIGNATURE'
  | 'REPLAY_DETECTED'
  | 'SITE_MISMATCH'

export type VerifyMultisitesRequestResult =
  | {
      valid: true
      siteId: string
      timestamp: number
      nonce: string
      matchedSecretIndex: number
    }
  | {
      valid: false
      code: VerifySignatureFailureCode
      reason: string
    }

export interface VerifyMultisitesRequestInput {
  method: string
  pathname: string
  headers: HeaderLookup
  rawBody?: string
  expectedSiteId?: string
  /** Primary active secret followed by optional previous secret during key rotation */
  secrets: string[]
  maxSkewSeconds?: number
  nonceStore?: NonceStore
  nowSeconds?: number
}

export async function verifyMultisitesRequest(
  input: VerifyMultisitesRequestInput,
): Promise<VerifyMultisitesRequestResult> {
  const siteId = readHeader(input.headers, MULTISITES_HEADER_SITE_ID)?.trim()
  const timestampStr = readHeader(input.headers, MULTISITES_HEADER_TIMESTAMP)?.trim()
  const nonce = readHeader(input.headers, MULTISITES_HEADER_NONCE)?.trim()
  const signature = readHeader(input.headers, MULTISITES_HEADER_SIGNATURE)?.trim()

  if (!siteId || !timestampStr || !nonce || !signature) {
    return {
      valid: false,
      code: 'MISSING_HEADERS',
      reason: 'Missing required X-Multisites-* authentication headers.',
    }
  }

  if (input.expectedSiteId && siteId !== input.expectedSiteId) {
    return {
      valid: false,
      code: 'SITE_MISMATCH',
      reason: `Site ID mismatch (expected '${input.expectedSiteId}').`,
    }
  }

  if (!/^\d+$/.test(timestampStr)) {
    return {
      valid: false,
      code: 'INVALID_TIMESTAMP',
      reason: 'X-Multisites-Timestamp must be a Unix epoch integer in seconds.',
    }
  }

  const timestamp = Number(timestampStr)
  const nowSeconds = input.nowSeconds ?? Math.floor(Date.now() / 1000)
  const maxSkewSeconds = input.maxSkewSeconds ?? 60

  if (!Number.isFinite(timestamp) || Math.abs(nowSeconds - timestamp) > maxSkewSeconds) {
    return {
      valid: false,
      code: 'TIMESTAMP_SKEW',
      reason: `Request timestamp outside allowed ±${maxSkewSeconds}s window.`,
    }
  }

  if (!/^v1=[0-9a-fA-F]{64}$/.test(signature)) {
    return {
      valid: false,
      code: 'INVALID_SIGNATURE',
      reason: 'Malformed HMAC signature format.',
    }
  }

  const validSecrets = input.secrets.filter((s) => typeof s === 'string' && s.length > 0)
  if (validSecrets.length === 0) {
    return {
      valid: false,
      code: 'INVALID_SIGNATURE',
      reason: 'No signing secrets configured for verification.',
    }
  }

  const canonical = buildCanonicalString({
    method: input.method,
    pathname: input.pathname,
    timestamp: timestampStr,
    nonce,
    rawBody: input.rawBody ?? '',
  })

  let matchedSecretIndex = -1
  for (let i = 0; i < validSecrets.length; i += 1) {
    const expected = computeHmacSignature(validSecrets[i]!, canonical)
    if (safeCompareSignature(expected, signature.toLowerCase())) {
      matchedSecretIndex = i
      break
    }
  }

  if (matchedSecretIndex === -1) {
    return {
      valid: false,
      code: 'INVALID_SIGNATURE',
      reason: 'HMAC-SHA256 signature verification failed.',
    }
  }

  // Consume nonce ONLY after signature verification succeeds to prevent unauthenticated cache pollution
  const store = input.nonceStore ?? getDefaultNonceStore()
  const fresh = await store.consume(`hmac:${siteId}`, nonce, maxSkewSeconds * 2)
  if (!fresh) {
    return {
      valid: false,
      code: 'REPLAY_DETECTED',
      reason: 'Request nonce has already been used.',
    }
  }

  return {
    valid: true,
    siteId,
    timestamp,
    nonce,
    matchedSecretIndex,
  }
}
