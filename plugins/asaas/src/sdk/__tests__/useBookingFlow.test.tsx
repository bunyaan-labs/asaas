import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { mockPush, mockFinalizeBookingAction, mockGetPublicSlotsAction } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockFinalizeBookingAction: vi.fn(),
  mockGetPublicSlotsAction: vi.fn(async () => ({
    success: true,
    date: '2026-11-29',
    slots: [],
  })),
}))

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => '/booking',
}))

vi.mock('@/auth/client', () => ({
  useSession: () => ({ data: { user: { id: 'u1', email: 'ali@example.com' } }, isPending: false }),
  signIn: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
}))

vi.mock('@/reservations/actions/finalizeBooking.action', () => ({
  finalizeBookingAction: mockFinalizeBookingAction,
}))

vi.mock('@/reservations/actions/getPublicSlots.action', () => ({
  getPublicSlotsAction: mockGetPublicSlotsAction,
}))

import {
  buildBookingCheckoutPayload,
  filterResourcesForService,
  groupSlotsIntoPeriods,
  submitBookingFlow,
  useBookingFlow,
  type UseBookingFlowReturn,
} from '../hooks/useBookingFlow'
import { computeServiceBookingPricing } from '@/reservations/utils/servicePayment'
import { PENDING_BOOKING_STORAGE_KEY } from '@/reservations/utils/slotHold'

function BookingFlowHarness({
  options,
  onCapture,
}: {
  options: Parameters<typeof useBookingFlow>[0]
  onCapture: (flow: UseBookingFlowReturn) => void
}) {
  const flow = useBookingFlow(options)
  onCapture(flow)
  return <div data-step={flow.step} data-steps={flow.steps.join(',')} />
}

describe('useBookingFlow & booking orchestration helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const storageMap = new Map<string, string>()
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, v),
        removeItem: (k: string) => storageMap.delete(k),
      },
    })
  })

  it('filters resources linked to a service and groups slots into periods', () => {
    const svc = { id: 'svc_1', name: 'Massage', resources: [{ id: 'res_2' }] }
    const allResources = [
      { id: 'res_1', name: 'Other', services: ['svc_other'] },
      { id: 'res_2', name: 'Amira', services: ['svc_1'] },
    ]

    expect(filterResourcesForService(svc, allResources).map((r) => r.id)).toEqual(['res_2'])

    const periods = groupSlotsIntoPeriods([
      { time: '09:00', startTimeIso: '', endTimeIso: '', formattedTime: '09:00 AM', status: 'available' },
      { time: '14:30', startTimeIso: '', endTimeIso: '', formattedTime: '02:30 PM', status: 'available' },
      { time: '19:00', startTimeIso: '', endTimeIso: '', formattedTime: '07:00 PM', status: 'available' },
    ])
    expect(periods.map((p) => p.id)).toEqual(['morning', 'afternoon', 'evening'])
  })

  it('skips resource step cleanly in useBookingFlow when allowResourceSelection is false', () => {
    let captured: UseBookingFlowReturn | null = null

    renderToStaticMarkup(
      <BookingFlowHarness
        options={{
          initialService: { id: 'svc_1', name: 'Express Consult', duration: 30, paymentRequirement: 'free' },
          lockService: true,
          allowResourceSelection: false,
          autoFetchCatalog: false,
        }}
        onCapture={(flow) => {
          captured = flow
        }}
      />,
    )

    expect(captured).not.toBeNull()
    expect(captured!.steps).toEqual(['service', 'datetime', 'info', 'confirm'])
    expect(captured!.step).toBe('datetime')
    expect(captured!.canGoBack).toBe(false)
    expect(captured!.isServiceLocked).toBe(true)
  })

  it('completes instant flow (Flow A) for free or pay-on-arrival services', async () => {
    const svc = { id: 'svc_free', name: 'Intake Call', duration: 30, paymentRequirement: 'free' as const }
    const pricing = computeServiceBookingPricing({ service: svc, activeCurrency: 'USD' })

    const bookingApi = {
      releasePendingHold: vi.fn(async () => false),
      finalizeBooking: vi.fn(async () => ({
        success: true,
        reservationId: 'res_99',
        reference: 'REF-99',
      })),
      holdSlot: vi.fn(),
      releaseHold: vi.fn(async () => true),
    }

    const navSpy = vi.fn()
    const result = await submitBookingFlow({
      service: svc,
      selectedDate: new Date(2026, 10, 29),
      selectedTime: '10:30',
      slots: [],
      customerInfo: { name: 'Lina', email: 'lina@example.com', phone: '', guestsCount: 1, notes: '' },
      pricing,
      navigate: navSpy,
      bookingApi: bookingApi as any,
    })

    expect(result).toEqual({
      success: true,
      flow: 'instant',
      redirectUrl: '/order-confirmation?type=booking&id=res_99',
      reservationId: 'res_99',
    })
    expect(bookingApi.finalizeBooking).toHaveBeenCalledTimes(1)
    expect(navSpy).toHaveBeenCalledWith('/order-confirmation?type=booking&id=res_99')
  })

  it('places slot hold, stages checkout, and redirects for deposit bookings (Flow B)', async () => {
    const svc = {
      id: 'svc_paid',
      name: 'Dental Whitening',
      duration: 60,
      paymentRequirement: 'deposit' as const,
      depositType: 'percentage' as const,
      depositAmount: 25,
      priceInUSD: 20000,
      priceInUSDEnabled: true,
    }
    const pricing = computeServiceBookingPricing({ service: svc, activeCurrency: 'USD' })
    expect(pricing.isDeposit).toBe(true)
    expect(pricing.depositAmountSmallest).toBe(5000)

    const bookingApi = {
      releasePendingHold: vi.fn(async () => false),
      finalizeBooking: vi.fn(),
      holdSlot: vi.fn(async () => ({ success: true, token: 'hold_abc', holdId: 'hid_1' })),
      releaseHold: vi.fn(async () => true),
    }

    const replaceCartItems = vi.fn()
    const startCheckout = vi.fn()
    const navSpy = vi.fn()

    const result = await submitBookingFlow({
      service: svc,
      selectedDate: new Date(2026, 10, 29),
      selectedTime: '12:00',
      slots: [
        {
          time: '12:00',
          startTimeIso: '2026-11-29T12:00:00.000Z',
          endTimeIso: '2026-11-29T13:00:00.000Z',
          formattedTime: '12:00 PM',
          status: 'available',
          availableResourceId: 'res_auto_1',
        },
      ],
      customerInfo: { name: 'Omar', email: 'omar@example.com', phone: '+96650', guestsCount: 1, notes: '' },
      pricing,
      replaceCartItems,
      startCheckout,
      navigate: navSpy,
      bookingApi: bookingApi as any,
    })

    expect(result).toEqual({
      success: true,
      flow: 'checkout',
      redirectUrl: '/checkout',
    })
    expect(replaceCartItems).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'svc_paid',
        collection: 'services',
        price: 5000,
        isDeposit: true,
      }),
    ])
    expect(startCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: 'usd',
        metadata: expect.objectContaining({
          serviceId: 'svc_paid',
          resourceId: 'res_auto_1',
          bookingPaymentMode: 'deposit',
        }),
      }),
    )
    expect(window.sessionStorage.getItem(PENDING_BOOKING_STORAGE_KEY)).toContain('hold_abc')
    expect(navSpy).toHaveBeenCalledWith('/checkout')
  })

  it('releases the acquired slot hold automatically if checkout staging throws', async () => {
    const svc = {
      id: 'svc_paid',
      name: 'Consultation',
      duration: 45,
      paymentRequirement: 'full' as const,
      priceInUSD: 10000,
      priceInUSDEnabled: true,
    }
    const pricing = computeServiceBookingPricing({ service: svc, activeCurrency: 'USD' })
    const bookingApi = {
      releasePendingHold: vi.fn(async () => false),
      finalizeBooking: vi.fn(),
      holdSlot: vi.fn(async () => ({ success: true, token: 'hold_rollback' })),
      releaseHold: vi.fn(async () => true),
    }

    const result = await submitBookingFlow({
      service: svc,
      selectedDate: new Date(2026, 10, 29),
      selectedTime: '09:00',
      slots: [],
      customerInfo: { name: 'Amina', email: 'amina@example.com', phone: '', guestsCount: 1, notes: '' },
      pricing,
      startCheckout: () => {
        throw new Error('Checkout state failure')
      },
      bookingApi: bookingApi as any,
    })

    expect(result).toEqual({ success: false, error: 'Checkout state failure' })
    expect(bookingApi.releaseHold).toHaveBeenCalledWith('hold_rollback')
  })

  it('builds valid booking checkout payload metadata', () => {
    const svc = {
      id: 'svc_1',
      name: { en: 'Facial Care', ar: 'العناية بالبشرة' } as any,
      duration: 60,
      paymentRequirement: 'full' as const,
      priceInUSD: 15000,
      priceInUSDEnabled: true,
    }
    const pricing = computeServiceBookingPricing({ service: svc, activeCurrency: 'USD' })
    const payload = buildBookingCheckoutPayload({
      service: svc,
      matchedResourceId: 'res_9',
      pricing,
      startTimeIso: '2026-11-29T10:00:00.000Z',
      endTimeIso: '2026-11-29T11:00:00.000Z',
      customerInfo: { name: 'Tariq', email: 't@example.com', phone: '+1', guestsCount: 2, notes: '' },
      locale: 'ar',
    })

    expect(payload.localizedServiceName).toBe('العناية بالبشرة')
    expect(payload.checkoutItems[0]?.price).toBe(15000)
    expect(payload.checkoutData.metadata.resourceId).toBe('res_9')
    expect(payload.checkoutData.metadata.bookingGuestsCount).toBe('2')
  })
})
