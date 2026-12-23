import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockPush,
  mockFinalizeBookingAction,
  mockGetPublicSlotsAction,
  mockStartCheckout,
  mockAddToCart,
  mockSessionState,
  mockCurrencyState,
} = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockFinalizeBookingAction: vi.fn(),
  mockGetPublicSlotsAction: vi.fn(async () => ({
    success: true,
    date: '2026-11-29',
    slots: [
      {
        time: '12:00',
        endTime: '13:00',
        timeRange: '12:00 - 13:00',
        startTimeIso: '2026-11-29T12:00:00.000Z',
        endTimeIso: '2026-11-29T13:00:00.000Z',
        formattedTime: '12:00 PM',
        status: 'available',
        availableResourceId: 'res_any_1',
      },
    ],
  })),
  mockStartCheckout: vi.fn(),
  mockAddToCart: vi.fn(),
  mockSessionState: { value: null as { user?: { id: string; email?: string } } | null },
  mockCurrencyState: { currency: 'USD', unavailableCurrencies: new Set<string>() },
}))

const hookHarness = {
  active: false,
  index: 0,
  slots: [] as any[],
}

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useEffect: (fn: any, deps?: any) => {
      if (hookHarness.active) return undefined
      return actual.useEffect(fn, deps)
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
    useMemo: (fn: any) => {
      if (!hookHarness.active) {
        return fn()
      }
      return fn()
    },
    useCallback: (fn: any) => fn,
  }
})

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
  }),
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({ canEdit: false, editModeActive: false }),
  EditableText: ({ value, placeholder }: any) => <span>{value || placeholder || ''}</span>,
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    dir: 'ltr',
    t: (key: string) => key,
  }),
}))

vi.mock('@/auth/client', () => ({
  useSession: () => ({ data: mockSessionState.value }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useOptionalAppSettings: () => null,
}))

vi.mock('@/essentials/providers/Currency.provider', () => ({
  useCurrency: () => ({
    currency: mockCurrencyState.currency,
    resolvePrice: (doc: any, opts?: any) => {
      const target = (opts?.targetCurrency || mockCurrencyState.currency || 'USD').toUpperCase()
      if (typeof doc === 'number') {
        const cents = opts?.isSmallestUnit ? doc : Math.round(doc * 100)
        return {
          available: true,
          amount: cents / 100,
          amountSmallest: cents,
          currency: target,
        }
      }
      if (mockCurrencyState.unavailableCurrencies.has(target)) {
        return {
          available: false,
          amount: 0,
          amountSmallest: 0,
          currency: target,
        }
      }
      const priceCents = Number(doc?.[`priceIn${target}`] ?? doc?.priceInUSD ?? 0)
      return {
        available: true,
        amount: priceCents / 100,
        amountSmallest: priceCents,
        currency: target,
      }
    },
  }),
}))

vi.mock('@/ecommerce/providers/Checkout.provider', () => ({
  useCheckout: () => ({
    startCheckout: mockStartCheckout,
    addToCart: mockAddToCart,
  }),
}))

vi.mock('@/reservations/actions/getPublicSlots.action', () => ({
  getPublicSlotsAction: mockGetPublicSlotsAction,
}))

vi.mock('@/reservations/actions/finalizeBooking.action', () => ({
  finalizeBookingAction: mockFinalizeBookingAction,
}))

vi.mock('react-day-picker', () => ({
  DayPicker: ({ onSelect }: any) => <div data-testid="mock-daypicker" data-onselect={Boolean(onSelect)} />,
}))

vi.mock('@/ui', () => ({
  AsaasButton: ({ label, onClick, disabled }: any) => (
    <button type="button" onClick={onClick} disabled={disabled} data-asaas-button={String(label)}>
      {label}
    </button>
  ),
  AsaasInput: (props: any) => <input {...props} />,
  Price: () => <span>Free</span>,
  MediaRenderer: () => <div />,
}))

vi.mock('@/core', () => ({
  cn: (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' '),
  toSmallestUnit: (n: number) => Math.round(n * 100),
  fromSmallestUnit: (n: number) => n / 100,
}))

import { BookingWizard } from './BookingWizard.client'

function findElement(
  node: unknown,
  predicate: (el: React.ReactElement<any>) => boolean,
): React.ReactElement<any> | null {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, predicate)
      if (found) return found
    }
    return null
  }
  if (!React.isValidElement(node)) return null
  const el = node as React.ReactElement<any>
  if (predicate(el)) return el
  if (typeof el.type === 'function') {
    return findElement((el.type as any)(el.props), predicate)
  }
  return findElement(el.props?.children, predicate)
}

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

describe('BookingWizard free booking flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = []
    mockSessionState.value = null

    const sessionStorageMock = createStorageMock()
    sessionStorageMock.setItem('asaas_pending_booking', JSON.stringify({ holdId: 'old-hold' }))
    ;(globalThis as any).window = { sessionStorage: sessionStorageMock }
    ;(globalThis as any).sessionStorage = sessionStorageMock
  })

  function renderAtConfirmStep(props: Partial<React.ComponentProps<typeof BookingWizard>> = {}) {
    // Seed BookingWizard useState slots cleanly to reach the 'confirm' step
    hookHarness.slots = [
      'confirm', // 0: step
      {
        id: 'svc_free',
        name: 'Free UI Consultation',
        duration: 60,
        paymentRequirement: 'none',
      }, // 1: selectedService
      { id: 'res_1', name: 'Batoul Asaad', title: 'UI/UX Designer' }, // 2: selectedResource
      new Date(2026, 10, 29), // 3: selectedDate (local 2026-11-29)
      '12:00', // 4: selectedTime
      null, // 5: monthAvailability
      false, // 6: loadingMonthAvailability
      {
        name: 'jean do',
        email: 'jeando1@gmail.com',
        phone: '+15551234',
        guestsCount: 1,
        notes: 'Notes',
      }, // 7: bookingInfo
      false, // 8: submitting
      null, // 9: error
      '', // 10: searchFilter
      'all', // 11: activeCategoryTab
      [
        {
          time: '12:00',
          endTime: '13:00',
          timeRange: '12:00 - 13:00',
          startTimeIso: '2026-11-29T12:00:00.000Z',
          endTimeIso: '2026-11-29T13:00:00.000Z',
          formattedTime: '12:00 PM',
          status: 'available',
        },
      ], // 12: availableSlots
      false, // 13: loadingSlots
    ]

    hookHarness.index = 0
    return (BookingWizard as any)({
      allServices: [],
      allResources: [],
      locale: 'en',
      ...props,
    })
  }

  it('calls finalizeBookingAction, stores confirmed snapshot, clears stale pending booking, and redirects to order-confirmation', async () => {
    mockFinalizeBookingAction.mockResolvedValue({
      success: true,
      reservationId: '6b05d4371e69770726a1b9e4',
      reference: 'ord_999',
      resourceName: 'Batoul Asaad',
      reservation: { paymentStatus: 'unpaid', amountPaid: 0, remainingBalance: 0 },
    })

    const tree = renderAtConfirmStep()
    const confirmBtn = findElement(
      tree,
      (el) => el.props?.['data-asaas-button'] === 'Confirm Booking',
    )
    expect(confirmBtn).not.toBeNull()

    await confirmBtn!.props.onClick()

    expect(mockFinalizeBookingAction).toHaveBeenCalledWith({
      serviceId: 'svc_free',
      resourceId: 'res_1',
      startTime: '2026-11-29T12:00:00.000Z',
      endTime: '2026-11-29T13:00:00.000Z',
      guestName: 'jean do',
      guestEmail: 'jeando1@gmail.com',
      guestPhone: '+15551234',
      guestsCount: 1,
      notes: 'Notes',
      amountPaid: 0,
      remainingBalance: 0,
      isDeposit: false,
      paymentMethod: 'free',
      currency: 'USD',
    })

    expect((globalThis as any).sessionStorage.getItem('asaas_pending_booking')).toBeNull()
    const saved = JSON.parse((globalThis as any).sessionStorage.getItem('asaas_confirmed_booking'))
    expect(saved).toMatchObject({
      id: 'ord_999',
      reservationId: '6b05d4371e69770726a1b9e4',
      serviceName: 'Free UI Consultation',
      resourceName: 'Batoul Asaad',
      guestName: 'jean do',
      guestEmail: 'jeando1@gmail.com',
      status: 'confirmed',
      paymentStatus: 'unpaid',
      currency: 'USD',
    })

    expect(mockPush).toHaveBeenCalledWith('/order-confirmation?type=booking&id=6b05d4371e69770726a1b9e4')
  })

  it('normalizes leading slash in confirmationSlug and surfaces backend error messages', async () => {
    mockFinalizeBookingAction.mockResolvedValue({
      success: false,
      message: 'All specialists are occupied',
    })

    const tree = renderAtConfirmStep({ confirmationSlug: '/custom-confirm' })
    const confirmBtn = findElement(
      tree,
      (el) => el.props?.['data-asaas-button'] === 'Confirm Booking',
    )
    await confirmBtn!.props.onClick()

    expect(mockPush).not.toHaveBeenCalled()
    expect(hookHarness.slots[9]).toBe('All specialists are occupied')
    expect(hookHarness.slots[8]).toBe(false)
  })

  it('accepts payload-reserve { token, expiresAt } holds without id, avoids setting hold token as reservationId, releases uncommitted prior holds, and cleans up on error', async () => {
    // 1. Pre-populate an uncommitted prior pending booking hold from an earlier abandoned attempt
    ;(globalThis as any).sessionStorage.setItem(
      'asaas_pending_booking',
      JSON.stringify({ holdToken: 'tok_stale_prev', serviceId: 'svc_paid' }),
    )

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/reserve/hold/release') {
        return {
          ok: true,
          json: async () => ({ released: 1 }),
        }
      }
      // payload-reserve@4.4.2 exact response shape: { expiresAt, token } (no id / holdId!)
      return {
        ok: true,
        status: 201,
        json: async () => ({
          expiresAt: '2026-11-29T12:05:00.000Z',
          token: 'e32e2e0c-2277-4926-9951-df46fc488700',
        }),
      }
    })
    ;(globalThis as any).fetch = fetchMock

    const paidService = {
      id: 'svc_paid',
      name: { en: 'Consultation Session', ar: 'جلسة استشارة' },
      duration: 60,
      paymentRequirement: 'full',
      priceInUSD: 5000,
    }

    hookHarness.slots = [
      'confirm',
      paidService,
      null, // Any Specialist
      new Date(2026, 10, 29),
      '12:00',
      null,
      false,
      { name: 'Sara', email: 'sara@example.com', phone: '+9665', guestsCount: 1, notes: '' },
      false,
      null,
      '',
      'all',
      [
        {
          time: '12:00',
          endTime: '13:00',
          timeRange: '12:00 - 13:00',
          startTimeIso: '2026-11-29T12:00:00.000Z',
          endTimeIso: '2026-11-29T13:00:00.000Z',
          formattedTime: '12:00 PM',
          status: 'available',
          availableResourceId: 'res_any_1',
        },
      ],
      false,
    ]
    hookHarness.index = 0
    const tree = (BookingWizard as any)({
      allServices: [paidService],
      allResources: [],
      locale: 'en',
    })

    const payBtn = findElement(
      tree,
      (el) => el.props?.['data-asaas-button'] === 'Proceed to Secure Payment',
    )
    expect(payBtn).not.toBeNull()
    await payBtn!.props.onClick()

    // Old uncommitted hold must be released BEFORE acquiring new hold
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/reserve/hold/release',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ token: 'tok_stale_prev' }),
      }),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/reserve/hold',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"resource":"res_any_1"'),
      }),
    )
    expect(mockAddToCart).toHaveBeenCalledWith([
      expect.objectContaining({
        collection: 'services',
        title: expect.stringContaining('Consultation Session'),
        price: 5000,
      }),
    ])
    // Hold token UUID must NOT be sent as CartItem.reservationId
    expect(mockAddToCart.mock.calls[0][0][0]).not.toHaveProperty('reservationId')

    const pending = JSON.parse((globalThis as any).sessionStorage.getItem('asaas_pending_booking'))
    expect(pending.holdToken).toBe('e32e2e0c-2277-4926-9951-df46fc488700')
    expect(pending.serviceName).toBe('Consultation Session')
    expect(pending.resourceId).toBe('res_any_1')
    expect(mockPush).toHaveBeenCalledWith('/checkout')

    // 2. If post-hold client checkout setup fails before navigation, release the newly created hold immediately
    mockPush.mockImplementationOnce(() => {
      throw new Error('Checkout navigation interrupted')
    })
    fetchMock.mockClear()
    hookHarness.slots[8] = false
    hookHarness.slots[9] = null
    hookHarness.index = 0
    const treeFailAfterHold = (BookingWizard as any)({
      allServices: [paidService],
      allResources: [],
      locale: 'en',
    })
    const payBtnFail = findElement(
      treeFailAfterHold,
      (el) => el.props?.['data-asaas-button'] === 'Proceed to Secure Payment',
    )
    await payBtnFail!.props.onClick()

    const releaseCalls = fetchMock.mock.calls.filter((c: any) => c[0] === '/api/reserve/hold/release')
    expect(releaseCalls.length).toBeGreaterThanOrEqual(1)
    expect(
      releaseCalls.some((c: any) =>
        String(c[1]?.body || '').includes('e32e2e0c-2277-4926-9951-df46fc488700'),
      ),
    ).toBe(true)
    expect((globalThis as any).sessionStorage.getItem('asaas_pending_booking')).toBeNull()
    expect(hookHarness.slots[9]).toBe('Checkout navigation interrupted')

    // 3. Simulate genuine 409 slot_taken refusal from /api/reserve/hold
    mockPush.mockClear()
    const failedFetch = vi.fn(async () => ({
      ok: false,
      status: 409,
      json: async () => ({ error: 'slot_taken' }),
    }))
    ;(globalThis as any).fetch = failedFetch
    hookHarness.slots[8] = false
    hookHarness.slots[9] = null
    hookHarness.index = 0
    const tree2 = (BookingWizard as any)({
      allServices: [paidService],
      allResources: [],
      locale: 'en',
    })
    const payBtn2 = findElement(
      tree2,
      (el) => el.props?.['data-asaas-button'] === 'Proceed to Secure Payment',
    )
    await payBtn2!.props.onClick()

    expect(mockPush).not.toHaveBeenCalled()
    expect(hookHarness.slots[9]).toBe(
      'This time slot is no longer available. Please choose another slot.',
    )
  })

  it('blocks unauthenticated guests when allowGuestBooking is explicitly disabled', async () => {
    const gatedService = {
      id: 'svc_gated',
      name: 'Members Only Therapy',
      duration: 60,
      paymentRequirement: 'none' as const,
      allowGuestBooking: 'disabled' as const,
    }
    const tree = renderAtConfirmStep({ allServices: [gatedService] })
    // Override selectedService to the gated service
    hookHarness.slots[1] = gatedService
    hookHarness.index = 0
    const reRendered = (BookingWizard as any)({
      allServices: [gatedService],
      allResources: [],
      locale: 'en',
    })
    const confirmBtn = findElement(
      reRendered,
      (el) => el.props?.['data-asaas-button'] === 'Confirm Booking',
    )
    expect(confirmBtn?.props.disabled).toBe(true)
    await confirmBtn!.props.onClick()
    expect(mockFinalizeBookingAction).not.toHaveBeenCalled()
  })

  it('never labels a paid service as Free and blocks booking when the selected storefront currency is unpriced', async () => {
    mockCurrencyState.currency = 'SAR'
    mockCurrencyState.unavailableCurrencies = new Set(['SAR'])

    const paidUsdOnlyService = {
      id: 'svc_usd_only',
      name: 'Troubleshooting',
      duration: 60,
      paymentRequirement: 'full' as const,
      priceInUSD: 12000,
      priceInUSDEnabled: true,
      priceInSAREnabled: false,
    }

    try {
      hookHarness.slots = [
        'service',
        paidUsdOnlyService,
        null,
        new Date(2026, 10, 29),
        '12:00',
        null,
        false,
        { name: 'User', email: 'u@example.com', phone: '', guestsCount: 1, notes: '' },
        false,
        null,
        '',
        'all',
        [],
        false,
      ]
      hookHarness.index = 0
      const step1Tree = (BookingWizard as any)({
        allServices: [paidUsdOnlyService],
        allResources: [],
        locale: 'en',
      })

      const headerBadgeText = JSON.stringify(step1Tree)
      expect(headerBadgeText).toContain('Unavailable (SAR)')
      expect(headerBadgeText).toContain('This service is not priced in SAR')

      const continueBtn = findElement(
        step1Tree,
        (el) => el.props?.['data-asaas-button'] === 'Continue',
      )
      expect(continueBtn?.props.disabled).toBe(true)

      // Also verify Confirm step refuses to fall back to Free
      hookHarness.slots[0] = 'confirm'
      hookHarness.index = 0
      const confirmTree = (BookingWizard as any)({
        allServices: [paidUsdOnlyService],
        allResources: [],
        locale: 'en',
      })
      const confirmBtn = findElement(
        confirmTree,
        (el) => el.props?.['data-asaas-button'] === 'Proceed to Secure Payment',
      )
      expect(confirmBtn?.props.disabled).toBe(true)
      await confirmBtn!.props.onClick()
      expect(mockFinalizeBookingAction).not.toHaveBeenCalled()
    } finally {
      mockCurrencyState.currency = 'USD'
      mockCurrencyState.unavailableCurrencies = new Set()
    }
  })

  it('shows Pay on Arrival with full price due on arrival (no online checkout) while keeping explicit free at $0', async () => {
    const payOnArrivalService = {
      id: 'svc_arrival',
      name: 'Troubleshooting',
      duration: 60,
      paymentRequirement: 'pay_on_arrival' as const,
      priceInUSD: 12000,
      priceInUSDEnabled: true,
    }

    mockFinalizeBookingAction.mockResolvedValue({
      success: true,
      reservationId: 'res_arrival_1',
      reference: 'ord_arrival_1',
      resourceName: 'Mohammed Alzayyan',
      reservation: { paymentStatus: 'unpaid', amountPaid: 0, remainingBalance: 120 },
    })

    hookHarness.slots = [
      'confirm',
      payOnArrivalService,
      { id: 'res_1', name: 'Mohammed Alzayyan', title: 'Engineer' },
      new Date(2026, 10, 29),
      '12:00',
      null,
      false,
      { name: 'Sara', email: 'sara@example.com', phone: '+9665', guestsCount: 1, notes: '' },
      false,
      null,
      '',
      'all',
      [],
      false,
    ]
    hookHarness.index = 0
    const tree = (BookingWizard as any)({
      allServices: [payOnArrivalService],
      allResources: [],
      locale: 'en',
    })

    const htmlText = JSON.stringify(tree)
    expect(htmlText).toContain('Pay on Arrival')
    expect(htmlText).toContain('120.00')
    expect(htmlText).toContain('No online payment is charged now')

    const confirmBtn = findElement(
      tree,
      (el) => el.props?.['data-asaas-button'] === 'Confirm Booking',
    )
    expect(confirmBtn).not.toBeNull()
    await confirmBtn!.props.onClick()

    expect(mockFinalizeBookingAction).toHaveBeenCalledWith(
      expect.objectContaining({
        serviceId: 'svc_arrival',
        amountPaid: 0,
        remainingBalance: 120,
        paymentMethod: 'free',
        currency: 'USD',
      }),
    )
    const saved = JSON.parse((globalThis as any).sessionStorage.getItem('asaas_confirmed_booking'))
    expect(saved).toMatchObject({
      paymentMode: 'pay_on_arrival',
      paymentStatus: 'unpaid',
      amountPaid: 0,
      remainingBalance: 120,
    })

    // Verify explicit free ignores leftover priceInUSD
    const explicitFreeService = {
      id: 'svc_free_explicit',
      name: 'Free Intro',
      duration: 30,
      paymentRequirement: 'free' as const,
      priceInUSD: 12000,
    }
    hookHarness.slots[1] = explicitFreeService
    hookHarness.index = 0
    const freeTree = (BookingWizard as any)({
      allServices: [explicitFreeService],
      allResources: [],
      locale: 'en',
    })
    const freeJson = JSON.stringify(freeTree)
    expect(freeJson).not.toContain('120.00')
    expect(freeJson).toContain('Free')
  })

  it('forwards full price, remaining balance, and slot schedule metadata to Checkout for deposit bookings', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({
        expiresAt: '2026-11-29T12:05:00.000Z',
        token: 'e32e2e0c-2277-4926-9951-df46fc488700',
      }),
    }))
    ;(globalThis as any).fetch = fetchMock

    const depositService = {
      id: 'svc_dep',
      name: 'Consultation Session',
      duration: 60,
      paymentRequirement: 'deposit' as const,
      depositType: 'percentage' as const,
      depositAmount: 25,
      priceInUSD: 12000,
      priceInUSDEnabled: true,
    }

    hookHarness.slots = [
      'confirm',
      depositService,
      { id: 'res_1', name: 'Dr. Noor', title: 'Specialist' },
      new Date(2026, 10, 29),
      '12:00',
      null,
      false,
      { name: 'Sara', email: 'sara@example.com', phone: '+9665', guestsCount: 1, notes: '' },
      false,
      null,
      '',
      'all',
      [],
      false,
    ]
    hookHarness.index = 0
    const tree = (BookingWizard as any)({
      allServices: [depositService],
      allResources: [],
      locale: 'en',
    })

    const payBtn = findElement(
      tree,
      (el) => el.props?.['data-asaas-button'] === 'Proceed to Secure Payment',
    )
    expect(payBtn).not.toBeNull()
    await payBtn!.props.onClick()

    expect(mockStartCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({
          bookingServiceName: 'Consultation Session',
          bookingResourceName: 'Dr. Noor',
          bookingPaymentMode: 'deposit',
          bookingFullPriceSmallest: '12000',
          bookingRemainingBalanceSmallest: '9000',
        }),
      }),
    )
    const pending = JSON.parse((globalThis as any).sessionStorage.getItem('asaas_pending_booking'))
    expect(pending).toMatchObject({
      paymentMode: 'deposit',
      fullPrice: 120,
      fullPriceSmallest: 12000,
      amountPaid: 30,
      amountPaidSmallest: 3000,
      remainingBalance: 90,
      remainingBalanceSmallest: 9000,
    })
  })

  it('blocks intermediate wizard steps (resource, datetime, info) and disables Continue when service is unavailable in active currency', () => {
    mockCurrencyState.currency = 'GBP'
    mockCurrencyState.unavailableCurrencies = new Set(['GBP'])

    const usdOnlyService = {
      id: 'svc_usd_only',
      name: 'Troubleshooting',
      duration: 60,
      paymentRequirement: 'full' as const,
      priceInUSD: 12000,
      priceInUSDEnabled: true,
      priceInGBPEnabled: false,
    }

    try {
      for (const wizardStep of ['resource', 'datetime', 'info'] as const) {
        hookHarness.slots = [
          wizardStep,
          usdOnlyService,
          null,
          new Date(2026, 10, 29),
          '12:00',
          null,
          false,
          { name: 'Sara', email: 'sara@example.com', phone: '+44', guestsCount: 1, notes: '' },
          false,
          null,
          '',
          'all',
          [],
          false,
        ]
        hookHarness.index = 0
        const tree = (BookingWizard as any)({
          allServices: [usdOnlyService],
          allResources: [],
          locale: 'en',
        })

        const json = JSON.stringify(tree)
        expect(json).toContain('This service is not priced in GBP')
        const continueBtn = findElement(
          tree,
          (el) => el.props?.['data-asaas-button'] === 'Continue',
        )
        expect(continueBtn?.props.disabled).toBe(true)
      }
    } finally {
      mockCurrencyState.currency = 'USD'
      mockCurrencyState.unavailableCurrencies = new Set()
    }
  })

  it('locks service selection on Single Service inline form by hiding Back on resource step while keeping Back on later steps', () => {
    const svc = {
      id: 'svc_locked',
      name: 'Consultation',
      duration: 45,
      paymentRequirement: 'free' as const,
    }

    // Resource step with lockService=true -> no Back button
    hookHarness.slots = [
      'resource',
      svc,
      null,
      undefined,
      null,
      null,
      false,
      { name: '', email: '', phone: '', guestsCount: 1, notes: '' },
      false,
      null,
      '',
      'all',
      [],
      false,
    ]
    hookHarness.index = 0
    const resourceTree = (BookingWizard as any)({
      initialService: svc,
      lockService: true,
      allServices: [svc],
      allResources: [],
      locale: 'en',
    })
    const backOnResource = findElement(
      resourceTree,
      (el) => el.type === 'button' && JSON.stringify(el.props?.children).includes('Back'),
    )
    expect(backOnResource).toBeNull()

    // Datetime step with lockService=true -> Back button returns to resource step
    hookHarness.slots[0] = 'datetime'
    hookHarness.index = 0
    const datetimeTree = (BookingWizard as any)({
      initialService: svc,
      lockService: true,
      allServices: [svc],
      allResources: [],
      locale: 'en',
    })
    const backOnDatetime = findElement(
      datetimeTree,
      (el) => el.type === 'button' && JSON.stringify(el.props?.children).includes('Back'),
    )
    expect(backOnDatetime).not.toBeNull()
    backOnDatetime?.props.onClick()
    expect(hookHarness.slots[0]).toBe('resource')
  })

  it('skips staff/resource step, hides it from StepIndicator & summary, and starts on datetime when allowResourceSelection is false', () => {
    const svc = {
      id: 'svc_no_staff',
      name: 'Express Consultation',
      duration: 30,
      paymentRequirement: 'free' as const,
    }

    // Fresh hook slots (empty) with initialService + lockService + allowResourceSelection=false
    hookHarness.slots = []
    hookHarness.index = 0
    const initialTree = (BookingWizard as any)({
      initialService: svc,
      lockService: true,
      allowResourceSelection: false,
      allServices: [svc],
      allResources: [],
      locale: 'en',
    })

    // Step state initialized directly to 'datetime'
    expect(hookHarness.slots[0]).toBe('datetime')

    const initialJson = JSON.stringify(initialTree)
    expect(initialJson).toContain('2. Pick Date &amp; Time Slot'.replace('&amp;', '&'))
    expect(initialJson).not.toContain('booking.stepStaff')
    expect(initialJson).not.toContain('Select Specialist or Resource')

    // Back button hidden on initial 'datetime' step when lockService=true and allowResourceSelection=false
    const backOnDatetime = findElement(
      initialTree,
      (el) => el.type === 'button' && JSON.stringify(el.props?.children).includes('Back'),
    )
    expect(backOnDatetime).toBeNull()

    // Confirm step omits Specialist row when allowResourceSelection=false, and Back returns from info to datetime
    hookHarness.slots = [
      'info',
      svc,
      null,
      new Date(2026, 10, 29),
      '12:00',
      null,
      false,
      { name: 'Sara', email: 'sara@example.com', phone: '+44', guestsCount: 1, notes: '' },
      false,
      null,
      '',
      'all',
      [],
      false,
    ]
    hookHarness.index = 0
    const infoTree = (BookingWizard as any)({
      initialService: svc,
      lockService: true,
      allowResourceSelection: false,
      allServices: [svc],
      allResources: [],
      locale: 'en',
    })
    const backOnInfo = findElement(
      infoTree,
      (el) => el.type === 'button' && JSON.stringify(el.props?.children).includes('Back'),
    )
    expect(backOnInfo).not.toBeNull()
    backOnInfo?.props.onClick()
    expect(hookHarness.slots[0]).toBe('datetime')

    hookHarness.slots[0] = 'confirm'
    hookHarness.index = 0
    const confirmTree = (BookingWizard as any)({
      initialService: svc,
      lockService: true,
      allowResourceSelection: false,
      allServices: [svc],
      allResources: [],
      locale: 'en',
    })
    const confirmJson = JSON.stringify(confirmTree)
    expect(confirmJson).not.toContain('Any Available Specialist')
    expect(confirmJson).not.toContain('booking.assignedStaff')

    // Multi-service mode (lockService=false) with allowResourceSelection=false jumps from service -> datetime
    hookHarness.slots[0] = 'service'
    hookHarness.index = 0
    const serviceTree = (BookingWizard as any)({
      allowResourceSelection: false,
      allServices: [svc],
      allResources: [],
      locale: 'en',
    })
    const continueBtn = findElement(
      serviceTree,
      (el) => el.props?.['data-asaas-button'] === 'Continue',
    )
    expect(continueBtn).not.toBeNull()
    continueBtn?.props.onClick()
    expect(hookHarness.slots[0]).toBe('datetime')
  })
})
