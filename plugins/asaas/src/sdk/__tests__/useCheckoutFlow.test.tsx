import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockPush,
  mockRegisterAdapters,
  mockProcessOfflineCheckout,
  mockGetCheckoutTaxesAction,
  mockValidateCartBeforePayment,
  mockReleasePendingBookingHold,
  mockCheckoutValue,
} = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockRegisterAdapters: vi.fn(async () => []),
  mockProcessOfflineCheckout: vi.fn(async () => ({
    success: true,
    transactionId: 'tx_1',
    reference: 'FREE-REF-1',
  })),
  mockGetCheckoutTaxesAction: vi.fn(async () => ({
    success: true,
    data: { taxEnabled: false, taxes: [] },
  })),
  mockValidateCartBeforePayment: vi.fn(async () => ({
    hasPriceChanges: false,
    hasUnavailableItems: false,
  })),
  mockReleasePendingBookingHold: vi.fn(async () => true),
  mockCheckoutValue: {
    current: null as any,
  },
}))

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => '/platform-checkout',
}))

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

vi.mock('@/auth/client', () => ({
  useSession: () => ({
    data: { user: { id: 'u1', email: 'sara@example.com', name: 'Sara' } },
    isPending: false,
  }),
  signIn: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
}))

vi.mock('../../payments/client', () => ({
  registerAdapters: mockRegisterAdapters,
  PaymentMethodTabs: () => null,
}))

vi.mock('@/payments/adapters/offlineCheckout.action', () => ({
  processOfflineCheckout: mockProcessOfflineCheckout,
}))

vi.mock('@/tax/actions/getCheckoutTaxes.action', () => ({
  getCheckoutTaxesAction: mockGetCheckoutTaxesAction,
  getAllTaxesAction: vi.fn(async () => ({ success: true, data: [] })),
}))

vi.mock('../../ecommerce/providers/Cart.provider', () => ({
  analyzeCartComposition: (items: any[]) => ({
    regularItems: items,
    subscriptionItems: [],
    hasRegularItems: items.length > 0,
    hasSubscriptions: false,
    isMixedCart: false,
    hasConflictingIntervals: false,
    subscriptionIntervals: [],
  }),
  buildCartCheckoutPayload: vi.fn(),
  useCart: () => ({
    items: [],
    totalCount: 0,
    subtotal: 0,
    validateCartBeforePayment: mockValidateCartBeforePayment,
    closeDrawer: vi.fn(),
  }),
}))

vi.mock('../../reservations/utils/slotHold', () => ({
  PENDING_BOOKING_STORAGE_KEY: 'asaas_pending_booking',
  CONFIRMED_BOOKING_STORAGE_KEY: 'asaas_confirmed_booking',
  releaseHoldByToken: vi.fn(async () => true),
  releasePendingBookingHold: mockReleasePendingBookingHold,
}))

vi.mock('../../ecommerce/providers/Checkout.provider', async () => {
  const actual = await vi.importActual<typeof import('../../ecommerce/providers/Checkout.provider')>(
    '../../ecommerce/providers/Checkout.provider',
  )
  return {
    ...actual,
    useOptionalCheckout: () => mockCheckoutValue.current,
  }
})

import {
  buildCheckoutGatewayConfig,
  buildCheckoutMetadata,
  readPendingBookingSnapshot,
  useCheckoutFlow,
  type UseCheckoutFlowReturn,
} from '../hooks/useCheckoutFlow'
import { AppSettingsProvider } from '../../essentials/providers/AppSettings.provider'
import { LocaleProvider } from '../../essentials/providers/Locale.provider'
import { PaymentSettingsProvider } from '../../payments/PaymentSettings.provider'

function CheckoutFlowHarness({
  options,
  onCapture,
}: {
  options?: Parameters<typeof useCheckoutFlow>[0]
  onCapture: (flow: UseCheckoutFlowReturn) => void
}) {
  const flow = useCheckoutFlow(options)
  onCapture(flow)
  return (
    <div
      data-currency={flow.currency}
      data-total={flow.totalAmount}
      data-booking={String(flow.isBookingCheckout)}
      data-deposit={String(flow.isDepositBooking)}
      data-return={flow.bookingReturnHref}
    />
  )
}

describe('useCheckoutFlow & checkout SDK helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCheckoutValue.current = null
    const store = new Map<string, string>()
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    })
  })

  it('parses valid pending booking snapshot from sessionStorage and ignores invalid JSON', () => {
    expect(readPendingBookingSnapshot()).toBeNull()

    window.sessionStorage.setItem('asaas_pending_booking', '{broken')
    expect(readPendingBookingSnapshot()).toBeNull()

    window.sessionStorage.setItem(
      'asaas_pending_booking',
      JSON.stringify({
        serviceId: 'svc_10',
        serviceName: 'Facial Spa',
        startTime: '2026-12-20T10:00:00.000Z',
        endTime: '2026-12-20T11:00:00.000Z',
        isDeposit: true,
        amountPaidSmallest: 2500,
        currency: 'USD',
      }),
    )
    const snap = readPendingBookingSnapshot()
    expect(snap).not.toBeNull()
    expect(snap?.serviceId).toBe('svc_10')
    expect(snap?.isDeposit).toBe(true)
  })

  it('builds gateway config from PublicPaymentSettings with geo overrides', () => {
    const cfg = buildCheckoutGatewayConfig(
      {
        stripe: {
          enabled: true,
          mode: 'express',
          platformPublicKey: 'pk_test_123',
          connectedAccountId: 'acct_123',
          merchantUserId: null,
          platformFeePercent: 0,
        },
        paypal: { enabled: true, clientId: 'pp_1' },
        mollie: { enabled: false },
        bankTransfer: {
          enabled: true,
          bankName: 'Alinma',
          accountHolderName: 'Studio',
          accountNumber: 'SA123',
          sortCode: null,
          bic: 'INMASARI',
          swiftCode: 'INMASARI',
        },
        moneyTransfer: { enabled: false, serviceName: null, serviceInstructions: null },
        cash: {
          instantCashEnabled: false,
          cashOnDeliveryEnabled: true,
          cashOnDeliveryInstructions: 'Pay at desk',
        },
      },
      { stripeGeoBlocked: true, stripeGeoCountry: 'RU' },
    )

    expect(cfg.stripe.enabled).toBe(true)
    expect(cfg.stripe.publishableKey).toBe('pk_test_123')
    expect(cfg.stripe.geoBlocked).toBe(true)
    expect(cfg.stripe.geoCountry).toBe('RU')
    expect(cfg.paypal.enabled).toBe(true)
    expect(cfg.cash.cashOnDeliveryEnabled).toBe(true)
  })

  it('builds Stripe-safe checkout metadata preserving booking details, coupon, and tax', () => {
    const meta = buildCheckoutMetadata({
      cartItems: [
        {
          id: 'svc_1',
          collection: 'services',
          docId: 'svc_1',
          title: 'Consult (Deposit)',
          price: 5000,
          quantity: 1,
          isDeposit: true,
        },
      ],
      checkoutData: {
        currency: 'sar',
        taxes: [{ id: 'vat', label: 'VAT', percent: 15 }],
        metadata: {
          serviceId: 'svc_1',
          bookingServiceName: 'Consult',
          bookingPaymentMode: 'deposit',
        },
      },
      customerEmail: 'guest@example.com',
      customerName: 'Nadia',
      customerPhone: '+966500000',
      taxAmount: 750,
      appliedCoupon: { code: 'WELCOME10' },
      isAuthenticated: false,
    })

    expect(meta).toBeDefined()
    expect(meta?.serviceId).toBe('svc_1')
    expect(meta?.customerEmail).toBe('guest@example.com')
    expect(meta?.guestEmail).toBe('guest@example.com')
    expect(meta?.couponCode).toBe('WELCOME10')
    expect(meta?.taxAmount).toBe('750')
    expect(JSON.parse(meta!.items)[0].collection).toBe('services')
  })

  it('exposes booking totals, tax breakdown, return href, free checkout, and hold release', async () => {
    let captured: UseCheckoutFlowReturn | null = null
    const mockClearCart = vi.fn()
    const mockSetSuccessData = vi.fn()

    mockCheckoutValue.current = {
      cartItems: [
        {
          id: 'svc_1',
          collection: 'services',
          docId: 'svc_1',
          title: 'Consult (Deposit)',
          price: 5000,
          quantity: 1,
          isDeposit: true,
        },
      ],
      checkoutData: {
        currency: 'sar',
        taxes: [{ id: 'vat', label: 'VAT', percent: 15 }],
        label: 'Consult - Sara',
        metadata: {
          serviceId: 'svc_1',
          bookingServiceName: 'Consult',
          bookingPaymentMode: 'deposit',
          bookingFullPriceSmallest: '20000',
          bookingRemainingBalanceSmallest: '15000',
          customerEmail: 'sara@example.com',
        },
      },
      subtotal: 5000,
      appliedCoupon: null,
      discountAmount: 0,
      appliedVoucher: null,
      voucherDiscountAmount: 0,
      totalDiscountAmount: 0,
      discountedSubtotal: 5000,
      taxBreakdown: [{ id: 'vat', label: 'VAT', percent: 15, amount: 750 }],
      taxAmount: 750,
      total: 5750,
      replaceCartItems: vi.fn(),
      addToCart: vi.fn(),
      startCheckout: vi.fn(),
      applyCoupon: vi.fn(),
      removeCoupon: vi.fn(),
      applyVoucher: vi.fn(),
      removeVoucher: vi.fn(),
      clearCart: mockClearCart,
      successData: null,
      setSuccessData: mockSetSuccessData,
    }

    renderToStaticMarkup(
      <AppSettingsProvider settings={{ siteName: 'Demo' }}>
        <LocaleProvider initialLocale="en" initialCurrency="USD">
          <PaymentSettingsProvider settings={null}>
            <CheckoutFlowHarness
              options={{ returnBookingSlug: 'platform-booking' }}
              onCapture={(flow) => {
                captured = flow
              }}
            />
          </PaymentSettingsProvider>
        </LocaleProvider>
      </AppSettingsProvider>,
    )

    expect(captured).not.toBeNull()
    expect(captured!.hasItems).toBe(true)
    expect(captured!.isBookingCheckout).toBe(true)
    expect(captured!.isDepositBooking).toBe(true)
    expect(captured!.currency).toBe('SAR')
    expect(captured!.subtotal).toBe(5000)
    expect(captured!.taxAmount).toBe(750)
    expect(captured!.totalAmount).toBe(5750)
    expect(captured!.bookingMeta.fullPriceSmallest).toBe(20000)
    expect(captured!.bookingMeta.remainingBalanceSmallest).toBe(15000)
    expect(captured!.bookingReturnHref).toBe('/platform-booking?serviceId=svc_1')

    await captured!.completeFreeOrder()
    expect(mockProcessOfflineCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 0,
        currency: 'sar',
        paymentGateway: 'free',
        paymentMethod: 'free',
      }),
    )
    expect(mockSetSuccessData).toHaveBeenCalledTimes(1)
    expect(mockPush).toHaveBeenCalledWith('/order-confirmation')

    await captured!.cancelAndReturnToBooking()
    expect(mockReleasePendingBookingHold).toHaveBeenCalledTimes(1)
    expect(mockClearCart).toHaveBeenCalledTimes(1)
    expect(mockPush).toHaveBeenCalledWith('/platform-booking?serviceId=svc_1')
  })
})
