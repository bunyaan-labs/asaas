import { describe, expect, it } from 'vitest'
import { productToPayableItem } from '../../ecommerce/adapters/productToPayableItem'
import { serviceToPayableItem } from '../../reservations/adapters/serviceToPayableItem'
import { docToPayableItem } from './docToPayableItem'
import { normalizeCheckoutItemInput } from '../services/payableLifecycle.service'

describe('productToPayableItem (money-contract.md §2.1 & §9.3)', () => {
  it('preserves integer smallest-unit prices without 100x/1000x inflation across 0/2/3-decimal currencies', () => {
    const product = {
      id: 'prod_1',
      title: 'Mechanical Keyboard',
      priceInUSD: 12999,
      compareAtPriceInUSD: 15999,
      priceInUSDEnabled: true,
      priceInKWD: 39750,
      priceInKWDEnabled: true,
      priceInJPY: 19800,
      priceInJPYEnabled: true,
      shippingRule: 'standard',
    }

    const usdItem = productToPayableItem(product, {
      targetCurrency: 'USD',
      storeCurrency: 'USD',
    })
    expect(usdItem.unitAmount).toBe(12999)
    expect(usdItem.compareAtAmount).toBe(15999)
    expect(usdItem.currency).toBe('USD')
    expect(usdItem.shippable).toBe(true)
    expect(usdItem.requiresShipping).toBe(true)

    const kwdItem = productToPayableItem(product, {
      targetCurrency: 'KWD',
      storeCurrency: 'USD',
    })
    expect(kwdItem.unitAmount).toBe(39750)
    expect(kwdItem.currency).toBe('KWD')

    const jpyItem = productToPayableItem(product, {
      targetCurrency: 'JPY',
      storeCurrency: 'USD',
    })
    expect(jpyItem.unitAmount).toBe(19800)
    expect(jpyItem.currency).toBe('JPY')
  })

  it('uses variant per-currency triad override when configured and falls back to product when variant has no own prices', () => {
    const product = {
      id: 'prod_tee',
      title: 'Asaas Hoodie',
      priceInUSD: 5000,
      priceInUSDEnabled: true,
      shippingRule: 'digital',
    }

    const pricedVariant = {
      id: 'var_xl',
      title: 'XL / Black',
      priceInUSD: 5800,
      priceInUSDEnabled: true,
    }

    const inheritedVariant = {
      id: 'var_m',
      title: 'M / Grey',
      inventory: 10,
    }

    const withOverride = productToPayableItem(product, {
      variantId: 'var_xl',
      variant: pricedVariant,
      targetCurrency: 'USD',
      storeCurrency: 'USD',
    })
    expect(withOverride.unitAmount).toBe(5800)
    expect(withOverride.subtitle).toBe('XL / Black')
    expect(withOverride.variantId).toBe('var_xl')
    expect(withOverride.shippable).toBe(false)
    expect(withOverride.requiresShipping).toBe(false)

    const withInherited = productToPayableItem(product, {
      variantId: 'var_m',
      variant: inheritedVariant,
      targetCurrency: 'USD',
      storeCurrency: 'USD',
    })
    expect(withInherited.unitAmount).toBe(5000)
    expect(withInherited.variantId).toBe('var_m')
  })

  it('rejects disabled target currency in manual mode and converts in static_rates mode', () => {
    const product = {
      id: 'prod_2',
      title: 'Cloud Guide PDF',
      priceInUSD: 2000,
      priceInUSDEnabled: true,
      priceInSAR: 9000,
      priceInSAREnabled: false,
      shippingRule: 'digital',
    }

    expect(() =>
      productToPayableItem(product, {
        targetCurrency: 'SAR',
        storeCurrency: 'USD',
        conversionMode: 'manual',
      }),
    ).toThrow(/not available for purchase in SAR/i)

    const converted = productToPayableItem(product, {
      targetCurrency: 'SAR',
      storeCurrency: 'USD',
      conversionMode: 'static_rates',
      rates: { SAR: 3.75 },
    })
    // $20.00 (2000 cents) * 3.75 = 75.00 SAR (7500 halalah) — disabled 9000 override ignored
    expect(converted.unitAmount).toBe(7500)
    expect(converted.currency).toBe('SAR')
  })

  it('correctly maps subscription products with type "subscription" and interval metadata', () => {
    const subscriptionProduct = {
      id: 'prod_sub_cloud',
      title: 'Pro Cloud Hosting',
      priceInUSD: 2900,
      priceInUSDEnabled: true,
      isSubscription: true,
      subscriptionInterval: 'month',
      shippingRule: 'digital',
    }

    const item = productToPayableItem(subscriptionProduct, {
      targetCurrency: 'USD',
      storeCurrency: 'USD',
    })

    expect(item.type).toBe('subscription')
    expect(item.unitAmount).toBe(2900)
    expect(item.currency).toBe('USD')
    expect(item.shippable).toBe(false)
    expect(item.metadata?.isSubscription).toBe(true)
    expect(item.metadata?.subscriptionInterval).toBe('month')
  })
})

describe('serviceToPayableItem (money-contract.md §2.3, §2.5 & §9.4)', () => {
  it('converts major-unit service price once to smallest unit and disables shipping', () => {
    const service = {
      id: 'svc_dental',
      name: 'Dental Consultation',
      priceInSAR: 18000,
      priceInSAREnabled: true,
      paymentRequirement: 'full',
      duration: 45,
    }

    const item = serviceToPayableItem(service, {
      targetCurrency: 'SAR',
      storeCurrency: 'SAR',
    })

    expect(item.unitAmount).toBe(18000)
    expect(item.currency).toBe('SAR')
    expect(item.requiresShipping).toBe(false)
    expect(item.metadata?.fullPrice).toBe(18000)
    expect(item.metadata?.remainingBalance).toBe(0)
  })

  it('computes exact integer smallest-unit deposits for both fixed and percentage modes', () => {
    const fixedService = {
      id: 'svc_fixed',
      name: 'VIP Styling',
      priceInSAR: 18000,
      priceInSAREnabled: true,
      paymentRequirement: 'deposit',
      depositType: 'fixed',
      depositAmount: 5000,
    }

    const fixedItem = serviceToPayableItem(fixedService, {
      targetCurrency: 'SAR',
      storeCurrency: 'SAR',
    })
    expect(fixedItem.unitAmount).toBe(5000)
    expect(fixedItem.metadata?.fullPrice).toBe(18000)
    expect(fixedItem.metadata?.remainingBalance).toBe(13000)

    const pctService = {
      id: 'svc_pct',
      name: 'Laser Session',
      priceInSAR: 19900,
      priceInSAREnabled: true,
      paymentRequirement: 'deposit',
      depositType: 'percentage',
      depositAmount: 30,
    }

    const pctItem = serviceToPayableItem(pctService, {
      targetCurrency: 'SAR',
      storeCurrency: 'SAR',
    })
    expect(pctItem.unitAmount).toBe(5970)
    expect(pctItem.metadata?.remainingBalance).toBe(13930)
    expect(pctItem.unitAmount + Number(pctItem.metadata?.remainingBalance)).toBe(19900)
  })

  it('supports cross-currency FX conversion when enabled and rejects in manual mode', () => {
    const service = {
      id: 'svc_coaching',
      name: 'Architecture Review',
      priceInUSD: 10000,
      priceInUSDEnabled: true,
      paymentRequirement: 'full',
    }

    expect(() =>
      serviceToPayableItem(service, {
        targetCurrency: 'SAR',
        storeCurrency: 'USD',
        conversionMode: 'manual',
      }),
    ).toThrow(/not available for purchase in SAR/i)

    const converted = serviceToPayableItem(service, {
      targetCurrency: 'SAR',
      storeCurrency: 'USD',
      conversionMode: 'static_rates',
      rates: { SAR: 3.75 },
    })
    expect(converted.unitAmount).toBe(37500)
    expect(converted.currency).toBe('SAR')
  })

  it('honors canonical multi-currency triad overrides on services matching product pricing strategy', () => {
    const service = {
      id: 'svc_massage',
      name: 'Full Body Massage',
      price: 120, // Major unit fallback ($120.00)
      currency: 'USD',
      priceInUSD: 12000,
      priceInUSDEnabled: true,
      compareAtPriceInUSD: 15000,
      priceInEUR: 11000,
      priceInEUREnabled: true,
      compareAtPriceInEUR: 14000,
      priceInSAR: 45000,
      priceInSAREnabled: true,
      paymentRequirement: 'full',
    }

    const usdItem = serviceToPayableItem(service, {
      targetCurrency: 'USD',
      storeCurrency: 'USD',
    })
    expect(usdItem.unitAmount).toBe(12000)
    expect(usdItem.compareAtAmount).toBe(15000)
    expect(usdItem.currency).toBe('USD')

    const eurItem = serviceToPayableItem(service, {
      targetCurrency: 'EUR',
      storeCurrency: 'USD',
    })
    expect(eurItem.unitAmount).toBe(11000)
    expect(eurItem.compareAtAmount).toBe(14000)
    expect(eurItem.currency).toBe('EUR')

    const sarItem = serviceToPayableItem(service, {
      targetCurrency: 'SAR',
      storeCurrency: 'USD',
    })
    expect(sarItem.unitAmount).toBe(45000)
    expect(sarItem.currency).toBe('SAR')
    expect(sarItem.shippable).toBe(false)
    expect(sarItem.requiresShipping).toBe(false)

    const shippableService = serviceToPayableItem(
      { ...service, shippable: true },
      { targetCurrency: 'SAR', storeCurrency: 'USD' },
    )
    expect(shippableService.shippable).toBe(true)
    expect(shippableService.requiresShipping).toBe(true)
  })

  it('handles explicit free services in any currency ($0) and pay_on_arrival with full due on arrival', () => {
    const freeItem = serviceToPayableItem(
      {
        id: 'svc_free',
        name: 'Community Workshop',
        paymentRequirement: 'free',
        priceInUSD: 12000,
      },
      { targetCurrency: 'SAR', storeCurrency: 'USD', conversionMode: 'manual' },
    )
    expect(freeItem.unitAmount).toBe(0)
    expect(freeItem.metadata?.fullPrice).toBe(0)
    expect(freeItem.metadata?.remainingBalance).toBe(0)
    expect(freeItem.metadata?.paymentRequirement).toBe('free')

    const payOnArrivalItem = serviceToPayableItem(
      {
        id: 'svc_arrival',
        name: 'Troubleshooting',
        paymentRequirement: 'pay_on_arrival',
        priceInUSD: 12000,
        priceInUSDEnabled: true,
      },
      { targetCurrency: 'USD', storeCurrency: 'USD', conversionMode: 'manual' },
    )
    expect(payOnArrivalItem.unitAmount).toBe(0)
    expect(payOnArrivalItem.metadata?.fullPrice).toBe(12000)
    expect(payOnArrivalItem.metadata?.remainingBalance).toBe(12000)
    expect(payOnArrivalItem.metadata?.paymentRequirement).toBe('pay_on_arrival')
  })
})

describe('docToPayableItem & normalizeCheckoutItemInput', () => {
  it('resolves both triad-based and scalar priceField custom payable documents', async () => {
    const triadCourse = await docToPayableItem(
      { itemType: 'course', titleField: 'title', requiresShipping: false },
      {
        doc: {
          id: 'course_1',
          title: 'Payload Architecture',
          priceInGBP: 4500,
          compareAtPriceInGBP: 6000,
          priceInGBPEnabled: true,
        },
        collectionSlug: 'courses',
        quantity: 1,
        targetCurrency: 'GBP',
        storeCurrency: 'GBP',
        conversionMode: 'manual',
      },
    )
    expect(triadCourse.unitAmount).toBe(4500)
    expect(triadCourse.compareAtAmount).toBe(6000)
    expect(triadCourse.requiresShipping).toBe(false)

    const scalarTicket = await docToPayableItem(
      {
        itemType: 'ticket',
        titleField: 'title',
        priceField: 'ticketFee',
        priceUnit: 'major',
        currencyField: 'currency',
        requiresShipping: false,
      },
      {
        doc: {
          id: 'ticket_1',
          title: 'Summit Pass',
          ticketFee: 25.5,
          currency: 'KWD',
        },
        collectionSlug: 'tickets',
        quantity: 2,
        targetCurrency: 'KWD',
        storeCurrency: 'KWD',
        conversionMode: 'manual',
      },
    )
    expect(scalarTicket.unitAmount).toBe(25500)
    expect(scalarTicket.currency).toBe('KWD')
    expect(scalarTicket.quantity).toBe(2)
  })

  it('normalizes legacy composite cart keys without corrupting underscored document IDs', () => {
    expect(
      normalizeCheckoutItemInput({ collection: 'products', id: 'prod_book', quantity: 2 }),
    ).toMatchObject({
      collection: 'products',
      id: 'prod_book',
      variantId: null,
      quantity: 2,
    })

    expect(
      normalizeCheckoutItemInput('65f1a2b3c4d5e6f7a8b9c0d1_65f1a2b3c4d5e6f7a8b9c0d2'),
    ).toMatchObject({
      collection: 'products',
      id: '65f1a2b3c4d5e6f7a8b9c0d1',
      variantId: '65f1a2b3c4d5e6f7a8b9c0d2',
      quantity: 1,
    })

    expect(normalizeCheckoutItemInput('65f1a2b3c4d5e6f7a8b9c0d1_default')).toMatchObject({
      collection: 'products',
      id: '65f1a2b3c4d5e6f7a8b9c0d1',
      variantId: null,
      quantity: 1,
    })
  })
})
