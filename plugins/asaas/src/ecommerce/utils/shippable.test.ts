import { describe, expect, it } from 'vitest'
import { isCartItemShippable, isProductShippable } from './shippable'

describe('Shared Product & Cart Item Shippability Helpers', () => {
  it('treats digital, excluded, and none shippingRule products as non-shippable even if shippable=true', () => {
    expect(isProductShippable({ shippable: true, shippingRule: 'digital', isSubscription: true })).toBe(false)
    expect(isProductShippable({ shippable: true, shippingRule: 'excluded' })).toBe(false)
    expect(isProductShippable({ shippable: true, requiresShipping: true, shippingRule: 'none' })).toBe(false)
    expect(isProductShippable({ shippingRule: 'custom', allowedShippingZones: [] })).toBe(false)
  })

  it('keeps physical subscriptions and physical regular products shippable when eligible', () => {
    expect(
      isProductShippable({ shippable: true, shippingRule: 'all', isSubscription: true }),
    ).toBe(true)
    expect(
      isProductShippable({ shippable: true, shippingRule: 'custom', allowedShippingZones: ['z1'] }),
    ).toBe(true)
    expect(isProductShippable({ shippable: false, shippingRule: 'all' })).toBe(false)
  })

  it('respects shippingRule=digital and collections on cart items even with stale shippable flags', () => {
    expect(isCartItemShippable({ collection: 'products', shippable: true, shippingRule: 'digital' })).toBe(false)
    expect(isCartItemShippable({ collection: 'services' })).toBe(false)
    expect(isCartItemShippable({ collection: 'services', shippable: true })).toBe(true)
    expect(isCartItemShippable({ collection: 'products', shippable: true, shippingRule: 'all' })).toBe(true)
  })
})
