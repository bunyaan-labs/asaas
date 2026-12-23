import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}))

vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    t: (key: string) => key,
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

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: { defaultCountry: 'united_kingdom' },
  }),
}))

const { mockCheckoutContext, mockPaymentTabsProps, mockReviewProps } = vi.hoisted(() => ({
  mockCheckoutContext: {
    value: {
      cartItems: [
        {
          id: 'prod-1',
          docId: 'prod-1',
          collection: 'products',
          title: 'Digital Guide x1',
          quantity: 1,
          price: 2500,
          shippable: false,
          requiresShipping: false,
        },
      ] as any[],
      taxAmount: 0,
      appliedCoupon: null as any,
      appliedVoucher: null as any,
      total: 2500,
      setSuccessData: vi.fn(),
      checkoutData: {
        currency: 'usd',
        taxes: [],
        label: 'Digital Guide',
        isSubscription: false,
      } as any,
      replaceCartItems: vi.fn(),
      startCheckout: vi.fn(),
    },
  },
  mockPaymentTabsProps: {
    last: null as Record<string, any> | null,
  },
  mockReviewProps: {
    last: null as Record<string, any> | null,
  },
}))

vi.mock('@/ecommerce/providers/Checkout.provider', () => ({
  useCheckout: () => mockCheckoutContext.value,
}))

vi.mock('@/ecommerce/providers/Cart.provider', () => ({
  useCart: () => ({
    validateCartBeforePayment: vi.fn().mockResolvedValue({
      hasPriceChanges: false,
      hasUnavailableItems: false,
    }),
  }),
  analyzeCartComposition: () => ({
    hasSubscriptions: false,
    subscriptionItems: [],
    hasConflictingIntervals: false,
    subscriptionInterval: undefined,
  }),
}))

vi.mock('@/auth/client', () => ({
  useSession: () => ({ data: { user: { id: 'u1', email: 'buyer@example.com' } } }),
}))

vi.mock('@/payments/adapters/offlineCheckout.action', () => ({
  processOfflineCheckout: vi.fn(),
}))

vi.mock('@/tax/actions/getCheckoutTaxes.action', () => ({
  getCheckoutTaxesAction: vi.fn().mockResolvedValue({ success: true, data: { taxes: [] } }),
}))

vi.mock('@/payments/client', () => ({
  PaymentMethodTabs: (props: Record<string, any>) => {
    mockPaymentTabsProps.last = props
    return <div data-testid="payment-method-tabs" />
  },
  registerAdapters: vi.fn().mockResolvedValue([]),
}))

vi.mock('@/ecommerce/components/checkout/CheckoutAddressStep', () => ({
  CheckoutAddressStep: () => <div data-testid="checkout-address-step" />,
}))

vi.mock('@/ecommerce/components/checkout/CheckoutDeliveryStep', () => ({
  CheckoutDeliveryStep: () => <div data-testid="checkout-delivery-step" />,
}))

vi.mock('@/ecommerce/components/checkout/CheckoutItemsReview', () => ({
  CheckoutItemsReview: (props: Record<string, any>) => {
    mockReviewProps.last = props
    return <div data-testid="checkout-items-review" />
  },
}))

vi.mock('@/ecommerce/actions/userAddresses.action', () => ({
  saveCheckoutAddressesAction: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  usePageUrl: () => '/cart',
}))

vi.mock('@/reservations/utils/slotHold', () => ({
  releasePendingBookingHold: vi.fn().mockResolvedValue(undefined),
}))

import CheckoutFlow from './CheckoutFlow.client'

describe('CheckoutFlow layout container', () => {
  beforeEach(() => {
    mockPaymentTabsProps.last = null
    mockReviewProps.last = null
    mockCheckoutContext.value = {
      cartItems: [
        {
          id: 'prod-1',
          docId: 'prod-1',
          collection: 'products',
          title: 'Digital Guide x1',
          quantity: 1,
          price: 2500,
          shippable: false,
          requiresShipping: false,
        },
      ],
      taxAmount: 0,
      appliedCoupon: null,
      appliedVoucher: null,
      total: 2500,
      setSuccessData: vi.fn(),
      checkoutData: {
        currency: 'usd',
        taxes: [],
        label: 'Digital Guide',
        isSubscription: false,
      },
      replaceCartItems: vi.fn(),
      startCheckout: vi.fn(),
    }
  })

  it('takes full width on smaller screens and half width centered on large screens', () => {
    const html = renderToStaticMarkup(<CheckoutFlow gatewayConfig={{} as any} />)

    const match = html.match(/data-testid="checkout-container"\s+class="([^"]+)"/)
    expect(match).not.toBeNull()

    const classes = match![1].split(/\s+/)
    expect(classes).toContain('mx-auto')
    expect(classes).toContain('w-full')
    expect(classes).toContain('lg:w-1/2')
    expect(classes).not.toContain('max-w-2xl')
  })

  it('shows Back to Booking and deposit payment instructions when checking out a booking', () => {
    mockCheckoutContext.value = {
      cartItems: [
        {
          id: 'svc_dep',
          docId: 'svc_dep',
          collection: 'services',
          title: 'Consultation Session (Deposit)',
          quantity: 1,
          isDeposit: true,
          price: 3000,
          shippable: false,
          requiresShipping: false,
        },
      ],
      taxAmount: 0,
      appliedCoupon: null,
      appliedVoucher: null,
      total: 3000,
      setSuccessData: vi.fn(),
      checkoutData: {
        currency: 'usd',
        taxes: [],
        label: 'Consultation Session',
        isSubscription: false,
        metadata: {
          serviceId: 'svc_dep',
          bookingPaymentMode: 'deposit',
        },
      },
      replaceCartItems: vi.fn(),
      startCheckout: vi.fn(),
    }

    const html = renderToStaticMarkup(<CheckoutFlow gatewayConfig={{} as any} />)
    expect(html).toContain('Back to Booking')
    expect(html).toContain('Remaining balance is due on arrival')
    expect(html).not.toContain('Back to Cart')
  })

  it('initializes shippingTaxAmount before metadata computation when taxes and shippable items are present', () => {
    mockCheckoutContext.value = {
      cartItems: [
        {
          id: 'prod-physical',
          docId: 'prod-physical',
          collection: 'products',
          title: 'Physical Mug x1',
          quantity: 1,
          price: 10000,
          shippable: true,
          requiresShipping: true,
        },
      ],
      taxAmount: 2000,
      appliedCoupon: null,
      appliedVoucher: null,
      total: 12000,
      setSuccessData: vi.fn(),
      checkoutData: {
        currency: 'usd',
        taxes: [{ id: 'vat-20', label: 'VAT', percent: 20, appliesToShipping: true }],
        label: 'Physical Mug',
        isSubscription: false,
      },
      replaceCartItems: vi.fn(),
      startCheckout: vi.fn(),
    }

    const html = renderToStaticMarkup(<CheckoutFlow gatewayConfig={{} as any} />)
    expect(html).toContain('data-testid="payment-method-tabs"')
    expect(mockPaymentTabsProps.last?.amount).toBe(12000)
    expect(mockPaymentTabsProps.last?.metadata?.taxes).toBe(JSON.stringify(['vat-20']))
    expect(mockPaymentTabsProps.last?.metadata?.taxAmount).toBe('2000')
  })

  it('handles missing taxes array and empty checkoutData cleanly without crashing', () => {
    mockCheckoutContext.value = {
      ...mockCheckoutContext.value,
      checkoutData: {
        currency: 'usd',
        label: 'Digital Guide',
        isSubscription: false,
      },
    }

    const renderedWithNoTaxes = renderToStaticMarkup(<CheckoutFlow gatewayConfig={{} as any} />)
    expect(renderedWithNoTaxes).toContain('data-testid="payment-method-tabs"')
    expect(mockPaymentTabsProps.last?.metadata?.taxes).toBe(JSON.stringify([]))

    mockCheckoutContext.value = {
      ...mockCheckoutContext.value,
      cartItems: [],
      checkoutData: null,
    }

    const renderedEmpty = renderToStaticMarkup(<CheckoutFlow gatewayConfig={{} as any} />)
    expect(renderedEmpty).toBe('')
  })

  it('forwards appliedVoucher code in payment metadata and session userId to CheckoutItemsReview', () => {
    mockCheckoutContext.value = {
      ...mockCheckoutContext.value,
      appliedVoucher: {
        code: 'GIFT-2026',
        voucherId: 'v-1',
        appliedAmount: 1000,
        initialValue: 2000,
        remainingBalance: 1000,
        fullyRedeemed: false,
      },
      total: 1500,
    }

    const html = renderToStaticMarkup(<CheckoutFlow gatewayConfig={{} as any} />)
    expect(html).toContain('data-testid="payment-method-tabs"')
    expect(mockReviewProps.last?.userId).toBe('u1')
    expect(mockPaymentTabsProps.last?.metadata?.voucherCode).toBe('GIFT-2026')
    expect(mockPaymentTabsProps.last?.amount).toBe(1500)
  })
})
