'use client'

import React, { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { AsaasButton, AsaasInput } from '@/ui'
import { MediaRenderer } from '@/ui'
import {
  Dialog,
  DialogContent as DialogContentIcon,
  DialogHeader as DialogHeaderIcon,
  DialogTitle as DialogTitleIcon,
  DialogDescription as DialogDescriptionIcon,
} from '@/ui'
import {
  ShoppingBag as ShoppingBagIcon,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock as ClockIcon,
  MapPin,
  CreditCard,
  User as UserIcon,
  Package as PackageIcon,
  CircleCheck,
  CircleAlert,
  CircleX,
  Printer,
  Search as SearchIcon,
  Calendar,
  CalendarDays,
  Pencil,
  Check as CheckIcon,
  Loader as LoaderIcon,
  RotateCcw,
  Undo2,
  Plus as PlusIcon,
} from 'lucide-react'
import { cn, formatAmount, toSmallestUnit } from '@/core'
import {
  userCancelBookingAction,
  userRescheduleBookingAction,
} from '@/reservations/actions/userBooking.action'
import {
  getBookingPaymentStatusLabel,
  resolveEffectiveReservationPaymentStatus,
} from '@/reservations/utils/servicePayment'
import { submitOrderRefundAction } from '@/ecommerce/actions/orderRefund.action'
import { claimGuestOrderAction } from '@/ecommerce/actions/claimGuestOrder.action'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface OrderProductItem {
  id: string
  title: string
  price: number
  quantity: number
  thumbnail?: any
  slug?: string | null
}

export interface OrderRefundRequest {
  id: string
  reference?: string | null
  amount: number
  currency: string
  status: 'pending' | 'succeeded' | 'failed' | 'canceled'
  type: 'full' | 'partial'
  reason?: string | null
  notes?: string | null
  createdAt?: string | null
}

export interface EcommerceOrder {
  id: string
  transactionId?: string | null
  reference?: string | null
  orderType?: string | null
  amount: number
  currency: string
  status: 'completed' | 'pending' | 'failed' | 'cancelled'
  paymentGateway?: string | null
  paymentMethod?: string | null
  type?: string | null
  metadata?: any
  items?: OrderProductItem[]
  refundRequests?: OrderRefundRequest[]
  createdAt: string
}

export interface BookingOrder {
  id: string
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed'
  paymentStatus?: 'free' | 'unpaid' | 'deposit_paid' | 'fully_paid' | 'refunded' | null
  amountPaid?: number | null
  remainingBalance?: number | null
  currency?: string | null
  startTime: string
  endTime?: string | null
  service?: {
    id: string | number
    name?: string | null
    slug?: string | null
    thumbnail?: any
    duration?: number | null
    price?: number | null
    priceAmount?: number | null
    currency?: string | null
    businessType?: string | null
  } | null
  resource?: {
    id: string | number
    name?: string | null
    avatar?: any
    title?: string | null
    location?: string | null
  } | null
  guest?: {
    name?: string | null
    email?: string | null
    phone?: string | null
  } | null
  customerNotes?: string | null
  createdAt?: string | null
}

interface OrdersHistoryProps {
  ecommerceOrders: EcommerceOrder[]
  bookingOrders: BookingOrder[]
  enableBookings: boolean
  enableEcommerce: boolean
}

type TabType = 'bookings' | 'ecommerce'

// Default available time slots for customer rescheduling
const SUGGESTED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
]

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const OrdersHistoryClient: React.FC<OrdersHistoryProps> = ({
  ecommerceOrders: initialEcommerceOrders,
  bookingOrders: initialBookingOrders,
  enableBookings,
  enableEcommerce,
}) => {
  const { t, dir, locale, currency: activeCurrency } = useLocale()
  const appSettings = useOptionalAppSettings()
  const bookingPagePath = `/${(appSettings?.bookingSlug || 'booking').trim().replace(/^\/+/, '')}`
  const router = useRouter()
  const searchParams = useSearchParams()
  const isRtl = dir === 'rtl'

  // Local state for interactive mutations
  const [ecommerceOrders, setEcommerceOrders] = useState<EcommerceOrder[]>(initialEcommerceOrders)
  const [bookingOrders, setBookingOrders] = useState<BookingOrder[]>(initialBookingOrders)

  // Default active tab based on what's available
  const [activeTab, setActiveTab] = useState<TabType>(
    enableBookings && (!enableEcommerce || bookingOrders.length > 0) ? 'bookings' : 'ecommerce',
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  // Selected items for Modal Dialogs
  const [selectedEcommerceOrder, setSelectedEcommerceOrder] = useState<EcommerceOrder | null>(null)
  const [selectedBookingOrder, setSelectedBookingOrder] = useState<BookingOrder | null>(null)

  // Deep linking: synchronize active tab and automatically open modal if targeted in URL query
  useEffect(() => {
    const tabParam = searchParams.get('tab')
    const bookingIdParam = searchParams.get('bookingId')
    const orderIdParam = searchParams.get('orderId')
    const refParam = searchParams.get('ref')
    const refundIdParam = searchParams.get('refundId')

    if (tabParam === 'bookings' || bookingIdParam) {
      if (enableBookings) {
        setActiveTab('bookings')
      }
      if (bookingIdParam) {
        const found = bookingOrders.find((b) => String(b.id) === String(bookingIdParam))
        if (found) {
          setSelectedBookingOrder(found)
        }
      }
    } else if (
      tabParam === 'ecommerce' ||
      tabParam === 'orders' ||
      orderIdParam ||
      refParam ||
      refundIdParam
    ) {
      if (enableEcommerce) {
        setActiveTab('ecommerce')
      }
      if (orderIdParam || refParam) {
        const found = ecommerceOrders.find(
          (o) =>
            (orderIdParam && String(o.id) === String(orderIdParam)) ||
            (refParam && String(o.reference) === String(refParam)),
        )
        if (found) {
          setSelectedEcommerceOrder(found)
        }
      } else if (refundIdParam) {
        const found = ecommerceOrders.find((o) =>
          o.refundRequests?.some(
            (r) =>
              String(r.id) === String(refundIdParam) ||
              String(r.reference) === String(refundIdParam),
          ),
        )
        if (found) {
          setSelectedEcommerceOrder(found)
        }
      }
    }
  }, [searchParams, bookingOrders, ecommerceOrders, enableBookings, enableEcommerce])

  // User Booking Management Modals
  const [rescheduleBooking, setRescheduleBooking] = useState<BookingOrder | null>(null)
  const [cancelBooking, setCancelBooking] = useState<BookingOrder | null>(null)
  const [newDate, setNewDate] = useState('')
  const [newTime, setNewTime] = useState('10:00')
  const [rescheduleNotes, setRescheduleNotes] = useState('')
  const [cancelReason, setCancelReason] = useState('')

  // User Order / Product Return & Refund Modal
  const [manageOrder, setManageOrder] = useState<EcommerceOrder | null>(null)
  const [refundType, setRefundType] = useState<'partial' | 'full'>('partial')
  const [selectedReturnItems, setSelectedReturnItems] = useState<Record<string, boolean>>({})
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({})
  const [returnReason, setReturnReason] = useState('damaged_defective')
  const [refundCustomerNotes, setRefundCustomerNotes] = useState('')

  // Claim Previous Guest Orders State
  const [claimOrderNumber, setClaimOrderNumber] = useState('')
  const [isClaimingOrder, setIsClaimingOrder] = useState(false)

  // Common Action State
  const [isSubmittingAction, setIsSubmittingAction] = useState(false)
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const [currentTime] = useState(() => Date.now())

  // Minimum selectable date (UTC to match reservation slots)
  const todayMinDate = useMemo(() => {
    return new Date().toISOString().split('T')[0]
  }, [])

  // Filtered eCommerce orders
  const filteredEcommerceOrders = useMemo(() => {
    return ecommerceOrders.filter((order) => {
      const itemsText = (order.items || []).map((i) => i.title).join(' ')
      const matchesSearch =
        !searchQuery ||
        order.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (order.reference && order.reference.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (order.metadata?.label &&
          order.metadata.label.toLowerCase().includes(searchQuery.toLowerCase())) ||
        itemsText.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesStatus =
        statusFilter === 'all' || order.status.toLowerCase() === statusFilter.toLowerCase()

      return matchesSearch && matchesStatus
    })
  }, [ecommerceOrders, searchQuery, statusFilter])

  // Filtered Booking orders
  const filteredBookingOrders = useMemo(() => {
    return bookingOrders.filter((booking) => {
      const serviceName = booking.service?.name || ''
      const resourceName = booking.resource?.name || ''
      const matchesSearch =
        !searchQuery ||
        booking.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        serviceName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        resourceName.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesStatus =
        statusFilter === 'all' || booking.status.toLowerCase() === statusFilter.toLowerCase()

      return matchesSearch && matchesStatus
    })
  }, [bookingOrders, searchQuery, statusFilter])

  function formatDate(iso?: string | null, inUtc = false) {
    if (!iso) return '—'
    try {
      return new Date(iso).toLocaleDateString(locale, {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        ...(inUtc ? { timeZone: 'UTC' } : {}),
      })
    } catch {
      return iso
    }
  }

  function formatTime(iso?: string | null, inUtc = false) {
    if (!iso) return '—'
    try {
      return new Date(iso).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        ...(inUtc ? { timeZone: 'UTC' } : {}),
      })
    } catch {
      return iso
    }
  }

  function isFutureBooking(isoString?: string | null): boolean {
    if (!isoString) return false
    try {
      return new Date(isoString).getTime() > currentTime
    } catch {
      return false
    }
  }

  // ── Open Manage Order & Return Dialog ──────────────────────────────────────
  const handleOpenManageOrder = (order: EcommerceOrder) => {
    setManageOrder(order)
    setRefundType('partial')
    setReturnReason('damaged_defective')
    setRefundCustomerNotes('')

    // Initialize all items as checked with initial quantity
    const initialSelected: Record<string, boolean> = {}
    const initialQty: Record<string, number> = {}

    ;(order.items || []).forEach((item) => {
      initialSelected[item.id] = true
      initialQty[item.id] = item.quantity || 1
    })

    setSelectedReturnItems(initialSelected)
    setReturnQuantities(initialQty)
  }

  // Calculate calculated return refund amount
  const calculatedRefundAmount = useMemo(() => {
    if (!manageOrder) return 0
    if (refundType === 'full') {
      return manageOrder.amount
    }

    const items = manageOrder.items || []
    let total = 0
    items.forEach((item) => {
      if (selectedReturnItems[item.id]) {
        const qty = returnQuantities[item.id] || 1
        total += item.price * qty
      }
    })

    return Math.min(total, manageOrder.amount)
  }, [manageOrder, refundType, selectedReturnItems, returnQuantities])

  // Submit Return & Refund Request
  const handleSubmitReturnRefund = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!manageOrder) return

    const items = manageOrder.items || []
    const returnedItemsPayload = items
      .filter((item) => refundType === 'full' || selectedReturnItems[item.id])
      .map((item) => ({
        id: item.id,
        title: item.title,
        price: item.price,
        quantity: item.quantity,
        returnQuantity: refundType === 'full' ? item.quantity : returnQuantities[item.id] || 1,
        reason: returnReason,
      }))

    if (refundType === 'partial' && returnedItemsPayload.length === 0) {
      setActionFeedback({
        type: 'error',
        text:
          t('orders.selectAtLeastOneItem') ??
          (locale === 'ar'
            ? 'يرجى اختيار منتج واحد على الأقل للإرجاع.'
            : 'Please select at least one product item to return.'),
      })
      return
    }

    setIsSubmittingAction(true)

    const res = await submitOrderRefundAction({
      transactionId: manageOrder.transactionId || manageOrder.id,
      refundType,
      returnItems: returnedItemsPayload,
      requestedAmount: calculatedRefundAmount || manageOrder.amount,
      reason: returnReason,
      customerNotes: refundCustomerNotes,
    })

    setIsSubmittingAction(false)

    if (res.success && res.refund) {
      const newRefundReq: OrderRefundRequest = {
        id: res.refund.id,
        reference: res.refund.reference || null,
        amount: res.refund.amount,
        currency: res.refund.currency,
        status: res.refund.status,
        type: res.refund.type,
        reason: res.refund.reason || null,
        notes: res.refund.notes || null,
        createdAt: res.refund.createdAt || new Date().toISOString(),
      }

      const updatedOrders = ecommerceOrders.map((o) => {
        if (o.id === manageOrder.id) {
          const prevList = o.refundRequests || []
          return {
            ...o,
            refundRequests: [newRefundReq, ...prevList],
          }
        }
        return o
      })

      setEcommerceOrders(updatedOrders)

      if (selectedEcommerceOrder?.id === manageOrder.id) {
        setSelectedEcommerceOrder((prev) =>
          prev
            ? {
                ...prev,
                refundRequests: [newRefundReq, ...(prev.refundRequests || [])],
              }
            : null,
        )
      }

      setManageOrder(null)
      setActionFeedback({
        type: 'success',
        text:
          t('orders.refundSuccessMessage') ??
          'Your return and refund request has been submitted successfully.',
      })
    } else {
      setActionFeedback({
        type: 'error',
        text:
          res.error ||
          (locale === 'ar'
            ? 'فشل في إرسال طلب الاسترداد. يرجى المحاولة مرة أخرى.'
            : 'Failed to submit refund request. Please try again.'),
      })
    }
  }

  // ── Claim Previous Guest Order Handler ──────────────────────────────────────
  const handleClaimGuestOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanNumber = claimOrderNumber.trim()
    if (!cleanNumber) return

    setIsClaimingOrder(true)
    try {
      const res = await claimGuestOrderAction(cleanNumber)
      setIsClaimingOrder(false)

      if (res.success) {
        setClaimOrderNumber('')
        setActionFeedback({
          type: 'success',
          text:
            res.message ||
            t('orders.orderClaimedSuccess') ||
            'Order successfully linked to your account!',
        })
        router.refresh()
      } else {
        setActionFeedback({
          type: 'error',
          text:
            res.error ||
            t('orders.claimOrderNotFound') ||
            'Order not found or the email on the order does not match your account.',
        })
      }
    } catch (err: any) {
      setIsClaimingOrder(false)
      setActionFeedback({
        type: 'error',
        text:
          err?.message ||
          (locale === 'ar'
            ? 'فشل في ربط الطلب. يرجى المحاولة مرة أخرى.'
            : 'Failed to link order. Please try again.'),
      })
    }
  }

  // ── Open Reschedule Modal ──────────────────────────────────────────────────
  const handleOpenReschedule = (booking: BookingOrder) => {
    setRescheduleBooking(booking)
    try {
      const d = new Date(booking.startTime)
      const year = d.getUTCFullYear()
      const month = String(d.getUTCMonth() + 1).padStart(2, '0')
      const day = String(d.getUTCDate()).padStart(2, '0')
      const hours = String(d.getUTCHours()).padStart(2, '0')
      const minutes = String(d.getUTCMinutes()).padStart(2, '0')

      setNewDate(`${year}-${month}-${day}`)
      setNewTime(`${hours}:${minutes}`)
    } catch {
      setNewDate(todayMinDate)
      setNewTime('10:00')
    }
    setRescheduleNotes(booking.customerNotes || '')
  }

  // ── Open Cancel Modal ──────────────────────────────────────────────────────
  const handleOpenCancel = (booking: BookingOrder) => {
    setCancelBooking(booking)
    setCancelReason('')
  }

  // Confirm Reschedule
  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rescheduleBooking || !newDate || !newTime) return

    setIsSubmittingAction(true)
    const fullStartTime = new Date(`${newDate}T${newTime}:00.000Z`).toISOString()

    const res = await userRescheduleBookingAction({
      reservationId: rescheduleBooking.id,
      newStartTime: fullStartTime,
      notes: rescheduleNotes,
    })

    setIsSubmittingAction(false)

    if (res.success && res.updatedBooking) {
      const updatedList = bookingOrders.map((b) => {
        if (b.id === rescheduleBooking.id) {
          return {
            ...b,
            startTime: res.updatedBooking!.startTime,
            endTime: res.updatedBooking!.endTime,
            status: res.updatedBooking!.status,
            customerNotes: res.updatedBooking!.customerNotes,
          }
        }
        return b
      })

      setBookingOrders(updatedList)
      if (selectedBookingOrder?.id === rescheduleBooking.id) {
        setSelectedBookingOrder((prev) =>
          prev
            ? {
                ...prev,
                startTime: res.updatedBooking!.startTime,
                endTime: res.updatedBooking!.endTime,
                status: res.updatedBooking!.status,
                customerNotes: res.updatedBooking!.customerNotes,
              }
            : null,
        )
      }

      setRescheduleBooking(null)
      setActionFeedback({
        type: 'success',
        text: t('orders.rescheduleSuccess') ?? 'Appointment rescheduled successfully!',
      })
    } else {
      setActionFeedback({
        type: 'error',
        text:
          res.error ||
          (locale === 'ar'
            ? 'فشل في إعادة جدولة الموعد. يرجى المحاولة مرة أخرى.'
            : 'Failed to reschedule appointment. Please try again.'),
      })
    }
  }

  // Confirm Cancellation
  const handleConfirmCancel = async () => {
    if (!cancelBooking) return

    setIsSubmittingAction(true)
    const res = await userCancelBookingAction({
      reservationId: cancelBooking.id,
      reason: cancelReason,
    })

    setIsSubmittingAction(false)

    if (res.success) {
      const updatedList = bookingOrders.map((b) => {
        if (b.id === cancelBooking.id) {
          return {
            ...b,
            status: 'cancelled' as const,
          }
        }
        return b
      })

      setBookingOrders(updatedList)
      if (selectedBookingOrder?.id === cancelBooking.id) {
        setSelectedBookingOrder((prev) => (prev ? { ...prev, status: 'cancelled' } : null))
      }

      setCancelBooking(null)
      setActionFeedback({
        type: 'success',
        text: t('orders.cancelSuccess') ?? 'Booking cancelled successfully.',
      })
    } else {
      setActionFeedback({
        type: 'error',
        text: res.error || (locale === 'ar' ? 'فشل في إلغاء الحجز.' : 'Failed to cancel booking.'),
      })
    }
  }

  return (
    <div className="min-h-screen bg-background py-10 sm:py-16" dir={dir}>
      <div className="container mx-auto max-w-5xl px-4 sm:px-6">
        {/* ── Breadcrumbs & Back ───────────────────────────────────── */}
        <div className="mb-6">
          <Link
            href="/my-account"
            className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
          >
            {isRtl ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
            {t('account.backToDashboard') ?? 'Back to Account Dashboard'}
          </Link>
        </div>

        {/* ── Page Header ─────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
              {t('orders.orderHistoryTitle') ?? 'Orders & Bookings History'}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              {t('orders.orderHistoryDesc') ??
                'Track your product orders, payment receipts, and appointment reservations'}
            </p>
          </div>

          {enableBookings && (
            <AsaasButton
              href={bookingPagePath}
              variant="primary"
              size="small"
              label={t('booking.bookAppointment') ?? 'New Appointment'}
              icon={<CalendarCheck className="size-4" />}
              iconPosition="left"
              dir={dir}
            />
          )}
        </div>

        {/* ── Feedback Notification ────────────────────────────────── */}
        {actionFeedback && (
          <div
            className={cn(
              'mb-6 flex items-center justify-between gap-3 rounded-2xl p-4 text-xs font-bold shadow-sm transition-all',
              actionFeedback.type === 'success'
                ? 'bg-green-100 text-green-800 border border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-800/60'
                : 'bg-destructive/10 text-destructive border border-destructive/20',
            )}
          >
            <div className="flex items-center gap-2">
              {actionFeedback.type === 'success' ? (
                <CircleCheck className="size-4 shrink-0" />
              ) : (
                <CircleAlert className="size-4 shrink-0" />
              )}
              <span>{actionFeedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              className="text-xs opacity-70 hover:opacity-100 font-extrabold"
            >
              ✕
            </button>
          </div>
        )}

        {/* ── Main Segmented Tabs ──────────────────────────────────── */}
        <div className="flex rounded-2xl border border-border/80 bg-muted/40 p-1.5 mb-6 max-w-md">
          {enableBookings && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('bookings')
                setStatusFilter('all')
              }}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all',
                activeTab === 'bookings'
                  ? 'bg-card text-foreground shadow-sm ring-1 ring-border/50'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <CalendarCheck className="size-4 text-primary" />
              <span>{t('orders.tabBookings') ?? 'Bookings & Appointments'}</span>
              <span className="rounded-full bg-primary/10 px-2 py-0.2 text-[10px] font-extrabold text-primary">
                {bookingOrders.length}
              </span>
            </button>
          )}

          {enableEcommerce && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('ecommerce')
                setStatusFilter('all')
              }}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all',
                activeTab === 'ecommerce'
                  ? 'bg-card text-foreground shadow-sm ring-1 ring-border/50'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <ShoppingBagIcon className="size-4 text-primary" />
              <span>{t('orders.tabEcommerce') ?? 'Purchases & Orders'}</span>
              <span className="rounded-full bg-primary/10 px-2 py-0.2 text-[10px] font-extrabold text-primary">
                {ecommerceOrders.length}
              </span>
            </button>
          )}
        </div>

        {/* ── Search & Filter Controls ─────────────────────────────── */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-6">
          {/* Search Bar */}
          <div className="relative flex-1 max-w-md">
            <SearchIcon className="absolute start-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <AsaasInput
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                t('orders.searchOrdersPlaceholder') ?? 'Search by ID, name, or reference…'
              }
              className="ps-8"
            />
          </div>

          {/* Status Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {['all', 'completed', 'pending', 'cancelled'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  'rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition-all whitespace-nowrap',
                  statusFilter === st
                    ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                    : 'border border-border/70 bg-card text-muted-foreground hover:text-foreground hover:bg-muted',
                )}
              >
                {st === 'all' ? (t('orders.allStatus') ?? 'All') : st}
              </button>
            ))}
          </div>
        </div>

        {/* ── TAB CONTENT: Bookings & Appointments ─────────────────── */}
        {activeTab === 'bookings' && (
          <div className="flex flex-col gap-4">
            {filteredBookingOrders.length > 0 ? (
              filteredBookingOrders.map((booking) => {
                const service = booking.service
                const resource = booking.resource
                const isConfirmed = booking.status === 'confirmed'
                const isCancelled = booking.status === 'cancelled'
                const isFuture = isFutureBooking(booking.startTime)
                const canManage = isFuture && !isCancelled && booking.status !== 'completed'

                return (
                  <div
                    key={booking.id}
                    className="group relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-3xl border border-border/70 bg-card p-5 sm:p-6 shadow-md transition-all hover:shadow-xl hover:border-primary/40 backdrop-blur-sm"
                  >
                    {/* Left: Thumbnail & Info */}
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="size-16 sm:size-20 shrink-0 overflow-hidden rounded-2xl bg-muted/60 border border-border/40 shadow-sm">
                        {service?.thumbnail ? (
                          <MediaRenderer
                            src={service.thumbnail}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted-foreground/40">
                            <CalendarCheck className="size-7" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="text-[11px] font-mono font-bold text-muted-foreground">
                            #{booking.id.slice(-8)}
                          </span>

                          {/* Future / Past Badge */}
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.2 text-[9px] font-black uppercase tracking-wider',
                              isFuture
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300'
                                : 'bg-muted text-muted-foreground',
                            )}
                          >
                            {isFuture
                              ? (t('orders.futureBookingBadge') ?? 'Upcoming')
                              : (t('orders.pastBookingBadge') ?? 'Past')}
                          </span>

                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide',
                              isConfirmed
                                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                : isCancelled
                                  ? 'bg-destructive/10 text-destructive'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
                            )}
                          >
                            {booking.status}
                          </span>

                          {(booking.paymentStatus ||
                            booking.amountPaid != null ||
                            booking.remainingBalance != null) && (
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[10px] font-bold',
                                resolveEffectiveReservationPaymentStatus({
                                  paymentStatus: booking.paymentStatus,
                                  amountPaid: booking.amountPaid,
                                  remainingBalance: booking.remainingBalance,
                                }) === 'free'
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  : resolveEffectiveReservationPaymentStatus({
                                        paymentStatus: booking.paymentStatus,
                                        amountPaid: booking.amountPaid,
                                        remainingBalance: booking.remainingBalance,
                                      }) === 'unpaid'
                                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                    : 'bg-primary/10 text-primary',
                              )}
                            >
                              {getBookingPaymentStatusLabel(booking.paymentStatus, locale, {
                                amountPaid: booking.amountPaid,
                                remainingBalance: booking.remainingBalance,
                              })}
                            </span>
                          )}
                        </div>

                        <h3 className="font-extrabold text-base text-foreground truncate">
                          {service?.name || (t('booking.service') ?? 'Booked Service')}
                        </h3>

                        {/* Date & Time */}
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
                          <span className="inline-flex items-center gap-1 font-bold text-foreground">
                            <Calendar className="size-3.5 text-primary" />
                            {formatDate(booking.startTime, true)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <ClockIcon className="size-3.5 text-muted-foreground" />
                            {formatTime(booking.startTime, true)}
                          </span>
                          {resource?.name && (
                            <span className="inline-flex items-center gap-1 font-medium">
                              <UserIcon className="size-3.5 text-muted-foreground" />
                              {resource.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Actions & Price */}
                    <div className="flex items-center justify-between md:justify-end gap-3 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-border/40 flex-wrap">
                      {(() => {
                        const bookingCurr =
                          (booking as any).currency ||
                          booking.service?.currency ||
                          activeCurrency ||
                          'USD'
                        return (
                          <div className="flex flex-col text-start md:text-end">
                            {booking.amountPaid != null && booking.amountPaid > 0 ? (
                              <>
                                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                                  {t('booking.amountPaid') ?? 'Paid'}
                                </span>
                                <span className="text-base font-black text-foreground">
                                  {formatAmount(
                                    toSmallestUnit(booking.amountPaid, bookingCurr),
                                    bookingCurr,
                                    locale,
                                  )}
                                </span>
                                {booking.remainingBalance != null &&
                                  booking.remainingBalance > 0 && (
                                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                      +
                                      {formatAmount(
                                        toSmallestUnit(booking.remainingBalance, bookingCurr),
                                        bookingCurr,
                                        locale,
                                      )}{' '}
                                      {t('booking.dueOnArrival') ?? 'due on arrival'}
                                    </span>
                                  )}
                              </>
                            ) : booking.remainingBalance != null && booking.remainingBalance > 0 ? (
                              <>
                                <span className="text-base font-black text-foreground">
                                  {formatAmount(
                                    toSmallestUnit(booking.remainingBalance, bookingCurr),
                                    bookingCurr,
                                    locale,
                                  )}
                                </span>
                                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                  {t('booking.dueOnArrival') ?? 'due on arrival'}
                                </span>
                              </>
                            ) : (
                              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                {t('booking.freeService') !== 'booking.freeService'
                                  ? t('booking.freeService')
                                  : locale === 'ar'
                                    ? 'مجاني'
                                    : 'Free'}
                              </span>
                            )}
                          </div>
                        )
                      })()}

                      <div className="flex items-center gap-2">
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => handleOpenReschedule(booking)}
                            className="inline-flex items-center gap-1 rounded-xl border border-primary/40 bg-primary/10 hover:bg-primary hover:text-primary-foreground px-3 py-2 text-xs font-bold text-primary transition-all shrink-0"
                            title={t('orders.rescheduleBooking') ?? 'Change Time'}
                          >
                            <Pencil className="size-3.5" />
                            <span>{t('orders.rescheduleBooking') ?? 'Change Time'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedBookingOrder(booking)}
                          className="rounded-xl border border-border/80 bg-muted/40 hover:bg-card hover:border-border px-3.5 py-2 text-xs font-bold text-foreground transition-all shrink-0"
                        >
                          {t('orders.viewDetails') ?? 'View Details'}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="rounded-3xl border border-dashed border-border/80 p-12 text-center flex flex-col items-center gap-4">
                <CalendarCheck className="size-12 text-muted-foreground/40" />
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {t('orders.noBookingsFound') ?? 'No appointment bookings found'}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('orders.noBookingsDesc') ??
                      "You haven't scheduled any services yet. Book your first appointment today!"}
                  </p>
                </div>
                {enableBookings && (
                  <AsaasButton
                    href={bookingPagePath}
                    variant="primary"
                    size="medium"
                    label={t('booking.bookNow') ?? 'Book Now'}
                    dir={dir}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* ── TAB CONTENT: eCommerce Purchases & Orders ────────────── */}
        {activeTab === 'ecommerce' && (
          <div className="flex flex-col gap-4">
            {/* ── Add Previous Guest Orders Widget ─────────────────── */}
            <div className="rounded-3xl border border-border/80 bg-card p-5 sm:p-6 shadow-sm mb-2">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="size-10 shrink-0 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                    <PackageIcon className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      {t('orders.claimGuestOrdersTitle') ?? 'Add Previous Guest Orders'}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {t('orders.claimGuestOrdersDesc') ??
                        'Placed an order as a guest? Enter your Order Number or reference to link it to your account.'}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleClaimGuestOrder}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:max-w-md shrink-0"
                >
                  <AsaasInput
                    type="text"
                    value={claimOrderNumber}
                    onChange={(e) => setClaimOrderNumber(e.target.value)}
                    placeholder={
                      t('orders.orderNumberPlaceholder') ??
                      'Order Number (e.g. 66f1... or ORD-102938)'
                    }
                    disabled={isClaimingOrder}
                    className="flex-1"
                  />
                  <AsaasButton
                    type="submit"
                    variant="primary"
                    size="small"
                    label={
                      isClaimingOrder
                        ? (t('orders.claimingOrder') ?? 'Linking...')
                        : (t('orders.addPreviousOrders') ?? 'Add Previous Orders')
                    }
                    icon={
                      isClaimingOrder ? (
                        <LoaderIcon className="size-3.5 animate-spin" />
                      ) : (
                        <PlusIcon className="size-3.5" />
                      )
                    }
                    iconPosition="left"
                    disabled={isClaimingOrder || !claimOrderNumber.trim()}
                    dir={dir}
                  />
                </form>
              </div>
            </div>

            {filteredEcommerceOrders.length > 0 ? (
              filteredEcommerceOrders.map((order) => {
                const label = order.metadata?.label || `Payment #${order.id.slice(-8)}`
                const items = order.items || []
                const latestRefund = order.refundRequests?.[0]
                const isRefundPending = latestRefund?.status === 'pending'
                const isRefunded = latestRefund?.status === 'succeeded'

                return (
                  <div
                    key={order.id}
                    className="group relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-3xl border border-border/70 bg-card p-5 sm:p-6 shadow-md transition-all hover:shadow-xl hover:border-primary/40 backdrop-blur-sm"
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="size-14 sm:size-16 shrink-0 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-sm border border-primary/20">
                        <CreditCard className="size-6 sm:size-7" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-[11px] font-mono font-bold text-muted-foreground">
                            #{order.id.slice(-8)}
                          </span>

                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide',
                              order.status === 'completed'
                                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                : 'bg-destructive/10 text-destructive',
                            )}
                          >
                            {order.status}
                          </span>

                          {/* Refund Status Badge */}
                          {isRefundPending && (
                            <span className="rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 px-2.5 py-0.5 text-[10px] font-extrabold flex items-center gap-1">
                              <RotateCcw className="size-3" />
                              <span>{t('orders.refundPendingBadge') ?? 'Refund Requested'}</span>
                            </span>
                          )}

                          {isRefunded && (
                            <span className="rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 px-2.5 py-0.5 text-[10px] font-extrabold flex items-center gap-1">
                              <CheckIcon className="size-3" />
                              <span>{t('orders.refundApprovedBadge') ?? 'Refunded'}</span>
                            </span>
                          )}

                          {order.paymentGateway && (
                            <span className="text-[11px] font-bold text-muted-foreground uppercase">
                              {order.paymentGateway}
                            </span>
                          )}
                        </div>

                        <h3 className="font-extrabold text-base text-foreground truncate">
                          {label}
                        </h3>

                        {/* Items preview & Order Date */}
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <ClockIcon className="size-3.5 text-muted-foreground" />
                            {formatDate(order.createdAt)}
                          </span>

                          {items.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-foreground font-semibold">
                              <PackageIcon className="size-3.5 text-primary" />
                              {items.length} {t('orders.itemsCount') ?? 'items'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-3 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-border/40 flex-wrap">
                      <div className="flex flex-col text-start md:text-end">
                        <span className="text-[10px] uppercase font-bold text-muted-foreground">
                          {t('orders.totalAmount') ?? 'Total'}
                        </span>
                        <span className="text-base sm:text-lg font-black text-foreground">
                          {(order.currency || 'USD').toUpperCase()} {order.amount.toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Manage Order & Return Button */}
                        {order.status === 'completed' && !isRefundPending && !isRefunded && (
                          <button
                            type="button"
                            onClick={() => handleOpenManageOrder(order)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/50 bg-primary/10 hover:bg-primary hover:text-primary-foreground px-3.5 py-2 text-xs font-bold text-primary transition-all shrink-0 shadow-sm"
                            title={t('orders.manageOrder') ?? 'Manage Order & Return'}
                          >
                            <RotateCcw className="size-3.5" />
                            <span>{t('orders.manageOrder') ?? 'Manage Order'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedEcommerceOrder(order)}
                          className="rounded-xl border border-border/80 bg-muted/40 hover:bg-card hover:border-border px-3.5 py-2 text-xs font-bold text-foreground transition-all shrink-0"
                        >
                          {t('orders.viewDetails') ?? 'View Details'}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="rounded-3xl border border-dashed border-border/80 p-12 text-center flex flex-col items-center gap-4">
                <ShoppingBagIcon className="size-12 text-muted-foreground/40" />
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {t('orders.noPurchasesFound') ?? 'No purchases found'}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('orders.noPurchasesDesc') ?? 'You have not placed any product orders yet.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── POPUP DIALOG 1: Booking Details Modal ────────────────── */}
        <Dialog
          open={!!selectedBookingOrder}
          onOpenChange={(open) => !open && setSelectedBookingOrder(null)}
        >
          <DialogContentIcon
            className="sm:max-w-lg rounded-3xl p-6 gap-6 max-h-[90vh] overflow-y-auto"
            dir={dir}
          >
            <DialogHeaderIcon className="gap-1 text-start">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-muted-foreground">
                  ID: {selectedBookingOrder?.id}
                </span>
                <span
                  className={cn(
                    'rounded-full px-3 py-0.5 text-[10px] font-black uppercase tracking-wider',
                    selectedBookingOrder?.status === 'confirmed'
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : selectedBookingOrder?.status === 'cancelled'
                        ? 'bg-destructive/10 text-destructive'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
                  )}
                >
                  {selectedBookingOrder?.status}
                </span>
              </div>
              <DialogTitleIcon className="text-xl font-black text-foreground">
                {selectedBookingOrder?.service?.name || 'Appointment Reservation'}
              </DialogTitleIcon>
              <DialogDescriptionIcon className="text-xs text-muted-foreground">
                {t('orders.bookingDetailsSubtitle') ??
                  'Complete reservation summary and scheduling information'}
              </DialogDescriptionIcon>
            </DialogHeaderIcon>

            {selectedBookingOrder && (
              <div className="flex flex-col gap-4">
                {/* Service Card */}
                <div className="flex items-center gap-3.5 rounded-2xl border border-border/70 bg-muted/20 p-3.5">
                  <div className="size-14 rounded-xl overflow-hidden bg-muted/60 shrink-0">
                    {selectedBookingOrder.service?.thumbnail ? (
                      <MediaRenderer
                        src={selectedBookingOrder.service.thumbnail}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground/40">
                        <PackageIcon className="size-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-foreground truncate">
                      {selectedBookingOrder.service?.name}
                    </p>
                    {selectedBookingOrder.service?.duration && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <ClockIcon className="size-3" />
                        {selectedBookingOrder.service.duration} min
                      </p>
                    )}
                  </div>
                </div>

                {/* Info Rows */}
                <div className="rounded-2xl border border-border/60 bg-muted/10 divide-y divide-border/40">
                  <DetailRow
                    icon={<Calendar className="size-4 text-primary" />}
                    label={t('booking.dateTime') ?? 'Date & Time'}
                    value={`${formatDate(selectedBookingOrder.startTime, true)} at ${formatTime(selectedBookingOrder.startTime, true)}`}
                  />

                  {selectedBookingOrder.resource?.name && (
                    <DetailRow
                      icon={<UserIcon className="size-4 text-primary" />}
                      label={t('booking.assignedStaff') ?? 'Specialist / Resource'}
                      value={selectedBookingOrder.resource.name}
                      subtitle={selectedBookingOrder.resource.title || undefined}
                    />
                  )}

                  {selectedBookingOrder.resource?.location && (
                    <DetailRow
                      icon={<MapPin className="size-4 text-primary" />}
                      label={t('booking.location') ?? 'Location'}
                      value={selectedBookingOrder.resource.location}
                    />
                  )}

                  <DetailRow
                    icon={<UserIcon className="size-4 text-primary" />}
                    label={t('booking.guestInfo') ?? 'Contact'}
                    value={`${selectedBookingOrder.guest?.name || '—'} (${selectedBookingOrder.guest?.email || '—'})`}
                    subtitle={selectedBookingOrder.guest?.phone || undefined}
                  />

                  {selectedBookingOrder.customerNotes && (
                    <DetailRow
                      icon={<CircleAlert className="size-4 text-primary" />}
                      label={t('booking.notes') ?? 'Notes'}
                      value={selectedBookingOrder.customerNotes}
                    />
                  )}

                  <DetailRow
                    icon={<CreditCard className="size-4 text-primary" />}
                    label={locale === 'ar' ? 'حالة الدفع' : 'Payment Status'}
                    value={getBookingPaymentStatusLabel(
                      selectedBookingOrder.paymentStatus,
                      locale,
                      {
                        amountPaid: selectedBookingOrder.amountPaid,
                        remainingBalance: selectedBookingOrder.remainingBalance,
                      },
                    )}
                  />

                  {selectedBookingOrder.amountPaid != null &&
                    selectedBookingOrder.amountPaid > 0 &&
                    (() => {
                      const bookingCurr =
                        (selectedBookingOrder as any).currency ||
                        selectedBookingOrder.service?.currency ||
                        activeCurrency ||
                        'USD'
                      return (
                        <DetailRow
                          icon={<CreditCard className="size-4 text-primary" />}
                          label={t('booking.amountPaid') ?? 'Amount Paid'}
                          value={formatAmount(
                            toSmallestUnit(selectedBookingOrder.amountPaid!, bookingCurr),
                            bookingCurr,
                            locale,
                          )}
                        />
                      )
                    })()}

                  {selectedBookingOrder.remainingBalance != null &&
                    selectedBookingOrder.remainingBalance > 0 &&
                    (() => {
                      const bookingCurr =
                        (selectedBookingOrder as any).currency ||
                        selectedBookingOrder.service?.currency ||
                        activeCurrency ||
                        'USD'
                      return (
                        <DetailRow
                          icon={<CreditCard className="size-4 text-amber-500" />}
                          label={t('booking.balanceDueOnArrival') ?? 'Due on Arrival'}
                          value={formatAmount(
                            toSmallestUnit(selectedBookingOrder.remainingBalance!, bookingCurr),
                            bookingCurr,
                            locale,
                          )}
                          highlight
                        />
                      )
                    })()}
                </div>

                {/* Manage Booking Actions */}
                {isFutureBooking(selectedBookingOrder.startTime) &&
                  selectedBookingOrder.status !== 'cancelled' &&
                  selectedBookingOrder.status !== 'completed' && (
                    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 flex flex-col gap-3">
                      <span className="text-xs font-bold text-foreground">
                        {t('orders.manageBooking') ?? 'Manage Appointment'}
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenReschedule(selectedBookingOrder)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-primary bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-sm"
                        >
                          <Pencil className="size-3.5" />
                          <span>{t('orders.rescheduleBooking') ?? 'Change Time'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenCancel(selectedBookingOrder)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive hover:bg-destructive hover:text-white transition-all"
                        >
                          <CircleX className="size-3.5" />
                          <span>{t('orders.cancelBooking') ?? 'Cancel Booking'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                {/* Standard Actions */}
                <div className="flex gap-2 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-muted transition-colors"
                  >
                    <Printer className="size-3.5" />
                    {t('orders.printReceipt') ?? 'Print'}
                  </button>

                  {selectedBookingOrder.service?.id && (
                    <AsaasButton
                      href={`${bookingPagePath}?serviceId=${selectedBookingOrder.service.id}`}
                      variant="primary"
                      size="small"
                      label={t('orders.bookAgain') ?? 'Book Again'}
                      dir={dir}
                    />
                  )}
                </div>
              </div>
            )}
          </DialogContentIcon>
        </Dialog>

        {/* ── POPUP DIALOG 2: Customer Reschedule Modal ─────────────── */}
        <Dialog
          open={!!rescheduleBooking}
          onOpenChange={(open) => !open && setRescheduleBooking(null)}
        >
          <DialogContentIcon className="sm:max-w-md rounded-3xl p-6 gap-5" dir={dir}>
            <DialogHeaderIcon className="gap-1 text-start">
              <div className="flex items-center gap-2 text-primary font-black text-xs uppercase tracking-wider">
                <CalendarDays className="size-4" />
                <span>{t('orders.manageBooking') ?? 'Manage Appointment'}</span>
              </div>
              <DialogTitleIcon className="text-xl font-black text-foreground">
                {t('orders.rescheduleBooking') ?? 'Change Time / Reschedule'}
              </DialogTitleIcon>
              <DialogDescriptionIcon className="text-xs text-muted-foreground">
                {t('orders.selectNewDateTime') ?? 'Choose a new date and time for your appointment'}
              </DialogDescriptionIcon>
            </DialogHeaderIcon>

            {rescheduleBooking && (
              <form onSubmit={handleConfirmReschedule} className="flex flex-col gap-4">
                <div className="rounded-2xl border border-border/80 bg-muted/20 p-3 text-xs flex flex-col gap-1">
                  <span className="font-bold text-foreground">
                    {rescheduleBooking.service?.name}
                  </span>
                  <span className="text-muted-foreground flex items-center gap-1">
                    <ClockIcon className="size-3" />
                    Current: {formatDate(rescheduleBooking.startTime, true)} at{' '}
                    {formatTime(rescheduleBooking.startTime, true)}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground">
                    {t('booking.selectDate') !== 'booking.selectDate'
                      ? t('booking.selectDate')
                      : 'Select Date'}{' '}
                    *
                  </label>
                  <AsaasInput
                    type="date"
                    min={todayMinDate}
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    required
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-foreground">
                    {t('booking.selectTime') !== 'booking.selectTime'
                      ? t('booking.selectTime')
                      : 'Select Time Slot'}{' '}
                    *
                  </label>

                  <div className="grid grid-cols-4 gap-1.5 max-h-36 overflow-y-auto p-1 rounded-xl border border-border/60 bg-muted/10">
                    {SUGGESTED_TIME_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setNewTime(slot)}
                        className={cn(
                          'rounded-lg py-1.5 text-xs font-bold transition-all text-center',
                          newTime === slot
                            ? 'bg-primary text-primary-foreground shadow-sm scale-[1.02]'
                            : 'border border-border/70 bg-card text-foreground hover:bg-muted',
                        )}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] text-muted-foreground font-medium">
                      Or custom time:
                    </span>
                    <AsaasInput
                      type="time"
                      value={newTime}
                      onChange={(e) => setNewTime(e.target.value)}
                      className="w-32"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground">
                    {t('booking.notes') ?? 'Additional Notes'} (Optional)
                  </label>
                  <textarea
                    value={rescheduleNotes}
                    onChange={(e) => setRescheduleNotes(e.target.value)}
                    placeholder="Reason for reschedule or special instructions..."
                    rows={2}
                    className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                  <button
                    type="button"
                    onClick={() => setRescheduleBooking(null)}
                    disabled={isSubmittingAction}
                    className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-muted transition-colors"
                  >
                    {t('orders.keepBooking') ?? 'Cancel'}
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmittingAction || !newDate || !newTime}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-primary bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSubmittingAction ? (
                      <>
                        <LoaderIcon className="size-3.5 animate-spin" />
                        <span>Updating...</span>
                      </>
                    ) : (
                      <>
                        <CheckIcon className="size-3.5" />
                        <span>{t('orders.confirmRescheduleAction') ?? 'Confirm New Time'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </DialogContentIcon>
        </Dialog>

        {/* ── POPUP DIALOG 3: Customer Cancel Booking Modal ────────── */}
        <Dialog open={!!cancelBooking} onOpenChange={(open) => !open && setCancelBooking(null)}>
          <DialogContentIcon className="sm:max-w-md rounded-3xl p-6 gap-5" dir={dir}>
            <DialogHeaderIcon className="gap-1 text-start">
              <div className="flex items-center gap-2 text-destructive font-black text-xs uppercase tracking-wider">
                <CircleAlert className="size-4" />
                <span>{t('orders.cancelBooking') ?? 'Cancel Appointment'}</span>
              </div>
              <DialogTitleIcon className="text-xl font-black text-foreground">
                {t('orders.cancellationConfirm') ?? 'Cancel Appointment?'}
              </DialogTitleIcon>
              <DialogDescriptionIcon className="text-xs text-muted-foreground">
                {cancelBooking && (
                  <span>
                    {cancelBooking.service?.name} on {formatDate(cancelBooking.startTime, true)} at{' '}
                    {formatTime(cancelBooking.startTime, true)}
                  </span>
                )}
              </DialogDescriptionIcon>
            </DialogHeaderIcon>

            {cancelBooking && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground">
                    {t('orders.cancellationReason') ?? 'Reason for cancellation (optional)'}
                  </label>
                  <textarea
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. Schedule conflict, feeling unwell..."
                    rows={3}
                    className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-destructive/40 resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                  <button
                    type="button"
                    onClick={() => setCancelBooking(null)}
                    disabled={isSubmittingAction}
                    className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-muted transition-colors"
                  >
                    {t('orders.keepBooking') ?? 'Keep Appointment'}
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirmCancel}
                    disabled={isSubmittingAction}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-destructive bg-destructive px-4 py-2 text-xs font-bold text-destructive-foreground hover:bg-destructive/90 transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSubmittingAction ? (
                      <>
                        <LoaderIcon className="size-3.5 animate-spin" />
                        <span>Cancelling...</span>
                      </>
                    ) : (
                      <>
                        <CircleX className="size-3.5" />
                        <span>{t('orders.confirmCancelAction') ?? 'Yes, Cancel Appointment'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </DialogContentIcon>
        </Dialog>

        {/* ── POPUP DIALOG 4: Manage Order & Product Returns Modal ─── */}
        <Dialog open={!!manageOrder} onOpenChange={(open) => !open && setManageOrder(null)}>
          <DialogContentIcon
            className="sm:max-w-lg rounded-3xl p-6 gap-6 max-h-[90vh] overflow-y-auto"
            dir={dir}
          >
            <DialogHeaderIcon className="gap-1 text-start">
              <div className="flex items-center gap-2 text-primary font-black text-xs uppercase tracking-wider">
                <RotateCcw className="size-4" />
                <span>{t('orders.manageOrder') ?? 'Manage Order'}</span>
              </div>
              <DialogTitleIcon className="text-xl font-black text-foreground">
                {t('orders.requestRefundTitle') ?? 'Return Products & Request Refund'}
              </DialogTitleIcon>
              <DialogDescriptionIcon className="text-xs text-muted-foreground">
                {t('orders.requestRefundSubtitle') ??
                  'Select items to return and specify refund details for this order'}
              </DialogDescriptionIcon>
            </DialogHeaderIcon>

            {manageOrder && (
              <form onSubmit={handleSubmitReturnRefund} className="flex flex-col gap-5">
                {/* Order Summary Pill */}
                <div className="flex items-center justify-between rounded-2xl border border-border/70 bg-muted/20 p-3.5">
                  <div>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                      Order ID
                    </span>
                    <p className="text-xs font-mono font-black text-foreground">
                      #{manageOrder.id}
                    </p>
                  </div>
                  <div className="text-end">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                      Total Charged
                    </span>
                    <p className="text-sm font-black text-foreground">
                      {(manageOrder.currency || 'USD').toUpperCase()}{' '}
                      {manageOrder.amount.toFixed(2)}
                    </p>
                  </div>
                </div>

                {/* Refund Type Selector */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-foreground">
                    {t('orders.refundType') ?? 'Refund Type'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRefundType('partial')}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-bold transition-all text-center',
                        refundType === 'partial'
                          ? 'border-primary bg-primary/10 text-primary shadow-sm'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Undo2 className="size-3.5" />
                      <span>{t('orders.partialRefund') ?? 'Return Specific Items'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRefundType('full')}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-bold transition-all text-center',
                        refundType === 'full'
                          ? 'border-primary bg-primary/10 text-primary shadow-sm'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <RotateCcw className="size-3.5" />
                      <span>{t('orders.fullRefund') ?? 'Full Order Refund'}</span>
                    </button>
                  </div>
                </div>

                {/* Products List in this Order */}
                <div className="flex flex-col gap-2.5">
                  <label className="text-xs font-bold text-foreground flex items-center justify-between">
                    <span>{t('orders.selectProductsToReturn') ?? 'Products in this Order'}</span>
                    <span className="text-[10px] text-muted-foreground font-normal">
                      {manageOrder.items?.length || 0} {t('orders.itemsCount') ?? 'items'}
                    </span>
                  </label>

                  <div className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-muted/10 p-3 max-h-56 overflow-y-auto">
                    {(manageOrder.items || []).map((item) => {
                      const isChecked = refundType === 'full' || !!selectedReturnItems[item.id]
                      const returnQty = returnQuantities[item.id] || item.quantity || 1

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            'flex items-center justify-between gap-3 rounded-xl border p-2.5 transition-all',
                            isChecked
                              ? 'border-primary/40 bg-card shadow-sm'
                              : 'border-border/40 bg-background/50 opacity-60',
                          )}
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            {refundType === 'partial' && (
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) =>
                                  setSelectedReturnItems((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.checked,
                                  }))
                                }
                                className="size-4 rounded border border-border accent-primary focus:ring-2 focus:ring-primary/20 cursor-pointer"
                              />
                            )}

                            <div className="size-10 rounded-lg overflow-hidden bg-muted/60 shrink-0 border border-border/40">
                              {item.thumbnail ? (
                                <MediaRenderer
                                  src={item.thumbnail}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted-foreground/40">
                                  <PackageIcon className="size-4" />
                                </div>
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-xs text-foreground truncate">
                                {item.title}
                              </p>
                              <span className="text-[10px] text-muted-foreground">
                                ${(item.price || 0).toFixed(2)} × {item.quantity}{' '}
                                {t('orders.purchasedQty') ?? 'purchased'}
                              </span>
                            </div>
                          </div>

                          {/* Quantity Selector for partial return */}
                          {refundType === 'partial' && isChecked && item.quantity > 1 && (
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[10px] text-muted-foreground font-bold">
                                {t('orders.quantityToReturn') ?? 'Return Qty'}:
                              </span>
                              <select
                                value={returnQty}
                                onChange={(e) =>
                                  setReturnQuantities((prev) => ({
                                    ...prev,
                                    [item.id]: Number(e.target.value),
                                  }))
                                }
                                className="rounded-lg border border-border bg-card px-2 py-1 text-xs font-bold text-foreground"
                              >
                                {Array.from({ length: item.quantity }, (_, i) => i + 1).map((q) => (
                                  <option key={q} value={q}>
                                    {q}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Reason Selection */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground">
                    {t('orders.returnReason') ?? 'Reason for Return / Refund'} *
                  </label>
                  <select
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-bold text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                    required
                  >
                    <option value="damaged_defective">
                      {t('orders.returnReasonDamaged') ?? 'Damaged or defective item'}
                    </option>
                    <option value="wrong_item">
                      {t('orders.returnReasonWrong') ?? 'Wrong item or size received'}
                    </option>
                    <option value="not_as_described">
                      {t('orders.returnReasonNotAsDescribed') ?? 'Item not as described / pictured'}
                    </option>
                    <option value="changed_mind">
                      {t('orders.returnReasonChangedMind') ?? 'Changed mind / No longer needed'}
                    </option>
                    <option value="quality_issue">
                      {t('orders.returnReasonQuality') ?? 'Quality not as expected'}
                    </option>
                    <option value="other">{t('orders.returnReasonOther') ?? 'Other reason'}</option>
                  </select>
                </div>

                {/* Customer Explanation */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground">
                    {t('orders.refundCustomerNotes') ?? 'Additional Explanation (optional)'}
                  </label>
                  <textarea
                    value={refundCustomerNotes}
                    onChange={(e) => setRefundCustomerNotes(e.target.value)}
                    placeholder="Describe any issues or provide context for our support team..."
                    rows={2}
                    className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                  />
                </div>

                {/* Refund Total Card */}
                <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">
                    {t('orders.totalRefundRequested') ?? 'Total Refund Amount'}
                  </span>
                  <span className="text-lg font-black text-primary">
                    {(manageOrder.currency || 'USD').toUpperCase()}{' '}
                    {calculatedRefundAmount.toFixed(2)}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                  <button
                    type="button"
                    onClick={() => setManageOrder(null)}
                    disabled={isSubmittingAction}
                    className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-muted transition-colors"
                  >
                    {t('orders.keepBooking') ?? 'Cancel'}
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmittingAction || calculatedRefundAmount <= 0}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-primary bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSubmittingAction ? (
                      <>
                        <LoaderIcon className="size-3.5 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <CheckIcon className="size-3.5" />
                        <span>
                          {t('orders.submitRefundRequest') ?? 'Submit Return & Refund Request'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </DialogContentIcon>
        </Dialog>

        {/* ── POPUP DIALOG 5: eCommerce Order Details Modal ─────────── */}
        <Dialog
          open={!!selectedEcommerceOrder}
          onOpenChange={(open) => !open && setSelectedEcommerceOrder(null)}
        >
          <DialogContentIcon
            className="sm:max-w-lg rounded-3xl p-6 gap-6 max-h-[90vh] overflow-y-auto"
            dir={dir}
          >
            <DialogHeaderIcon className="gap-1 text-start">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-muted-foreground">
                  #{selectedEcommerceOrder?.id}
                </span>
                <span
                  className={cn(
                    'rounded-full px-3 py-0.5 text-[10px] font-black uppercase tracking-wider',
                    selectedEcommerceOrder?.status === 'completed'
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-destructive/10 text-destructive',
                  )}
                >
                  {selectedEcommerceOrder?.status}
                </span>
              </div>
              <DialogTitleIcon className="text-xl font-black text-foreground">
                {selectedEcommerceOrder?.metadata?.label || 'Purchase Receipt'}
              </DialogTitleIcon>
              <DialogDescriptionIcon className="text-xs text-muted-foreground">
                {t('orders.ecommerceDetailsSubtitle') ??
                  'Financial transaction record and item breakdown'}
              </DialogDescriptionIcon>
            </DialogHeaderIcon>

            {selectedEcommerceOrder && (
              <div className="flex flex-col gap-4">
                {/* Details Breakdown */}
                <div className="rounded-2xl border border-border/60 bg-muted/10 divide-y divide-border/40">
                  <DetailRow
                    icon={<ClockIcon className="size-4 text-primary" />}
                    label={t('orders.orderDate') ?? 'Order Date'}
                    value={formatDate(selectedEcommerceOrder.createdAt)}
                  />

                  {selectedEcommerceOrder.paymentGateway && (
                    <DetailRow
                      icon={<CreditCard className="size-4 text-primary" />}
                      label={t('orders.paymentGateway') ?? 'Payment Gateway'}
                      value={selectedEcommerceOrder.paymentGateway.toUpperCase()}
                      subtitle={selectedEcommerceOrder.paymentMethod || undefined}
                    />
                  )}

                  {selectedEcommerceOrder.reference && (
                    <DetailRow
                      icon={<CircleCheck className="size-4 text-primary" />}
                      label={t('orders.transactionRef') ?? 'Transaction Reference'}
                      value={selectedEcommerceOrder.reference}
                    />
                  )}

                  <DetailRow
                    icon={<CreditCard className="size-4 text-primary" />}
                    label={t('orders.totalCharged') ?? 'Total Charged'}
                    value={`${(selectedEcommerceOrder.currency || 'USD').toUpperCase()} ${selectedEcommerceOrder.amount.toFixed(2)}`}
                    highlight
                  />
                </div>

                {/* Items in this Order */}
                {selectedEcommerceOrder.items && selectedEcommerceOrder.items.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-foreground">
                      {t('orders.selectProductsToReturn') ?? 'Products in this Order'}
                    </span>
                    <div className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-muted/10 p-3">
                      {selectedEcommerceOrder.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="size-8 rounded-lg bg-muted/60 overflow-hidden shrink-0 border border-border/40">
                              {item.thumbnail ? (
                                <MediaRenderer
                                  src={item.thumbnail}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted-foreground/40">
                                  <PackageIcon className="size-3.5" />
                                </div>
                              )}
                            </div>
                            <span className="font-bold text-foreground truncate">{item.title}</span>
                          </div>
                          <span className="font-mono text-muted-foreground shrink-0">
                            {item.quantity} × ${(item.price || 0).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Existing Refund Requests */}
                {selectedEcommerceOrder.refundRequests &&
                  selectedEcommerceOrder.refundRequests.length > 0 && (
                    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3.5 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                          <RotateCcw className="size-3.5" />
                          <span>Return / Refund Record</span>
                        </span>
                        <span className="rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 px-2 py-0.5 text-[9px] font-extrabold uppercase">
                          {selectedEcommerceOrder.refundRequests[0]?.status}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Amount:{' '}
                        <span className="font-bold text-foreground">
                          {(selectedEcommerceOrder.currency || 'USD').toUpperCase()}{' '}
                          {selectedEcommerceOrder.refundRequests[0]?.amount.toFixed(2)}
                        </span>{' '}
                        • Ref: {selectedEcommerceOrder.refundRequests[0]?.reference || 'Pending'}
                      </p>
                    </div>
                  )}

                {/* Print & Return Actions */}
                <div className="flex items-center justify-between pt-2">
                  {selectedEcommerceOrder.status === 'completed' &&
                  (!selectedEcommerceOrder.refundRequests ||
                    selectedEcommerceOrder.refundRequests.length === 0) ? (
                    <button
                      type="button"
                      onClick={() => {
                        const ord = selectedEcommerceOrder
                        setSelectedEcommerceOrder(null)
                        handleOpenManageOrder(ord)
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 hover:bg-primary hover:text-primary-foreground px-3.5 py-2 text-xs font-bold text-primary transition-all shadow-sm"
                    >
                      <RotateCcw className="size-3.5" />
                      <span>{t('orders.requestReturn') ?? 'Return / Refund'}</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:bg-muted transition-colors"
                  >
                    <Printer className="size-3.5" />
                    {t('orders.printReceipt') ?? 'Print Receipt'}
                  </button>
                </div>
              </div>
            )}
          </DialogContentIcon>
        </Dialog>
      </div>
    </div>
  )
}

function DetailRow({
  icon,
  label,
  value,
  subtitle,
  highlight,
}: {
  icon?: React.ReactNode
  label: string
  value: string
  subtitle?: string
  highlight?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <div className="flex items-center gap-2.5">
        {icon}
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
      </div>
      <div className="flex flex-col items-end">
        <span
          className={cn(
            'text-xs font-bold text-foreground text-end whitespace-pre-wrap',
            highlight && 'text-primary font-black text-sm',
          )}
        >
          {value}
        </span>
        {subtitle && <span className="text-[10px] text-muted-foreground text-end">{subtitle}</span>}
      </div>
    </div>
  )
}

export default OrdersHistoryClient
