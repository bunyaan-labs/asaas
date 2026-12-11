import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  findOrCreateStripeProductForPayload,
  ensureReusableStripeRecurringPrice,
  resolveSameIntervalPortalConfiguration,
} from './stripePortalCatalog'

describe('Stripe Portal Catalog Sync & Same-Interval Enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reuses existing Stripe product & active matching recurring price instead of creating duplicates', async () => {
    const stripe: any = {
      products: {
        search: vi.fn().mockResolvedValue({
          data: [{ id: 'stripe_prod_c', name: 'Plan C', metadata: { payloadProductId: 'prod_c' } }],
        }),
        create: vi.fn(),
        update: vi.fn(),
      },
      prices: {
        list: vi.fn().mockResolvedValue({
          data: [
            {
              id: 'price_c_10_usd_mo',
              active: true,
              currency: 'usd',
              unit_amount: 1000,
              recurring: { interval: 'month', interval_count: 1 },
            },
          ],
        }),
        create: vi.fn(),
      },
    }

    const spId = await findOrCreateStripeProductForPayload({
      stripe,
      payloadProductId: 'prod_c',
      title: 'Plan C',
    })
    expect(spId).toBe('stripe_prod_c')
    expect(stripe.products.create).not.toHaveBeenCalled()

    const price = await ensureReusableStripeRecurringPrice({
      stripe,
      stripeProductId: spId,
      unitAmount: 1000,
      currency: 'USD',
      interval: 'month',
    })
    expect(price.id).toBe('price_c_10_usd_mo')
    expect(stripe.prices.create).not.toHaveBeenCalled()
  })

  it('syncs and heals stale Stripe product names containing legacy xN quantity suffixes', async () => {
    const stripe: any = {
      products: {
        search: vi.fn().mockResolvedValue({
          data: [
            {
              id: 'stripe_prod_legacy_name',
              name: 'Asaas Pro Membership (Monthly Subscription) x5',
              metadata: { payloadProductId: 'prod_asaas_pro' },
            },
          ],
        }),
        create: vi.fn(),
        update: vi.fn().mockResolvedValue({ id: 'stripe_prod_legacy_name' }),
      },
    }

    const spId = await findOrCreateStripeProductForPayload({
      stripe,
      payloadProductId: 'prod_asaas_pro',
      title: 'Asaas Pro Membership (Monthly Subscription)',
    })

    expect(spId).toBe('stripe_prod_legacy_name')
    expect(stripe.products.update).toHaveBeenCalledWith(
      'stripe_prod_legacy_name',
      { name: 'Asaas Pro Membership (Monthly Subscription)' },
      undefined,
    )
  })

  it('creates a Stripe Portal configuration allowing Upgrade/Downgrade ONLY across matching-interval products', async () => {
    const capturedConfigs: any[] = []
    const stripe: any = {
      products: {
        search: vi.fn().mockImplementation(async ({ query }: any) => {
          if (query.includes('prod_c')) {
            return { data: [{ id: 'sp_c', name: 'Plan C', metadata: { payloadProductId: 'prod_c' } }] }
          }
          if (query.includes('prod_d')) {
            return { data: [{ id: 'sp_d', name: 'Plan D', metadata: { payloadProductId: 'prod_d' } }] }
          }
          return { data: [] }
        }),
        create: vi.fn(),
        update: vi.fn(),
      },
      prices: {
        list: vi.fn().mockImplementation(async ({ product }: any) => {
          if (product === 'sp_c') {
            return {
              data: [
                {
                  id: 'price_c_10',
                  active: true,
                  currency: 'usd',
                  unit_amount: 1000,
                  recurring: { interval: 'month', interval_count: 1 },
                },
              ],
            }
          }
          return { data: [] }
        }),
        create: vi.fn().mockResolvedValue({ id: 'price_d_20' }),
      },
      billingPortal: {
        configurations: {
          list: vi.fn().mockResolvedValue({ data: [] }),
          create: vi.fn().mockImplementation(async (cfg: any) => {
            capturedConfigs.push(cfg)
            return { id: 'bpc_monthly_usd' }
          }),
          update: vi.fn(),
        },
      },
    }

    const monthlyProducts = [
      {
        id: 'prod_c',
        title: 'Plan C ($10/mo)',
        isSubscription: true,
        subscriptionInterval: 'month',
        priceInUSD: 1000,
        priceInUSDEnabled: true,
      },
      {
        id: 'prod_d',
        title: 'Plan D ($20/mo)',
        isSubscription: true,
        subscriptionInterval: 'month',
        priceInUSD: 2000,
        priceInUSDEnabled: true,
      },
    ]

    const mockPayload: any = {
      logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
      findGlobal: vi.fn().mockResolvedValue({ defaultCurrency: 'USD', supportedCurrencies: ['USD'] }),
      find: vi.fn().mockImplementation(async ({ collection, where }: any) => {
        if (collection === 'products') {
          // Verify query strictly filters to same interval ('month')
          const serializedWhere = JSON.stringify(where)
          expect(serializedWhere).toContain('"subscriptionInterval":{"equals":"month"}')
          return { docs: monthlyProducts }
        }
        return { docs: [] }
      }),
    }

    const configId = await resolveSameIntervalPortalConfiguration({
      stripe,
      payload: mockPayload,
      subscriptionDoc: { id: 'sub_1', currency: 'USD', interval: 'month' },
      stripeSubscription: {
        id: 'sub_stripe_1',
        items: {
          data: [
            {
              price: {
                id: 'price_c_10',
                product: 'sp_c',
                currency: 'usd',
                recurring: { interval: 'month' },
              },
            },
          ],
        },
      } as any,
    })

    expect(configId).toBe('bpc_monthly_usd')
    expect(capturedConfigs).toHaveLength(1)
    const cfg = capturedConfigs[0]
    expect(cfg.metadata.asaasPortalKey).toBe('USD_month')
    expect(cfg.features.subscription_update.enabled).toBe(true)
    expect(cfg.features.subscription_update.proration_behavior).toBe('always_invoice')
    expect(cfg.features.subscription_update.products).toEqual([
      { product: 'sp_c', prices: ['price_c_10'] },
      { product: 'sp_d', prices: ['price_d_20'] },
    ])
    expect(cfg.features.subscription_cancel.enabled).toBe(true)
    expect(cfg.features.payment_method_update.enabled).toBe(true)
  })
})
