import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { mockCheckoutState, mockCartState } = vi.hoisted(() => ({
  mockCheckoutState: {
    value: {
      cartItems: [] as any[],
      total: 0,
      checkoutData: {
        currency: 'usd',
        taxes: [] as Array<{ id: string; label: string; percent: number }>,
        metadata: {} as Record<string, string>,
      },
      appliedCoupon: null as any,
      applyCoupon: vi.fn(),
      removeCoupon: vi.fn(),
      appliedVoucher: null as any,
      applyVoucher: vi.fn(),
      removeVoucher: vi.fn(),
      voucherDiscountAmount: 0,
      totalDiscountAmount: 0,
    },
  },
  mockCartState: {
    value: {
      items: [] as any[],
      totalCount: 0,
      subtotal: 0,
      totalSavings: 0,
      currency: 'USD',
      hasPriceAlerts: false,
      clearAllPriceAlerts: vi.fn(),
    },
  },
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('@/ecommerce/providers/Cart.provider', () => ({
  useCart: () => mockCartState.value,
  analyzeCartComposition: () => ({
    hasSubscriptions: false,
    subscriptionItems: [],
    hasConflictingIntervals: false,
    isMixedCart: false,
    subscriptionInterval: undefined,
  }),
}))

vi.mock('@/ecommerce/providers/Checkout.provider', () => ({
  useCheckout: () => mockCheckoutState.value,
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    t: (key: string, fallback?: string) => {
      if (fallback) return fallback
      const discountLabels: Record<string, string> = {
        'checkout.applyDiscount': 'Apply',
        'checkout.applyCoupon': 'Apply',
        'checkout.removeCoupon': 'Remove',
        'checkout.removeVoucher': 'Remove',
        'checkout.discountCodePlaceholder': 'Discount code or gift card',
        'checkout.couponLabel': 'Coupon',
        'checkout.giftCardLabel': 'Gift Card',
        'checkout.discountLabel': 'Discount',
      }
      return discountLabels[key] ?? key
    },
    dir: 'ltr',
    locale: 'en',
  }),
}))

vi.mock('@/essentials/providers/Currency.provider', () => ({
  useCurrency: () => ({
    currency: 'USD',
    setCurrency: vi.fn(),
    resolvePrice: (doc: any) => ({
      available: true,
      amount: Number(doc?.priceInUSD ?? 0) / 100,
      amountSmallest: Number(doc?.priceInUSD ?? 0),
      currency: 'USD',
    }),
  }),
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  usePageUrl: () => '/cart',
}))

vi.mock('@/ui', () => ({
  MediaRenderer: ({ src, collection }: any) => (
    <img
      src={typeof src === 'object' ? src?.url || src?.thumbnailURL || '' : src || ''}
      data-collection={collection || ''}
      alt=""
    />
  ),
}))

import { CheckoutItemsReview } from './CheckoutItemsReview'

describe('CheckoutItemsReview coupon UI & pre-tax recalculation', () => {
  beforeEach(() => {
    mockCartState.value = {
      items: [],
      totalCount: 0,
      subtotal: 0,
      totalSavings: 0,
      currency: 'USD',
      hasPriceAlerts: false,
      clearAllPriceAlerts: vi.fn(),
    }
    mockCheckoutState.value = {
      cartItems: [
        {
          id: 'course_1',
          collection: 'courses',
          title: 'Architecture Course',
          price: 10000,
          quantity: 1,
          requiresShipping: false,
        },
      ],
      total: 10000,
      checkoutData: {
        currency: 'USD',
        taxes: [{ id: 'vat', label: 'VAT', percent: 10 }],
        metadata: {},
      },
      appliedCoupon: null,
      applyCoupon: vi.fn(),
      removeCoupon: vi.fn(),
      appliedVoucher: null,
      applyVoucher: vi.fn(),
      removeVoucher: vi.fn(),
      voucherDiscountAmount: 0,
      totalDiscountAmount: 0,
    }
  })

  it('renders the discount code input and Apply button when no coupon or voucher is applied', () => {
    const html = renderToStaticMarkup(<CheckoutItemsReview />)
    expect(html).toContain('placeholder="Discount code or gift card"')
    expect(html).toContain('>Apply<')
    expect(html).not.toContain('>Remove<')
    // Subtotal $100 + 10% VAT ($10) = $110.00
    expect(html).toContain('$100.00')
    expect(html).toContain('$10.00')
    expect(html).toContain('$110.00')
  })

  it('renders the applied coupon pill, Remove button, Coupon line item, and pre-tax recalculated total', () => {
    mockCheckoutState.value.appliedCoupon = {
      code: 'SAVE20',
      type: 'percentage',
      value: 20,
      discountAmount: 2000, // $20.00 off $100.00 -> $80.00 discounted subtotal
    }

    const html = renderToStaticMarkup(<CheckoutItemsReview />)
    expect(html).toContain('SAVE20')
    expect(html).toContain('>Remove<')
    expect(html).toContain('Coupon (SAVE20)')
    expect(html).toContain('-$20.00')
    // Tax is 10% of $80.00 discounted subtotal = $8.00; Grand Total = $88.00
    expect(html).toContain('$8.00')
    expect(html).toContain('$88.00')
    expect(html).not.toContain('placeholder="Discount code or gift card"')
  })

  it('renders applied gift card voucher balance and recalculates tax after voucher deduction', () => {
    mockCheckoutState.value.appliedVoucher = {
      code: 'GIFT50',
      voucherId: 'v-50',
      appliedAmount: 3000, // $30.00 off $100.00 -> $70.00 discounted subtotal
      initialValue: 5000,
      remainingBalance: 2000,
      fullyRedeemed: false,
    }

    const html = renderToStaticMarkup(<CheckoutItemsReview />)
    expect(html).toContain('GIFT50')
    expect(html).toContain('Gift Card (GIFT50)')
    expect(html).toContain('-$30.00')
    expect(html).toContain('$20.00')
    // Tax is 10% of $70.00 discounted subtotal = $7.00; Grand Total = $77.00
    expect(html).toContain('$7.00')
    expect(html).toContain('$77.00')
  })
})

describe('CheckoutItemsReview booking UX', () => {
  it('renders booking summary, deposit breakdown, due on arrival, and appointment details for deposit bookings', () => {
    mockCheckoutState.value = {
      cartItems: [
        {
          id: 'svc_dep',
          docId: 'svc_dep',
          collection: 'services',
          title: 'Consultation Session (Deposit)',
          price: 3000,
          quantity: 1,
          isDeposit: true,
          shippable: false,
          requiresShipping: false,
        },
      ],
      total: 3000,
      checkoutData: {
        currency: 'usd',
        taxes: [],
        metadata: {
          bookingServiceName: 'Consultation Session',
          bookingResourceName: 'Dr. Noor',
          bookingStartTime: '2026-11-29T12:00:00.000Z',
          bookingEndTime: '2026-11-29T13:00:00.000Z',
          bookingDuration: '60',
          bookingPaymentMode: 'deposit',
          bookingFullPriceSmallest: '12000',
          bookingRemainingBalanceSmallest: '9000',
        },
      },
      appliedCoupon: null,
      applyCoupon: vi.fn(),
      removeCoupon: vi.fn(),
      appliedVoucher: null,
      applyVoucher: vi.fn(),
      removeVoucher: vi.fn(),
      voucherDiscountAmount: 0,
      totalDiscountAmount: 0,
    }

    const html = renderToStaticMarkup(<CheckoutItemsReview />)
    expect(html).toContain('Booking Summary')
    expect(html).toContain('Consultation Session')
    expect(html).toContain('Deposit Due Now')
    expect(html).toContain('Dr. Noor')
    expect(html).toContain('60 min')
    expect(html).toContain('Service Total Price')
    expect(html).toContain('$120.00')
    expect(html).toContain('$30.00')
    expect(html).toContain('Due on Arrival')
    expect(html).toContain('$90.00')
    expect(html).not.toContain('Taxes and shipping calculated at checkout')
  })

  it('renders Full Prepayment badge for upfront full-payment bookings without due on arrival row', () => {
    mockCheckoutState.value = {
      cartItems: [
        {
          id: 'svc_full',
          docId: 'svc_full',
          collection: 'services',
          title: 'Troubleshooting',
          price: 12000,
          quantity: 1,
          isDeposit: false,
          shippable: false,
          requiresShipping: false,
        },
      ],
      total: 12000,
      checkoutData: {
        currency: 'usd',
        taxes: [],
        metadata: {
          bookingServiceName: 'Troubleshooting',
          bookingResourceName: 'Mohammed Alzayyan',
          bookingStartTime: '2026-11-29T15:15:00.000Z',
          bookingEndTime: '2026-11-29T16:15:00.000Z',
          bookingDuration: '60',
          bookingPaymentMode: 'full',
          bookingFullPriceSmallest: '12000',
          bookingRemainingBalanceSmallest: '0',
        },
      },
      appliedCoupon: null,
      applyCoupon: vi.fn(),
      removeCoupon: vi.fn(),
      appliedVoucher: null,
      applyVoucher: vi.fn(),
      removeVoucher: vi.fn(),
      voucherDiscountAmount: 0,
      totalDiscountAmount: 0,
    }

    const html = renderToStaticMarkup(<CheckoutItemsReview />)
    expect(html).toContain('Booking Summary')
    expect(html).toContain('Full Prepayment')
    expect(html).toContain('Mohammed Alzayyan')
    expect(html).toContain('$120.00')
    expect(html).not.toContain('Due on Arrival')
  })

  it('renders product thumbnails in both cart-backed checkout and direct checkout while rejecting raw IDs', () => {
    mockCartState.value = {
      items: [
        {
          id: 'p1_v1',
          productId: 'p1',
          slug: 'hoodie',
          title: 'Hoodie',
          price: 6000,
          currency: 'USD',
          quantity: 1,
          thumbnail: { id: 'm-hoodie', url: '/api/product-media/file/hoodie.jpg' },
        },
        {
          id: 'p2_broken',
          productId: 'p2',
          slug: 'cap',
          title: 'Cap',
          price: 2000,
          currency: 'USD',
          quantity: 1,
          thumbnail: '67abc123def4560000111222',
        },
      ],
      totalCount: 2,
      subtotal: 8000,
      totalSavings: 0,
      currency: 'USD',
      hasPriceAlerts: false,
      clearAllPriceAlerts: vi.fn(),
    }
    mockCheckoutState.value = {
      cartItems: [],
      total: 8000,
      checkoutData: { currency: 'USD', taxes: [], metadata: {} },
      appliedCoupon: null,
      applyCoupon: vi.fn(),
      removeCoupon: vi.fn(),
      appliedVoucher: null,
      applyVoucher: vi.fn(),
      removeVoucher: vi.fn(),
      voucherDiscountAmount: 0,
      totalDiscountAmount: 0,
    }

    const richHtml = renderToStaticMarkup(<CheckoutItemsReview />)
    expect(richHtml).toContain('/api/product-media/file/hoodie.jpg')
    expect(richHtml).toContain('data-collection="product-media"')
    expect(richHtml).not.toContain('67abc123def4560000111222')
    expect(richHtml).not.toContain('/default/no_image.jpg')

    // Fallback direct checkout branch (CartProvider empty)
    mockCartState.value.items = []
    mockCheckoutState.value.cartItems = [
      {
        id: 'p1_direct',
        collection: 'products',
        title: 'Direct Tee',
        price: 3000,
        quantity: 1,
        thumbnail: { id: 'm-tee', url: '/api/product-media/file/tee.jpg' },
      },
    ]

    const fallbackHtml = renderToStaticMarkup(<CheckoutItemsReview />)
    expect(fallbackHtml).toContain('/api/product-media/file/tee.jpg')
    expect(fallbackHtml).toContain('data-collection="product-media"')
  })
})
