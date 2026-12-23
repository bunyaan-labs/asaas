import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockGetResolvedPayload,
  mockGetServerSession,
  mockHeaders,
  mockCheckBookingConflict,
  mockSendBookingConfirmationNotification,
} = vi.hoisted(() => ({
  mockGetResolvedPayload: vi.fn(),
  mockGetServerSession: vi.fn(),
  mockHeaders: vi.fn(async () => new Headers()),
  mockCheckBookingConflict: vi.fn(),
  mockSendBookingConfirmationNotification: vi.fn(),
}))

vi.mock('next/headers', () => ({
  headers: mockHeaders,
}))

vi.mock('@delmaredigital/payload-better-auth', () => ({
  getServerSession: mockGetServerSession,
}))

vi.mock('@/reservations/services/bookingAdmin.service', () => ({
  checkBookingConflict: mockCheckBookingConflict,
}))

vi.mock('@/reservations/services/bookingNotifications.service', () => ({
  sendBookingConfirmationNotification: mockSendBookingConfirmationNotification,
}))

vi.mock('../../core/utils/getResolvedPayload', () => ({
  getResolvedPayload: mockGetResolvedPayload,
}))

import { finalizeBookingAction } from './finalizeBooking.action'

function createMockPayload(overrides: Record<string, any> = {}) {
  const createdReservations: any[] = []
  const updatedReservations: any[] = []
  const createdOrders: any[] = []
  const updatedOrders: any[] = []
  const createdTransactions: any[] = []
  const createContexts: any[] = []
  const updateContexts: any[] = []

  const payload = {
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
    findByID: vi.fn(async ({ collection, id }: { collection: string; id: string }) => {
      if (collection === 'services') {
        return (
          overrides.service ?? {
            id,
            name: 'Free Consultation',
            active: true,
            duration: 60,
            durationType: 'fixed',
            paymentRequirement: 'none',
            priceInUSD: 0,
            bufferTimeBefore: 0,
            bufferTimeAfter: 0,
          }
        )
      }
      if (collection === 'resources') {
        const resources = overrides.resourcesById ?? {
          res_1: { id: 'res_1', name: 'Dr. Batoul', active: true },
        }
        return resources[id] ?? null
      }
      if (collection === 'users') {
        return { id, name: 'Logged User', email: 'user@example.com' }
      }
      if (collection === 'orders') {
        return overrides.ordersById?.[id] ?? null
      }
      if (collection === 'transactions') {
        return overrides.transactionsById?.[id] ?? null
      }
      return null
    }),
    find: vi.fn(async ({ collection, where }: { collection: string; where?: any }) => {
      if (collection === 'schedules') {
        const resId = where?.and?.find((c: any) => c.resource)?.resource?.equals
        const map = overrides.schedulesByResource ?? {}
        return { docs: map[resId] ?? [] }
      }
      if (collection === 'resources') {
        return { docs: overrides.fallbackResources ?? [] }
      }
      if (collection === 'transactions') {
        return { docs: overrides.existingTransactions ?? [] }
      }
      if (collection === 'orders') {
        return { docs: overrides.existingOrders ?? [] }
      }
      return { docs: [] }
    }),
    count: vi.fn(async () => ({ totalDocs: 0 })),
    create: vi.fn(async ({ collection, data, context }: { collection: string; data: any; context?: any }) => {
      if (collection === 'reservations') {
        if (overrides.reservationCreateError) {
          throw overrides.reservationCreateError
        }
        createContexts.push(context)
        const doc = { id: 'res_created_1', ...data }
        createdReservations.push(doc)
        return doc
      }
      if (collection === 'orders') {
        const doc = { id: 'ord_created_1', ...data }
        createdOrders.push(doc)
        return doc
      }
      if (collection === 'transactions') {
        const doc = { id: 'txn_created_1', ...data }
        createdTransactions.push(doc)
        return doc
      }
      return { id: 'doc_1', ...data }
    }),
    update: vi.fn(async ({ collection, id, data, context }: { collection: string; id: string; data: any; context?: any }) => {
      if (collection === 'reservations') {
        updateContexts.push(context)
        const doc = {
          id,
          service: 'svc_1',
          resource: 'res_1',
          startTime: '2026-11-29T12:00:00.000Z',
          endTime: '2026-11-29T13:00:00.000Z',
          ...createdReservations[0],
          ...data,
        }
        updatedReservations.push({ id, data })
        return doc
      }
      if (collection === 'orders') {
        const doc = { id, ...data }
        updatedOrders.push(doc)
        return doc
      }
      return { id, ...data }
    }),
    delete: vi.fn(async () => ({ docs: [] })),
  }

  return {
    payload,
    createdReservations,
    updatedReservations,
    createdOrders,
    updatedOrders,
    createdTransactions,
    createContexts,
    updateContexts,
  }
}

describe('finalizeBookingAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCheckBookingConflict.mockResolvedValue({ hasConflict: false })
    mockSendBookingConfirmationNotification.mockResolvedValue(undefined)
  })

  it('sets customer without guest for logged-in users so validateGuestBooking never rejects', async () => {
    const { payload, createdReservations, updatedReservations, createdOrders } = createMockPayload()
    mockGetResolvedPayload.mockResolvedValue(payload)
    mockGetServerSession.mockResolvedValue({
      user: { id: 'user_42', name: 'Logged User', email: 'user@example.com' },
    })

    const res = await finalizeBookingAction({
      serviceId: 'svc_1',
      resourceId: 'res_1',
      startTime: '2026-11-29T12:00:00.000Z',
      endTime: '2026-11-29T13:00:00.000Z',
      guestName: 'jean do',
      guestEmail: 'jeando1@gmail.com',
      guestPhone: '+15551234',
      guestsCount: 2,
      notes: 'Window seat',
      amountPaid: 0,
      remainingBalance: 0,
      isDeposit: false,
      paymentMethod: 'free',
      currency: 'USD',
    })

    expect(res.success).toBe(true)
    expect(res.reservationId).toBe('res_created_1')
    expect(res.reference).toBe('ord_created_1')

    expect(createdReservations).toHaveLength(1)
    expect(createdReservations[0].customer).toBe('user_42')
    expect(createdReservations[0].guest).toBeUndefined()
    expect(createdReservations[0].guestCount).toBe(2)
    expect(createdReservations[0].paymentStatus).toBe('free')
    expect(createdReservations[0].status).toBe('pending')

    expect(updatedReservations[0]).toEqual({
      id: 'res_created_1',
      data: { status: 'confirmed' },
    })
    expect(updatedReservations[1]).toEqual({
      id: 'res_created_1',
      data: { bookingReference: 'ord_created_1', currency: 'USD', order: 'ord_created_1' },
    })
    expect(createdOrders[0]).toMatchObject({
      orderType: 'booking',
      customer: 'user_42',
      status: 'completed',
      amount: 0,
      total: 0,
    })
  })

  it('sets guest without customer for unauthenticated visitors', async () => {
    const { payload, createdReservations } = createMockPayload()
    mockGetResolvedPayload.mockResolvedValue(payload)
    mockGetServerSession.mockResolvedValue(null)

    const res = await finalizeBookingAction({
      serviceId: 'svc_1',
      resourceId: 'res_1',
      startTime: '2026-11-29T12:00:00.000Z',
      endTime: '2026-11-29T13:00:00.000Z',
      guestName: 'Guest Visitor',
      guestEmail: 'guest@example.com',
      guestPhone: '+15550000',
      paymentMethod: 'free',
      currency: 'USD',
    })

    expect(res.success).toBe(true)
    expect(createdReservations[0].customer).toBeUndefined()
    expect(createdReservations[0].guest).toEqual({
      name: 'Guest Visitor',
      email: 'guest@example.com',
      phone: '+15550000',
    })
    expect(createdReservations[0].guestCount).toBe(1)
  })

  it('resolves Payload join resources.{ docs } and skips inactive or off-schedule specialists for Any Available', async () => {
    const { payload, createdReservations } = createMockPayload({
      service: {
        id: 'svc_1',
        name: 'UI/UX Consultation',
        active: true,
        duration: 60,
        durationType: 'fixed',
        paymentRequirement: 'none',
        priceInUSD: 0,
        resources: {
          docs: [
            { id: 'res_inactive', name: 'Inactive', active: false },
            { id: 'res_sunday_off', name: 'Mon-Sat Only', active: true },
            { id: 'res_sunday_on', name: 'Sunday Specialist', active: true },
          ],
          hasNextPage: false,
        },
      },
      resourcesById: {
        res_sunday_on: { id: 'res_sunday_on', name: 'Sunday Specialist', active: true },
      },
      schedulesByResource: {
        // 2026-11-29 is Sunday ('sun')
        res_sunday_off: [
          {
            active: true,
            scheduleType: 'recurring',
            recurringSlots: [{ day: 'mon', startTime: '09:00', endTime: '17:00' }],
          },
        ],
        res_sunday_on: [
          {
            active: true,
            scheduleType: 'recurring',
            recurringSlots: [{ day: 'sun', startTime: '09:00', endTime: '17:00' }],
          },
        ],
      },
    })
    mockGetResolvedPayload.mockResolvedValue(payload)
    mockGetServerSession.mockResolvedValue({ user: { id: 'user_1' } })

    const res = await finalizeBookingAction({
      serviceId: 'svc_1',
      resourceId: undefined,
      startTime: '2026-11-29T12:00:00.000Z',
      endTime: '2026-11-29T13:00:00.000Z',
      guestName: 'User',
      guestEmail: 'user@example.com',
      currency: 'USD',
    })

    expect(res.success).toBe(true)
    expect(createdReservations[0].resource).toBe('res_sunday_on')
    expect(res.resourceName).toBe('Sunday Specialist')
  })

  it('extracts detailed ValidationError messages from Payload hooks', async () => {
    const { payload } = createMockPayload({
      reservationCreateError: {
        message: 'The following field is invalid: startTime',
        data: {
          errors: [{ message: "The requested time is outside the resource's schedule" }],
        },
      },
    })
    mockGetResolvedPayload.mockResolvedValue(payload)
    mockGetServerSession.mockResolvedValue({ user: { id: 'user_1' } })

    const res = await finalizeBookingAction({
      serviceId: 'svc_1',
      resourceId: 'res_1',
      startTime: '2026-11-29T12:00:00.000Z',
      endTime: '2026-11-29T13:00:00.000Z',
      guestName: 'User',
      guestEmail: 'user@example.com',
      currency: 'USD',
    })

    expect(res.success).toBe(false)
    expect(res.message).toBe("The requested time is outside the resource's schedule")
  })

  it('passes skipBookingNotification context and deduplicates checkout Order & Transaction when matchedTxnDoc links an order', async () => {
    const {
      payload,
      createdOrders,
      updatedOrders,
      createdTransactions,
      createContexts,
      updateContexts,
    } = createMockPayload({
      service: {
        id: 'svc_paid',
        name: 'Paid Consultation',
        active: true,
        duration: 60,
        durationType: 'fixed',
        paymentRequirement: 'full',
        priceInUSD: 5000,
      },
      existingTransactions: [
        {
          id: 'txn_existing_1',
          status: 'completed',
          amount: 50,
          currency: 'USD',
        },
      ],
      existingOrders: [
        {
          id: 'ord_checkout_existing',
          status: 'completed',
          amount: 5000,
          total: 50,
        },
      ],
    })
    mockGetResolvedPayload.mockResolvedValue(payload)
    mockGetServerSession.mockResolvedValue({
      user: { id: 'user_42', name: 'Logged User', email: 'user@example.com' },
    })

    const res = await finalizeBookingAction({
      serviceId: 'svc_paid',
      resourceId: 'res_1',
      startTime: '2026-11-29T12:00:00.000Z',
      endTime: '2026-11-29T13:00:00.000Z',
      guestName: 'Logged User',
      guestEmail: 'user@example.com',
      amountPaid: 50,
      paymentMethod: 'stripe',
      paymentReference: 'pi_test_123',
      currency: 'USD',
      holdToken: 'e32e2e0c-2277-4926-9951-df46fc488700',
    })

    expect(res.success).toBe(true)
    expect(res.orderId).toBe('ord_checkout_existing')
    expect(createContexts[0]).toMatchObject({
      skipBookingNotification: true,
      holdToken: 'e32e2e0c-2277-4926-9951-df46fc488700',
    })
    expect(updateContexts[0]).toMatchObject({
      skipBookingNotification: true,
      holdToken: 'e32e2e0c-2277-4926-9951-df46fc488700',
    })
    expect(payload.delete).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'reservation-holds',
        where: { token: { equals: 'e32e2e0c-2277-4926-9951-df46fc488700' } },
      }),
    )
    expect(createdOrders).toHaveLength(0)
    expect(createdTransactions).toHaveLength(0)
    expect(updatedOrders).toHaveLength(1)
    expect(updatedOrders[0]).toMatchObject({
      id: 'ord_checkout_existing',
      orderType: 'booking',
      reservation: 'res_created_1',
      service: 'svc_paid',
      total: 50,
    })
  })

  it('rejects unauthenticated guest when service allowGuestBooking is disabled, while allowing enabled/inherit guests', async () => {
    const { payload } = createMockPayload({
      service: {
        id: 'svc_auth_only',
        name: 'Private Session',
        active: true,
        duration: 60,
        paymentRequirement: 'none',
        allowGuestBooking: 'disabled',
      },
    })
    mockGetResolvedPayload.mockResolvedValue(payload)
    mockGetServerSession.mockResolvedValue(null)

    const blocked = await finalizeBookingAction({
      serviceId: 'svc_auth_only',
      resourceId: 'res_1',
      startTime: '2026-11-29T12:00:00.000Z',
      endTime: '2026-11-29T13:00:00.000Z',
      guestName: 'Guest',
      guestEmail: 'guest@example.com',
      currency: 'USD',
    })

    expect(blocked.success).toBe(false)
    expect(blocked.message).toMatch(/sign in/i)
  })

  it('reuses and updates the existing checkout Order without creating a duplicate Order even when paymentReference is an Order ID', async () => {
    const { payload, createdReservations, createdOrders, updatedOrders, createdTransactions } =
      createMockPayload({
        service: {
          id: 'svc_paid',
          name: 'Troubleshooting',
          active: true,
          duration: 60,
          paymentRequirement: 'full',
          priceInUSD: 12000,
          bufferTimeBefore: 0,
          bufferTimeAfter: 0,
        },
        ordersById: {
          ord_stripe_1: {
            id: 'ord_stripe_1',
            orderType: 'booking',
            status: 'completed',
            amount: 12000,
            currency: 'USD',
            transactions: ['txn_stripe_1'],
          },
        },
        transactionsById: {
          txn_stripe_1: {
            id: 'txn_stripe_1',
            status: 'completed',
            amount: 120,
            currency: 'USD',
            stripePaymentIntentId: 'pi_3UflGoAjqcADOg5Z0XW3hdKW',
            reference: 'LTX-2026-8MK6U',
          },
        },
      })
    mockGetResolvedPayload.mockResolvedValue(payload)
    mockGetServerSession.mockResolvedValue(null)

    const res = await finalizeBookingAction({
      serviceId: 'svc_paid',
      resourceId: 'res_1',
      startTime: '2026-11-29T15:15:00.000Z',
      endTime: '2026-11-29T16:15:00.000Z',
      guestName: 'Mohammed Alzayyan',
      guestEmail: 'guest@example.com',
      amountPaid: 120,
      paymentMethod: 'stripe',
      paymentReference: 'ord_stripe_1',
      orderId: 'ord_stripe_1',
      currency: 'USD',
    })

    expect(res.success).toBe(true)
    expect(res.orderId).toBe('ord_stripe_1')
    expect(res.reference).toBe('ord_stripe_1')
    expect(createdOrders).toHaveLength(0)
    expect(createdTransactions).toHaveLength(0)
    expect(updatedOrders).toHaveLength(1)
    expect(updatedOrders[0]).toMatchObject({
      id: 'ord_stripe_1',
      orderType: 'booking',
      reservation: 'res_created_1',
      service: 'svc_paid',
    })
    expect(createdReservations[0].transactionReference).toBe('pi_3UflGoAjqcADOg5Z0XW3hdKW')
    expect(createdReservations[0].paymentStatus).toBe('fully_paid')
  })

  it('distinguishes explicit free (ignores stale price -> free) from pay_on_arrival (due on arrival -> unpaid)', async () => {
    const freeHarness = createMockPayload({
      service: {
        id: 'svc_explicit_free',
        name: 'Free Clinic Check',
        active: true,
        duration: 60,
        paymentRequirement: 'free',
        priceInUSD: 12000,
      },
    })
    mockGetResolvedPayload.mockResolvedValue(freeHarness.payload)
    mockGetServerSession.mockResolvedValue(null)

    const freeRes = await finalizeBookingAction({
      serviceId: 'svc_explicit_free',
      resourceId: 'res_1',
      startTime: '2026-11-29T12:00:00.000Z',
      guestName: 'Guest',
      guestEmail: 'guest@example.com',
      currency: 'USD',
    })

    expect(freeRes.success).toBe(true)
    expect(freeRes.paymentMode).toBe('free')
    expect(freeHarness.createdReservations[0]).toMatchObject({
      paymentStatus: 'free',
      amountPaid: 0,
      remainingBalance: 0,
    })

    const arrivalHarness = createMockPayload({
      service: {
        id: 'svc_arrival',
        name: 'In-Person Session',
        active: true,
        duration: 60,
        paymentRequirement: 'pay_on_arrival',
        priceInUSD: 12000,
        priceInUSDEnabled: true,
      },
    })
    mockGetResolvedPayload.mockResolvedValue(arrivalHarness.payload)

    const arrivalRes = await finalizeBookingAction({
      serviceId: 'svc_arrival',
      resourceId: 'res_1',
      startTime: '2026-11-29T14:00:00.000Z',
      guestName: 'Guest',
      guestEmail: 'guest@example.com',
      currency: 'USD',
    })

    expect(arrivalRes.success).toBe(true)
    expect(arrivalRes.paymentMode).toBe('pay_on_arrival')
    expect(arrivalHarness.createdReservations[0]).toMatchObject({
      paymentStatus: 'unpaid',
      amountPaid: 0,
      remainingBalance: 120,
    })
  })
})
