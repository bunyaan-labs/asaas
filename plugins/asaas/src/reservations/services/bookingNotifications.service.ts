import 'only-server'

import { dispatchSMS } from '@bunyaan/payload-realtime'
import {
  notifyBookingCreated,
  notifyBookingRescheduled,
  notifyBookingCancelled,
} from '../../export/notifications'

type BookingNotificationReq = {
  payload: {
    logger: {
      error: (msg: unknown) => void
      warn?: (msg: unknown) => void
    }
  }
}

/**
 * Booking Notification Service
 *
 * Handles automated SMS and email notifications for reservation lifecycle events using
 * the Asaas Email Notification System.
 */

type ReservationDoc = {
  id: string
  status?: string
  paymentStatus?: string
  startTime?: string
  endTime?: string
  amountPaid?: number
  remainingBalance?: number
  customerNotes?: string
  internalAdminNotes?: string
  service?: { name?: string; duration?: number; price?: number } | string
  resource?: { name?: string; location?: string } | string
  customer?: { id?: string | number; phone?: string; email?: string; name?: string } | string
  guest?: { name?: string; email?: string; phone?: string }
}

function resolveCustomerUserId(doc: ReservationDoc): string | null {
  if (!doc.customer) return null
  if (typeof doc.customer === 'object') {
    return doc.customer.id !== undefined && doc.customer.id !== null
      ? String(doc.customer.id)
      : null
  }
  return String(doc.customer)
}

function formatDateTime(iso?: string): string {
  if (!iso) return 'N/A'
  try {
    return new Date(iso).toLocaleString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    })
  } catch {
    return String(iso)
  }
}

function unwrapLocalized(val: unknown): string | null {
  if (typeof val === 'string') return val.trim() || null
  if (val && typeof val === 'object') {
    const rec = val as Record<string, unknown>
    for (const key of ['en', 'ar']) {
      if (typeof rec[key] === 'string' && rec[key]) return (rec[key] as string).trim()
    }
    const first = Object.values(rec).find((v) => typeof v === 'string' && v.trim())
    if (typeof first === 'string') return first.trim()
  }
  return null
}

function resolvePhone(doc: ReservationDoc): string | null {
  if (doc.guest?.phone) return doc.guest.phone
  if (doc.customer && typeof doc.customer === 'object') {
    return (doc.customer as { phone?: string }).phone ?? null
  }
  return null
}

function resolveEmail(doc: ReservationDoc): string | null {
  if (doc.guest?.email) return doc.guest.email
  if (doc.customer && typeof doc.customer === 'object') {
    return (doc.customer as { email?: string }).email ?? null
  }
  return null
}

function resolveName(doc: ReservationDoc): string {
  if (doc.guest?.name) return doc.guest.name
  if (doc.customer && typeof doc.customer === 'object') {
    const c = doc.customer as { name?: unknown }
    return unwrapLocalized(c.name) ?? 'Customer'
  }
  return 'Customer'
}

function resolveServiceName(doc: ReservationDoc): string {
  if (doc.service && typeof doc.service === 'object') {
    return unwrapLocalized((doc.service as { name?: unknown }).name) ?? 'Service'
  }
  return 'Booked Service'
}

function resolveResourceName(doc: ReservationDoc): string | null {
  if (doc.resource && typeof doc.resource === 'object') {
    return unwrapLocalized((doc.resource as { name?: unknown }).name)
  }
  return null
}

function resolveLocation(doc: ReservationDoc): string | null {
  if (doc.resource && typeof doc.resource === 'object') {
    return unwrapLocalized((doc.resource as { location?: unknown }).location)
  }
  return null
}

async function populateBookingRefs(
  doc: ReservationDoc,
  payload: any,
): Promise<ReservationDoc> {
  if (!payload || typeof payload.findByID !== 'function') return doc
  let nextService = doc.service
  let nextResource = doc.resource

  if (nextService && (typeof nextService === 'string' || typeof nextService === 'number')) {
    try {
      const found = await payload.findByID({
        collection: 'services' as any,
        id: String(nextService),
        depth: 0,
        overrideAccess: true,
      })
      if (found) nextService = found
    } catch {
      // Ignore lookup failure
    }
  }

  if (nextResource && (typeof nextResource === 'string' || typeof nextResource === 'number')) {
    try {
      const found = await payload.findByID({
        collection: 'resources' as any,
        id: String(nextResource),
        depth: 0,
        overrideAccess: true,
      })
      if (found) nextResource = found
    } catch {
      // Ignore lookup failure
    }
  }

  if (nextService === doc.service && nextResource === doc.resource) return doc
  return {
    ...doc,
    service: nextService,
    resource: nextResource,
  }
}

// ── Public Notification Handlers ─────────────────────────────────────────────

/**
 * Sends a booking confirmation SMS and Asaas foundation email when a reservation is created.
 */
export async function sendBookingConfirmationNotification({
  doc: rawDoc,
  req,
}: {
  doc: ReservationDoc
  req: BookingNotificationReq
}): Promise<void> {
  const doc = await populateBookingRefs(rawDoc, (req as any)?.payload)
  let name = resolveName(doc)
  const serviceName = resolveServiceName(doc)
  const dateTime = formatDateTime(doc.startTime)
  let phone = resolvePhone(doc)
  let email = resolveEmail(doc)

  // Resilient resolution when customer is an unpopulated User ID
  if (
    (!email || !phone || name === 'Customer') &&
    doc.customer &&
    (typeof doc.customer === 'string' || typeof doc.customer === 'number')
  ) {
    try {
      const custUser: any = await (req as any).payload.findByID({
        collection: 'users' as any,
        id: String(doc.customer),
        depth: 0,
        overrideAccess: true,
      })
      if (custUser) {
        if (!email && custUser.email) email = custUser.email
        if (!phone && (custUser.phoneNumber || custUser.phone)) {
          phone = custUser.phoneNumber || custUser.phone
        }
        if (name === 'Customer' && custUser.name) name = custUser.name
      }
    } catch {
      // Ignore user resolution failure
    }
  }

  const isGuest = !doc.customer || Boolean(doc.guest && !doc.customer)

  if (phone) {
    await dispatchSMS({
      payload: (req as any).payload,
      to: phone,
      body: `Hi ${name}, your booking for "${serviceName}" on ${dateTime} is confirmed! Reservation ID: ${doc.id}`,
    })
  }

  // Send branded Asaas Email Notification & Admin Alerts
  if (doc.startTime) {
    await notifyBookingCreated({
      payload: (req as any).payload,
      bookingId: String(doc.id),
      userId: resolveCustomerUserId(doc),
      serviceName,
      serviceDuration:
        typeof doc.service === 'object' && doc.service !== null
          ? (doc.service as any).duration
          : null,
      resourceName: resolveResourceName(doc),
      location: resolveLocation(doc),
      customerName: name,
      customerEmail: email || null,
      customerPhone: phone,
      startTime: doc.startTime,
      endTime: doc.endTime || null,
      amountPaid: doc.amountPaid || null,
      remainingBalance: doc.remainingBalance || null,
      paymentStatus: doc.paymentStatus || null,
      currency:
        (doc as any).currency ||
        (typeof (doc as any).order === 'object' ? (doc as any).order?.currency : null) ||
        'USD',
      notes: doc.customerNotes || null,
      isGuest,
    }).catch((err: unknown) => req.payload.logger.error({ msg: 'Booking created email failed', err }))
  }
}

/**
 * Sends a booking rescheduled SMS and Asaas foundation email when an appointment time changes.
 */
export async function sendBookingRescheduledNotification({
  doc: rawDoc,
  previousStartTime,
  notes,
  req,
}: {
  doc: ReservationDoc
  previousStartTime?: string | null
  notes?: string | null
  req: BookingNotificationReq
}): Promise<void> {
  const doc = await populateBookingRefs(rawDoc, (req as any)?.payload)
  let name = resolveName(doc)
  const serviceName = resolveServiceName(doc)
  const dateTime = formatDateTime(doc.startTime)
  let phone = resolvePhone(doc)
  let email = resolveEmail(doc)

  // Resilient resolution when customer is an unpopulated User ID
  if (
    (!email || !phone || name === 'Customer') &&
    doc.customer &&
    (typeof doc.customer === 'string' || typeof doc.customer === 'number')
  ) {
    try {
      const custUser: any = await (req as any).payload.findByID({
        collection: 'users' as any,
        id: String(doc.customer),
        depth: 0,
        overrideAccess: true,
      })
      if (custUser) {
        if (!email && custUser.email) email = custUser.email
        if (!phone && (custUser.phoneNumber || custUser.phone)) {
          phone = custUser.phoneNumber || custUser.phone
        }
        if (name === 'Customer' && custUser.name) name = custUser.name
      }
    } catch {
      // Ignore user resolution failure
    }
  }

  if (phone) {
    await dispatchSMS({
      payload: (req as any).payload,
      to: phone,
      body: `Hi ${name}, your booking for "${serviceName}" has been rescheduled to ${dateTime}. Reservation ID: ${doc.id}`,
    })
  }

  if (doc.startTime) {
    await notifyBookingRescheduled({
      payload: (req as any).payload,
      bookingId: String(doc.id),
      userId: resolveCustomerUserId(doc),
      serviceName,
      resourceName: resolveResourceName(doc),
      customerName: name,
      customerEmail: email || null,
      previousStartTime,
      newStartTime: doc.startTime,
      notes,
    }).catch((err: unknown) => req.payload.logger.error({ msg: 'Booking rescheduled email failed', err }))
  }
}

/**
 * Sends a cancellation notification SMS and Asaas foundation email when a reservation is cancelled.
 */
export async function sendBookingCancellationNotification({
  doc: rawDoc,
  reason,
  req,
}: {
  doc: ReservationDoc
  reason?: string | null
  req: BookingNotificationReq
}): Promise<void> {
  const doc = await populateBookingRefs(rawDoc, (req as any)?.payload)
  let name = resolveName(doc)
  const serviceName = resolveServiceName(doc)
  const dateTime = formatDateTime(doc.startTime)
  let phone = resolvePhone(doc)
  let email = resolveEmail(doc)

  // Resilient resolution when customer is an unpopulated User ID
  if (
    (!email || !phone || name === 'Customer') &&
    doc.customer &&
    (typeof doc.customer === 'string' || typeof doc.customer === 'number')
  ) {
    try {
      const custUser: any = await (req as any).payload.findByID({
        collection: 'users' as any,
        id: String(doc.customer),
        depth: 0,
        overrideAccess: true,
      })
      if (custUser) {
        if (!email && custUser.email) email = custUser.email
        if (!phone && (custUser.phoneNumber || custUser.phone)) {
          phone = custUser.phoneNumber || custUser.phone
        }
        if (name === 'Customer' && custUser.name) name = custUser.name
      }
    } catch {
      // Ignore user resolution failure
    }
  }

  if (phone) {
    await dispatchSMS({
      payload: (req as any).payload,
      to: phone,
      body: `Hi ${name}, your booking for "${serviceName}" on ${dateTime} has been cancelled. Contact us if this was a mistake.`,
    })
  }

  if (doc.id) {
    await notifyBookingCancelled({
      payload: (req as any).payload,
      bookingId: String(doc.id),
      userId: resolveCustomerUserId(doc),
      serviceName,
      customerName: name,
      customerEmail: email || null,
      startTime: doc.startTime || null,
      reason: reason || null,
    }).catch((err: unknown) => req.payload.logger.error({ msg: 'Booking cancellation email failed', err }))
  }
}

/**
 * Sends an appointment reminder SMS 24 hours before the reservation start time.
 */
export async function sendBookingReminderNotification({
  doc,
  req,
}: {
  doc: ReservationDoc
  req: BookingNotificationReq
}): Promise<void> {
  const name = resolveName(doc)
  const serviceName = resolveServiceName(doc)
  const dateTime = formatDateTime(doc.startTime)
  const phone = resolvePhone(doc)

  if (phone) {
    await dispatchSMS({
      payload: (req as any).payload,
      to: phone,
      body: `Reminder: Hi ${name}, you have an appointment for "${serviceName}" tomorrow at ${dateTime}. We look forward to seeing you!`,
    })
  }
}
