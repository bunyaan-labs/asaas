'use server'

import { headers as getHeaders } from 'next/headers'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { getRoleChecks } from '@/auth/roleChecks'
import {
  getAdminBookingsOverview,
  updateAdminBooking,
  cancelAdminBooking,
  createAdminBooking,
  deleteAdminBooking,
  getResourceDayAvailability,
  checkBookingConflict,
  type AdminBookingsFilterInput,
  type AdminBookingsOverviewResult,
  type AdminBookingItem,
  type ResourceDayAvailability,
} from '@/reservations/services/bookingAdmin.service'

/**
 * Helper to ensure the request is from an authenticated user with admin/editor access
 */
async function authenticateAdmin() {
  const payload = await getResolvedPayload()

  const { user } = await payload.auth({ headers: await getHeaders() })

  if (!user || (!getRoleChecks().isAdmin(user) && !getRoleChecks().isEditor(user))) {
    throw new Error('Forbidden. Insufficient permissions to access booking management.')
  }

  return { payload, user }
}

/**
 * Fetches complete booking data for the calendar and management view
 */
export async function getAdminBookingsOverviewAction(
  filters: AdminBookingsFilterInput = {},
): Promise<{ success: boolean; data?: AdminBookingsOverviewResult; error?: string }> {
  try {
    await authenticateAdmin()
    const data = await getAdminBookingsOverview(filters)
    return { success: true, data }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to fetch bookings calendar data.',
    }
  }
}

/**
 * Updates a booking's date, time, assigned staff/resource, service, payment, or notes
 */
export async function updateAdminBookingAction(params: {
  reservationId: string
  data: {
    serviceId?: string
    resourceId?: string | null
    startTime?: string
    endTime?: string
    status?: 'confirmed' | 'pending' | 'completed' | 'cancelled' | 'no_show'
    paymentStatus?: 'free' | 'unpaid' | 'deposit_paid' | 'fully_paid' | 'refunded'
    amountPaid?: number
    remainingBalance?: number
    guestName?: string
    guestEmail?: string
    guestPhone?: string
    customerNotes?: string
    internalAdminNotes?: string
  }
}): Promise<{ success: boolean; data?: AdminBookingItem; error?: string }> {
  try {
    await authenticateAdmin()
    const updated = await updateAdminBooking(params)
    return { success: true, data: updated }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to update booking reservation.',
    }
  }
}

/**
 * Cancels a booking reservation with optional cancellation note and customer notification
 */
export async function cancelAdminBookingAction(params: {
  reservationId: string
  reason?: string
  notifyCustomer?: boolean
}): Promise<{ success: boolean; data?: AdminBookingItem; error?: string }> {
  try {
    await authenticateAdmin()
    const result = await cancelAdminBooking(params)
    return { success: true, data: result.booking }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to cancel booking reservation.',
    }
  }
}

/**
 * Creates a new booking directly from the admin calendar view
 */
export async function createAdminBookingAction(data: {
  serviceId: string
  resourceId?: string | null
  startTime: string
  endTime?: string
  status?: 'confirmed' | 'pending' | 'completed' | 'cancelled'
  paymentStatus?: 'free' | 'unpaid' | 'deposit_paid' | 'fully_paid' | 'refunded'
  amountPaid?: number
  remainingBalance?: number
  guestName?: string
  guestEmail?: string
  guestPhone?: string
  customerNotes?: string
  internalAdminNotes?: string
  notifyCustomer?: boolean
}): Promise<{ success: boolean; data?: AdminBookingItem; error?: string }> {
  try {
    await authenticateAdmin()
    const created = await createAdminBooking(data)
    return { success: true, data: created }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to create booking reservation.',
    }
  }
}

/**
 * Deletes a booking reservation
 */
export async function deleteAdminBookingAction(
  reservationId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    await authenticateAdmin()
    await deleteAdminBooking(reservationId)
    return { success: true }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to delete booking reservation.',
    }
  }
}

/**
 * Fetches real-time slot availability for a specific resource and date
 */
export async function getResourceDayAvailabilityAction(params: {
  resourceId?: string | null
  date: string // 'YYYY-MM-DD'
  serviceDuration?: number
  excludeReservationId?: string
}): Promise<{ success: boolean; data?: ResourceDayAvailability; error?: string }> {
  try {
    await authenticateAdmin()
    const data = await getResourceDayAvailability(params)
    return { success: true, data }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to fetch resource availability.',
    }
  }
}

/**
 * Checks for double booking conflicts before saving an appointment
 */
export async function checkBookingConflictAction(params: {
  resourceId?: string | null
  startTime: string
  endTime: string
  excludeReservationId?: string
}): Promise<{
  success: boolean
  hasConflict: boolean
  conflictBooking?: {
    id: string
    clientName: string
    serviceName: string
    startTime: string
    endTime: string
  }
  error?: string
}> {
  try {
    await authenticateAdmin()
    const res = await checkBookingConflict(params)
    return {
      success: true,
      hasConflict: res.hasConflict,
      conflictBooking: res.conflictBooking,
    }
  } catch (error: any) {
    return {
      success: false,
      hasConflict: false,
      error: error?.message || 'Failed to check booking conflicts.',
    }
  }
}
