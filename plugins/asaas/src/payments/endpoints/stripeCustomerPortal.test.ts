import { describe, it, expect, vi, beforeEach } from 'vitest'
import { stripeCustomerPortalEndpoint } from './stripeCustomerPortal'
import { signPortalToken } from '../utils/portalToken'
import { getMerchantStripeContext } from '../adapters/stripe/getStripeClient'

// Mock getMerchantStripeContext
vi.mock('../adapters/stripe/getStripeClient', () => ({
  getMerchantStripeContext: vi.fn().mockResolvedValue({
    stripe: {
      subscriptions: {
        retrieve: vi.fn(),
      },
      billingPortal: {
        sessions: {
          create: vi.fn().mockResolvedValue({
            url: 'https://billing.stripe.com/session/test_session_123',
          }),
        },
      },
    },
    stripeAccountOptions: vi.fn().mockReturnValue(undefined),
  }),
}))

describe('stripeCustomerPortalEndpoint (/api/stripe/portal)', () => {
  let mockSubDb: any = null

  const mockPayload: any = {
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
    findByID: vi.fn().mockImplementation(async () => mockSubDb),
    update: vi.fn().mockImplementation(async ({ data }) => ({ ...mockSubDb, ...data })),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockSubDb = null
  })

  it('rejects requests with missing token and no user session', async () => {
    const req: any = {
      url: 'http://localhost:3000/api/stripe/portal',
      payload: mockPayload,
      user: null,
    }

    const res = await stripeCustomerPortalEndpoint.handler(req)
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toContain('portalError=authentication_required')
  })

  it('rejects invalid or tampered magic tokens', async () => {
    const req: any = {
      url: 'http://localhost:3000/api/stripe/portal?token=tampered_invalid_token',
      payload: mockPayload,
      user: null,
    }

    const res = await stripeCustomerPortalEndpoint.handler(req)
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toContain('portalError=invalid_or_expired_token')
  })

  it('allows guest user with valid token to create portal session and redirects to Stripe', async () => {
    mockSubDb = {
      id: 'sub_doc_999',
      guestEmail: 'guest_buyer@example.com',
      stripeCustomerId: 'cus_stripe_xyz',
      stripeSubscriptionId: 'sub_stripe_abc',
      status: 'active',
    }

    const validToken = signPortalToken({
      email: 'guest_buyer@example.com',
      subscriptionId: 'sub_doc_999',
      expiresInHours: 24,
    })

    const req: any = {
      url: `http://localhost:3000/api/stripe/portal?token=${validToken}`,
      payload: mockPayload,
      user: null,
    }

    const res = await stripeCustomerPortalEndpoint.handler(req)
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe('https://billing.stripe.com/session/test_session_123')
  })

  it('allows authenticated user to create portal session for their own subscription', async () => {
    mockSubDb = {
      id: 'sub_doc_user_1',
      user: 'user_active_123',
      stripeCustomerId: 'cus_user_active',
      stripeSubscriptionId: 'sub_stripe_user',
      status: 'active',
    }

    const req: any = {
      url: 'http://localhost:3000/api/stripe/portal?subId=sub_doc_user_1',
      payload: mockPayload,
      user: {
        id: 'user_active_123',
        email: 'user@example.com',
        role: 'member',
      },
    }

    const res = await stripeCustomerPortalEndpoint.handler(req)
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe('https://billing.stripe.com/session/test_session_123')
  })

  it('blocks authenticated user trying to access another user subscription', async () => {
    mockSubDb = {
      id: 'sub_doc_user_secret',
      user: 'user_victim_456',
      stripeCustomerId: 'cus_victim',
      status: 'active',
    }

    const req: any = {
      url: 'http://localhost:3000/api/stripe/portal?subId=sub_doc_user_secret',
      payload: mockPayload,
      user: {
        id: 'user_attacker_789',
        email: 'attacker@example.com',
        role: 'member',
      },
    }

    const res = await stripeCustomerPortalEndpoint.handler(req)
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toContain('portalError=unauthorized')
  })

  it('uses safe existing return_url paths (/ for guests, /account/orders for logged-in users instead of nonexistent /account/subscriptions)', async () => {
    const ctx = await getMerchantStripeContext({})
    const sessionsCreateMock = ctx!.stripe!.billingPortal.sessions.create as any

    // 1. Guest user
    mockSubDb = {
      id: 'sub_guest_ret',
      guestEmail: 'guest@example.com',
      stripeCustomerId: 'cus_guest_ret',
      status: 'active',
    }
    const token = signPortalToken({
      email: 'guest@example.com',
      subscriptionId: 'sub_guest_ret',
      expiresInHours: 24,
    })
    await stripeCustomerPortalEndpoint.handler({
      url: `http://localhost:3000/api/stripe/portal?token=${token}`,
      payload: mockPayload,
      user: null,
    } as any)

    expect(sessionsCreateMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ return_url: 'http://localhost:3000/' }),
      undefined,
    )

    // 2. Authenticated user
    mockSubDb = {
      id: 'sub_user_ret',
      user: 'user_ret_1',
      stripeCustomerId: 'cus_user_ret',
      status: 'active',
    }
    await stripeCustomerPortalEndpoint.handler({
      url: 'http://localhost:3000/api/stripe/portal?subId=sub_user_ret',
      payload: mockPayload,
      user: { id: 'user_ret_1', email: 'user@example.com', role: 'member' },
    } as any)

    expect(sessionsCreateMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ return_url: 'http://localhost:3000/my-account/orders' }),
      undefined,
    )
  })
})
