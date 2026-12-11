'use server'

import { headers as getHeaders } from 'next/headers'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { enforceActionTwoFactorSetup } from '../../auth/endpoints/resolveRequestUser'

import { getServerSession } from '@delmaredigital/payload-better-auth'
import {
  cancelUserBooking,
  rescheduleUserBooking,
  getUserBookingsService,
  getUserBookingByIdService,
  type UserBookingResult,
  type UserReservationItem,
} from '@/reservations/services/userBooking.service'
import { createRateLimiter } from '../../core/middleware'

export type { UserReservationItem, UserBookingResult }

// Rate limiter for booking operations: 10 operations per 5 minutes
const bookingRateLimiter = createRateLimiter('booking_operations', {
  limit: 10,
  windowMs: 300000, // 5 minutes
})

/**
 * Server action allowing an authenticated user to cancel their own appointment.
 */
export async function userCancelBookingAction(params: {
  reservationId: string
  reason?: string
}): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return { success: false, error: 'Please sign in to manage your booking.' }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return { success: false, error: twoFactorGateCheck.error }
    }

    // Rate limit: 10 booking operations per 5 minutes per user
    try {
      await bookingRateLimiter.consume(`cancel:${session.user.id}`)
    } catch (error: any) {
      if (error?.code === 'ASAAS_6001') {
        return {
          success: false,
          error: 'Too many booking operations. Please wait a few minutes and try again.',
        }
      }
    }

    const res = await cancelUserBooking({
      userId: session.user.id,
      userEmail: session.user.email,
      reservationId: params.reservationId,
      reason: params.reason,
    })

    return {
      success: true,
      message: res.message || 'Your booking has been cancelled.',
    }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to cancel booking. Please contact support.',
    }
  }
}

/**
 * Server action allowing an authenticated user to reschedule their own appointment.
 */
export async function userRescheduleBookingAction(params: {
  reservationId: string
  newStartTime: string
  newEndTime?: string
  notes?: string
}): Promise<{
  success: boolean
  message?: string
  updatedBooking?: UserBookingResult
  error?: string
}> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return { success: false, error: 'Please sign in to manage your booking.' }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return { success: false, error: twoFactorGateCheck.error }
    }

    // Rate limit: 10 booking operations per 5 minutes per user
    try {
      await bookingRateLimiter.consume(`reschedule:${session.user.id}`)
    } catch (error: any) {
      if (error?.code === 'ASAAS_6001') {
        return {
          success: false,
          error: 'Too many booking operations. Please wait a few minutes and try again.',
        }
      }
    }

    const res = await rescheduleUserBooking({
      userId: session.user.id,
      userEmail: session.user.email,
      reservationId: params.reservationId,
      newStartTime: params.newStartTime,
      newEndTime: params.newEndTime,
      notes: params.notes,
    })

    return {
      success: true,
      message: res.message || 'Appointment rescheduled successfully!',
      updatedBooking: res.updatedBooking,
    }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to reschedule appointment. Please try again.',
    }
  }
}

/**
 * Server action to retrieve all bookings for the currently signed-in user.
 */
export async function getUserBookingsAction(params?: {
  status?: 'upcoming' | 'past' | 'cancelled' | 'all'
  page?: number
  limit?: number
}): Promise<{
  success: boolean
  bookings: UserReservationItem[]
  totalDocs: number
  totalPages: number
  page: number
  error?: string
}> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return {
        success: false,
        bookings: [],
        totalDocs: 0,
        totalPages: 0,
        page: 1,
        error: 'Please sign in to view your bookings.',
      }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return {
        success: false,
        bookings: [],
        totalDocs: 0,
        totalPages: 0,
        page: 1,
        error: twoFactorGateCheck.error,
      }
    }

    const res = await getUserBookingsService(payload, {
      userId: session.user.id,
      userEmail: session.user.email,
      status: params?.status || 'all',
      page: params?.page || 1,
      limit: params?.limit || 10,
    })

    return {
      success: true,
      bookings: res.bookings,
      totalDocs: res.totalDocs,
      totalPages: res.totalPages,
      page: res.page,
    }
  } catch (error: any) {
    return {
      success: false,
      bookings: [],
      totalDocs: 0,
      totalPages: 0,
      page: 1,
      error: error?.message || 'Failed to retrieve bookings.',
    }
  }
}

/**
 * Server action to retrieve a specific booking by ID.
 */
export async function getUserBookingByIdAction(params: {
  bookingId: string
}): Promise<{
  success: boolean
  booking?: UserReservationItem | null
  error?: string
}> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return {
        success: false,
        error: 'Please sign in to view this booking.',
      }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return {
        success: false,
        error: twoFactorGateCheck.error,
      }
    }

    const booking = await getUserBookingByIdService(payload, {
      bookingId: params.bookingId,
      userId: session.user.id,
      userEmail: session.user.email,
    })

    if (!booking) {
      return {
        success: false,
        error: 'Booking not found.',
      }
    }

    return {
      success: true,
      booking,
    }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to load booking.',
    }
  }
}
