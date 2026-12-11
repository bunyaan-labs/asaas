import { describe, it, expect } from 'vitest'
import {
  packJsonToStripeMetadata,
  unpackJsonFromStripeMetadata,
  compactCheckoutItemsForStripe,
  sanitizeStripeMetadata,
} from './stripeMetadata'

describe('Stripe Metadata Safe Chunking & Serialization', () => {
  it('packs and reassembles large multi-item carts exceeding 500 characters cleanly', () => {
    const largeCart = Array.from({ length: 12 }, (_, idx) => ({
      collection: 'products',
      id: `6afb45d1b1f450ef56b578${String(idx).padStart(2, '0')}`,
      title: `Sample Catalog Product Item Number ${idx + 1}`,
      price: 4900 * (idx + 1),
      quantity: idx + 1,
      isSubscription: idx < 4,
      ...(idx < 4 ? { subscriptionInterval: 'month' } : {}),
    }))

    const packed = packJsonToStripeMetadata('items', largeCart)
    expect(Object.keys(packed).length).toBeGreaterThan(1)
    for (const val of Object.values(packed)) {
      expect(val.length).toBeLessThanOrEqual(480)
    }

    const unpacked = unpackJsonFromStripeMetadata<typeof largeCart>(packed, 'items')
    expect(unpacked).toEqual(largeCart)
  })

  it('compacts bloated thumbnail URLs and enforces <= 495 chars on every Stripe metadata key', () => {
    const compacted = compactCheckoutItemsForStripe([
      {
        id: 'prod_1',
        docId: 'prod_1',
        title: 'Water Bottle',
        price: 3000,
        quantity: 2,
        thumbnail: 'https://cdn.example.com/' + 'x'.repeat(800),
        isSubscription: false,
      },
    ])

    expect(compacted[0]).not.toHaveProperty('thumbnail')
    const sanitized = sanitizeStripeMetadata({
      items: JSON.stringify(compacted),
      longAddressJson: 'a'.repeat(1200),
      shippingAddressJson: JSON.stringify({ line1: 'Street '.repeat(120) }),
    })

    for (const val of Object.values(sanitized)) {
      expect(val.length).toBeLessThanOrEqual(495)
    }
    expect(unpackJsonFromStripeMetadata<any>(sanitized, 'shippingAddressJson')?.line1).toContain('Street')
  })
})
