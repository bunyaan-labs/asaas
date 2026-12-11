import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { SsoTicketPayloadSchema, type SsoTicketPayload } from '../types'
import { getDefaultNonceStore, type NonceStore } from './nonceStore'

const TICKET_VERSION = 'v1'

export function sanitizeSsoTargetPath(targetPath?: string | null): string {
  if (!targetPath || typeof targetPath !== 'string') return '/admin'
  const trimmed = targetPath.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\r') ||
    trimmed.includes('\n') ||
    trimmed.length > 500
  ) {
    return '/admin'
  }
  return trimmed
}

export interface MintSsoTicketInput {
  hubUrl: string
  targetSiteId: string
  email: string
  targetPath?: string
  secret: string
  ttlSeconds?: number
  nowSeconds?: number
}

export interface MintedSsoTicket {
  ticket: string
  payload: SsoTicketPayload
}

export function mintSsoTicket(input: MintSsoTicketInput): MintedSsoTicket {
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000)
  const ttl = Math.min(60, Math.max(5, Math.floor(input.ttlSeconds ?? 30)))

  const payload: SsoTicketPayload = {
    jti: randomBytes(16).toString('hex'),
    iss: input.hubUrl.replace(/\/+$/, ''),
    aud: input.targetSiteId,
    email: input.email.trim().toLowerCase(),
    targetPath: sanitizeSsoTargetPath(input.targetPath),
    iat: now,
    exp: now + ttl,
  }

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signingInput = `${TICKET_VERSION}.${encodedPayload}`
  const sig = createHmac('sha256', input.secret).update(signingInput, 'utf8').digest('base64url')

  return {
    ticket: `${signingInput}.${sig}`,
    payload,
  }
}

export type VerifySsoTicketFailureCode =
  | 'MALFORMED_TICKET'
  | 'INVALID_SIGNATURE'
  | 'INVALID_PAYLOAD'
  | 'AUDIENCE_MISMATCH'
  | 'EXPIRED'
  | 'REPLAY_DETECTED'

export type VerifySsoTicketResult =
  | {
      valid: true
      payload: SsoTicketPayload
    }
  | {
      valid: false
      code: VerifySsoTicketFailureCode
      reason: string
    }

export interface VerifySsoTicketInput {
  ticket: string
  expectedSiteId: string
  secrets: string[]
  nonceStore?: NonceStore
  nowSeconds?: number
}

export async function verifySsoTicket(
  input: VerifySsoTicketInput,
): Promise<VerifySsoTicketResult> {
  if (!input.ticket || typeof input.ticket !== 'string') {
    return { valid: false, code: 'MALFORMED_TICKET', reason: 'Missing SSO ticket.' }
  }

  const parts = input.ticket.trim().split('.')
  if (parts.length !== 3 || parts[0] !== TICKET_VERSION) {
    return { valid: false, code: 'MALFORMED_TICKET', reason: 'Malformed SSO ticket format.' }
  }

  const [version, encodedPayload, providedSig] = parts
  const signingInput = `${version}.${encodedPayload}`
  const providedBuf = Buffer.from(providedSig!, 'utf8')

  const validSecrets = input.secrets.filter((s) => typeof s === 'string' && s.length > 0)
  let signatureMatched = false
  for (const secret of validSecrets) {
    const expectedSig = createHmac('sha256', secret).update(signingInput, 'utf8').digest('base64url')
    const expectedBuf = Buffer.from(expectedSig, 'utf8')
    if (expectedBuf.length === providedBuf.length && timingSafeEqual(expectedBuf, providedBuf)) {
      signatureMatched = true
      break
    }
  }

  if (!signatureMatched) {
    return { valid: false, code: 'INVALID_SIGNATURE', reason: 'Invalid SSO ticket signature.' }
  }

  let parsedRaw: unknown
  try {
    parsedRaw = JSON.parse(Buffer.from(encodedPayload!, 'base64url').toString('utf8'))
  } catch {
    return { valid: false, code: 'INVALID_PAYLOAD', reason: 'Could not decode SSO ticket payload.' }
  }

  const parsed = SsoTicketPayloadSchema.safeParse(parsedRaw)
  if (!parsed.success) {
    return { valid: false, code: 'INVALID_PAYLOAD', reason: 'Invalid SSO ticket claims.' }
  }

  const claims = parsed.data
  if (claims.aud !== input.expectedSiteId) {
    return {
      valid: false,
      code: 'AUDIENCE_MISMATCH',
      reason: `SSO ticket audience '${claims.aud}' does not match site '${input.expectedSiteId}'.`,
    }
  }

  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000)
  if (now > claims.exp || now < claims.iat - 10) {
    return { valid: false, code: 'EXPIRED', reason: 'SSO ticket has expired or is not yet valid.' }
  }

  const store = input.nonceStore ?? getDefaultNonceStore()
  const ttl = Math.max(60, claims.exp - claims.iat + 30)
  const fresh = await store.consume(`sso:${input.expectedSiteId}`, claims.jti, ttl)
  if (!fresh) {
    return {
      valid: false,
      code: 'REPLAY_DETECTED',
      reason: 'SSO ticket has already been redeemed.',
    }
  }

  return {
    valid: true,
    payload: {
      ...claims,
      targetPath: sanitizeSsoTargetPath(claims.targetPath),
    },
  }
}
