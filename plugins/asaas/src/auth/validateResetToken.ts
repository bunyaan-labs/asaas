import { getPayload } from 'payload'
import config from '@payload-config'

export interface TokenValidationResult {
  valid: boolean
  reason?: 'missing' | 'invalid' | 'expired'
}

/**
 * Validates a password reset token against Payload's `verifications` collection.
 */
export async function validateResetToken(token?: string | null): Promise<TokenValidationResult> {
  if (!token || typeof token !== 'string' || !token.trim()) {
    return { valid: false, reason: 'missing' }
  }

  const cleanToken = token.trim()

  try {
    const payload = await getPayload({ config })
    const result = await payload.find({
      collection: 'verifications',
      where: {
        value: {
          equals: cleanToken,
        },
      },
      limit: 1,
      overrideAccess: true,
    })

    if (!result.docs || result.docs.length === 0) {
      return { valid: false, reason: 'invalid' }
    }

    const verification = result.docs[0] as any
    if (verification.expiresAt) {
      const expiresAt = new Date(verification.expiresAt).getTime()
      if (isNaN(expiresAt) || expiresAt < Date.now()) {
        return { valid: false, reason: 'expired' }
      }
    }

    return { valid: true }
  } catch (error) {
    console.error('Failed to validate reset token:', error)
    return { valid: false, reason: 'invalid' }
  }
}
