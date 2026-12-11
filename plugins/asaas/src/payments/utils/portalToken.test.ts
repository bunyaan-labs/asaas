import { describe, it, expect } from 'vitest'
import { signPortalToken, verifyPortalToken } from './portalToken'

describe('portalToken utility', () => {
  it('signs and verifies a valid token successfully', () => {
    const token = signPortalToken({
      email: 'customer@example.com',
      subscriptionId: 'sub_66f1234567890abcdef12345',
      expiresInHours: 24,
    })

    expect(typeof token).toBe('string')
    expect(token.length).toBeGreaterThan(20)

    const verified = verifyPortalToken(token)
    expect(verified).not.toBeNull()
    expect(verified?.email).toBe('customer@example.com')
    expect(verified?.subscriptionId).toBe('sub_66f1234567890abcdef12345')
    expect(verified?.expiresAt).toBeGreaterThan(Date.now())
  })

  it('rejects tampered tokens', () => {
    const token = signPortalToken({
      email: 'customer@example.com',
      subscriptionId: 'sub_123',
    })

    // Tamper with the token string
    const tampered = token.slice(0, -4) + 'abcd'
    expect(verifyPortalToken(tampered)).toBeNull()
  })

  it('rejects expired tokens', () => {
    // Generate token with negative duration (already expired)
    const token = signPortalToken({
      email: 'expired@example.com',
      subscriptionId: 'sub_expired',
      expiresInHours: -1,
    })

    expect(verifyPortalToken(token)).toBeNull()
  })

  it('handles invalid or malformed tokens safely without throwing', () => {
    expect(verifyPortalToken('')).toBeNull()
    expect(verifyPortalToken('not-a-token')).toBeNull()
    expect(verifyPortalToken(':::')).toBeNull()
  })
})
