'use server'

import { headers } from 'next/headers'
import { getServerSession } from '@delmaredigital/payload-better-auth'

import { checkBookingConflict } from '@/reservations/services/bookingAdmin.service'
import { sendBookingConfirmationNotification } from '@/reservations/services/bookingNotifications.service'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { fromSmallestUnit, toSmallestUnit } from '../../core/utils/currency'
import { normalizeServicePaymentMode } from '../utils/servicePayment'

const SCHEDULE_DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

function toUtcYmd(val: unknown): string {
  if (!val) return ''
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
    return val.slice(0, 10)
  }
  const d = new Date(val as string | number | Date)
  return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10)
}

async function isResourceScheduledForSlot(
  payload: any,
  resourceId: string,
  start: Date,
  end: Date,
  isFullDay: boolean,
): Promise<boolean> {
  const res = await payload
    .find({
      collection: 'schedules' as any,
      where: {
        and: [{ resource: { equals: resourceId } }, { active: { equals: true } }],
      },
      depth: 0,
      limit: 100,
      overrideAccess: true,
    })
    .catch(() => null)

  const schedules: any[] = res?.docs || []
  // Match payload-reserve's isWithinSchedule: a resource with no active schedule is unconstrained
  if (schedules.length === 0) return true

  const dayKey = start.toISOString().slice(0, 10)
  const dayOfWeek = SCHEDULE_DAY_KEYS[start.getUTCDay()]

  for (const s of schedules) {
    const exceptions: any[] = Array.isArray(s.exceptions) ? s.exceptions : []
    const isExcepted = exceptions.some((exc) => {
      const excStart = toUtcYmd(exc?.date)
      const excEnd = exc?.endDate ? toUtcYmd(exc.endDate) : excStart
      return Boolean(excStart) && dayKey >= excStart && dayKey <= excEnd
    })
    if (isExcepted) return false
  }

  for (const s of schedules) {
    const slots =
      s.scheduleType === 'manual'
        ? (Array.isArray(s.manualSlots) ? s.manualSlots : []).filter(
            (sl: any) => toUtcYmd(sl?.date) === dayKey,
          )
        : (Array.isArray(s.recurringSlots) ? s.recurringSlots : []).filter(
            (sl: any) => sl?.day === dayOfWeek,
          )

    for (const slot of slots) {
      if (!slot?.startTime || !slot?.endTime) continue
      const [sh, sm] = String(slot.startTime).split(':').map(Number)
      const [eh, em] = String(slot.endTime).split(':').map(Number)
      if ([sh, sm, eh, em].some(Number.isNaN)) continue
      const shiftStart = Date.UTC(
        start.getUTCFullYear(),
        start.getUTCMonth(),
        start.getUTCDate(),
        sh,
        sm,
        0,
        0,
      )
      const shiftEnd = Date.UTC(
        start.getUTCFullYear(),
        start.getUTCMonth(),
        start.getUTCDate(),
        eh,
        em,
        0,
        0,
      )
      const startMs = start.getTime()
      const endMs = end.getTime()
      if (startMs >= shiftStart && startMs < shiftEnd && (isFullDay || endMs <= shiftEnd)) {
        return true
      }
    }
  }

  return false
}

export interface FinalizeBookingData {
  serviceId: string | number
  resourceId?: string | number | null
  startTime: string
  endTime?: string | null
  guestName?: string | null
  guestEmail?: string | null
  guestPhone?: string | null
  guestsCount?: number | null
  notes?: string | null
  amountPaid?: number | null
  remainingBalance?: number | null
  isDeposit?: boolean
  paymentMethod?: string | null
  paymentReference?: string | null
  /** Existing checkout Order ID when payment already settled before reservation finalization */
  orderId?: string | null
  currency?: string | null
  /** Hold token from /api/reserve/hold — passed via context so the hold does not block its own booking */
  holdToken?: string | null
}

export async function finalizeBookingAction(data: FinalizeBookingData) {
  try {
    const payload = await getResolvedPayload()
    const session = await getServerSession(payload, await headers())
    const userId = session?.user?.id

    if (!data.serviceId || !data.startTime) {
      return {
        success: false,
        message: 'Missing required booking information (serviceId or startTime).',
      }
    }

    // 0. Idempotency guard — if this action is called more than once for the
    //    same payment (e.g. React Strict Mode double-invocation, page re-render,
    //    or browser back/forward), the first call will have already created a
    //    confirmed reservation. Return it immediately so the UI always shows
    //    "confirmed" and we never attempt a duplicate create that would fail
    //    with a conflict error and flip the status to "Under Review".
    if (data.paymentReference || data.orderId) {
      const idempotencyOr: any[] = []
      if (data.paymentReference) {
        idempotencyOr.push({ transactionReference: { equals: data.paymentReference } })
      }
      if (data.orderId) {
        idempotencyOr.push({ order: { equals: data.orderId } })
      }

      const existingByRef = await payload.find({
        collection: 'reservations' as any,
        where: {
          ...(idempotencyOr.length === 1 ? idempotencyOr[0] : { or: idempotencyOr }),
          status: { not_equals: 'cancelled' },
        },
        limit: 1,
        overrideAccess: true,
      })

      if (existingByRef.docs.length > 0) {
        const existing = existingByRef.docs[0] as any
        const existingRef =
          existing.bookingReference ||
          (existing.order
            ? String(typeof existing.order === 'object' ? existing.order.id : existing.order)
            : String(existing.id))
        payload.logger.info({
          msg: '[finalizeBookingAction] Idempotency hit — returning existing reservation',
          reservationId: existing.id,
          paymentReference: data.paymentReference,
        })
        return {
          success: true,
          reservationId: String(existing.id),
          reference: existingRef,
          orderId: existing.order?.id || existing.order || null,
          reservation: existing,
        }
      }
    }

    // 1. Authoritative Service Lookup from Database
    const service = await payload
      .findByID({
        collection: 'services' as any,
        id: String(data.serviceId),
        overrideAccess: true,
      })
      .catch(() => null)

    if (!service || (service as any).active === false) {
      return { success: false, message: 'The selected service is not available for booking.' }
    }

    if ((service as any).allowGuestBooking === 'disabled' && !userId) {
      return {
        success: false,
        message: 'Please sign in to book this service.',
      }
    }

    // 2. Duration & End Time Computation
    const durationMinutes = Number((service as any).duration) || 30
    const startDateTime = new Date(data.startTime)
    if (isNaN(startDateTime.getTime())) {
      return { success: false, message: 'Invalid appointment start time format.' }
    }
    const calculatedEndTime =
      data.endTime ||
      ((service as any).durationType === 'full-day'
        ? new Date(
            Date.UTC(
              startDateTime.getUTCFullYear(),
              startDateTime.getUTCMonth(),
              startDateTime.getUTCDate(),
              23,
              59,
              59,
              999,
            ),
          ).toISOString()
        : new Date(startDateTime.getTime() + durationMinutes * 60000).toISOString())

    // 3. Slot Conflict Verification & Auto-assignment for "Any Available Specialist"
    let finalResourceId = data.resourceId ? String(data.resourceId) : null

    if (!finalResourceId) {
      let candidateResourceIds: string[] = []

      // 3.1 Check if the service has assigned resources (supports Payload join `{ docs }` and array shapes)
      const rawServiceResources = Array.isArray((service as any).resources)
        ? (service as any).resources
        : Array.isArray((service as any).resources?.docs)
          ? (service as any).resources.docs
          : []
      if (rawServiceResources.length > 0) {
        candidateResourceIds = rawServiceResources
          .filter((r: any) => typeof r !== 'object' || r === null || r.active !== false)
          .map((r: any) => (typeof r === 'object' && r !== null ? String(r.id) : String(r)))
          .filter(Boolean)
      }

      // 3.2 If not explicitly listed on service, find all active resources that offer this service
      if (candidateResourceIds.length === 0) {
        try {
          const matchingRes = await payload.find({
            collection: 'resources' as any,
            where: {
              and: [
                { active: { equals: true } },
                {
                  or: [
                    { services: { in: [String(data.serviceId)] } },
                    { services: { exists: false } },
                  ],
                },
              ],
            },
            limit: 50,
            overrideAccess: true,
          })
          candidateResourceIds = matchingRes.docs.map((r) => String(r.id))
        } catch {}
      }

      // 3.3 Filter candidate resources to those within schedule and without conflicts for this slot
      const endDateTime = new Date(calculatedEndTime)
      const isFullDay = (service as any).durationType === 'full-day'
      const availableCandidates: string[] = []
      for (const resId of candidateResourceIds) {
        const scheduled = await isResourceScheduledForSlot(
          payload,
          resId,
          startDateTime,
          endDateTime,
          isFullDay,
        )
        if (!scheduled) continue

        const check = await checkBookingConflict({
          resourceId: resId,
          startTime: data.startTime,
          endTime: calculatedEndTime,
          serviceId: String(data.serviceId),
          bufferTimeBefore: Number((service as any).bufferTimeBefore) || 0,
          bufferTimeAfter: Number((service as any).bufferTimeAfter) || 0,
        })
        if (!check.hasConflict) {
          availableCandidates.push(resId)
        }
      }

      if (availableCandidates.length === 0) {
        return {
          success: false,
          message:
            'All specialists are currently occupied or unavailable for the selected time slot. Please choose another time.',
        }
      }

      // 3.4 Fair Load Balancing: pick the candidate with the fewest bookings today
      if (availableCandidates.length === 1) {
        finalResourceId = availableCandidates[0]
      } else {
        const dayStartIso = new Date(startDateTime).toISOString().split('T')[0] + 'T00:00:00.000Z'
        const dayEndIso = new Date(startDateTime).toISOString().split('T')[0] + 'T23:59:59.999Z'

        const candidateCounts = await Promise.all(
          availableCandidates.map(async (resId) => {
            try {
              const resCount = await payload.count({
                collection: 'reservations' as any,
                where: {
                  and: [
                    { resource: { equals: resId } },
                    { startTime: { greater_than_equal: dayStartIso } },
                    { startTime: { less_than_equal: dayEndIso } },
                    { status: { not_equals: 'cancelled' } },
                  ],
                },
                overrideAccess: true,
              })
              return { resId, count: resCount.totalDocs }
            } catch {
              return { resId, count: 0 }
            }
          }),
        )

        candidateCounts.sort((a, b) => a.count - b.count)
        finalResourceId = candidateCounts[0].resId
      }
    } else {
      const conflictCheck = await checkBookingConflict({
        resourceId: finalResourceId,
        startTime: data.startTime,
        endTime: calculatedEndTime,
        serviceId: String(data.serviceId),
        bufferTimeBefore: Number((service as any).bufferTimeBefore) || 0,
        bufferTimeAfter: Number((service as any).bufferTimeAfter) || 0,
      })

      if (conflictCheck.hasConflict) {
        return {
          success: false,
          message: `The selected time slot is already reserved (${conflictCheck.conflictBooking?.serviceName || 'Slot occupied'}). Please choose another time.`,
        }
      }
    }

    // 4. Authoritative Pricing & Payment Rules Calculation
    const bookingCurrency = (data.currency || 'USD').trim().toUpperCase()
    const paymentMode = normalizeServicePaymentMode(service as any)
    const servicePriceSmallest =
      paymentMode === 'free' ? 0 : Number((service as any)[`priceIn${bookingCurrency}`] ?? 0)
    const servicePrice = fromSmallestUnit(servicePriceSmallest, bookingCurrency)

    let requiredDeposit = 0
    if (paymentMode === 'full') {
      requiredDeposit = servicePrice
    } else if (paymentMode === 'deposit') {
      if ((service as any).depositType === 'percentage') {
        const pct = Number((service as any).depositAmount) || 20
        requiredDeposit = (servicePrice * pct) / 100
      } else {
        requiredDeposit = fromSmallestUnit(
          Math.round(Number((service as any).depositAmount) || 0),
          bookingCurrency,
        )
      }
    }

    let verifiedAmountPaid = 0
    let paymentStatus: 'free' | 'unpaid' | 'deposit_paid' | 'fully_paid' =
      paymentMode === 'free' ? 'free' : 'unpaid'
    let matchedTxnDoc: any = null
    let matchedOrderDoc: any = null

    if (paymentMode === 'free') {
      paymentStatus = 'free'
      verifiedAmountPaid = 0
    } else if (paymentMode === 'pay_on_arrival') {
      paymentStatus = 'unpaid'
      verifiedAmountPaid = 0
    } else {
      if (data.paymentReference) {
        // Check if a completed transaction exists for this payment reference
        const matchedTxn = await payload
          .find({
            collection: 'transactions' as any,
            where: {
              or: [
                { stripePaymentIntentId: { equals: data.paymentReference } },
                { reference: { equals: data.paymentReference } },
              ],
              status: { equals: 'completed' },
            },
            limit: 1,
            overrideAccess: true,
          })
          .catch(() => ({ docs: [] as any[] }))

        if (matchedTxn?.docs?.length > 0) {
          matchedTxnDoc = matchedTxn.docs[0] as any
        }
      }

      // If caller provided an Order ID (or passed the Order ID inside paymentReference),
      // resolve that existing checkout Order and its linked Transaction so we update it instead of duplicating.
      const candidateOrderId =
        data.orderId ||
        (!matchedTxnDoc &&
        typeof data.paymentReference === 'string' &&
        !data.paymentReference.startsWith('pi_') &&
        !data.paymentReference.startsWith('LTX-')
          ? data.paymentReference
          : null)

      if (candidateOrderId && typeof payload.findByID === 'function') {
        matchedOrderDoc = await payload
          .findByID({
            collection: 'orders' as any,
            id: String(candidateOrderId),
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null)

        if (matchedOrderDoc && !matchedTxnDoc) {
          const linkedTxRef =
            Array.isArray(matchedOrderDoc.transactions) && matchedOrderDoc.transactions.length > 0
              ? matchedOrderDoc.transactions[0]
              : matchedOrderDoc.transaction
          const linkedTxId =
            linkedTxRef && typeof linkedTxRef === 'object' ? linkedTxRef.id : linkedTxRef
          if (linkedTxId) {
            const fetchedTxn = await payload
              .findByID({
                collection: 'transactions' as any,
                id: String(linkedTxId),
                depth: 0,
                overrideAccess: true,
              })
              .catch(() => null)
            if (fetchedTxn && (fetchedTxn as any).status === 'completed') {
              matchedTxnDoc = fetchedTxn
            }
          }
        }
      }

      if (matchedTxnDoc) {
        verifiedAmountPaid = Number(matchedTxnDoc.amount) || requiredDeposit
        paymentStatus =
          servicePrice <= 0 && verifiedAmountPaid <= 0
            ? 'free'
            : verifiedAmountPaid >= servicePrice
              ? 'fully_paid'
              : 'deposit_paid'
      } else if (matchedOrderDoc && typeof matchedOrderDoc.amount === 'number') {
        verifiedAmountPaid =
          fromSmallestUnit(matchedOrderDoc.amount, bookingCurrency) || requiredDeposit
        paymentStatus =
          servicePrice <= 0 && verifiedAmountPaid <= 0
            ? 'free'
            : verifiedAmountPaid >= servicePrice
              ? 'fully_paid'
              : 'deposit_paid'
      } else if (data.paymentReference) {
        verifiedAmountPaid = Math.min(Number(data.amountPaid) || 0, servicePrice)
        paymentStatus =
          servicePrice <= 0 && verifiedAmountPaid <= 0
            ? 'free'
            : verifiedAmountPaid >= servicePrice
              ? 'fully_paid'
              : verifiedAmountPaid > 0
                ? 'deposit_paid'
                : 'unpaid'
      } else if (servicePrice <= 0) {
        paymentStatus = 'free'
      }
    }

    const verifiedTransactionRef =
      matchedTxnDoc?.stripePaymentIntentId ||
      matchedTxnDoc?.reference ||
      (data.paymentReference && String(data.paymentReference) !== String(matchedOrderDoc?.id)
        ? data.paymentReference
        : undefined) ||
      undefined

    const remainingBalance = Math.max(0, servicePrice - verifiedAmountPaid)

    // 5. Create Verified Reservation document (starts with 'pending' per payload-reserve state machine)
    const reservation = await payload.create({
      collection: 'reservations' as any,
      data: {
        service: data.serviceId,
        resource: finalResourceId,
        startTime: data.startTime,
        endTime: calculatedEndTime,
        ...(userId
          ? { customer: userId }
          : {
              guest: {
                name: data.guestName || session?.user?.name || 'Guest Customer',
                email: data.guestEmail || session?.user?.email || undefined,
                phone: data.guestPhone || undefined,
              },
            }),
        customerNotes: data.notes || undefined,
        guestCount: Math.max(1, Math.floor(Number(data.guestsCount) || 1)),
        paymentStatus,
        amountPaid: verifiedAmountPaid,
        remainingBalance,
        currency: bookingCurrency,
        transactionReference: verifiedTransactionRef,
        status: 'pending',
      },
      // Pass holdToken so validateConflicts skips this booking's own hold,
      // and defer notification until the confirmed booking + order links are ready
      context: {
        ...(data.holdToken ? { holdToken: data.holdToken } : {}),
        skipBookingNotification: true,
      },
      overrideAccess: true,
    })

    // 5.1 Transition status to confirmed for verified payment / completed booking
    const confirmedReservation = await payload.update({
      collection: 'reservations' as any,
      id: reservation.id,
      data: {
        status: 'confirmed',
      },
      context: {
        ...(data.holdToken ? { holdToken: data.holdToken } : {}),
        skipBookingNotification: true,
      },
      overrideAccess: true,
    })

    if (data.holdToken) {
      await payload
        .delete({
          collection: 'reservation-holds' as any,
          where: { token: { equals: data.holdToken } },
          overrideAccess: true,
        })
        .catch(() => {})
    }

    // 5.2 Link to existing checkout Order (when payment settlement already created one)
    //     or create a unified Order document in 'orders' collection
    const amountSmallest = toSmallestUnit(verifiedAmountPaid, bookingCurrency)
    let createdOrder: any = null
    try {
      let existingOrder: any = matchedOrderDoc
      if (!existingOrder && matchedTxnDoc?.id) {
        const existingOrdersRes = await payload
          .find({
            collection: 'orders' as any,
            where: { transactions: { contains: String(matchedTxnDoc.id) } },
            limit: 1,
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => ({ docs: [] as any[] }))
        if (existingOrdersRes?.docs?.length > 0) {
          existingOrder = existingOrdersRes.docs[0]
        }
      }

      if (existingOrder?.id) {
        createdOrder = await payload
          .update({
            collection: 'orders' as any,
            id: existingOrder.id,
            data: {
              orderType: 'booking',
              reservation: confirmedReservation.id,
              service: data.serviceId,
              total: verifiedAmountPaid,
              ...(typeof existingOrder.amount !== 'number' ? { amount: amountSmallest } : {}),
            } as any,
            overrideAccess: true,
          })
          .catch(() => existingOrder)
      }

      if (!createdOrder) {
        createdOrder = await payload.create({
          collection: 'orders' as any,
          data: {
            orderType: 'booking',
            reservation: confirmedReservation.id,
            service: data.serviceId,
            customer: userId || undefined,
            customerEmail: data.guestEmail || session?.user?.email || undefined,
            status: 'completed',
            amount: amountSmallest,
            total: verifiedAmountPaid,
            currency: bookingCurrency,
            ...(matchedTxnDoc?.id ? { transactions: [String(matchedTxnDoc.id)] } : {}),
            items: [
              {
                quantity: 1,
              },
            ],
          },
          overrideAccess: true,
        })
      }
    } catch (orderErr) {
      payload.logger.error({ msg: 'Failed to create order document for reservation', orderErr })
    }

    const naturalOrderId = createdOrder?.id
      ? String(createdOrder.id)
      : String(confirmedReservation.id)

    // 5.3 Link natural order ID and order document to the reservation
    await payload.update({
      collection: 'reservations' as any,
      id: confirmedReservation.id,
      data: {
        bookingReference: naturalOrderId,
        currency: bookingCurrency,
        ...(createdOrder?.id ? { order: createdOrder.id } : {}),
      },
      context: { skipBookingNotification: true },
      overrideAccess: true,
    })

    // 6. Record charge transaction only if checkout/webhook did not already persist one
    if (verifiedAmountPaid > 0 && data.paymentReference && !matchedTxnDoc && !matchedOrderDoc) {
      try {
        await payload.create({
          collection: 'transactions' as any,
          data: {
            user: userId || undefined,
            type: 'charge',
            amount: verifiedAmountPaid,
            currency: bookingCurrency,
            status: 'completed',
            paymentGateway: data.paymentMethod || 'online',
            paymentMethod: data.paymentMethod || 'card',
            metadata: {
              reservationId: confirmedReservation.id,
              orderId: createdOrder?.id || undefined,
              orderReference: naturalOrderId,
              serviceId: data.serviceId,
              resourceId: finalResourceId,
              isDeposit: verifiedAmountPaid < servicePrice,
              label: `Appointment Booking #${naturalOrderId}`,
              paymentReference: data.paymentReference,
            },
          },
          overrideAccess: true,
        })
      } catch (txnError) {
        payload.logger.error({ msg: 'Failed to record transaction for reservation', txnError })
      }
    }

    // 7. Dispatch branded booking confirmation notification (Email & SMS)
    let resolvedResourceDoc: any = null
    try {
      let resolvedCustomer = confirmedReservation.customer
      if (
        userId &&
        (typeof resolvedCustomer === 'string' || typeof resolvedCustomer === 'number')
      ) {
        resolvedCustomer = await payload
          .findByID({
            collection: 'users' as any,
            id: String(userId),
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => resolvedCustomer)
      }

      resolvedResourceDoc = finalResourceId
        ? await payload
            .findByID({
              collection: 'resources' as any,
              id: String(finalResourceId),
              overrideAccess: true,
            })
            .catch(() => null)
        : null

      const fullDoc = {
        ...confirmedReservation,
        service,
        customer: resolvedCustomer,
        resource: resolvedResourceDoc || undefined,
        guest: confirmedReservation.guest,
        currency: bookingCurrency,
      }
      await sendBookingConfirmationNotification({
        doc: fullDoc as any,
        req: { payload } as any,
      })
    } catch (notifErr) {
      payload.logger.error({ msg: 'Failed to send booking confirmation notification', notifErr })
    }

    return {
      success: true,
      reservationId: String(confirmedReservation.id),
      orderId: createdOrder?.id ? String(createdOrder.id) : null,
      reference: naturalOrderId,
      paymentMode,
      reservation: confirmedReservation,
      resourceName: resolvedResourceDoc?.name || null,
      currency: bookingCurrency,
    }
  } catch (error: any) {
    // Extract the real inner message from Payload's wrapped ValidationError.
    // Payload wraps hook-thrown errors as "The following field is invalid: <field>"
    // while the actual reason sits at error.data.errors[0].message
    const detailedMessage: string =
      error?.data?.errors?.[0]?.message ||
      error?.errors?.[0]?.message ||
      error?.message ||
      'Failed to finalize booking reservation.'
    return {
      success: false,
      message: detailedMessage,
    }
  }
}
