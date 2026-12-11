import { createHmac, timingSafeEqual } from 'crypto'

export interface SignPortalTokenParams {
  email: string
  subscriptionId: string
  /** Token validity duration in hours. Defaults to 24 hours. */
  expiresInHours?: number
}

export interface VerifiedPortalToken {
  email: string
  subscriptionId: string
  expiresAt: number
}

function getPortalSecret(): string {
  const secret = process.env.STRIPE_PORTAL_SECRET || process.env.PAYLOAD_SECRET
  if (secret) return secret
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      '[portalToken] PAYLOAD_SECRET or STRIPE_PORTAL_SECRET must be configured in environment.',
    )
  }
  return 'asaas-default-development-secret-key-portal'
}

/**
 * Creates an HMAC-SHA256 signed, time-limited magic token for guest/user Stripe Customer Portal access.
 * Returns a URL-safe Base64URL string.
 */
export function signPortalToken({
  email,
  subscriptionId,
  expiresInHours = 24,
}: SignPortalTokenParams): string {
  const cleanEmail = email.trim().toLowerCase()
  const cleanSubId = subscriptionId.trim()
  const expiresAt = Date.now() + expiresInHours * 3600 * 1000

  const secret = getPortalSecret()
  const payload = `${cleanEmail}:${cleanSubId}:${expiresAt}`
  const sig = createHmac('sha256', secret).update(payload).digest('hex')

  const raw = `${payload}:${sig}`
  return Buffer.from(raw, 'utf8').toString('base64url')
}

/**
 * Validates and decodes an HMAC-SHA256 signed portal token.
 * Returns the parsed payload if valid and unexpired; returns null otherwise.
 */
export function verifyPortalToken(token: string): VerifiedPortalToken | null {
  if (!token || typeof token !== 'string') return null

  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8')
    const lastColon = decoded.lastIndexOf(':')
    if (lastColon === -1) return null

    const payload = decoded.slice(0, lastColon)
    const providedSig = decoded.slice(lastColon + 1)
    if (!payload || !providedSig) return null

    const secret = getPortalSecret()
    const expectedSig = createHmac('sha256', secret).update(payload).digest('hex')

    // Constant-time comparison to prevent timing attacks
    const providedBuf = Buffer.from(providedSig, 'utf8')
    const expectedBuf = Buffer.from(expectedSig, 'utf8')
    if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
      return null
    }

    const parts = payload.split(':')
    if (parts.length < 3) return null

    const expiresAt = Number(parts[parts.length - 1])
    const subscriptionId = parts[parts.length - 2]
    const email = parts.slice(0, parts.length - 2).join(':')

    if (!email || !subscriptionId || !Number.isFinite(expiresAt)) {
      return null
    }

    if (Date.now() > expiresAt) {
      return null // Expired
    }

    return {
      email,
      subscriptionId,
      expiresAt,
    }
  } catch {
    return null
  }
}
