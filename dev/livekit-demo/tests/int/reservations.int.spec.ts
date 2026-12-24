import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CollectionConfig, Config } from 'payload'

vi.mock('only-server', () => ({}))

const {
  mockRouterPush,
  mockSearchParams,
  mockSessionData,
  mockServerSessionUser,
  mockGetResolvedPayload,
  mockGetPublicSlotsAction,
  mockSendBookingConfirmationNotification,
  mockCheckBookingConflict,
  mockAppSettings,
} = vi.hoisted(() => ({
  mockRouterPush: vi.fn(),
  mockSearchParams: { value: new URLSearchParams() },
  mockSessionData: { value: null as { user?: { id: string; name?: string; email?: string } } | null },
  mockServerSessionUser: {
    value: null as { user: { id: string; name?: string; email?: string } } | null,
  },
  mockGetResolvedPayload: vi.fn(),
  mockGetPublicSlotsAction: vi.fn(),
  mockSendBookingConfirmationNotification: vi.fn(),
  mockCheckBookingConflict: vi.fn(),
  mockAppSettings: {
    value: {
      enableEcommerce: true,
      enableBookings: true,
      orderConfirmationSlug: 'order-confirmation',
      checkoutSlug: 'checkout',
      bookingsSlug: 'bookings',
      servicesSlug: 'services',
    } as Record<string, unknown>,
  },
}))

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers()),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockRouterPush,
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => mockSearchParams.value,
  usePathname: () => '/booking',
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => React.createElement('a', { href, ...props }, children),
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({ canEdit: false, editModeActive: false, isEditModeActive: false }),
  EditableText: ({ value, placeholder }: any) =>
    React.createElement('span', null, value || placeholder || ''),
}))

vi.mock('@/auth/client', () => ({
  useSession: () => ({ data: mockSessionData.value }),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    dir: 'ltr',
    currency: 'USD',
    t: (key: string) => key,
    formatCurrency: (val: number) => `$${(val / 100).toFixed(2)}`,
  }),
}))

vi.mock('@/essentials/providers/Currency.provider', () => ({
  useCurrency: () => ({
    currency: 'USD',
    resolvePrice: (doc: any) => {
      const amount = Number(doc?.priceInUSD ?? 0)
      return { amount, amountSmallest: Math.round(amount * 100), currency: 'USD' }
    },
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({ settings: mockAppSettings.value }),
  useOptionalAppSettings: () => mockAppSettings.value,
}))

vi.mock('@/ecommerce/providers/Checkout.provider', () => ({
  useCheckout: () => ({
    startCheckout: vi.fn(),
    addToCart: vi.fn(),
    clearCart: vi.fn(),
    successData: null,
  }),
}))

vi.mock('@/ecommerce/providers/Cart.provider', () => ({
  useCart: () => ({
    clearCart: vi.fn(),
  }),
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  usePageUrls: () => ({
    home: '/',
    checkout: '/checkout',
    accountOrders: '/account/orders',
    accountBookings: '/account/bookings',
    services: '/services',
  }),
}))

vi.mock('@/payments/adapters/stripe/verifyStripePayment', () => ({
  resolveConfirmationByPaymentIntent: vi.fn(),
}))

vi.mock('@/reservations/actions/getPublicSlots.action', () => ({
  getPublicSlotsAction: mockGetPublicSlotsAction,
}))

vi.mock('@/reservations/services/bookingNotifications.service', () => ({
  sendBookingConfirmationNotification: mockSendBookingConfirmationNotification,
  sendBookingCancellationNotification: vi.fn(),
  sendBookingRescheduledNotification: vi.fn(),
}))

vi.mock('@/reservations/services/bookingAdmin.service', () => ({
  checkBookingConflict: mockCheckBookingConflict,
}))

vi.mock('../../../../plugins/asaas/src/core/utils/getResolvedPayload', () => ({
  getResolvedPayload: mockGetResolvedPayload,
}))

vi.mock('@/ui', () => ({
  AsaasButton: ({ label, onClick, disabled, href }: any) =>
    href
      ? React.createElement('a', { href }, label)
      : React.createElement('button', { type: 'button', onClick, disabled }, label),
  AsaasInput: (props: any) => React.createElement('input', props),
  Price: () => React.createElement('span', null, 'Free'),
  MediaRenderer: () => React.createElement('div', { 'data-testid': 'mock-media' }),
}))

import { reservePlugin } from '../../../../plugins/asaas/src/reservations/reservePlugin'
import { finalizeBookingAction } from '../../../../plugins/asaas/src/reservations/actions/finalizeBooking.action'
import { BookingWizard } from '../../../../plugins/asaas/src/reservations/components/BookingWizard.client'
import { BookingWizardPage } from '../../../../plugins/asaas/src/reservations/blocks/booking-wizard-page/config'
import { BookingWizardPageBlock } from '../../../../plugins/asaas/src/reservations/blocks/booking-wizard-page/Component'
import { OrderConfirmationClient } from '../../../../plugins/asaas/src/ecommerce/blocks/order-confirmation/OrderConfirmationClient'

function buildReserveTestHarness() {
  const baseConfig: Config = {
    collections: [
      { slug: 'users', auth: true, fields: [{ name: 'role', type: 'text' }] } as CollectionConfig,
      { slug: 'service-media', upload: true, fields: [] } as CollectionConfig,
      { slug: 'orders', fields: [] } as CollectionConfig,
      { slug: 'transactions', fields: [] } as CollectionConfig,
      { slug: 'page-templates', fields: [] } as CollectionConfig,
    ],
    endpoints: [],
  } as unknown as Config

  const builtConfig = reservePlugin()(baseConfig) as Config
  const reservationsCol = builtConfig.collections?.find((c) => c.slug === 'reservations')!
  const bookEndpoint = builtConfig.endpoints?.find((e) => e.path === '/reserve/book')!

  const db = {
    services: new Map<string, any>(),
    resources: new Map<string, any>(),
    schedules: new Map<string, any[]>(),
    reservations: new Map<string, any>(),
    orders: new Map<string, any>(),
    users: new Map<string, any>(),
  }

  async function runReservationBeforeChangeHooks(params: {
    data: Record<string, unknown>
    operation: 'create' | 'update'
    originalDoc?: Record<string, unknown>
    context?: Record<string, unknown>
    req?: any
  }) {
    let nextData = { ...params.data }
    const hookReq = params.req ?? { payload, user: null, t: (k: string) => k }
    // Run every real payload-reserve beforeChange hook (ownership, guest XOR customer, active, endTime, window, lock, conflicts, status)
    for (const hook of reservationsCol.hooks?.beforeChange ?? []) {
      const result = await hook({
        collection: reservationsCol as any,
        context: params.context ?? {},
        data: nextData,
        operation: params.operation,
        originalDoc: params.originalDoc,
        req: hookReq,
      })
      if (result) nextData = result
    }
    return nextData
  }

  let seq = 1
  const payload: any = {
    config: builtConfig,
    betterAuth: {
      api: {
        getSession: async () => mockServerSessionUser.value,
      },
    },
    db: {
      updateOne: vi.fn(async () => ({})),
    },
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    findByID: vi.fn(async ({ collection, id }: { collection: string; id: string }) => {
      if (collection === 'services') return db.services.get(String(id)) ?? null
      if (collection === 'resources') return db.resources.get(String(id)) ?? null
      if (collection === 'users') return db.users.get(String(id)) ?? null
      if (collection === 'reservations') return db.reservations.get(String(id)) ?? null
      return null
    }),
    find: vi.fn(async ({ collection, where }: { collection: string; where?: any }) => {
      if (collection === 'schedules') {
        const resId =
          where?.and?.find((c: any) => c.resource)?.resource?.equals ?? where?.resource?.equals
        return { docs: db.schedules.get(String(resId)) ?? [] }
      }
      if (collection === 'resources') {
        return { docs: Array.from(db.resources.values()).filter((r) => r.active !== false) }
      }
      if (collection === 'reservations' || collection === 'reservation-holds') {
        return { docs: [] }
      }
      return { docs: [] }
    }),
    count: vi.fn(async () => ({ totalDocs: 0 })),
    create: vi.fn(async ({ collection, data, context, req }: any) => {
      if (collection === 'reservations') {
        const nextData = await runReservationBeforeChangeHooks({
          data,
          operation: 'create',
          context,
          req,
        })
        const doc = { id: `res_${seq++}`, ...nextData }
        db.reservations.set(doc.id, doc)
        return doc
      }
      if (collection === 'orders') {
        const doc = { id: `ord_${seq++}`, ...data }
        db.orders.set(doc.id, doc)
        return doc
      }
      return { id: `doc_${seq++}`, ...data }
    }),
    update: vi.fn(async ({ collection, id, data, context, req }: any) => {
      if (collection === 'reservations') {
        const prev = db.reservations.get(String(id)) ?? { id }
        const nextData = await runReservationBeforeChangeHooks({
          data,
          operation: 'update',
          originalDoc: prev,
          context,
          req,
        })
        const next = { ...prev, ...nextData }
        db.reservations.set(String(id), next)
        return next
      }
      return { id, ...data }
    }),
  }

  return { builtConfig, reservationsCol, bookEndpoint, db, payload }
}

describe('Reservations & Booking Flow Integration Spec', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    mockSearchParams.value = new URLSearchParams()
    mockSessionData.value = null
    mockServerSessionUser.value = null
    mockCheckBookingConflict.mockResolvedValue({ hasConflict: false })
    mockSendBookingConfirmationNotification.mockResolvedValue(undefined)
    mockGetPublicSlotsAction.mockImplementation(async ({ date }: { date: string }) => ({
      success: true,
      date,
      slots: [
        {
          time: '12:00',
          endTime: '13:00',
          timeRange: '12:00 - 13:00',
          startTimeIso: `${date}T12:00:00.000Z`,
          endTimeIso: `${date}T13:00:00.000Z`,
          formattedTime: '12:00 PM',
          status: 'available',
        },
      ],
    }))
  })

  afterEach(() => {
    cleanup()
  })

  describe('1. payload-reserve Validation Contract & finalizeBookingAction', () => {
    it('reproduces why /api/reserve/book rejects authenticated users when guest is sent, while finalizeBookingAction passes real payload-reserve hooks', async () => {
      const { bookEndpoint, db, payload } = buildReserveTestHarness()
      mockGetResolvedPayload.mockResolvedValue(payload)

      db.services.set('svc_free', {
        id: 'svc_free',
        name: 'Free UI Consultation',
        active: true,
        duration: 60,
        durationType: 'fixed',
        paymentRequirement: 'none',
        priceInUSD: 0,
      })
      db.resources.set('res_1', {
        id: 'res_1',
        name: 'Batoul Asaad',
        active: true,
      })
      db.users.set('user_logged_1', {
        id: 'user_logged_1',
        name: 'Logged User',
        email: 'user@example.com',
        role: 'member',
      })

      // A) Direct POST /api/reserve/book with a logged-in user + guest body triggers payload-reserve errorGuestAndCustomer
      await expect(
        bookEndpoint.handler({
          user: { id: 'user_logged_1', collection: 'users', role: 'member' },
          payload,
          t: (k: string) => k,
          json: async () => ({
            service: 'svc_free',
            resource: 'res_1',
            startTime: '2026-11-29T12:00:00.000Z',
            endTime: '2026-11-29T13:00:00.000Z',
            guest: { name: 'jean do', email: 'jeando1@gmail.com' },
          }),
        } as any),
      ).rejects.toThrow(/errorGuestAndCustomer|invalid/i)

      // B) finalizeBookingAction succeeds for logged-in user (sets customer, omits guest)
      mockServerSessionUser.value = {
        user: { id: 'user_logged_1', name: 'Logged User', email: 'user@example.com' },
      }

      const loggedResult = await finalizeBookingAction({
        serviceId: 'svc_free',
        resourceId: 'res_1',
        startTime: '2026-11-29T12:00:00.000Z',
        endTime: '2026-11-29T13:00:00.000Z',
        guestName: 'jean do',
        guestEmail: 'jeando1@gmail.com',
        guestsCount: 2,
        paymentMethod: 'free',
        currency: 'USD',
      })

      expect(loggedResult.success).toBe(true)
      const savedLogged = db.reservations.get(loggedResult.reservationId!)
      expect(savedLogged.customer).toBe('user_logged_1')
      expect(savedLogged.guest).toBeUndefined()
      expect(savedLogged.guestCount).toBe(2)
      expect(savedLogged.status).toBe('confirmed')
      expect(savedLogged.bookingReference).toBe(loggedResult.orderId)

      // C) finalizeBookingAction succeeds for guest visitor (sets guest, omits customer)
      mockServerSessionUser.value = null

      const guestResult = await finalizeBookingAction({
        serviceId: 'svc_free',
        resourceId: 'res_1',
        startTime: '2026-11-29T12:00:00.000Z',
        endTime: '2026-11-29T13:00:00.000Z',
        guestName: 'Guest Visitor',
        guestEmail: 'guest@example.com',
        paymentMethod: 'free',
        currency: 'USD',
      })

      expect(guestResult.success).toBe(true)
      const savedGuest = db.reservations.get(guestResult.reservationId!)
      expect(savedGuest.customer).toBeUndefined()
      expect(savedGuest.guest).toEqual({
        name: 'Guest Visitor',
        email: 'guest@example.com',
        phone: undefined,
      })
      expect(savedGuest.status).toBe('confirmed')
    })

    it('auto-assigns only an active, scheduled specialist for Any Available when service.resources is a Payload join { docs }', async () => {
      const { db, payload } = buildReserveTestHarness()
      mockGetResolvedPayload.mockResolvedValue(payload)
      mockServerSessionUser.value = { user: { id: 'user_logged_1' } }

      db.services.set('svc_any', {
        id: 'svc_any',
        name: 'UI/UX Consultation',
        active: true,
        duration: 60,
        durationType: 'fixed',
        paymentRequirement: 'none',
        priceInUSD: 0,
        resources: {
          docs: [
            { id: 'res_inactive', name: 'Inactive Staff', active: false },
            { id: 'res_mon_only', name: 'Monday Only Staff', active: true },
            { id: 'res_sun_on', name: 'Batoul Asaad', active: true },
          ],
          hasNextPage: false,
        },
      })
      db.resources.set('res_sun_on', { id: 'res_sun_on', name: 'Batoul Asaad', active: true })
      db.schedules.set('res_mon_only', [
        {
          active: true,
          scheduleType: 'recurring',
          recurringSlots: [{ day: 'mon', startTime: '09:00', endTime: '17:00' }],
        },
      ])
      // 2026-11-29 is Sunday ('sun')
      db.schedules.set('res_sun_on', [
        {
          active: true,
          scheduleType: 'recurring',
          recurringSlots: [{ day: 'sun', startTime: '09:00', endTime: '17:00' }],
        },
      ])

      const res = await finalizeBookingAction({
        serviceId: 'svc_any',
        resourceId: undefined,
        startTime: '2026-11-29T12:00:00.000Z',
        endTime: '2026-11-29T13:00:00.000Z',
        guestName: 'jean do',
        guestEmail: 'jeando1@gmail.com',
        currency: 'USD',
      })

      expect(res.success).toBe(true)
      expect(res.resourceName).toBe('Batoul Asaad')
      expect(db.reservations.get(res.reservationId!)?.resource).toBe('res_sun_on')
    })
  })

  describe('2. Confirmation Slug Configuration & Wizard -> Order Confirmation Flow', () => {
    async function completeWizardFromResourceStep(container: HTMLElement) {
      // Step 2: Resource -> Continue
      fireEvent.click(screen.getByText('Batoul Asaad'))
      fireEvent.click(screen.getByText('Continue'))

      // Step 3: Date & Time -> Navigate to next month in DayPicker, pick day 15 & slot -> Continue
      const nextMonthBtn = await waitFor(() =>
        screen.getByRole('button', { name: /next month/i }),
      )
      fireEvent.click(nextMonthBtn)
      const enabledDayBtn = Array.from(container.querySelectorAll('button.rdp-day_button')).find(
        (b) => !(b as HTMLButtonElement).disabled && b.textContent?.trim() === '15',
      )
      expect(enabledDayBtn).toBeDefined()
      fireEvent.click(enabledDayBtn!)

      await waitFor(() => {
        expect(screen.getByText('12:00 - 13:00')).toBeTruthy()
      })
      fireEvent.click(screen.getByText('12:00 - 13:00'))
      fireEvent.click(screen.getByText('Continue'))

      // Step 4: Contact Details -> Continue
      fireEvent.change(document.getElementById('bw-info-name')!, {
        target: { value: 'jean do' },
      })
      fireEvent.change(document.getElementById('bw-info-email')!, {
        target: { value: 'jeando1@gmail.com' },
      })
      fireEvent.click(screen.getByText('Continue'))

      // Step 5: Confirm Booking
      fireEvent.click(screen.getByText('Confirm Booking'))

      await waitFor(() => {
        expect(mockRouterPush).toHaveBeenCalledTimes(1)
      })
      return mockRouterPush.mock.calls[0][0] as string
    }

    it('configures BookingWizardPage confirmationSlug defaultValue as order-confirmation without legacy booking-confirmation references', () => {
      const confirmationField = (BookingWizardPage.fields as any[]).find(
        (f) => f?.name === 'confirmationSlug',
      )
      expect(confirmationField).toBeDefined()
      expect(confirmationField.defaultValue).toBe('order-confirmation')
    })

    it('BookingWizardPageBlock falls back to settings.orderConfirmationSlug when block confirmationSlug is empty', async () => {
      const { db, payload } = buildReserveTestHarness()
      mockGetResolvedPayload.mockResolvedValue(payload)
      mockServerSessionUser.value = {
        user: { id: 'user_logged_1', name: 'jean do', email: 'jeando1@gmail.com' },
      }

      const freeService = {
        id: 'svc_free',
        name: 'Free Consultation',
        active: true,
        duration: 60,
        durationType: 'fixed',
        paymentRequirement: 'none',
        priceInUSD: 0,
      }
      const resource = { id: 'res_1', name: 'Batoul Asaad', title: 'UI/UX Designer', active: true }
      db.services.set('svc_free', freeService)
      db.resources.set('res_1', resource)

      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => ({
          ok: true,
          json: async () =>
            url.includes('/api/services') ? { docs: [freeService] } : { docs: [resource] },
        })),
      )
      mockAppSettings.value.orderConfirmationSlug = 'custom-order-confirmation'

      const { container } = render(React.createElement(BookingWizardPageBlock, { confirmationSlug: null }))

      await waitFor(() => {
        expect(screen.getByText('Free Consultation')).toBeTruthy()
      })
      fireEvent.click(screen.getByText('Free Consultation'))
      fireEvent.click(screen.getByText('Continue'))

      const redirectUrl = await completeWizardFromResourceStep(container)
      expect(redirectUrl).toMatch(/^\/custom-order-confirmation\?type=booking&id=res_\d+$/)
      mockAppSettings.value.orderConfirmationSlug = 'order-confirmation'
    })

    it('completes a free booking as a logged-in user in the UI, clears stale pending checkout data, and renders guest/user confirmation on /order-confirmation', async () => {
      const { db, payload } = buildReserveTestHarness()
      mockGetResolvedPayload.mockResolvedValue(payload)
      mockServerSessionUser.value = {
        user: { id: 'user_logged_1', name: 'jean do', email: 'jeando1@gmail.com' },
      }
      mockSessionData.value = {
        user: { id: 'user_logged_1', name: 'jean do', email: 'jeando1@gmail.com' },
      }

      db.services.set('svc_free', {
        id: 'svc_free',
        name: 'Free UI Consultation',
        active: true,
        duration: 60,
        durationType: 'fixed',
        paymentRequirement: 'none',
        priceInUSD: 0,
      })
      db.resources.set('res_1', {
        id: 'res_1',
        name: 'Batoul Asaad',
        title: 'UI/UX Designer',
        active: true,
      })

      sessionStorage.setItem('asaas_pending_booking', JSON.stringify({ holdId: 'stale_hold' }))

      const { container } = render(
        React.createElement(BookingWizard, {
          initialService: {
            id: 'svc_free',
            name: 'Free UI Consultation',
            duration: 60,
            paymentRequirement: 'none',
            priceInUSD: 0,
          },
          allServices: [
            {
              id: 'svc_free',
              name: 'Free UI Consultation',
              duration: 60,
              paymentRequirement: 'none',
              priceInUSD: 0,
            },
          ],
          allResources: [{ id: 'res_1', name: 'Batoul Asaad', title: 'UI/UX Designer' }],
          locale: 'en',
        }),
      )

      const redirectUrl = await completeWizardFromResourceStep(container)
      expect(redirectUrl).toMatch(/^\/order-confirmation\?type=booking&id=res_\d+$/)
      expect(redirectUrl).not.toContain('booking-confirmation')
      expect(sessionStorage.getItem('asaas_pending_booking')).toBeNull()

      const confirmedId = new URLSearchParams(redirectUrl.split('?')[1]).get('id')!
      cleanup()

      // Simulate landing on /order-confirmation as a guest visitor (no auth session, fetch returns 403)
      mockSessionData.value = null
      mockSearchParams.value = new URLSearchParams(`type=booking&id=${confirmedId}`)
      const mockFetch = vi.fn(async () => ({ ok: false, status: 403 }))
      vi.stubGlobal('fetch', mockFetch)

      render(React.createElement(OrderConfirmationClient))

      await waitFor(() => {
        expect(screen.getByText('Booking Confirmed! 📅')).toBeTruthy()
        expect(screen.getByText('Free UI Consultation')).toBeTruthy()
        expect(screen.getByText('Batoul Asaad')).toBeTruthy()
        expect(screen.getByText('jean do')).toBeTruthy()
        expect(screen.getByText('jeando1@gmail.com')).toBeTruthy()
        expect(screen.getByText('Free (No Charge)')).toBeTruthy()
      })
      expect(mockFetch).not.toHaveBeenCalled()
    })
  })
})
