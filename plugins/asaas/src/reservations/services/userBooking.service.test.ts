import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockGetResolvedPayload,
  mockSendBookingCancellationNotification,
  mockSendBookingRescheduledNotification,
} = vi.hoisted(() => ({
  mockGetResolvedPayload: vi.fn(),
  mockSendBookingCancellationNotification: vi.fn(),
  mockSendBookingRescheduledNotification: vi.fn(),
}))

vi.mock('only-server', () => ({}))

vi.mock('../../core/utils/getResolvedPayload', () => ({
  getResolvedPayload: mockGetResolvedPayload,
}))

vi.mock('./bookingNotifications.service', () => ({
  sendBookingCancellationNotification: mockSendBookingCancellationNotification,
  sendBookingRescheduledNotification: mockSendBookingRescheduledNotification,
}))

import {
  cancelUserBooking,
  rescheduleUserBooking,
  getUserBookingsService,
} from './userBooking.service'

describe('userBooking.service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSendBookingCancellationNotification.mockResolvedValue(undefined)
    mockSendBookingRescheduledNotification.mockResolvedValue(undefined)
  })

  it('cancelUserBooking passes customer actor, cancellationReason, and skipBookingNotification context, and blocks completed/past bookings', async () => {
    const updateCalls: any[] = []
    const payload: any = {
      logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
      findByID: vi.fn(async () => ({
        id: 'res_future_1',
        status: 'confirmed',
        startTime: new Date(Date.now() + 86400000).toISOString(),
        customer: 'user_1',
      })),
      update: vi.fn(async (args: any) => {
        updateCalls.push(args)
        return { id: args.id, ...args.data, startTime: new Date(Date.now() + 86400000).toISOString() }
      }),
    }
    mockGetResolvedPayload.mockResolvedValue(payload)

    const ok = await cancelUserBooking({
      userId: 'user_1',
      userEmail: 'alice@example.com',
      reservationId: 'res_future_1',
      reason: 'Schedule conflict',
    })

    expect(ok.success).toBe(true)
    expect(updateCalls[0]).toMatchObject({
      collection: 'reservations',
      id: 'res_future_1',
      user: { id: 'user_1', email: 'alice@example.com', collection: 'users' },
      context: { skipBookingNotification: true },
      data: {
        status: 'cancelled',
        cancellationReason: 'Schedule conflict',
      },
    })
    expect(mockSendBookingCancellationNotification).toHaveBeenCalledTimes(1)

    // Completed bookings cannot be cancelled
    payload.findByID.mockResolvedValueOnce({
      id: 'res_done',
      status: 'completed',
      startTime: new Date(Date.now() + 86400000).toISOString(),
      customer: 'user_1',
    })
    await expect(
      cancelUserBooking({ userId: 'user_1', reservationId: 'res_done' }),
    ).rejects.toThrow(/Completed appointments/i)

    // Past bookings cannot be cancelled
    payload.findByID.mockResolvedValueOnce({
      id: 'res_past',
      status: 'confirmed',
      startTime: new Date(Date.now() - 3600000).toISOString(),
      customer: 'user_1',
    })
    await expect(
      cancelUserBooking({ userId: 'user_1', reservationId: 'res_past' }),
    ).rejects.toThrow(/Past appointments/i)
  })

  it('rescheduleUserBooking passes customer actor + publicBooking context, omits status mutation, and computes full-day UTC endTime', async () => {
    const updateCalls: any[] = []
    const payload: any = {
      logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
      findByID: vi.fn(async ({ collection }: { collection: string }) => {
        if (collection === 'reservations') {
          return {
            id: 'res_full_1',
            status: 'confirmed',
            startTime: new Date(Date.now() + 86400000).toISOString(),
            service: 'svc_full_day',
            customer: { id: 'user_9' },
          }
        }
        if (collection === 'services') {
          return {
            id: 'svc_full_day',
            durationType: 'full-day',
            duration: 60,
          }
        }
        return null
      }),
      update: vi.fn(async (args: any) => {
        updateCalls.push(args)
        return {
          id: args.id,
          status: 'confirmed',
          startTime: args.data.startTime,
          endTime: args.data.endTime,
        }
      }),
    }
    mockGetResolvedPayload.mockResolvedValue(payload)

    const targetStart = '2027-06-15T09:00:00.000Z'
    const res = await rescheduleUserBooking({
      userId: 'user_9',
      userEmail: 'bob@example.com',
      reservationId: 'res_full_1',
      newStartTime: targetStart,
      notes: 'Moved date',
    })

    expect(res.success).toBe(true)
    expect(updateCalls[0]).toMatchObject({
      collection: 'reservations',
      id: 'res_full_1',
      user: { id: 'user_9', email: 'bob@example.com', collection: 'users' },
      context: { publicBooking: true },
    })
    expect(updateCalls[0].data.status).toBeUndefined()
    expect(updateCalls[0].data.endTime).toBe('2027-06-15T23:59:59.999Z')
    expect(mockSendBookingRescheduledNotification).toHaveBeenCalledTimes(1)
  })

  it('mapReservationDoc resolves localized names, store currency, triad price fallback, bookingReference, and balances', async () => {
    const payload: any = {
      findGlobal: vi.fn(async () => ({
        defaultCurrency: 'SAR',
        currencyConversionMode: 'manual',
      })),
      find: vi.fn(async () => ({
        docs: [
          {
            id: 'res_map_1',
            status: 'confirmed',
            startTime: '2027-01-10T10:00:00.000Z',
            createdAt: '2027-01-01T10:00:00.000Z',
            guestCount: 3,
            paymentStatus: 'deposit_paid',
            amountPaid: 50,
            remainingBalance: 150,
            order: { id: 'ord_ref_9', currency: 'SAR', total: 50, amount: 5000 },
            service: {
              id: 'svc_sar',
              name: { en: 'Spa Day', ar: 'يوم سبا' },
              shortDescription: { en: 'Relaxing package' },
              duration: 90,
              paymentRequirement: 'deposit',
              priceInSAR: 20000,
              thumbnail: { id: 'media_1', url: '/spa.jpg' },
            },
            resource: {
              id: 'res_staff',
              name: { en: 'Lina' },
              title: { en: 'Senior Therapist' },
            },
          },
        ],
        totalDocs: 1,
        totalPages: 1,
        page: 1,
      })),
    }

    const res = await getUserBookingsService(payload, {
      userId: 'user_1',
      status: 'upcoming',
    })

    expect(res.bookings).toHaveLength(1)
    expect(res.bookings[0]).toMatchObject({
      id: 'res_map_1',
      bookingReference: 'ord_ref_9',
      guestsCount: 3,
      currency: 'SAR',
      amountPaid: 50,
      remainingBalance: 150,
      totalPrice: 200,
      service: {
        id: 'svc_sar',
        name: 'Spa Day',
        description: 'Relaxing package',
        price: 200,
        currency: 'SAR',
        image: { id: 'media_1', url: '/spa.jpg' },
      },
      resource: {
        id: 'res_staff',
        name: 'Lina',
        title: 'Senior Therapist',
      },
    })
  })
})
