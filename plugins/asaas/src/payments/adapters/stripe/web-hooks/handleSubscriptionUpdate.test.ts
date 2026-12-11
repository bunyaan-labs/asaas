import { describe, it, expect, vi, beforeEach } from 'vitest'
import { handleSubscriptionUpdate } from './handleSubscriptionUpdate'

describe('handleSubscriptionUpdate webhook handler', () => {
  let createdDocs: any[] = []
  let updatedDocs: any[] = []
  let mockFindResult: any[] = []

  const mockPayload: any = {
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
    find: vi.fn().mockImplementation(async () => ({
      docs: mockFindResult,
      totalDocs: mockFindResult.length,
    })),
    create: vi.fn().mockImplementation(async ({ data }) => {
      const doc = { id: `sub_db_${Date.now()}`, ...data }
      createdDocs.push(doc)
      return doc
    }),
    update: vi.fn().mockImplementation(async ({ id, data }) => {
      const doc = { id, ...data }
      updatedDocs.push(doc)
      return doc
    }),
    sendEmail: vi.fn().mockResolvedValue(true),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    createdDocs = []
    updatedDocs = []
    mockFindResult = []
  })

  it('creates an active subscription for an authenticated user with 32-char key and product link', async () => {
    const mockEvent: any = {
      id: 'evt_sub_created_1',
      data: {
        object: {
          id: 'sub_stripe_123',
          customer: 'cus_stripe_abc',
          status: 'active',
          current_period_start: 1700000000,
          current_period_end: 1702592000,
          items: {
            data: [
              {
                price: {
                  unit_amount: 4900,
                  currency: 'usd',
                  recurring: { interval: 'month' },
                },
              },
            ],
          },
          metadata: {
            userId: 'user_456',
            productId: 'prod_cloud_789',
          },
        },
      },
    }

    await handleSubscriptionUpdate({
      event: mockEvent,
      payload: mockPayload,
      stripe: {} as any,
    })

    expect(mockPayload.create).toHaveBeenCalledTimes(1)
    const created = createdDocs.find((d: any) => d.stripeSubscriptionId === 'sub_stripe_123')!
    expect(created).toBeDefined()
    expect(created.stripeSubscriptionId).toBe('sub_stripe_123')
    expect(created.stripeCustomerId).toBe('cus_stripe_abc')
    expect(created.user).toBe('user_456')
    expect(created.product).toBe('prod_cloud_789')
    expect(created.status).toBe('active')
    expect(created.amount).toBe(49)
    expect(created.currency).toBe('USD')
    expect(created.interval).toBe('month')
    expect(created.subscriptionKey).toHaveLength(32)

    // Ensure handleSubscriptionUpdate does NOT create a duplicate Order record
    const duplicateOrder = createdDocs.find((d: any) => d.orderType === 'subscription')
    expect(duplicateOrder).toBeUndefined()
    expect(/^[0-9a-f]{32}$/.test(created.subscriptionKey)).toBe(true)
  })

  it('creates an active subscription for a GUEST user without user account', async () => {
    const mockEvent: any = {
      id: 'evt_sub_created_guest',
      data: {
        object: {
          id: 'sub_stripe_guest_999',
          customer: 'cus_stripe_guest_111',
          status: 'active',
          current_period_start: 1700000000,
          current_period_end: 1702592000,
          items: {
            data: [
              {
                price: {
                  unit_amount: 1900,
                  currency: 'sar',
                  recurring: { interval: 'year' },
                },
              },
            ],
          },
          metadata: {
            guestEmail: 'guest_donor@example.com',
            productId: 'prod_course_333',
          },
        },
      },
    }

    await handleSubscriptionUpdate({
      event: mockEvent,
      payload: mockPayload,
      stripe: {} as any,
    })

    expect(mockPayload.create).toHaveBeenCalledTimes(1)
    const created = createdDocs.find((d: any) => d.stripeSubscriptionId === 'sub_stripe_guest_999')!
    expect(created).toBeDefined()
    expect(created.stripeSubscriptionId).toBe('sub_stripe_guest_999')
    expect(created.stripeCustomerId).toBe('cus_stripe_guest_111')
    expect(created.user).toBeUndefined()
    expect(created.guestEmail).toBe('guest_donor@example.com')
    expect(created.product).toBe('prod_course_333')
    expect(created.status).toBe('active')
    expect(created.currency).toBe('SAR')
    expect(created.interval).toBe('year')
    expect(created.subscriptionKey).toHaveLength(32)

    // Ensure guest subscription webhook does NOT spawn duplicate Order documents
    const duplicateOrder = createdDocs.find((d: any) => d.orderType === 'subscription')
    expect(duplicateOrder).toBeUndefined()
  })

  it('updates an existing subscription on period renewal and self-heals customerId', async () => {
    mockFindResult = [
      {
        id: 'db_sub_existing_1',
        stripeSubscriptionId: 'sub_stripe_existing',
        status: 'active',
        subscriptionKey: 'abcdef0123456789abcdef0123456789',
      },
    ]

    const mockEvent: any = {
      id: 'evt_sub_renewed',
      data: {
        object: {
          id: 'sub_stripe_existing',
          customer: 'cus_healed_customer_999',
          status: 'active',
          current_period_start: 1705000000,
          current_period_end: 1707592000,
          items: { data: [{ price: { unit_amount: 2900, currency: 'usd' } }] },
          metadata: { productId: 'prod_existing' },
        },
      },
    }

    await handleSubscriptionUpdate({
      event: mockEvent,
      payload: mockPayload,
      stripe: {} as any,
    })

    expect(mockPayload.update).toHaveBeenCalledTimes(1)
    const updated = updatedDocs[0]
    expect(updated.id).toBe('db_sub_existing_1')
    expect(updated.status).toBe('active')
    expect(updated.stripeCustomerId).toBe('cus_healed_customer_999')
    expect(updated.product).toBe('prod_existing')
  })

  it('updates subscription to canceled status when canceledAt is set', async () => {
    mockFindResult = [
      {
        id: 'db_sub_to_cancel',
        stripeSubscriptionId: 'sub_stripe_cancel_me',
        status: 'active',
      },
    ]

    const mockEvent: any = {
      id: 'evt_sub_deleted',
      data: {
        object: {
          id: 'sub_stripe_cancel_me',
          status: 'canceled',
          canceled_at: 1706000000,
          items: { data: [{ price: { unit_amount: 2900, currency: 'usd' } }] },
        },
      },
    }

    await handleSubscriptionUpdate({
      event: mockEvent,
      payload: mockPayload,
      stripe: {} as any,
    })

    expect(mockPayload.update).toHaveBeenCalledTimes(1)
    const updated = updatedDocs[0]
    expect(updated.id).toBe('db_sub_to_cancel')
    expect(updated.status).toBe('canceled')
    expect(updated.canceledAt).toBeDefined()
  })

  it('ignores initial incomplete or canceled subscriptions without existing record to prevent ghost records', async () => {
    mockFindResult = []

    const mockIncompleteEvent: any = {
      data: {
        object: {
          id: 'sub_stripe_ghost',
          status: 'incomplete',
          items: { data: [{ price: { unit_amount: 5000 } }] },
          metadata: { userId: 'user_123' },
        },
      },
    }

    await handleSubscriptionUpdate({
      event: mockIncompleteEvent,
      payload: mockPayload,
      stripe: {} as any,
    })

    expect(mockPayload.create).not.toHaveBeenCalled()
  })

  it('accurately sums multi-quantity and multi-item recurring subscription amounts without double counting one-time fees', async () => {
    mockFindResult = []

    const multiEvent: any = {
      id: 'evt_sub_multi_qty',
      data: {
        object: {
          id: 'sub_stripe_multi_777',
          customer: 'cus_multi_777',
          status: 'active',
          current_period_start: 1700000000,
          current_period_end: 1702592000,
          items: {
            data: [
              {
                quantity: 5,
                price: { unit_amount: 4900, currency: 'usd', recurring: { interval: 'month' } },
              },
              {
                quantity: 2,
                price: { unit_amount: 1500, currency: 'usd', recurring: { interval: 'month' } },
              },
            ],
          },
          metadata: {
            guestEmail: 'multi@example.com',
            productId: 'sub_prod_1',
          },
        },
      },
    }

    await handleSubscriptionUpdate({
      event: multiEvent,
      payload: mockPayload,
      stripe: {} as any,
    })

    const created = createdDocs.find((d: any) => d.stripeSubscriptionId === 'sub_stripe_multi_777')!
    // 5 * $49 ($245) + 2 * $15 ($30) = $275
    expect(created.amount).toBe(275)
  })

  it('updates product, amount, and plan metadata when customer upgrades/downgrades via Stripe Customer Portal', async () => {
    mockFindResult = [
      {
        id: 'db_sub_portal_switch',
        stripeSubscriptionId: 'sub_portal_switch_1',
        stripeCustomerId: 'cus_portal_1',
        product: 'prod_c_10',
        status: 'active',
        amount: 10,
        currency: 'USD',
        interval: 'month',
        subscriptionKey: 'preservekey1234567890abcdef12345',
        metadata: {
          productId: 'prod_c_10',
          productTitle: 'Plan C ($10/mo)',
          activationEmailSent: 'true',
        },
      },
    ]

    const mockStripe: any = {
      products: {
        retrieve: vi.fn().mockResolvedValue({
          id: 'stripe_prod_d',
          name: 'Plan D ($20/mo)',
          metadata: { payloadProductId: 'prod_d_20' },
        }),
      },
    }

    const portalSwitchEvent: any = {
      id: 'evt_sub_portal_upgrade',
      data: {
        object: {
          id: 'sub_portal_switch_1',
          customer: 'cus_portal_1',
          status: 'active',
          current_period_start: 1705000000,
          current_period_end: 1707592000,
          items: {
            data: [
              {
                quantity: 1,
                price: {
                  id: 'price_d_20',
                  product: 'stripe_prod_d',
                  unit_amount: 2000,
                  currency: 'usd',
                  recurring: { interval: 'month' },
                },
              },
            ],
          },
          // Stripe preserves initial subscription.metadata unless retrieved from the new Price's Product
          metadata: {
            productId: 'prod_c_10',
            userId: 'user_portal_1',
          },
        },
      },
    }

    await handleSubscriptionUpdate({
      event: portalSwitchEvent,
      payload: mockPayload,
      stripe: mockStripe,
    })

    expect(mockStripe.products.retrieve).toHaveBeenCalledWith('stripe_prod_d', undefined)
    expect(mockPayload.update).toHaveBeenCalledTimes(1)
    const updated = updatedDocs[0]
    expect(updated.product).toBe('prod_d_20')
    expect(updated.amount).toBe(20)
    expect(updated.metadata.productId).toBe('prod_d_20')
    expect(updated.metadata.productTitle).toBe('Plan D ($20/mo)')
    expect(updated.metadata.subscriptionItems).toEqual([
      { id: 'prod_d_20', title: 'Plan D ($20/mo)', quantity: 1, amountMajor: 20 },
    ])
  })

  it('extracts currentPeriodStart & currentPeriodEnd from items.data[0] (Stripe 2025 Basil API) and strips stale xN product suffix', async () => {
    mockFindResult = []
    mockPayload.findByID = vi.fn().mockResolvedValue({
      id: 'prod_asaas_pro',
      title: 'Asaas Pro Membership (Monthly Subscription)',
    })

    const mockStripe: any = {
      products: {
        retrieve: vi.fn().mockResolvedValue({
          id: 'stripe_prod_legacy',
          name: 'Asaas Pro Membership (Monthly Subscription) x5',
          metadata: { payloadProductId: 'prod_asaas_pro' },
        }),
      },
    }

    // Stripe API 2025-05-28.basil omits root current_period_start/end and moves them onto items.data[0]
    const basilEvent: any = {
      id: 'evt_sub_basil_period',
      data: {
        object: {
          id: 'sub_basil_123',
          customer: 'cus_basil_1',
          status: 'active',
          items: {
            data: [
              {
                quantity: 3,
                current_period_start: 1763538452,
                current_period_end: 1766130452,
                price: {
                  id: 'price_pro_mo',
                  product: 'stripe_prod_legacy',
                  unit_amount: 4900,
                  currency: 'usd',
                  recurring: { interval: 'month' },
                },
              },
            ],
          },
          metadata: {
            guestEmail: 'mohzayyan99@gmail.com',
            productId: 'prod_asaas_pro',
            productTitle: 'Asaas Pro Membership (Monthly Subscription) x5',
          },
        },
      },
    }

    await handleSubscriptionUpdate({
      event: basilEvent,
      payload: mockPayload,
      stripe: mockStripe,
    })

    const created = createdDocs.find((d: any) => d.stripeSubscriptionId === 'sub_basil_123')!
    expect(created).toBeDefined()
    expect(created.amount).toBe(147)
    expect(created.currentPeriodStart).toBe(new Date(1763538452 * 1000).toISOString())
    expect(created.currentPeriodEnd).toBe(new Date(1766130452 * 1000).toISOString())
    expect(created.metadata.productTitle).toBe('Asaas Pro Membership (Monthly Subscription)')
    expect(created.metadata.subscriptionItems).toEqual([
      {
        id: 'prod_asaas_pro',
        title: 'Asaas Pro Membership (Monthly Subscription)',
        quantity: 3,
        amountMajor: 147,
      },
    ])
  })
})
