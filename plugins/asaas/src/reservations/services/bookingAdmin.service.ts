import 'only-server'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { resolveActiveCurrency } from '../../core/utils/resolveActiveCurrency'
import { resolveItemPrice } from '../../payments/currency/resolveItemPrice'
import {
  normalizeServicePaymentMode,
  resolveEffectiveReservationPaymentStatus,
} from '../utils/servicePayment'
import {
  sendBookingConfirmationNotification,
  sendBookingCancellationNotification,
  sendBookingRescheduledNotification,
} from '@/reservations/services/bookingNotifications.service'

export interface AdminBookingItem {
  id: string
  service: {
    id: string
    name: string
    duration?: number
    businessType?: string
    paymentRequirement?: string
    thumbnail?: any
  } | null
  resource: {
    id: string
    name: string
    resourceType?: string
    title?: string
    location?: string
    avatar?: any
  } | null
  customer?: {
    id: string
    name?: string
    email?: string
    phone?: string
  } | null
  guest?: {
    name?: string
    email?: string
    phone?: string
  }
  startTime: string
  endTime: string
  status: 'confirmed' | 'pending' | 'completed' | 'cancelled' | 'no_show'
  paymentStatus: 'free' | 'unpaid' | 'deposit_paid' | 'fully_paid' | 'refunded'
  amountPaid: number
  remainingBalance: number
  transactionReference?: string
  customerNotes?: string
  internalAdminNotes?: string
  createdAt?: string
  updatedAt?: string
}

export interface AdminServiceOption {
  id: string
  name: string
  duration: number
  price?: number
  businessType: string
  paymentRequirement: string
  active: boolean
  formattedPrice?: string
}

export interface AdminResourceOption {
  id: string
  name: string
  resourceType: string
  title: string
  location: string
  active: boolean
}

export interface AdminBookingsStats {
  total: number
  upcoming: number
  today: number
  tomorrow: number
  afterTomorrow: number
  past: number
  confirmed: number
  pending: number
  completed: number
  cancelled: number
  totalRevenue: number
}

export interface UpcomingBookingsAgenda {
  today: AdminBookingItem[]
  tomorrow: AdminBookingItem[]
  afterTomorrow: AdminBookingItem[]
  nextSevenDays: AdminBookingItem[]
}

export interface AdminBookingsOverviewResult {
  bookings: AdminBookingItem[]
  services: AdminServiceOption[]
  resources: AdminResourceOption[]
  stats: AdminBookingsStats
  upcomingAgenda: UpcomingBookingsAgenda
}

export interface AdminBookingsFilterInput {
  startDate?: string
  endDate?: string
  serviceId?: string
  resourceId?: string
  status?: string
  paymentStatus?: string
  search?: string
  timeframe?: 'all' | 'upcoming' | 'past' | 'today' | 'tomorrow' | 'this_week' | 'this_month'
}

/**
 * Normalizes a raw reservation document into an AdminBookingItem
 */
function formatReservationDoc(doc: any): AdminBookingItem {
  const serviceObj = typeof doc.service === 'object' && doc.service !== null ? doc.service : null
  const resourceObj =
    typeof doc.resource === 'object' && doc.resource !== null ? doc.resource : null
  const customerObj =
    typeof doc.customer === 'object' && doc.customer !== null ? doc.customer : null

  return {
    id: String(doc.id),
    service: serviceObj
      ? {
          id: String(serviceObj.id),
          name: serviceObj.name || 'Unnamed Service',
          duration: Number(serviceObj.duration) || 30,
          businessType: serviceObj.businessType || 'general',
          paymentRequirement: normalizeServicePaymentMode(serviceObj),
          thumbnail: serviceObj.thumbnail,
        }
      : doc.service
        ? {
            id: String(doc.service),
            name: `Service #${String(doc.service).slice(-6)}`,
            duration: 30,
            businessType: 'general',
            paymentRequirement: 'full',
          }
        : null,
    resource: resourceObj
      ? {
          id: String(resourceObj.id),
          name: resourceObj.name || 'Staff Member',
          resourceType: resourceObj.resourceType || 'staff',
          title:
            typeof resourceObj.title === 'string' ? resourceObj.title : resourceObj.title?.en || '',
          location:
            typeof resourceObj.location === 'string'
              ? resourceObj.location
              : resourceObj.location?.en || '',
          avatar: resourceObj.avatar,
        }
      : doc.resource
        ? {
            id: String(doc.resource),
            name: `Staff / Resource #${String(doc.resource).slice(-6)}`,
            resourceType: 'staff',
            title: '',
            location: '',
          }
        : null,
    customer: customerObj
      ? {
          id: String(customerObj.id),
          name: customerObj.name || customerObj.email || 'Registered User',
          email: customerObj.email,
          phone: customerObj.phone,
        }
      : doc.customer
        ? {
            id: String(doc.customer),
            name: 'Registered User',
          }
        : null,
    guest: {
      name: doc.guest?.name || '',
      email: doc.guest?.email || '',
      phone: doc.guest?.phone || '',
    },
    startTime: doc.startTime ? new Date(doc.startTime).toISOString() : new Date().toISOString(),
    endTime: doc.endTime ? new Date(doc.endTime).toISOString() : new Date().toISOString(),
    status: doc.status || 'confirmed',
    paymentStatus: resolveEffectiveReservationPaymentStatus({
      paymentStatus: doc.paymentStatus,
      amountPaid: Number(doc.amountPaid) || 0,
      remainingBalance: Number(doc.remainingBalance) || 0,
    }),
    amountPaid: Number(doc.amountPaid) || 0,
    remainingBalance: Number(doc.remainingBalance) || 0,
    transactionReference: doc.transactionReference || '',
    customerNotes: doc.customerNotes || '',
    internalAdminNotes: doc.internalAdminNotes || '',
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
  }
}

/**
 * Returns complete bookings overview including all reservations, services, resources, stats,
 * and upcoming sequential agenda (today, tomorrow, after tomorrow, coming soon).
 */
export async function getAdminBookingsOverview(
  filters: AdminBookingsFilterInput = {},
): Promise<AdminBookingsOverviewResult> {
  const payload = await getResolvedPayload()

  // 1. Fetch store settings and available Services
  const [settings, servicesResult] = await Promise.all([
    payload
      .findGlobal({
        slug: 'settings' as any,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null),
    payload.find({
      collection: 'services' as any,
      limit: 300,
      pagination: false,
      sort: 'name',
      overrideAccess: true,
    }),
  ])

  const defaultCurrency = resolveActiveCurrency(settings)

  const services: AdminServiceOption[] = (servicesResult.docs || []).map((s: any) => {
    const resolved = resolveItemPrice(s, {
      targetCurrency: defaultCurrency,
      settings,
    })
    return {
      id: String(s.id),
      name: s.name || 'Unnamed Service',
      duration: Number(s.duration) || 30,
      price: resolved.available
        ? resolved.amount
        : typeof s.price === 'number'
          ? s.price
          : undefined,
      businessType: s.businessType || 'general',
      paymentRequirement: normalizeServicePaymentMode(s),
      active: s.active !== false,
      formattedPrice: resolved.available ? resolved.formatted : undefined,
    }
  })

  // 2. Fetch available Resources & Staff
  const resourcesResult = await payload.find({
    collection: 'resources' as any,
    limit: 300,
    pagination: false,
    sort: 'name',
    overrideAccess: true,
  })

  const resources: AdminResourceOption[] = (resourcesResult.docs || []).map((r: any) => ({
    id: String(r.id),
    name: r.name || 'Staff Member',
    resourceType: r.resourceType || 'staff',
    title: typeof r.title === 'string' ? r.title : r.title?.en || '',
    location: typeof r.location === 'string' ? r.location : r.location?.en || '',
    active: r.active !== false,
  }))

  // 3. Fetch all Reservations with deep population
  const reservationsResult = await payload.find({
    collection: 'reservations' as any,
    limit: 2000,
    pagination: false,
    sort: 'startTime',
    depth: 2,
    overrideAccess: true,
  })

  const rawDocs = reservationsResult.docs || []
  const allFormatted = rawDocs.map(formatReservationDoc)

  // 4. Calculate Date boundaries (UTC normalized to match reservation timestamps & slot generation)
  const now = new Date()
  const startOfToday = new Date(now)
  startOfToday.setUTCHours(0, 0, 0, 0)

  const endOfToday = new Date(now)
  endOfToday.setUTCHours(23, 59, 59, 999)

  const startOfTomorrow = new Date(startOfToday)
  startOfTomorrow.setUTCDate(startOfTomorrow.getUTCDate() + 1)

  const endOfTomorrow = new Date(endOfToday)
  endOfTomorrow.setUTCDate(endOfTomorrow.getUTCDate() + 1)

  const startOfAfterTomorrow = new Date(startOfToday)
  startOfAfterTomorrow.setUTCDate(startOfAfterTomorrow.getUTCDate() + 2)

  const endOfAfterTomorrow = new Date(endOfToday)
  endOfAfterTomorrow.setUTCDate(endOfAfterTomorrow.getUTCDate() + 2)

  const endOfNextSevenDays = new Date(endOfToday)
  endOfNextSevenDays.setUTCDate(endOfNextSevenDays.getUTCDate() + 7)

  // 5. Partition into sequential upcoming agenda groups
  const todayList: AdminBookingItem[] = []
  const tomorrowList: AdminBookingItem[] = []
  const afterTomorrowList: AdminBookingItem[] = []
  const nextSevenDaysList: AdminBookingItem[] = []

  for (const b of allFormatted) {
    const bookingTime = new Date(b.startTime)
    if (bookingTime >= startOfToday && bookingTime <= endOfToday) {
      todayList.push(b)
    } else if (bookingTime >= startOfTomorrow && bookingTime <= endOfTomorrow) {
      tomorrowList.push(b)
    } else if (bookingTime >= startOfAfterTomorrow && bookingTime <= endOfAfterTomorrow) {
      afterTomorrowList.push(b)
    } else if (bookingTime > endOfAfterTomorrow && bookingTime <= endOfNextSevenDays) {
      nextSevenDaysList.push(b)
    }
  }

  // Sort agenda lists chronologically
  const sortByStart = (a: AdminBookingItem, b: AdminBookingItem) =>
    new Date(a.startTime).getTime() - new Date(b.startTime).getTime()

  todayList.sort(sortByStart)
  tomorrowList.sort(sortByStart)
  afterTomorrowList.sort(sortByStart)
  nextSevenDaysList.sort(sortByStart)

  // 6. Compute overall statistics
  let upcomingCount = 0
  let pastCount = 0
  let confirmedCount = 0
  let pendingCount = 0
  let completedCount = 0
  let cancelledCount = 0
  let totalRevenue = 0

  for (const b of allFormatted) {
    const bTime = new Date(b.startTime)
    if (bTime >= startOfToday) {
      upcomingCount++
    } else {
      pastCount++
    }

    if (b.status === 'confirmed') confirmedCount++
    else if (b.status === 'pending') pendingCount++
    else if (b.status === 'completed') completedCount++
    else if (b.status === 'cancelled') cancelledCount++

    if (b.amountPaid && b.amountPaid > 0) {
      totalRevenue += b.amountPaid
    }
  }

  const stats: AdminBookingsStats = {
    total: allFormatted.length,
    upcoming: upcomingCount,
    today: todayList.length,
    tomorrow: tomorrowList.length,
    afterTomorrow: afterTomorrowList.length,
    past: pastCount,
    confirmed: confirmedCount,
    pending: pendingCount,
    completed: completedCount,
    cancelled: cancelledCount,
    totalRevenue,
  }

  // 7. Apply filtering for the active view / table / calendar
  let filtered = [...allFormatted]

  if (filters.serviceId && filters.serviceId !== 'all') {
    filtered = filtered.filter((b) => b.service?.id === filters.serviceId)
  }

  if (filters.resourceId && filters.resourceId !== 'all') {
    filtered = filtered.filter((b) => b.resource?.id === filters.resourceId)
  }

  if (filters.status && filters.status !== 'all') {
    filtered = filtered.filter((b) => b.status === filters.status)
  }

  if (filters.paymentStatus && filters.paymentStatus !== 'all') {
    filtered = filtered.filter((b) => b.paymentStatus === filters.paymentStatus)
  }

  if (filters.timeframe) {
    if (filters.timeframe === 'upcoming') {
      filtered = filtered.filter((b) => new Date(b.startTime) >= startOfToday)
    } else if (filters.timeframe === 'past') {
      filtered = filtered.filter((b) => new Date(b.startTime) < startOfToday)
    } else if (filters.timeframe === 'today') {
      filtered = filtered.filter(
        (b) => new Date(b.startTime) >= startOfToday && new Date(b.startTime) <= endOfToday,
      )
    } else if (filters.timeframe === 'tomorrow') {
      filtered = filtered.filter(
        (b) => new Date(b.startTime) >= startOfTomorrow && new Date(b.startTime) <= endOfTomorrow,
      )
    } else if (filters.timeframe === 'this_week') {
      filtered = filtered.filter(
        (b) => new Date(b.startTime) >= startOfToday && new Date(b.startTime) <= endOfNextSevenDays,
      )
    }
  }

  if (filters.startDate) {
    const sDate = new Date(filters.startDate)
    sDate.setHours(0, 0, 0, 0)
    filtered = filtered.filter((b) => new Date(b.startTime) >= sDate)
  }

  if (filters.endDate) {
    const eDate = new Date(filters.endDate)
    eDate.setHours(23, 59, 59, 999)
    filtered = filtered.filter((b) => new Date(b.startTime) <= eDate)
  }

  if (filters.search && filters.search.trim() !== '') {
    const q = filters.search.toLowerCase().trim()
    filtered = filtered.filter((b) => {
      const guestName = b.guest?.name?.toLowerCase() || ''
      const guestEmail = b.guest?.email?.toLowerCase() || ''
      const guestPhone = b.guest?.phone?.toLowerCase() || ''
      const customerName = b.customer?.name?.toLowerCase() || ''
      const serviceName = b.service?.name?.toLowerCase() || ''
      const resourceName = b.resource?.name?.toLowerCase() || ''
      const notes = (b.customerNotes || '').toLowerCase()
      const adminNotes = (b.internalAdminNotes || '').toLowerCase()
      const id = b.id.toLowerCase()

      return (
        guestName.includes(q) ||
        guestEmail.includes(q) ||
        guestPhone.includes(q) ||
        customerName.includes(q) ||
        serviceName.includes(q) ||
        resourceName.includes(q) ||
        notes.includes(q) ||
        adminNotes.includes(q) ||
        id.includes(q)
      )
    })
  }

  return {
    bookings: filtered,
    services,
    resources,
    stats,
    upcomingAgenda: {
      today: todayList,
      tomorrow: tomorrowList,
      afterTomorrow: afterTomorrowList,
      nextSevenDays: nextSevenDaysList,
    },
  }
}

/**
 * Updates an existing reservation document.
 */
export async function updateAdminBooking(params: {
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
}): Promise<AdminBookingItem> {
  const payload = await getResolvedPayload()

  const updateData: Record<string, any> = {}

  if (params.data.serviceId) updateData.service = params.data.serviceId
  if (params.data.resourceId !== undefined) {
    updateData.resource = params.data.resourceId || null
  }
  if (params.data.startTime) updateData.startTime = params.data.startTime
  if (params.data.endTime) updateData.endTime = params.data.endTime
  if (params.data.status) updateData.status = params.data.status
  if (params.data.paymentStatus) updateData.paymentStatus = params.data.paymentStatus
  if (params.data.amountPaid !== undefined) updateData.amountPaid = Number(params.data.amountPaid)
  if (params.data.remainingBalance !== undefined) {
    updateData.remainingBalance = Number(params.data.remainingBalance)
  }
  if (
    params.data.guestName !== undefined ||
    params.data.guestEmail !== undefined ||
    params.data.guestPhone !== undefined
  ) {
    updateData.guest = {
      name: params.data.guestName || '',
      email: params.data.guestEmail || '',
      phone: params.data.guestPhone || '',
    }
  }
  if (params.data.customerNotes !== undefined) updateData.customerNotes = params.data.customerNotes
  if (params.data.internalAdminNotes !== undefined) {
    updateData.internalAdminNotes = params.data.internalAdminNotes
  }

  // Fetch existing for comparison
  const existing = await payload.findByID({
    collection: 'reservations' as any,
    id: params.reservationId,
    depth: 1,
    overrideAccess: true,
  })

  const updatedDoc = await payload.update({
    collection: 'reservations' as any,
    id: params.reservationId,
    data: updateData,
    depth: 2,
    overrideAccess: true,
  })

  // Trigger reschedule notification if start time changed
  if (
    existing &&
    params.data.startTime &&
    existing.startTime &&
    new Date(params.data.startTime).getTime() !== new Date(existing.startTime).getTime()
  ) {
    try {
      await sendBookingRescheduledNotification({
        doc: updatedDoc as any,
        previousStartTime: existing.startTime,
        notes: params.data.customerNotes || undefined,
        req: { payload } as any,
      })
    } catch (notifErr) {
      payload.logger.error({ msg: 'Admin reschedule notification error', notifErr })
    }
  }

  return formatReservationDoc(updatedDoc)
}

/**
 * Cancels a booking reservation with optional customer notification.
 */
export async function cancelAdminBooking(params: {
  reservationId: string
  reason?: string
  notifyCustomer?: boolean
}): Promise<{ success: boolean; booking: AdminBookingItem }> {
  const payload = await getResolvedPayload()

  // Find existing reservation
  const existing = await payload.findByID({
    collection: 'reservations' as any,
    id: params.reservationId,
    depth: 2,
    overrideAccess: true,
  })

  if (!existing) {
    throw new Error(`Reservation #${params.reservationId} not found.`)
  }

  const cancellationNote = params.reason
    ? `\n[Cancellation Reason (${new Date().toLocaleString()}]: ${params.reason}`
    : ''
  const updatedAdminNotes = (existing.internalAdminNotes || '') + cancellationNote

  const updatedDoc = await payload.update({
    collection: 'reservations' as any,
    id: params.reservationId,
    data: {
      status: 'cancelled',
      ...(params.reason ? { cancellationReason: params.reason } : {}),
      internalAdminNotes: updatedAdminNotes.trim(),
    },
    depth: 2,
    context: { skipBookingNotification: true },
    overrideAccess: true,
  })

  // Trigger cancellation notification if requested
  if (params.notifyCustomer !== false) {
    try {
      await sendBookingCancellationNotification({
        doc: updatedDoc as any,
        reason: params.reason,
        req: { payload } as any,
      })
    } catch (notifErr) {
      payload.logger.error({ msg: 'Admin cancel notification error', notifErr })
    }
  }

  return {
    success: true,
    booking: formatReservationDoc(updatedDoc),
  }
}

/**
 * Creates a new booking directly from the admin panel (e.g. walk-ins, phone calls).
 */
export async function createAdminBooking(data: {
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
}): Promise<AdminBookingItem> {
  const payload = await getResolvedPayload()

  // Resolve service duration if endTime is omitted
  let resolvedEndTime = data.endTime
  if (!resolvedEndTime) {
    try {
      const svc = await payload.findByID({
        collection: 'services' as any,
        id: data.serviceId,
        overrideAccess: true,
      })
      const durationMinutes = Number(svc?.duration) || 30
      const start = new Date(data.startTime)
      resolvedEndTime = new Date(start.getTime() + durationMinutes * 60 * 1000).toISOString()
    } catch {
      const start = new Date(data.startTime)
      resolvedEndTime = new Date(start.getTime() + 30 * 60 * 1000).toISOString()
    }
  }

  const createdDoc = await payload.create({
    collection: 'reservations' as any,
    data: {
      service: data.serviceId,
      ...(data.resourceId ? { resource: data.resourceId } : {}),
      startTime: data.startTime,
      endTime: resolvedEndTime,
      status: data.status || 'confirmed',
      paymentStatus: data.paymentStatus || 'unpaid',
      amountPaid: Number(data.amountPaid) || 0,
      remainingBalance: Number(data.remainingBalance) || 0,
      guest: {
        name: data.guestName || 'Walk-in Client',
        email: data.guestEmail || '',
        phone: data.guestPhone || '',
      },
      customerNotes: data.customerNotes || '',
      internalAdminNotes: data.internalAdminNotes || '',
    },
    depth: 2,
    context: { skipBookingNotification: true },
    overrideAccess: true,
  })

  // Trigger confirmation notification if requested
  if (data.notifyCustomer && (data.guestEmail || data.guestPhone)) {
    try {
      await sendBookingConfirmationNotification({
        doc: createdDoc as any,
        req: { payload } as any,
      })
    } catch (notifErr) {
      payload.logger.error({ msg: 'Admin create booking notification error', notifErr })
    }
  }

  return formatReservationDoc(createdDoc)
}

/**
 * Deletes a reservation document.
 */
export async function deleteAdminBooking(reservationId: string): Promise<boolean> {
  const payload = await getResolvedPayload()
  await payload.delete({
    collection: 'reservations' as any,
    id: reservationId,
    overrideAccess: true,
  })
  return true
}

// ─────────────────────────────────────────────────────────────────────────────
// Smart Availability & Slot Conflict Engine
// ─────────────────────────────────────────────────────────────────────────────

export interface ResourceTimeSlot {
  time: string // '09:00'
  startTimeIso: string
  endTimeIso: string
  formattedTime: string // '09:00 AM'
  status: 'available' | 'booked' | 'current' | 'past'
  conflictBooking?: {
    id: string
    clientName: string
    serviceName: string
    startTime: string
    endTime: string
    status: string
  }
}

export interface ResourceDayAvailability {
  date: string // 'YYYY-MM-DD'
  formattedDate: string // 'Saturday, Aug 22, 2026'
  dayOfWeek: string // 'Saturday'
  resourceId: string
  resourceName: string
  serviceDuration: number
  totalSlots: number
  availableSlotsCount: number
  bookedSlotsCount: number
  slots: ResourceTimeSlot[]
  nextAvailableSlot?: {
    date: string
    time: string
    startTimeIso: string
    endTimeIso: string
    formattedDate: string
    formattedTime: string
  } | null
}

function matchesScheduleDate(slotDateVal: any, targetYmd: string): boolean {
  if (!slotDateVal) return false
  if (typeof slotDateVal === 'string' && slotDateVal.startsWith(targetYmd)) return true
  try {
    const d = new Date(slotDateVal)
    if (isNaN(d.getTime())) return false
    const isoYmd = d.toISOString().split('T')[0]
    const localYmd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return isoYmd === targetYmd || localYmd === targetYmd
  } catch {
    return false
  }
}

function parseHourMinute(val: any, fallback: [number, number]): [number, number] {
  if (!val) return fallback
  const str = String(val).trim()
  const parts = str.split(':')
  const h = parseInt(parts[0], 10)
  const m = parts.length > 1 ? parseInt(parts[1], 10) : 0
  return [isNaN(h) ? fallback[0] : h, isNaN(m) ? fallback[1] : m]
}

const DAY_KEYS: Array<'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'> = [
  'sun',
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
]

/**
 * Calculates day availability and time slots for a given resource and target date.
 */
export async function getResourceDayAvailability(params: {
  resourceId?: string | null
  date: string // 'YYYY-MM-DD'
  serviceDuration?: number
  serviceId?: string | null
  bufferTimeBefore?: number
  bufferTimeAfter?: number
  excludeReservationId?: string
}): Promise<ResourceDayAvailability> {
  const payload = await getResolvedPayload()
  const durationMinutes = Number(params.serviceDuration) > 0 ? Number(params.serviceDuration) : 30

  // 1. Parse target date using UTC to align precisely with payload-reserve storage
  const [y, m, d] = params.date.split('-').map(Number)
  const targetDayStart = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0))
  const targetDayEnd = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999))
  const dayKey = DAY_KEYS[targetDayStart.getUTCDay()]

  let resourceName = 'Any Available Staff'
  let openHour = 9
  let openMinute = 0
  let closeHour = 18
  let closeMinute = 0
  let isWorkingDay = true

  // 1.1 Resolve service buffer times
  let bufferBeforeMinutes = Number(params.bufferTimeBefore) || 0
  let bufferAfterMinutes = Number(params.bufferTimeAfter) || 0

  if (params.serviceId && (params.bufferTimeBefore == null || params.bufferTimeAfter == null)) {
    try {
      const svcDoc: any = await payload.findByID({
        collection: 'services' as any,
        id: String(params.serviceId),
        depth: 0,
        overrideAccess: true,
      })
      if (svcDoc) {
        if (params.bufferTimeBefore == null && svcDoc.bufferTimeBefore != null) {
          bufferBeforeMinutes = Number(svcDoc.bufferTimeBefore) || 0
        }
        if (params.bufferTimeAfter == null && svcDoc.bufferTimeAfter != null) {
          bufferAfterMinutes = Number(svcDoc.bufferTimeAfter) || 0
        }
      }
    } catch {}
  }

  // 2. Fetch Resource & Schedule details if a resource is specified
  if (params.resourceId) {
    try {
      const resourceDoc: any = await payload.findByID({
        collection: 'resources' as any,
        id: params.resourceId,
        overrideAccess: true,
      })
      if (resourceDoc) {
        resourceName = resourceDoc.name || 'Staff Member'
      }

      // Check schedules (recurring or manual shift dates)
      const schedulesResult = await payload.find({
        collection: 'schedules' as any,
        where: {
          and: [{ resource: { equals: params.resourceId } }, { active: { equals: true } }],
        },
        limit: 100,
        overrideAccess: true,
      })

      if (schedulesResult.docs.length > 0) {
        const schedules: any[] = schedulesResult.docs
        const isExcepted = schedules.some((schedule) =>
          (Array.isArray(schedule.exceptions) ? schedule.exceptions : []).some((exc: any) => {
            const excStart = exc?.date ? String(exc.date).slice(0, 10) : ''
            const excEnd = exc?.endDate ? String(exc.endDate).slice(0, 10) : excStart
            return Boolean(excStart) && params.date >= excStart && params.date <= excEnd
          }),
        )

        if (isExcepted) {
          isWorkingDay = false
        } else {
          const schedule: any = schedules[0]
          if (schedule.scheduleType === 'manual') {
            const manualSlots = Array.isArray(schedule.manualSlots) ? schedule.manualSlots : []
            const matchingSlot = manualSlots.find((s: any) =>
              matchesScheduleDate(s.date, params.date),
            )
            if (matchingSlot) {
              const [oH, oM] = parseHourMinute(matchingSlot.startTime, [9, 0])
              const [cH, cM] = parseHourMinute(matchingSlot.endTime, [12, 0])
              openHour = oH
              openMinute = oM
              closeHour = cH
              closeMinute = cM
              isWorkingDay = true
            } else {
              // Closed on this calendar day in manual schedule
              isWorkingDay = false
            }
          } else {
            const daySlot = (schedule.recurringSlots || []).find((s: any) => s.day === dayKey)
            if (daySlot) {
              const [oH, oM] = parseHourMinute(daySlot.startTime, [9, 0])
              const [cH, cM] = parseHourMinute(daySlot.endTime, [17, 0])
              openHour = oH
              openMinute = oM
              closeHour = cH
              closeMinute = cM
              isWorkingDay = true
            } else {
              // Closed on this day in custom recurring schedule
              isWorkingDay = false
            }
          }
        }
      }
    } catch {
      // Fallback to default hours
    }
  }

  // 3. Fetch all active reservations for this resource on this day (including neighbor buffers)
  const marginMs = 120 * 60 * 1000
  const whereQuery: Record<string, any> = {
    startTime: {
      less_than_equal: new Date(targetDayEnd.getTime() + marginMs).toISOString(),
    },
    endTime: {
      greater_than_equal: new Date(targetDayStart.getTime() - marginMs).toISOString(),
    },
    status: {
      not_equals: 'cancelled',
    },
  }

  if (params.resourceId) {
    whereQuery.resource = { equals: params.resourceId }
  }

  const dayReservationsResult = await payload.find({
    collection: 'reservations' as any,
    where: whereQuery,
    limit: 500,
    depth: 2,
    overrideAccess: true,
  })

  const existingBookings = dayReservationsResult.docs || []
  const nowTime = Date.now()

  // 4. Generate Slots in UTC
  const slots: ResourceTimeSlot[] = []
  if (isWorkingDay) {
    const slotStepMinutes = durationMinutes + bufferBeforeMinutes + bufferAfterMinutes
    let currentSlotStart = new Date(
      Date.UTC(y, m - 1, d, openHour, openMinute, 0, 0) + bufferBeforeMinutes * 60000,
    )
    const dayCloseTime = new Date(Date.UTC(y, m - 1, d, closeHour, closeMinute, 0, 0))

    while (
      currentSlotStart.getTime() + durationMinutes * 60 * 1000 + bufferAfterMinutes * 60000 <=
      dayCloseTime.getTime()
    ) {
      const slotEnd = new Date(currentSlotStart.getTime() + durationMinutes * 60 * 1000)
      const slotStartMs = currentSlotStart.getTime()
      const slotEndMs = slotEnd.getTime()

      // Find conflicting booking (considering buffer intervals per payload-reserve)
      let status: 'available' | 'booked' | 'current' | 'past' = 'available'
      let conflictBooking: ResourceTimeSlot['conflictBooking'] = undefined

      if (slotStartMs < nowTime) {
        status = 'past'
      }

      for (const b of existingBookings) {
        const bStartMs = new Date(b.startTime).getTime()
        const bEndMs = b.endTime
          ? new Date(b.endTime).getTime()
          : bStartMs + durationMinutes * 60 * 1000

        const bBufferBeforeMs =
          ((typeof b.service === 'object' && b.service !== null
            ? (b.service as any).bufferTimeBefore
            : (b as any).bufferTimeBefore) || 0) * 60000
        const bBufferAfterMs =
          ((typeof b.service === 'object' && b.service !== null
            ? (b.service as any).bufferTimeAfter
            : (b as any).bufferTimeAfter) || 0) * 60000

        const bEffectiveStart = bStartMs - bBufferBeforeMs
        const bEffectiveEnd = bEndMs + bBufferAfterMs

        const candidateEffectiveStart = slotStartMs - bufferBeforeMinutes * 60000
        const candidateEffectiveEnd = slotEndMs + bufferAfterMinutes * 60000

        const isOverlap =
          candidateEffectiveStart < bEffectiveEnd && candidateEffectiveEnd > bEffectiveStart

        if (isOverlap) {
          if (params.excludeReservationId && String(b.id) === String(params.excludeReservationId)) {
            status = 'current'
          } else {
            status = 'booked'
            const clientName =
              b.guest?.name ||
              (typeof b.customer === 'object' && b.customer !== null
                ? (b.customer as any).name
                : 'Booked Client')
            const serviceName =
              typeof b.service === 'object' && b.service !== null
                ? (b.service as any).name
                : 'Service'

            conflictBooking = {
              id: String(b.id),
              clientName,
              serviceName,
              startTime: b.startTime,
              endTime: b.endTime || new Date(bStartMs + 30 * 60000).toISOString(),
              status: b.status || 'confirmed',
            }
            break
          }
        }
      }

      const h = String(currentSlotStart.getUTCHours()).padStart(2, '0')
      const min = String(currentSlotStart.getUTCMinutes()).padStart(2, '0')
      const timeStr = `${h}:${min}`

      const hourNum = currentSlotStart.getUTCHours()
      const ampm = hourNum >= 12 ? 'PM' : 'AM'
      const formattedHour = hourNum % 12 || 12
      const formattedTime = `${String(formattedHour).padStart(2, '0')}:${min} ${ampm}`

      slots.push({
        time: timeStr,
        startTimeIso: currentSlotStart.toISOString(),
        endTimeIso: slotEnd.toISOString(),
        formattedTime,
        status,
        conflictBooking,
      })

      // Advance by step
      currentSlotStart = new Date(currentSlotStart.getTime() + slotStepMinutes * 60 * 1000)
    }
  }

  const totalSlots = slots.length
  const availableSlotsCount = slots.filter((s) => s.status === 'available').length
  const bookedSlotsCount = slots.filter((s) => s.status === 'booked').length

  // Find next available slot starting from this date
  const nextAvailableSlot = await findNextAvailableSlotForResource({
    resourceId: params.resourceId,
    serviceDuration: durationMinutes,
    bufferTimeBefore: bufferBeforeMinutes,
    bufferTimeAfter: bufferAfterMinutes,
    startFromDate: params.date,
    excludeReservationId: params.excludeReservationId,
  })

  return {
    date: params.date,
    formattedDate: targetDayStart.toLocaleDateString('en-US', {
      timeZone: 'UTC',
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    dayOfWeek: targetDayStart.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long' }),
    resourceId: params.resourceId || '',
    resourceName,
    serviceDuration: durationMinutes,
    totalSlots,
    availableSlotsCount,
    bookedSlotsCount,
    slots,
    nextAvailableSlot,
  }
}

/**
 * Searches up to 14 days ahead to find the next available opening for a resource.
 */
export async function findNextAvailableSlotForResource(params: {
  resourceId?: string | null
  serviceDuration?: number
  bufferTimeBefore?: number
  bufferTimeAfter?: number
  startFromDate?: string
  excludeReservationId?: string
}): Promise<ResourceDayAvailability['nextAvailableSlot']> {
  const payload = await getResolvedPayload()
  const durationMinutes = Number(params.serviceDuration) > 0 ? Number(params.serviceDuration) : 30
  const now = new Date()

  let baseDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
  )
  if (params.startFromDate) {
    const [y, m, d] = params.startFromDate.split('-').map(Number)
    const proposed = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0))
    if (proposed.getTime() >= baseDate.getTime()) {
      baseDate = proposed
    }
  }

  // Scan next 14 days
  for (let offset = 0; offset < 14; offset++) {
    const scanDate = new Date(baseDate.getTime() + offset * 86400000)

    const dateStr = `${scanDate.getUTCFullYear()}-${String(scanDate.getUTCMonth() + 1).padStart(2, '0')}-${String(scanDate.getUTCDate()).padStart(2, '0')}`
    const dayKey = DAY_KEYS[scanDate.getUTCDay()]

    let openHour = 9
    let openMinute = 0
    let closeHour = 18
    let closeMinute = 0
    let isWorking = true

    if (params.resourceId) {
      try {
        const sched = await payload.find({
          collection: 'schedules' as any,
          where: { resource: { equals: params.resourceId }, active: { equals: true } },
          limit: 1,
          overrideAccess: true,
        })
        if (sched.docs.length > 0) {
          const s = sched.docs[0] as any
          if (s.scheduleType === 'manual') {
            const manualSlots = Array.isArray(s.manualSlots) ? s.manualSlots : []
            const matchingSlot = manualSlots.find((sl: any) =>
              matchesScheduleDate(sl.date, dateStr),
            )
            if (matchingSlot) {
              const [oH, oM] = parseHourMinute(matchingSlot.startTime, [9, 0])
              const [cH, cM] = parseHourMinute(matchingSlot.endTime, [12, 0])
              openHour = oH
              openMinute = oM
              closeHour = cH
              closeMinute = cM
              isWorking = true
            } else {
              isWorking = false
            }
          } else {
            const daySlot = (s.recurringSlots || []).find((sl: any) => sl.day === dayKey)
            if (daySlot) {
              const [oH, oM] = parseHourMinute(daySlot.startTime, [9, 0])
              const [cH, cM] = parseHourMinute(daySlot.endTime, [17, 0])
              openHour = oH
              openMinute = oM
              closeHour = cH
              closeMinute = cM
              isWorking = true
            } else {
              isWorking = false
            }
          }
        }
      } catch {
        // use default
      }
    }

    if (!isWorking) continue

    // Fetch existing reservations for this scan day
    const dayStart = new Date(
      Date.UTC(
        scanDate.getUTCFullYear(),
        scanDate.getUTCMonth(),
        scanDate.getUTCDate(),
        0,
        0,
        0,
        0,
      ),
    )
    const dayEnd = new Date(
      Date.UTC(
        scanDate.getUTCFullYear(),
        scanDate.getUTCMonth(),
        scanDate.getUTCDate(),
        23,
        59,
        59,
        999,
      ),
    )
    const marginMs = 120 * 60 * 1000

    const whereQuery: Record<string, any> = {
      startTime: {
        less_than_equal: new Date(dayEnd.getTime() + marginMs).toISOString(),
      },
      endTime: {
        greater_than_equal: new Date(dayStart.getTime() - marginMs).toISOString(),
      },
      status: { not_equals: 'cancelled' },
    }
    if (params.resourceId) {
      whereQuery.resource = { equals: params.resourceId }
    }

    const dayDocs = await payload.find({
      collection: 'reservations' as any,
      where: whereQuery,
      limit: 300,
      overrideAccess: true,
    })

    const bookings = dayDocs.docs || []
    const bBeforeMinutes = Number(params.bufferTimeBefore) || 0
    const bAfterMinutes = Number(params.bufferTimeAfter) || 0
    const slotStepMinutes = durationMinutes + bBeforeMinutes + bAfterMinutes
    let curSlot = new Date(
      Date.UTC(
        scanDate.getUTCFullYear(),
        scanDate.getUTCMonth(),
        scanDate.getUTCDate(),
        openHour,
        openMinute,
        0,
        0,
      ) +
        bBeforeMinutes * 60000,
    )
    const dayClose = new Date(
      Date.UTC(
        scanDate.getUTCFullYear(),
        scanDate.getUTCMonth(),
        scanDate.getUTCDate(),
        closeHour,
        closeMinute,
        0,
        0,
      ),
    )

    while (
      curSlot.getTime() + durationMinutes * 60 * 1000 + bAfterMinutes * 60000 <=
      dayClose.getTime()
    ) {
      const slotEnd = new Date(curSlot.getTime() + durationMinutes * 60 * 1000)
      const slotStartMs = curSlot.getTime()
      const slotEndMs = slotEnd.getTime()

      if (slotStartMs > now.getTime()) {
        let isBlocked = false
        for (const b of bookings) {
          if (params.excludeReservationId && String(b.id) === String(params.excludeReservationId)) {
            continue
          }
          const bStartMs = new Date(b.startTime).getTime()
          const bEndMs = b.endTime
            ? new Date(b.endTime).getTime()
            : bStartMs + durationMinutes * 60 * 1000

          const bBufferBeforeMs =
            ((typeof b.service === 'object' && b.service !== null
              ? (b.service as any).bufferTimeBefore
              : (b as any).bufferTimeBefore) || 0) * 60000
          const bBufferAfterMs =
            ((typeof b.service === 'object' && b.service !== null
              ? (b.service as any).bufferTimeAfter
              : (b as any).bufferTimeAfter) || 0) * 60000

          const bEffectiveStart = bStartMs - bBufferBeforeMs
          const bEffectiveEnd = bEndMs + bBufferAfterMs

          const candidateEffectiveStart = slotStartMs - bBeforeMinutes * 60000
          const candidateEffectiveEnd = slotEndMs + bAfterMinutes * 60000

          if (candidateEffectiveStart < bEffectiveEnd && candidateEffectiveEnd > bEffectiveStart) {
            isBlocked = true
            break
          }
        }

        if (!isBlocked) {
          const isToday = scanDate.toDateString() === now.toDateString()
          const isTomorrow =
            new Date(now.getTime() + 86400000).toDateString() === scanDate.toDateString()
          const relativeDay = isToday
            ? 'Today'
            : isTomorrow
              ? 'Tomorrow'
              : scanDate.toLocaleDateString('en-US', {
                  timeZone: 'UTC',
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })

          const h = String(curSlot.getUTCHours()).padStart(2, '0')
          const min = String(curSlot.getUTCMinutes()).padStart(2, '0')
          const hourNum = curSlot.getUTCHours()
          const ampm = hourNum >= 12 ? 'PM' : 'AM'
          const formattedHour = hourNum % 12 || 12
          const formattedTime = `${String(formattedHour).padStart(2, '0')}:${min} ${ampm}`

          return {
            date: dateStr,
            time: `${h}:${min}`,
            startTimeIso: curSlot.toISOString(),
            endTimeIso: slotEnd.toISOString(),
            formattedDate: relativeDay,
            formattedTime,
          }
        }
      }

      curSlot = new Date(curSlot.getTime() + slotStepMinutes * 60 * 1000)
    }
  }

  return null
}

/**
 * Checks for direct overlaps/conflicts when saving or updating a reservation.
 * Fully compatible with payload-reserve 4.4.2 validateConflicts hook (buffer-aware).
 */
export async function checkBookingConflict(params: {
  resourceId?: string | null
  startTime: string
  endTime: string
  serviceId?: string | null
  bufferTimeBefore?: number
  bufferTimeAfter?: number
  excludeReservationId?: string
}): Promise<{
  hasConflict: boolean
  conflictBooking?: {
    id: string
    clientName: string
    serviceName: string
    startTime: string
    endTime: string
  }
}> {
  if (!params.resourceId || !params.startTime || !params.endTime) {
    return { hasConflict: false }
  }

  const payload = await getResolvedPayload()
  const startMs = new Date(params.startTime).getTime()
  const endMs = new Date(params.endTime).getTime()

  let bufferBeforeMinutes = Number(params.bufferTimeBefore) || 0
  let bufferAfterMinutes = Number(params.bufferTimeAfter) || 0

  if (params.serviceId && (params.bufferTimeBefore == null || params.bufferTimeAfter == null)) {
    try {
      const svcDoc: any = await payload.findByID({
        collection: 'services' as any,
        id: String(params.serviceId),
        depth: 0,
        overrideAccess: true,
      })
      if (svcDoc) {
        if (params.bufferTimeBefore == null && svcDoc.bufferTimeBefore != null) {
          bufferBeforeMinutes = Number(svcDoc.bufferTimeBefore) || 0
        }
        if (params.bufferTimeAfter == null && svcDoc.bufferTimeAfter != null) {
          bufferAfterMinutes = Number(svcDoc.bufferTimeAfter) || 0
        }
      }
    } catch {}
  }

  // Match payload-reserve's validateConflicts hook:
  // Both candidate and existing booking windows are expanded with their respective service buffers
  // to ensure zero overlap between preparation, appointment duration, and cleanup periods.
  const marginMs = 120 * 60 * 1000
  const existing = await payload.find({
    collection: 'reservations' as any,
    where: {
      resource: { equals: params.resourceId },
      status: { not_equals: 'cancelled' },
      startTime: { less_than: new Date(endMs + marginMs).toISOString() },
      endTime: { greater_than: new Date(startMs - marginMs).toISOString() },
    },
    depth: 2,
    limit: 50,
    overrideAccess: true,
  })

  for (const b of existing.docs || []) {
    if (params.excludeReservationId && String(b.id) === String(params.excludeReservationId)) {
      continue
    }

    const bStartMs = new Date(b.startTime).getTime()
    const bEndMs = new Date(b.endTime || bStartMs + 30 * 60000).getTime()

    const bBufferBeforeMs =
      ((typeof b.service === 'object' && b.service !== null
        ? (b.service as any).bufferTimeBefore
        : (b as any).bufferTimeBefore) || 0) * 60000
    const bBufferAfterMs =
      ((typeof b.service === 'object' && b.service !== null
        ? (b.service as any).bufferTimeAfter
        : (b as any).bufferTimeAfter) || 0) * 60000

    const bEffectiveStart = bStartMs - bBufferBeforeMs
    const bEffectiveEnd = bEndMs + bBufferAfterMs

    const candidateEffectiveStart = startMs - bufferBeforeMinutes * 60000
    const candidateEffectiveEnd = endMs + bufferAfterMinutes * 60000

    // Candidate effective window (with service buffer) vs existing effective window
    if (candidateEffectiveStart < bEffectiveEnd && candidateEffectiveEnd > bEffectiveStart) {
      const clientName =
        b.guest?.name ||
        (typeof b.customer === 'object' && b.customer !== null
          ? (b.customer as any).name
          : 'Another Client')
      const serviceName =
        typeof b.service === 'object' && b.service !== null
          ? (b.service as any).name
          : 'Another Service'

      return {
        hasConflict: true,
        conflictBooking: {
          id: String(b.id),
          clientName,
          serviceName,
          startTime: b.startTime,
          endTime: b.endTime || new Date(bStartMs + 30 * 60000).toISOString(),
        },
      }
    }
  }

  return { hasConflict: false }
}
