import 'only-server'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { resolveActiveCurrency } from '../../core/utils/resolveActiveCurrency'
import { fromSmallestUnit } from '../../core/utils/currency'
import { resolveItemPrice } from '../../payments/currency/resolveItemPrice'
import {
  normalizeServicePaymentMode,
  resolveEffectiveReservationPaymentStatus,
} from '../utils/servicePayment'

import {
  sendBookingCancellationNotification,
  sendBookingRescheduledNotification,
} from './bookingNotifications.service'

function unwrapLocalizedText(val: unknown): string {
  if (typeof val === 'string') return val
  if (val && typeof val === 'object') {
    const rec = val as Record<string, unknown>
    for (const key of ['en', 'ar']) {
      if (typeof rec[key] === 'string' && rec[key]) return rec[key] as string
    }
    const first = Object.values(rec).find((v) => typeof v === 'string' && v.trim())
    if (typeof first === 'string') return first
  }
  return ''
}

function buildActingCustomerUser(params: { userId: string; userEmail?: string }) {
  return {
    id: params.userId,
    ...(params.userEmail ? { email: params.userEmail } : {}),
    collection: 'users',
  } as any
}

export interface UserBookingResult {
  id: string
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed'
  startTime: string
  endTime?: string | null
  customerNotes?: string | null
}

/**
 * Cancels a future booking on behalf of the authenticated customer.
 */
export async function cancelUserBooking(params: {
  userId: string
  userEmail?: string
  reservationId: string
  reason?: string
}): Promise<{ success: boolean; message?: string }> {
  const payload = await getResolvedPayload()

  // 1. Fetch reservation
  const reservation = await payload.findByID({
    collection: 'reservations' as any,
    id: params.reservationId,
    depth: 2,
    overrideAccess: true,
  })

  if (!reservation) {
    throw new Error('Reservation not found.')
  }

  // 2. Ownership verification
  const customerId =
    typeof reservation.customer === 'object' && reservation.customer !== null
      ? String((reservation.customer as any).id)
      : reservation.customer
        ? String(reservation.customer)
        : null

  const guestEmail = reservation.guest?.email?.toLowerCase().trim()
  const userEmail = params.userEmail?.toLowerCase().trim()

  const isOwner =
    (customerId && customerId === String(params.userId)) ||
    (userEmail && guestEmail && guestEmail === userEmail)

  if (!isOwner) {
    throw new Error('You do not have permission to manage this booking.')
  }

  // 3. Validation: already cancelled or past/completed
  if (reservation.status === 'cancelled') {
    throw new Error('This booking has already been cancelled.')
  }
  if (reservation.status === 'completed') {
    throw new Error('Completed appointments cannot be cancelled.')
  }
  if (reservation.startTime && new Date(reservation.startTime).getTime() <= Date.now()) {
    throw new Error('Past appointments cannot be cancelled.')
  }

  // 4. Update reservation to cancelled (preserving customer actor for validateCancellation)
  const cancelNote = params.reason
    ? `\n[Customer Cancelled on ${new Date().toISOString()}]: ${params.reason}`
    : `\n[Customer Cancelled via Account Dashboard on ${new Date().toISOString()}]`

  const updatedAdminNotes = (reservation.internalAdminNotes || '') + cancelNote

  const updatedDoc = await payload.update({
    collection: 'reservations' as any,
    id: params.reservationId,
    data: {
      status: 'cancelled',
      ...(params.reason ? { cancellationReason: params.reason } : {}),
      internalAdminNotes: updatedAdminNotes.trim(),
    },
    depth: 2,
    user: buildActingCustomerUser(params),
    context: { skipBookingNotification: true },
    overrideAccess: true,
  })

  // 5. Send automated cancellation email/SMS notification
  try {
    await sendBookingCancellationNotification({
      doc: updatedDoc as any,
      reason: params.reason,
      req: { payload } as any,
    })
  } catch (err) {
    payload.logger.error({ msg: 'User booking cancellation notification failed', err })
  }

  return {
    success: true,
    message: 'Your booking has been cancelled successfully.',
  }
}

/**
 * Reschedules a future booking to a new date/time on behalf of the authenticated customer.
 */
export async function rescheduleUserBooking(params: {
  userId: string
  userEmail?: string
  reservationId: string
  newStartTime: string
  newEndTime?: string
  notes?: string
}): Promise<{ success: boolean; message?: string; updatedBooking: UserBookingResult }> {
  const payload = await getResolvedPayload()

  // 1. Fetch reservation
  const reservation = await payload.findByID({
    collection: 'reservations' as any,
    id: params.reservationId,
    depth: 2,
    overrideAccess: true,
  })

  if (!reservation) {
    throw new Error('Reservation not found.')
  }

  // 2. Ownership verification
  const customerId =
    typeof reservation.customer === 'object' && reservation.customer !== null
      ? String((reservation.customer as any).id)
      : reservation.customer
        ? String(reservation.customer)
        : null

  const guestEmail = reservation.guest?.email?.toLowerCase().trim()
  const userEmail = params.userEmail?.toLowerCase().trim()

  const isOwner =
    (customerId && customerId === String(params.userId)) ||
    (userEmail && guestEmail && guestEmail === userEmail)

  if (!isOwner) {
    throw new Error('You do not have permission to manage this booking.')
  }

  // 3. Validation: status must be confirmed or pending
  if (reservation.status === 'cancelled') {
    throw new Error(
      'Cannot reschedule a cancelled appointment. Please book a new appointment instead.',
    )
  }
  if (reservation.status === 'completed') {
    throw new Error('This appointment has already taken place and cannot be rescheduled.')
  }

  // 4. Validate new start time is in the future
  const newStartDate = new Date(params.newStartTime)
  if (isNaN(newStartDate.getTime()) || newStartDate <= new Date()) {
    throw new Error('Please select a valid future date and time.')
  }

  // 5. Calculate new end time based on service duration
  let resolvedEndTime = params.newEndTime
  if (!resolvedEndTime) {
    let serviceObj =
      typeof reservation.service === 'object' && reservation.service !== null
        ? (reservation.service as any)
        : null
    if (!serviceObj && reservation.service) {
      serviceObj = await payload
        .findByID({
          collection: 'services' as any,
          id: String(reservation.service),
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)
    }

    if (serviceObj?.durationType === 'full-day') {
      resolvedEndTime = new Date(
        Date.UTC(
          newStartDate.getUTCFullYear(),
          newStartDate.getUTCMonth(),
          newStartDate.getUTCDate(),
          23,
          59,
          59,
          999,
        ),
      ).toISOString()
    } else {
      const durationMinutes = Number(serviceObj?.duration) || 30
      resolvedEndTime = new Date(newStartDate.getTime() + durationMinutes * 60 * 1000).toISOString()
    }
  }

  const previousDateDisplay = reservation.startTime
    ? new Date(reservation.startTime).toISOString()
    : 'Unknown'
  const rescheduleNote = `\n[Customer Rescheduled on ${new Date().toISOString()}]: Moved from ${previousDateDisplay} to ${newStartDate.toISOString()}`

  const updatedAdminNotes = (reservation.internalAdminNotes || '') + rescheduleNote

  const updatedDoc = await payload.update({
    collection: 'reservations' as any,
    id: params.reservationId,
    data: {
      startTime: newStartDate.toISOString(),
      endTime: resolvedEndTime,
      ...(params.notes !== undefined ? { customerNotes: params.notes } : {}),
      internalAdminNotes: updatedAdminNotes.trim(),
    },
    depth: 2,
    user: buildActingCustomerUser(params),
    context: { publicBooking: true },
    overrideAccess: true,
  })

  // 6. Send updated reschedule notification
  try {
    await sendBookingRescheduledNotification({
      doc: updatedDoc as any,
      previousStartTime: reservation.startTime,
      notes: params.notes,
      req: { payload } as any,
    })
  } catch (err) {
    payload.logger.error({ msg: 'User booking reschedule notification failed', err })
  }

  return {
    success: true,
    message: 'Your appointment has been rescheduled successfully!',
    updatedBooking: {
      id: String(updatedDoc.id),
      status: (updatedDoc.status as any) || 'confirmed',
      startTime: String(updatedDoc.startTime),
      endTime: updatedDoc.endTime ? String(updatedDoc.endTime) : null,
      customerNotes: updatedDoc.customerNotes || null,
    },
  }
}

export interface UserReservationItem {
  id: string
  bookingReference?: string | null
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed'
  startTime: string
  endTime?: string | null
  createdAt: string
  guestsCount?: number
  customerNotes?: string | null
  service?: {
    id: string
    name: string
    description?: string
    duration?: number
    paymentRequirement?: 'full' | 'deposit' | 'pay_on_arrival' | 'free' | 'none'
    price?: number
    currency?: string
    image?: any
  } | null
  resource?: {
    id: string
    name: string
    title?: string
    avatar?: any
  } | null
  amountPaid?: number
  remainingBalance?: number
  totalPrice?: number
  currency?: string
  paymentStatus?: 'free' | 'fully_paid' | 'deposit_paid' | 'unpaid' | 'refunded'
}

/**
 * Normalizes a raw reservation document into a UserReservationItem.
 */
function mapReservationDoc(doc: any, storeCurrency = 'USD', settings?: any): UserReservationItem {
  const serviceObj = typeof doc.service === 'object' && doc.service !== null ? doc.service : null
  const resourceObj = typeof doc.resource === 'object' && doc.resource !== null ? doc.resource : null
  const orderObj = typeof doc.order === 'object' && doc.order !== null ? doc.order : null

  const resolvedCurrency = String(
    orderObj?.currency || doc.currency || serviceObj?.currency || storeCurrency || 'USD',
  ).toUpperCase()

  const amountPaid = typeof doc.amountPaid === 'number' ? doc.amountPaid : undefined
  const remainingBalance =
    typeof doc.remainingBalance === 'number' ? doc.remainingBalance : undefined

  let resolvedServicePrice: number | undefined
  if (serviceObj) {
    const resolved = resolveItemPrice(serviceObj, {
      targetCurrency: resolvedCurrency,
      settings,
    })
    if (resolved.available) {
      resolvedServicePrice = resolved.amount
    } else if (typeof serviceObj.price === 'number') {
      resolvedServicePrice = serviceObj.price
    }
  }

  let computedTotal = 0
  if (amountPaid !== undefined || remainingBalance !== undefined) {
    computedTotal = (amountPaid ?? 0) + (remainingBalance ?? 0)
  } else if (typeof doc.totalPrice === 'number') {
    computedTotal = doc.totalPrice
  } else if (typeof resolvedServicePrice === 'number') {
    computedTotal = resolvedServicePrice
  } else if (orderObj && typeof orderObj.total === 'number') {
    computedTotal = orderObj.total
  } else if (orderObj && typeof orderObj.amount === 'number') {
    computedTotal = fromSmallestUnit(orderObj.amount, resolvedCurrency)
  }

  return {
    id: String(doc.id),
    bookingReference: doc.bookingReference || (orderObj?.id ? String(orderObj.id) : null),
    status: (doc.status as any) || 'pending',
    startTime: String(doc.startTime || doc.createdAt),
    endTime: doc.endTime ? String(doc.endTime) : null,
    createdAt: String(doc.createdAt),
    guestsCount: typeof doc.guestCount === 'number' ? doc.guestCount : 1,
    customerNotes: doc.customerNotes || null,
    service: serviceObj
      ? {
          id: String(serviceObj.id),
          name: unwrapLocalizedText(serviceObj.name || serviceObj.title) || 'Service',
          description: unwrapLocalizedText(serviceObj.shortDescription || serviceObj.description),
          duration: typeof serviceObj.duration === 'number' ? serviceObj.duration : undefined,
          paymentRequirement: normalizeServicePaymentMode(serviceObj),
          price: resolvedServicePrice,
          currency: resolvedCurrency,
          image: serviceObj.thumbnail || serviceObj.image || serviceObj.media || null,
        }
      : null,
    resource: resourceObj
      ? {
          id: String(resourceObj.id),
          name: unwrapLocalizedText(resourceObj.name || resourceObj.title) || 'Specialist',
          title: unwrapLocalizedText(resourceObj.title || resourceObj.role),
          avatar: resourceObj.avatar || resourceObj.image || resourceObj.media || null,
        }
      : null,
    amountPaid,
    remainingBalance,
    totalPrice: computedTotal,
    currency: resolvedCurrency,
    paymentStatus: resolveEffectiveReservationPaymentStatus({
      paymentStatus: doc.paymentStatus,
      amountPaid,
      remainingBalance,
    }),
  }
}

/**
 * Retrieves all bookings belonging to a specific customer or email.
 */
export async function getUserBookingsService(
  payload: any,
  params: {
    userId: string
    userEmail?: string
    status?: 'upcoming' | 'past' | 'cancelled' | 'all'
    page?: number
    limit?: number
  },
): Promise<{
  bookings: UserReservationItem[]
  totalDocs: number
  totalPages: number
  page: number
}> {
  const page = params.page || 1
  const limit = params.limit || 10
  const now = new Date().toISOString()

  const userConditions: any[] = [{ customer: { equals: params.userId } }]
  if (params.userEmail) {
    userConditions.push({ 'guest.email': { equals: params.userEmail.toLowerCase().trim() } })
  }

  const andConditions: any[] = [{ or: userConditions }]

  if (params.status === 'upcoming') {
    andConditions.push({ startTime: { greater_than_equal: now } })
    andConditions.push({ status: { not_equals: 'cancelled' } })
  } else if (params.status === 'past') {
    andConditions.push({
      or: [
        { startTime: { less_than: now } },
        { status: { equals: 'completed' } },
      ],
    })
    andConditions.push({ status: { not_equals: 'cancelled' } })
  } else if (params.status === 'cancelled') {
    andConditions.push({ status: { equals: 'cancelled' } })
  }

  const settings = await payload
    .findGlobal({ slug: 'settings' as any, depth: 0, overrideAccess: true })
    .catch(() => null)
  const storeCurrency = resolveActiveCurrency(settings)

  const result = await payload.find({
    collection: 'reservations',
    where: {
      and: andConditions,
    },
    depth: 2,
    page,
    limit,
    sort: params.status === 'past' ? '-startTime' : 'startTime',
    overrideAccess: true,
  })

  return {
    bookings: (result.docs || []).map((d: any) => mapReservationDoc(d, storeCurrency, settings)),
    totalDocs: result.totalDocs || 0,
    totalPages: result.totalPages || 1,
    page: result.page || 1,
  }
}

/**
 * Retrieves a single booking detail verifying ownership.
 */
export async function getUserBookingByIdService(
  payload: any,
  params: {
    bookingId: string
    userId: string
    userEmail?: string
  },
): Promise<UserReservationItem | null> {
  const reservation = await payload.findByID({
    collection: 'reservations',
    id: params.bookingId,
    depth: 2,
    overrideAccess: true,
  })

  if (!reservation) return null

  // Ownership verification
  const customerId =
    typeof reservation.customer === 'object' && reservation.customer !== null
      ? String((reservation.customer as any).id)
      : reservation.customer
        ? String(reservation.customer)
        : null

  const guestEmail = reservation.guest?.email?.toLowerCase().trim()
  const userEmail = params.userEmail?.toLowerCase().trim()

  const isOwner =
    (customerId && customerId === String(params.userId)) ||
    (userEmail && guestEmail && guestEmail === userEmail)

  if (!isOwner) {
    throw new Error('You do not have permission to view this reservation.')
  }

  const settings = await payload
    .findGlobal({ slug: 'settings' as any, depth: 0, overrideAccess: true })
    .catch(() => null)
  const storeCurrency = resolveActiveCurrency(settings)

  return mapReservationDoc(reservation, storeCurrency, settings)
}
