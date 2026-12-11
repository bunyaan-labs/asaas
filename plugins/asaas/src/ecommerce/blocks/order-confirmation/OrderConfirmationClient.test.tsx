import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { mockFinalizeBookingAction, mockSearchParams, mockFetch, mockSuccessDataState } = vi.hoisted(
  () => ({
    mockFinalizeBookingAction: vi.fn(),
    mockSearchParams: { value: new URLSearchParams('type=booking&id=res_123') },
    mockFetch: vi.fn(),
    mockSuccessDataState: { value: null as any },
  }),
)

const hookHarness = {
  active: false,
  index: 0,
  slots: [] as any[],
  effects: [] as Array<() => void>,
}

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useEffect: (fn: () => void) => {
      if (hookHarness.active) {
        hookHarness.effects.push(fn)
        return undefined
      }
      return actual.useEffect(fn)
    },
    useState: (initial: any) => {
      if (!hookHarness.active) {
        return actual.useState(initial)
      }
      const idx = hookHarness.index++
      if (!(idx in hookHarness.slots)) {
        hookHarness.slots[idx] = typeof initial === 'function' ? initial() : initial
      }
      const setState = (next: any) => {
        hookHarness.slots[idx] = typeof next === 'function' ? next(hookHarness.slots[idx]) : next
      }
      return [hookHarness.slots[idx], setState]
    },
    useMemo: (fn: any) => fn(),
  }
})

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => mockSearchParams.value,
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    t: (key: string) => key,
    dir: 'ltr',
    locale: 'en',
    currency: 'USD',
    formatCurrency: (val: number) => `$${(val / 100).toFixed(2)}`,
  }),
}))

vi.mock('@/ecommerce/providers/Checkout.provider', () => ({
  useCheckout: () => ({ clearCart: vi.fn(), successData: mockSuccessDataState.value }),
}))

vi.mock('@/ecommerce/providers/Cart.provider', () => ({
  useCart: () => ({ clearCart: vi.fn() }),
}))

vi.mock('@/reservations/actions/finalizeBooking.action', () => ({
  finalizeBookingAction: mockFinalizeBookingAction,
}))

vi.mock('@/payments/adapters/stripe/verifyStripePayment', () => ({
  resolveConfirmationByPaymentIntent: vi.fn(),
}))

vi.mock('@/ui', () => ({
  AsaasButton: ({ label, href }: any) => <a href={href}>{label}</a>,
}))

vi.mock('@/core', () => ({
  cn: (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' '),
  toSmallestUnit: (n: number) => Math.round(n * 100),
  formatAmount: (smallest: number, currency: string = 'USD') => {
    const symbol = currency === 'SAR' ? 'SAR ' : '$'
    return `${symbol}${(smallest / 100).toFixed(2)}`
  },
}))

vi.mock('@/auth/client', () => ({
  useSession: () => ({ data: null }),
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  usePageUrls: () => ({
    checkout: '/checkout',
    accountOrders: '/account/orders',
    accountBookings: '/account/bookings',
    services: '/services',
  }),
}))

import { OrderConfirmationClient } from './OrderConfirmationClient'

function createStorageMock() {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, String(val))
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    clear: () => {
      store.clear()
    },
  }
}

describe('OrderConfirmationClient booking confirmation resolution', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSuccessDataState.value = null
    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = []
    hookHarness.effects = []

    const sessionStorageMock = createStorageMock()
    ;(globalThis as any).window = { sessionStorage: sessionStorageMock }
    ;(globalThis as any).sessionStorage = sessionStorageMock
    ;(globalThis as any).fetch = mockFetch
  })

  it('uses matching asaas_confirmed_booking for guest free bookings and ignores stale asaas_pending_booking', () => {
    mockSearchParams.value = new URLSearchParams('type=booking&id=res_123')
    ;(globalThis as any).sessionStorage.setItem(
      'asaas_pending_booking',
      JSON.stringify({ serviceId: 'old_paid_svc', startTime: '2026-11-30T10:00:00.000Z' }),
    )
    ;(globalThis as any).sessionStorage.setItem(
      'asaas_confirmed_booking',
      JSON.stringify({
        id: 'ord_777',
        reservationId: 'res_123',
        serviceName: 'Free Consultation',
        resourceName: 'Batoul Asaad',
        startTime: '2026-11-29T12:00:00.000Z',
        endTime: '2026-11-29T13:00:00.000Z',
        guestName: 'jean do',
        guestEmail: 'jeando1@gmail.com',
        status: 'confirmed',
        paymentStatus: 'unpaid',
        amountPaid: 0,
        remainingBalance: 0,
        currency: 'USD',
      }),
    )

    ;(OrderConfirmationClient as any)({})
    for (const effect of hookHarness.effects) {
      effect()
    }

    expect(mockFinalizeBookingAction).not.toHaveBeenCalled()
    expect(mockFetch).not.toHaveBeenCalled()
    // State slot 0 is bookingDetails
    expect(hookHarness.slots[0]).toMatchObject({
      id: 'ord_777',
      serviceName: 'Free Consultation',
      resourceName: 'Batoul Asaad',
      guestName: 'jean do',
      guestEmail: 'jeando1@gmail.com',
      status: 'confirmed',
      paymentStatus: 'free',
    })
  })

  it('falls back to /api/reservations when asaas_confirmed_booking belongs to a different reservation', async () => {
    mockSearchParams.value = new URLSearchParams('type=booking&id=res_other')
    ;(globalThis as any).sessionStorage.setItem(
      'asaas_confirmed_booking',
      JSON.stringify({ id: 'ord_1', reservationId: 'res_123', serviceName: 'Old Service' }),
    )
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'res_other',
        bookingReference: 'ord_other',
        service: { name: { en: 'Dental Checkup', ar: 'فحص أسنان' } },
        resource: { name: { en: 'Dr. Ali', ar: 'د. علي' } },
        startTime: '2026-12-01T10:00:00.000Z',
        endTime: '2026-12-01T11:00:00.000Z',
        customer: { name: 'Ali User', email: 'ali@example.com' },
        status: 'confirmed',
        paymentStatus: 'unpaid',
      }),
    })

    ;(OrderConfirmationClient as any)({})
    for (const effect of hookHarness.effects) {
      effect()
    }

    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(mockFetch).toHaveBeenCalledWith('/api/reservations/res_other?depth=2')
    expect(hookHarness.slots[0]).toMatchObject({
      id: 'ord_other',
      serviceName: 'Dental Checkup',
      resourceName: 'Dr. Ali',
      guestName: 'Ali User',
      guestEmail: 'ali@example.com',
      status: 'confirmed',
    })
  })

  it('forwards paymentReference (pi_...) and orderId separately to finalizeBookingAction for paid bookings', async () => {
    mockSearchParams.value = new URLSearchParams('')
    mockSuccessDataState.value = {
      reference: 'ord_checkout_1',
      paymentReference: 'pi_3UflGoAjqcADOg5Z0XW3hdKW',
      orderId: 'ord_checkout_1',
      orderRef: 'ord_checkout_1',
      method: 'Stripe · Card',
      currency: 'usd',
      amount: 12000,
    }
    ;(globalThis as any).sessionStorage.setItem(
      'asaas_pending_booking',
      JSON.stringify({
        serviceId: 'svc_paid',
        serviceName: 'Troubleshooting',
        resourceId: 'res_1',
        resourceName: 'Mohammed Alzayyan',
        startTime: '2026-11-27T15:15:00.000Z',
        endTime: '2026-11-27T16:15:00.000Z',
        guestName: 'Guest User',
        guestEmail: 'guest@example.com',
        amountPaid: 120,
        remainingBalance: 0,
        isDeposit: false,
        currency: 'USD',
        holdToken: 'e32e2e0c-2277-4926-9951-df46fc488700',
      }),
    )
    mockFinalizeBookingAction.mockResolvedValue({
      success: true,
      reservationId: 'res_final_1',
      reference: 'ord_checkout_1',
      orderId: 'ord_checkout_1',
      resourceName: 'Mohammed Alzayyan',
    })

    ;(OrderConfirmationClient as any)({})
    for (const effect of hookHarness.effects) {
      effect()
    }

    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(mockFinalizeBookingAction).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentReference: 'pi_3UflGoAjqcADOg5Z0XW3hdKW',
        orderId: 'ord_checkout_1',
        holdToken: 'e32e2e0c-2277-4926-9951-df46fc488700',
      }),
    )
  })

  it('renders distinct Free (No Charge) vs Pay on Arrival labels on booking confirmation', () => {
    mockSearchParams.value = new URLSearchParams('type=booking&id=res_free_1')
    ;(globalThis as any).sessionStorage.setItem(
      'asaas_confirmed_booking',
      JSON.stringify({
        id: 'ord_free_1',
        reservationId: 'res_free_1',
        serviceName: 'Intro Chat',
        startTime: '2026-11-29T12:00:00.000Z',
        endTime: '2026-11-29T12:30:00.000Z',
        guestName: 'Ali',
        guestEmail: 'ali@example.com',
        status: 'confirmed',
        paymentStatus: 'free',
        amountPaid: 0,
        remainingBalance: 0,
        currency: 'USD',
      }),
    )
    const freeTree = (OrderConfirmationClient as any)({})
    for (const effect of hookHarness.effects) effect()
    hookHarness.index = 0
    const renderedFree = (OrderConfirmationClient as any)({})
    expect(JSON.stringify(renderedFree)).toContain('Free (No Charge)')

    hookHarness.index = 0
    hookHarness.slots = []
    hookHarness.effects = []
    mockSearchParams.value = new URLSearchParams('type=booking&id=res_arrival_1')
    ;(globalThis as any).sessionStorage.setItem(
      'asaas_confirmed_booking',
      JSON.stringify({
        id: 'ord_arrival_1',
        reservationId: 'res_arrival_1',
        serviceName: 'Troubleshooting',
        startTime: '2026-11-29T12:00:00.000Z',
        endTime: '2026-11-29T13:00:00.000Z',
        guestName: 'Ali',
        guestEmail: 'ali@example.com',
        status: 'confirmed',
        paymentStatus: 'unpaid',
        amountPaid: 0,
        remainingBalance: 120,
        currency: 'USD',
      }),
    )
    ;(OrderConfirmationClient as any)({})
    for (const effect of hookHarness.effects) effect()
    hookHarness.index = 0
    const renderedArrival = (OrderConfirmationClient as any)({})
    const arrivalJson = JSON.stringify(renderedArrival)
    expect(arrivalJson).toContain('Pay on Arrival')
    expect(arrivalJson).toContain('$120.00')
    expect(arrivalJson).not.toContain('Pay on Arrival / Free')
  })

  it('renders correct formatted Amount Paid in SAR for non-USD bookings without showing dash', () => {
    hookHarness.index = 0
    hookHarness.slots = []
    hookHarness.effects = []
    mockSearchParams.value = new URLSearchParams('type=booking&id=res_sar_1')
    ;(globalThis as any).sessionStorage.setItem(
      'asaas_confirmed_booking',
      JSON.stringify({
        id: 'ord_sar_1',
        reservationId: 'res_sar_1',
        serviceName: 'Asaas Demo',
        startTime: '2026-12-01T14:00:00.000Z',
        endTime: '2026-12-01T15:00:00.000Z',
        guestName: 'Mohammed Alzayyan',
        guestEmail: 'moh@example.com',
        status: 'confirmed',
        paymentStatus: 'fully_paid',
        amountPaid: 150,
        remainingBalance: 0,
        currency: 'SAR',
      }),
    )
    ;(OrderConfirmationClient as any)({})
    for (const effect of hookHarness.effects) effect()
    hookHarness.index = 0
    const rendered = (OrderConfirmationClient as any)({})
    const json = JSON.stringify(rendered)
    expect(json).toContain('SAR 150.00')
    expect(json).not.toContain('—')
  })
})
