import { describe, it, expect } from 'vitest'
import {
  analyzeCartComposition,
  buildCartCheckoutPayload,
  isSyncedCartItemAvailable,
  mergeAddedCartItem,
  mergeSyncedCartItemFields,
  type CartItem,
} from './Cart.provider'

describe('Cart Composition Analysis & Checkout Payload Builder', () => {
  it('identifies mixed cart (4 regular + 3 monthly subscriptions) cleanly without conflicting intervals', () => {
    const items: CartItem[] = [
      {
        id: 'r1',
        productId: 'r1',
        slug: 'r1',
        title: 'Bottle',
        price: 2500,
        currency: 'USD',
        quantity: 2,
        isSubscription: false,
        shippable: true,
        requiresShipping: true,
      },
      {
        id: 'r2',
        productId: 'r2',
        slug: 'r2',
        title: 'Mug',
        price: 1500,
        currency: 'USD',
        quantity: 1,
        isSubscription: false,
        shippable: true,
        requiresShipping: true,
      },
      {
        id: 'r3',
        productId: 'r3',
        slug: 'r3',
        title: 'Shirt',
        price: 3000,
        currency: 'USD',
        quantity: 1,
        isSubscription: false,
        shippable: true,
        requiresShipping: true,
      },
      {
        id: 'r4',
        productId: 'r4',
        slug: 'r4',
        title: 'E-book',
        price: 1000,
        currency: 'USD',
        quantity: 1,
        isSubscription: false,
        shippable: false,
        requiresShipping: false,
      },
      {
        id: 's1',
        productId: 's1',
        slug: 's1',
        title: 'Pro Membership',
        price: 4900,
        currency: 'USD',
        quantity: 1,
        isSubscription: true,
        subscriptionInterval: 'month',
        shippable: false,
        requiresShipping: false,
      },
      {
        id: 's2',
        productId: 's2',
        slug: 's2',
        title: 'VIP Support',
        price: 2900,
        currency: 'USD',
        quantity: 1,
        isSubscription: true,
        subscriptionInterval: 'month',
        shippable: false,
        requiresShipping: false,
      },
      {
        id: 's3',
        productId: 's3',
        slug: 's3',
        title: 'Analytics Addon',
        price: 1900,
        currency: 'USD',
        quantity: 1,
        isSubscription: true,
        subscriptionInterval: 'month',
        shippable: false,
        requiresShipping: false,
      },
    ]

    const composition = analyzeCartComposition(items)
    expect(composition.regularItems).toHaveLength(4)
    expect(composition.subscriptionItems).toHaveLength(3)
    expect(composition.isMixedCart).toBe(true)
    expect(composition.hasConflictingIntervals).toBe(false)
    expect(composition.subscriptionInterval).toBe('month')

    const payload = buildCartCheckoutPayload(items, 'USD')
    expect(payload.checkoutData.isSubscription).toBe(true)
    expect(payload.checkoutData.subscriptionInterval).toBe('month')
    expect(payload.checkoutItems).toHaveLength(7)
    expect(payload.checkoutItems.filter((i) => i.isSubscription)).toHaveLength(3)
    expect(payload.checkoutItems.filter((i) => !i.isSubscription)).toHaveLength(4)
  })

  it('flags conflicting subscription billing intervals (e.g. Monthly + Yearly) and omits interval on regular carts', () => {
    const conflicting: CartItem[] = [
      {
        id: 's1',
        productId: 's1',
        slug: 's1',
        title: 'Monthly',
        price: 4900,
        currency: 'USD',
        quantity: 1,
        isSubscription: true,
        subscriptionInterval: 'month',
      },
      {
        id: 's2',
        productId: 's2',
        slug: 's2',
        title: 'Yearly',
        price: 49000,
        currency: 'USD',
        quantity: 1,
        isSubscription: true,
        subscriptionInterval: 'year',
      },
    ]
    const conflictComp = analyzeCartComposition(conflicting)
    expect(conflictComp.hasConflictingIntervals).toBe(true)
    expect(conflictComp.subscriptionIntervals).toEqual(['month', 'year'])

    const regularOnly: CartItem[] = [
      {
        id: 'r1',
        productId: 'r1',
        slug: 'r1',
        title: 'Bottle',
        price: 2500,
        currency: 'USD',
        quantity: 4,
        isSubscription: false,
      },
    ]
    const regPayload = buildCartCheckoutPayload(regularOnly, 'USD')
    expect(regPayload.checkoutData.isSubscription).toBe(false)
    expect(regPayload.checkoutData).not.toHaveProperty('subscriptionInterval')
    expect(regPayload.checkoutData.label).toBe('Bottle ×4')
  })

  it('keeps infinite (-1 -> null) and free (price: 0) variations available across addItem and sync merges', () => {
    expect(isSyncedCartItemAvailable({ isAvailable: true, price: 2500 })).toBe(true)
    expect(isSyncedCartItemAvailable({ isAvailable: true, price: 0 })).toBe(true)
    expect(isSyncedCartItemAvailable({ isAvailable: false, price: 2500 })).toBe(false)

    // Re-adding an item whose inventory changed from 0 to infinite (-1) clears the stale 0 cap
    const staleCart: CartItem[] = [
      {
        id: 'prod_1_var_inf',
        productId: 'prod_1',
        variantId: 'var_inf',
        variantTitle: 'Unlimited Edition',
        slug: 'prod-1',
        title: 'Product',
        price: 0,
        currency: 'USD',
        maxInventory: 0,
        quantity: 1,
      },
    ]

    const afterAdd = mergeAddedCartItem(staleCart, {
      id: 'prod_1_var_inf',
      productId: 'prod_1',
      variantId: 'var_inf',
      variantTitle: 'Unlimited Edition',
      slug: 'prod-1',
      title: 'Product',
      price: 0,
      currency: 'USD',
      maxInventory: -1,
      quantity: 25,
    })

    expect(afterAdd[0].maxInventory).toBeNull()
    expect(afterAdd[0].quantity).toBe(26)

    const mergedAfterSync = mergeSyncedCartItemFields(
      afterAdd[0],
      {
        title: 'Product',
        variantTitle: 'Unlimited Edition',
        slug: 'prod-1',
        price: 0,
        currency: 'USD',
        maxInventory: -1,
      },
      'USD',
      afterAdd[0].quantity,
      null,
      isSyncedCartItemAvailable({ isAvailable: true, price: 0 }),
    )

    expect(mergedAfterSync.isAvailable).toBe(true)
    expect(mergedAfterSync.maxInventory).toBeNull()
    expect(mergedAfterSync.quantity).toBe(26)
  })

  it('strips unpopulated IDs and placeholder URLs while preserving valid thumbnails across add/sync/checkout', () => {
    const brokenThumb = '67abc123def4560000111222'
    const validThumb = { id: 'media_1', url: '/api/product-media/file/watch.jpg', alt: 'Watch' }

    const added = mergeAddedCartItem([], {
      id: 'p1_v1',
      productId: 'p1',
      variantId: 'v1',
      slug: 'watch',
      title: 'Watch',
      price: 5000,
      currency: 'USD',
      thumbnail: brokenThumb,
    })
    expect(added[0].thumbnail).toBeNull()

    const mergedRepaired = mergeSyncedCartItemFields(
      { ...added[0], thumbnail: brokenThumb },
      {
        title: 'Watch',
        price: 5000,
        currency: 'USD',
        thumbnail: validThumb,
      },
      'USD',
      1,
      null,
      true,
    )
    expect(mergedRepaired.thumbnail).toEqual(validThumb)

    const checkoutPayload = buildCartCheckoutPayload([mergedRepaired], 'USD')
    expect(checkoutPayload.checkoutItems[0].thumbnail).toEqual(validThumb)

    const placeholderRejected = mergeAddedCartItem([], {
      id: 'p2',
      productId: 'p2',
      slug: 'item',
      title: 'Item',
      price: 1000,
      currency: 'USD',
      thumbnail: '/default/no_image.jpg',
    })
    expect(placeholderRejected[0].thumbnail).toBeNull()
  })
})
