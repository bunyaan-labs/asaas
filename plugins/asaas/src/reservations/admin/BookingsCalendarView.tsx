'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import './bookings-admin.css'
import { useAdminStoreCurrency } from '../../core/admin/useAdminStoreCurrency'
import { useAdminDateDisplay } from '../../essentials/admin/AdminDateDisplay.provider'
import { toSmallestUnit } from '../../core/utils/currency'
import { formatAmount } from '../../core/utils/formatPrice'
import { resolveEffectiveReservationPaymentStatus } from '../utils/servicePayment'
import {
  getAdminBookingsOverviewAction as getAdminBookingsOverviewActionIcon,
  updateAdminBookingAction as updateAdminBookingActionIcon,
  cancelAdminBookingAction as cancelAdminBookingActionIcon,
  createAdminBookingAction as createAdminBookingActionIcon,
  deleteAdminBookingAction,
  getResourceDayAvailabilityAction as getResourceDayAvailabilityActionIcon,
  } from '@/reservations/actions/bookingAdmin.action'
import type {
  AdminBookingItem,
  AdminServiceOption as AdminServiceOptionIcon,
  AdminResourceOption as AdminResourceOptionIcon,
  AdminBookingsOverviewResult as AdminBookingsOverviewResultIcon,
  ResourceDayAvailability as ResourceDayAvailabilityIcon,
  ResourceTimeSlot as ResourceTimeSlotIcon,
  } from '@/reservations/services/bookingAdmin.service'
import {
  Calendar as CalendarIcon,
  CalendarDays,
  Clock as ClockIcon,
  User as UserIcon,
  UserCheck,
  Search as SearchIcon,
  Plus as PlusIcon,
  Filter as FilterIcon,
  RefreshCw,
  Pencil,
  CircleX,
  CircleCheck,
  ChevronLeft,
  ChevronRight,
  Layers as LayersIcon,
  DollarSign,
  Mail as MailIcon,
  Phone as PhoneIcon,
  FileText as FileTextIcon,
  CircleAlert,
  ExternalLink,
  Trash2 as Trash2Icon,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatTime(isoString: string): string {
  try {
    const d = new Date(isoString)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
  } catch {
    return isoString
  }
}

function formatDateDisplay(isoString: string): string {
  try {
    const d = new Date(isoString)
    return d.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })
  } catch {
    return isoString
  }
}

function formatDayHeader(date: Date): string {
  return date.toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getUTCFullYear() === d2.getUTCFullYear() &&
    d1.getUTCMonth() === d2.getUTCMonth() &&
    d1.getUTCDate() === d2.getUTCDate()
  )
}

function toUtcInputDateTime(isoString?: string): string {
  if (!isoString) return ''
  try {
    const d = new Date(isoString)
    const year = d.getUTCFullYear()
    const month = String(d.getUTCMonth() + 1).padStart(2, '0')
    const day = String(d.getUTCDate()).padStart(2, '0')
    const hours = String(d.getUTCHours()).padStart(2, '0')
    const minutes = String(d.getUTCMinutes()).padStart(2, '0')
    return `${year}-${month}-${day}T${hours}:${minutes}`
  } catch {
    return ''
  }
}

function fromUtcInputDateTime(inputVal?: string): string | undefined {
  if (!inputVal) return undefined
  const trimmed = inputVal.trim()
  if (!trimmed) return undefined
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)
    ? trimmed
    : trimmed.length === 16
      ? `${trimmed}:00.000Z`
      : `${trimmed}Z`
  const d = new Date(normalized)
  return isNaN(d.getTime()) ? undefined : d.toISOString()
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function BookingsCalendarView() {
  const { defaultCurrency: storeDefaultCurrency } = useAdminStoreCurrency()
  const {
    formatDate: formatAdminDateOnly,
    formatTime: formatAdminTimeOnly,
    effectiveLocale,
  } = useAdminDateDisplay()
  const formatTime = (iso: string) => formatAdminTimeOnly(iso, { timeZone: 'UTC' })
  const formatDateDisplay = (iso: string) => formatAdminDateOnly(iso, { timeZone: 'UTC' })
  const formatDayHeader = (date: Date) => formatAdminDateOnly(date, { timeZone: 'UTC' })
  const [data, setData] = useState<AdminBookingsOverviewResultIcon | null>(null)
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedServiceId, setSelectedServiceId] = useState('all')
  const [selectedResourceId, setSelectedResourceId] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState('all')
  const [selectedTimeframe, setSelectedTimeframe] = useState<
    'all' | 'upcoming' | 'past' | 'today' | 'tomorrow' | 'this_week'
  >('all')

  // View state
  const [activeView, setActiveView] = useState<'calendar_agenda' | 'upcoming_only' | 'table_view'>(
    'calendar_agenda',
  )
  const [currentCalendarMonth, setCurrentCalendarMonth] = useState<Date>(() => {
    const now = new Date()
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  })
  const [selectedDay, setSelectedDay] = useState<Date>(() => {
    const now = new Date()
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  })

  // Modals
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingBooking, setEditingBooking] = useState<AdminBookingItem | null>(null)

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false)
  const [cancellingBooking, setCancellingBooking] = useState<AdminBookingItem | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [notifyCustomerOnCancel, setNotifyCustomerOnCancel] = useState(true)

  const [isNewModalOpen, setIsNewModalOpen] = useState(false)

  // Form states for Edit / Reschedule
  const [formServiceId, setFormServiceId] = useState('')
  const [formResourceId, setFormResourceId] = useState('')
  const [formStartTime, setFormStartTime] = useState('')
  const [formEndTime, setFormEndTime] = useState('')
  const [formStatus, setFormStatus] = useState<any>('confirmed')
  const [formPaymentStatus, setFormPaymentStatus] = useState<any>('unpaid')
  const [formAmountPaid, setFormAmountPaid] = useState<number>(0)
  const [formRemainingBalance, setFormRemainingBalance] = useState<number>(0)
  const [formGuestName, setFormGuestName] = useState('')
  const [formGuestEmail, setFormGuestEmail] = useState('')
  const [formGuestPhone, setFormGuestPhone] = useState('')
  const [formCustomerNotes, setFormCustomerNotes] = useState('')
  const [formInternalNotes, setFormInternalNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Fetch data
  const loadData = useCallback(async () => {
    setLoading(true)
    const res = await getAdminBookingsOverviewActionIcon({
      serviceId: selectedServiceId,
      resourceId: selectedResourceId,
      status: selectedStatus,
      paymentStatus: selectedPaymentStatus,
      search: searchQuery,
      timeframe: selectedTimeframe,
    })

    if (res.success && res.data) {
      setData(res.data)
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to load bookings data.' })
    }
    setLoading(false)
  }, [
    selectedServiceId,
    selectedResourceId,
    selectedStatus,
    selectedPaymentStatus,
    searchQuery,
    selectedTimeframe,
  ])

  useEffect(() => {
    let isMounted = true
    getAdminBookingsOverviewActionIcon({
      serviceId: selectedServiceId,
      resourceId: selectedResourceId,
      status: selectedStatus,
      paymentStatus: selectedPaymentStatus,
      search: searchQuery,
      timeframe: selectedTimeframe,
    }).then((res) => {
      if (!isMounted) return
      if (res.success && res.data) {
        setData(res.data)
      } else {
        setFeedback({ type: 'error', text: res.error || 'Failed to load bookings data.' })
      }
      setLoading(false)
    })

    return () => {
      isMounted = false
    }
  }, [
    selectedServiceId,
    selectedResourceId,
    selectedStatus,
    selectedPaymentStatus,
    searchQuery,
    selectedTimeframe,
  ])

  // Clear feedback after 4s
  useEffect(() => {
    if (feedback) {
      const t = setTimeout(() => setFeedback(null), 4000)
      return () => clearTimeout(t)
    }
  }, [feedback])

  // Reset Filters
  const handleResetFilters = () => {
    setSearchQuery('')
    setSelectedServiceId('all')
    setSelectedResourceId('all')
    setSelectedStatus('all')
    setSelectedPaymentStatus('all')
    setSelectedTimeframe('all')
  }

  const hasActiveFilters =
    searchQuery !== '' ||
    selectedServiceId !== 'all' ||
    selectedResourceId !== 'all' ||
    selectedStatus !== 'all' ||
    selectedPaymentStatus !== 'all' ||
    selectedTimeframe !== 'all'

  // Open Edit Modal
  const handleOpenEdit = (booking: AdminBookingItem) => {
    setEditingBooking(booking)
    setFormServiceId(booking.service?.id || '')
    setFormResourceId(booking.resource?.id || '')
    setFormStartTime(toUtcInputDateTime(booking.startTime))
    setFormEndTime(toUtcInputDateTime(booking.endTime))
    setFormStatus(booking.status)
    setFormPaymentStatus(booking.paymentStatus)
    setFormAmountPaid(booking.amountPaid || 0)
    setFormRemainingBalance(booking.remainingBalance || 0)
    setFormGuestName(booking.guest?.name || booking.customer?.name || '')
    setFormGuestEmail(booking.guest?.email || booking.customer?.email || '')
    setFormGuestPhone(booking.guest?.phone || booking.customer?.phone || '')
    setFormCustomerNotes(booking.customerNotes || '')
    setFormInternalNotes(booking.internalAdminNotes || '')
    setIsEditModalOpen(true)
  }

  // Open Cancel Modal
  const handleOpenCancel = (booking: AdminBookingItem) => {
    setCancellingBooking(booking)
    setCancelReason('')
    setNotifyCustomerOnCancel(true)
    setIsCancelModalOpen(true)
  }

  // Open New Booking Modal
  const handleOpenNew = () => {
    const defaultStart = new Date()
    defaultStart.setUTCHours(defaultStart.getUTCHours() + 1, 0, 0, 0)
    const defaultEnd = new Date(defaultStart.getTime() + 45 * 60 * 1000)

    setEditingBooking(null)
    setFormServiceId(data?.services[0]?.id || '')
    setFormResourceId(data?.resources[0]?.id || '')
    setFormStartTime(toUtcInputDateTime(defaultStart.toISOString()))
    setFormEndTime(toUtcInputDateTime(defaultEnd.toISOString()))
    setFormStatus('confirmed')
    setFormPaymentStatus('unpaid')
    setFormAmountPaid(0)
    setFormRemainingBalance(0)
    setFormGuestName('')
    setFormGuestEmail('')
    setFormGuestPhone('')
    setFormCustomerNotes('')
    setFormInternalNotes('')
    setIsNewModalOpen(true)
  }

  // Dynamic Service Selection Handler
  const handleServiceChange = (serviceId: string) => {
    setFormServiceId(serviceId)
    const svc = data?.services.find((s) => s.id === serviceId)
    const startIso = fromUtcInputDateTime(formStartTime)
    if (svc && startIso) {
      try {
        const start = new Date(startIso)
        const end = new Date(start.getTime() + (svc.duration || 30) * 60000)
        setFormEndTime(toUtcInputDateTime(end.toISOString()))
      } catch {
        // ignore
      }
    }
  }

  // Dynamic Start Time Selection Handler
  const handleStartTimeChange = (newStartTime: string) => {
    setFormStartTime(newStartTime)
    const svc = data?.services.find((s) => s.id === formServiceId)
    const startIso = fromUtcInputDateTime(newStartTime)
    if (svc && startIso) {
      try {
        const start = new Date(startIso)
        const end = new Date(start.getTime() + (svc.duration || 30) * 60000)
        setFormEndTime(toUtcInputDateTime(end.toISOString()))
      } catch {
        // ignore
      }
    }
  }

  // Submit Edit Form
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingBooking) return
    setIsSubmitting(true)

    const res = await updateAdminBookingActionIcon({
      reservationId: editingBooking.id,
      data: {
        serviceId: formServiceId || undefined,
        resourceId: formResourceId || null,
        startTime: fromUtcInputDateTime(formStartTime),
        endTime: fromUtcInputDateTime(formEndTime),
        status: formStatus,
        paymentStatus: formPaymentStatus,
        amountPaid: Number(formAmountPaid),
        remainingBalance: Number(formRemainingBalance),
        guestName: formGuestName,
        guestEmail: formGuestEmail,
        guestPhone: formGuestPhone,
        customerNotes: formCustomerNotes,
        internalAdminNotes: formInternalNotes,
      },
    })

    setIsSubmitting(false)
    if (res.success) {
      setFeedback({
        type: 'success',
        text: `Booking #${editingBooking.id.slice(-6)} updated successfully!`,
      })
      setIsEditModalOpen(false)
      loadData()
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to update booking.' })
    }
  }

  // Submit Cancel Action
  const handleConfirmCancel = async () => {
    if (!cancellingBooking) return
    setIsSubmitting(true)

    const res = await cancelAdminBookingActionIcon({
      reservationId: cancellingBooking.id,
      reason: cancelReason,
      notifyCustomer: notifyCustomerOnCancel,
    })

    setIsSubmitting(false)
    if (res.success) {
      setFeedback({
        type: 'success',
        text: `Booking #${cancellingBooking.id.slice(-6)} has been cancelled.`,
      })
      setIsCancelModalOpen(false)
      loadData()
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to cancel booking.' })
    }
  }

  // Submit Create New Booking
  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault()
    const startTimeIso = fromUtcInputDateTime(formStartTime)
    if (!formServiceId || !startTimeIso) {
      setFeedback({ type: 'error', text: 'Please select a service and start time.' })
      return
    }
    setIsSubmitting(true)

    const res = await createAdminBookingActionIcon({
      serviceId: formServiceId,
      resourceId: formResourceId || null,
      startTime: startTimeIso,
      endTime: fromUtcInputDateTime(formEndTime),
      status: formStatus,
      paymentStatus: formPaymentStatus,
      amountPaid: Number(formAmountPaid),
      remainingBalance: Number(formRemainingBalance),
      guestName: formGuestName,
      guestEmail: formGuestEmail,
      guestPhone: formGuestPhone,
      customerNotes: formCustomerNotes,
      internalAdminNotes: formInternalNotes,
      notifyCustomer: true,
    })

    setIsSubmitting(false)
    if (res.success) {
      setFeedback({ type: 'success', text: 'New booking created successfully!' })
      setIsNewModalOpen(false)
      loadData()
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to create booking.' })
    }
  }

  // Calendar calculations (UTC normalized)
  const calendarDays = useMemo(() => {
    const year = currentCalendarMonth.getUTCFullYear()
    const month = currentCalendarMonth.getUTCMonth()

    const firstDayOfMonth = new Date(Date.UTC(year, month, 1))
    const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0))

    const startingDayOfWeek = firstDayOfMonth.getUTCDay() // 0 = Sunday
    const daysInMonth = lastDayOfMonth.getUTCDate()

    const days: Array<{
      date: Date
      isCurrentMonth: boolean
      isToday: boolean
      isSelected: boolean
      bookings: AdminBookingItem[]
    }> = []

    const nowUtc = new Date()

    // Previous month filler days
    const prevMonthLastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(year, month - 1, prevMonthLastDay - i))
      days.push({
        date: d,
        isCurrentMonth: false,
        isToday: isSameDay(d, nowUtc),
        isSelected: isSameDay(d, selectedDay),
        bookings: [],
      })
    }

    // Current month days
    const allBookings = data?.bookings || []
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const d = new Date(Date.UTC(year, month, dayNum))
      const dayBookings = allBookings.filter((b) => isSameDay(new Date(b.startTime), d))

      days.push({
        date: d,
        isCurrentMonth: true,
        isToday: isSameDay(d, nowUtc),
        isSelected: isSameDay(d, selectedDay),
        bookings: dayBookings,
      })
    }

    // Next month filler days to complete grid rows
    const totalCells = Math.ceil(days.length / 7) * 7
    const remainingCells = totalCells - days.length
    for (let i = 1; i <= remainingCells; i++) {
      const d = new Date(Date.UTC(year, month + 1, i))
      days.push({
        date: d,
        isCurrentMonth: false,
        isToday: isSameDay(d, nowUtc),
        isSelected: isSameDay(d, selectedDay),
        bookings: [],
      })
    }

    return days
  }, [currentCalendarMonth, data, selectedDay])

  // Bookings for the selected day in calendar
  const selectedDayBookings = useMemo(() => {
    if (!data?.bookings) return []
    return data.bookings.filter((b) => isSameDay(new Date(b.startTime), selectedDay))
  }, [data, selectedDay])

  // Month navigation
  const handlePrevMonth = () => {
    setCurrentCalendarMonth(
      new Date(Date.UTC(currentCalendarMonth.getUTCFullYear(), currentCalendarMonth.getUTCMonth() - 1, 1)),
    )
  }

  const handleNextMonth = () => {
    setCurrentCalendarMonth(
      new Date(Date.UTC(currentCalendarMonth.getUTCFullYear(), currentCalendarMonth.getUTCMonth() + 1, 1)),
    )
  }

  const handleTodayJump = () => {
    const today = new Date()
    setCurrentCalendarMonth(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)))
    setSelectedDay(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())))
  }

  return (
    <div className="bk-admin-container">
      {/* ── Top Header ──────────────────────────────────────────────────────── */}
      <div className="bk-admin-header">
        <div className="bk-admin-header-title-group">
          <div className="bk-admin-header-icon">
            <CalendarDays />
          </div>
          <div className="bk-admin-header-text">
            <h1>Bookings & Appointments Calendar</h1>
            <p>
              View, schedule, filter, and manage appointments for services, resources, and staff
            </p>
          </div>
        </div>

        <div className="bk-admin-header-actions">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="bk-btn bk-btn-outline"
            title="Refresh bookings"
          >
            <RefreshCw className={loading ? 'bk-loading-spinner' : ''} />
            Refresh
          </button>

          <button type="button" onClick={handleOpenNew} className="bk-btn bk-btn-primary">
            <PlusIcon />
            New Booking
          </button>
        </div>
      </div>

      {/* ── Feedback Notification ────────────────────────────────────────── */}
      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '13px',
            fontWeight: 600,
            backgroundColor: feedback.type === 'success' ? '#dcfce7' : '#fee2e2',
            color: feedback.type === 'success' ? '#166534' : '#991b1b',
            border: `1px solid ${feedback.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
          }}
        >
          {feedback.type === 'success' ? <CircleCheck /> : <CircleAlert />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ── Quick Stats Metrics Bar ──────────────────────────────────────── */}
      {data?.stats && (
        <div className="bk-stats-grid">
          <div className="bk-stat-card">
            <div className="bk-stat-icon bk-stat-icon-blue">
              <CalendarIcon />
            </div>
            <div className="bk-stat-info">
              <span className="bk-stat-value">{data.stats.total}</span>
              <span className="bk-stat-label">Total Bookings</span>
            </div>
          </div>

          <div className="bk-stat-card">
            <div className="bk-stat-icon bk-stat-icon-green">
              <ClockIcon />
            </div>
            <div className="bk-stat-info">
              <span className="bk-stat-value">{data.stats.today}</span>
              <span className="bk-stat-label">Today&apos;s Bookings</span>
            </div>
          </div>

          <div className="bk-stat-card">
            <div className="bk-stat-icon bk-stat-icon-amber">
              <CalendarDays />
            </div>
            <div className="bk-stat-info">
              <span className="bk-stat-value">{data.stats.tomorrow}</span>
              <span className="bk-stat-label">Tomorrow</span>
            </div>
          </div>

          <div className="bk-stat-card">
            <div className="bk-stat-icon bk-stat-icon-purple">
              <Sparkles />
            </div>
            <div className="bk-stat-info">
              <span className="bk-stat-value">{data.stats.afterTomorrow}</span>
              <span className="bk-stat-label">After Tomorrow</span>
            </div>
          </div>

          <div className="bk-stat-card">
            <div className="bk-stat-icon bk-stat-icon-emerald">
              <DollarSign />
            </div>
            <div className="bk-stat-info">
              <span className="bk-stat-value">
                {formatAmount(
                  toSmallestUnit(data.stats.totalRevenue, storeDefaultCurrency),
                  storeDefaultCurrency,
                )}
              </span>
              <span className="bk-stat-label">Revenue / Deposits</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Filter & Search Toolbar ───────────────────────────────────────── */}
      <div className="bk-filter-bar">
        {/* Search */}
        <div className="bk-filter-search">
          <SearchIcon className="bk-search-icon" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by client, staff, service, or notes..."
            className="bk-search-input"
          />
        </div>

        {/* Dropdown Filters */}
        <div className="bk-filter-select-group">
          {/* Service Selector */}
          <div className="bk-filter-select-wrapper">
            <label className="bk-filter-select-label">Service</label>
            <select
              value={selectedServiceId}
              onChange={(e) => setSelectedServiceId(e.target.value)}
              className="bk-select"
            >
              <option value="all">All Services ({data?.services?.length || 0})</option>
              {data?.services?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.duration} min)
                </option>
              ))}
            </select>
          </div>

          {/* Resource / Staff Selector */}
          <div className="bk-filter-select-wrapper">
            <label className="bk-filter-select-label">Resource / Staff</label>
            <select
              value={selectedResourceId}
              onChange={(e) => setSelectedResourceId(e.target.value)}
              className="bk-select"
            >
              <option value="all">All Staff & Resources ({data?.resources?.length || 0})</option>
              {data?.resources?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} {r.title ? `— ${r.title}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Booking Status Selector */}
          <div className="bk-filter-select-wrapper">
            <label className="bk-filter-select-label">Status</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bk-select"
            >
              <option value="all">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Payment Status Selector */}
          <div className="bk-filter-select-wrapper">
            <label className="bk-filter-select-label">Payment</label>
            <select
              value={selectedPaymentStatus}
              onChange={(e) => setSelectedPaymentStatus(e.target.value)}
              className="bk-select"
            >
              <option value="all">All Payments</option>
              <option value="fully_paid">Fully Paid</option>
              <option value="deposit_paid">Deposit Paid</option>
              <option value="unpaid">Unpaid / On Arrival</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>

          {/* Timeframe Selector */}
          <div className="bk-filter-select-wrapper">
            <label className="bk-filter-select-label">Time Horizon</label>
            <select
              value={selectedTimeframe}
              onChange={(e) => setSelectedTimeframe(e.target.value as any)}
              className="bk-select"
            >
              <option value="all">All (Past & Future)</option>
              <option value="upcoming">Upcoming Only</option>
              <option value="today">Today Only</option>
              <option value="tomorrow">Tomorrow Only</option>
              <option value="this_week">This Week (Next 7 Days)</option>
              <option value="past">Past History Only</option>
            </select>
          </div>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="bk-btn bk-btn-ghost bk-btn-sm"
              style={{ marginTop: '16px' }}
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* View Switcher */}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center' }}>
          <div className="bk-view-switcher">
            <button
              type="button"
              onClick={() => setActiveView('calendar_agenda')}
              className={`bk-view-tab ${activeView === 'calendar_agenda' ? 'active' : ''}`}
            >
              <CalendarIcon />
              Calendar & Agenda
            </button>
            <button
              type="button"
              onClick={() => setActiveView('upcoming_only')}
              className={`bk-view-tab ${activeView === 'upcoming_only' ? 'active' : ''}`}
            >
              <ClockIcon />
              Upcoming Sequence
            </button>
            <button
              type="button"
              onClick={() => setActiveView('table_view')}
              className={`bk-view-tab ${activeView === 'table_view' ? 'active' : ''}`}
            >
              <LayersIcon />
              Data Table
            </button>
          </div>
        </div>
      </div>

      {/* ── Main View Area ─────────────────────────────────────────────────── */}
      {activeView === 'calendar_agenda' && (
        <div className="bk-stacked-layout">
          {/* Top Section: Interactive Month Calendar & Selected Day Timeline */}
          <div className="bk-panel-card bk-calendar-focused-card">
            <div className="bk-calendar-split-container">
              {/* Left Side: Month Calendar Grid */}
              <div className="bk-calendar-main-pane">
                <div className="bk-cal-header">
                  <span className="bk-cal-month-title">
                    {currentCalendarMonth.toLocaleDateString(effectiveLocale, {
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })}
                  </span>

                  <div className="bk-cal-nav-group">
                    <button
                      type="button"
                      onClick={handleTodayJump}
                      className="bk-btn bk-btn-outline bk-btn-sm"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={handlePrevMonth}
                      className="bk-btn bk-btn-outline bk-btn-icon bk-btn-sm"
                      title="Previous month"
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextMonth}
                      className="bk-btn bk-btn-outline bk-btn-icon bk-btn-sm"
                      title="Next month"
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </div>

                {/* Calendar Grid */}
                <div className="bk-cal-grid">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                    <div key={day} className="bk-cal-day-label">
                      {day}
                    </div>
                  ))}

                  {calendarDays.map((cell, idx) => {
                    const dayBookings = cell.bookings
                    const count = dayBookings.length

                    return (
                      <div
                        key={idx}
                        onClick={() => setSelectedDay(cell.date)}
                        className={`bk-cal-cell ${!cell.isCurrentMonth ? 'is-other-month' : ''} ${
                          cell.isToday ? 'is-today' : ''
                        } ${cell.isSelected ? 'is-selected' : ''}`}
                      >
                        <div className="bk-cal-cell-header">
                          <span className="bk-cal-cell-num">{cell.date.getUTCDate()}</span>
                          {count > 0 && <span className="bk-cal-cell-badge">{count}</span>}
                        </div>

                        {count > 0 && (
                          <div className="bk-cal-dots-container">
                            {dayBookings.slice(0, 5).map((b, bIdx) => (
                              <span
                                key={bIdx}
                                className={`bk-cal-dot bk-cal-dot-${b.status}`}
                                title={`${b.guest?.name || 'Guest'} - ${b.service?.name || 'Service'}`}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Right Side: Selected Day Appointment Schedule */}
              <div className="bk-day-timeline-pane">
                <div className="bk-day-timeline-header">
                  <div className="bk-day-timeline-title">
                    <span>Schedule for {formatDayHeader(selectedDay)}</span>
                  </div>
                  <span className="bk-panel-title-badge">
                    {selectedDayBookings.length}{' '}
                    {selectedDayBookings.length === 1 ? 'Booking' : 'Bookings'}
                  </span>
                </div>

                {selectedDayBookings.length === 0 ? (
                  <div className="bk-empty-state" style={{ padding: '32px 16px' }}>
                    <div className="bk-empty-icon">
                      <CalendarIcon />
                    </div>
                    <h4>No bookings for this date</h4>
                    <p>
                      Click &quot;New Booking&quot; above to schedule an appointment for this day.
                    </p>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      maxHeight: '440px',
                      overflowY: 'auto',
                      paddingRight: '4px',
                    }}
                  >
                    {selectedDayBookings.map((b) => (
                      <BookingCard
                        key={b.id}
                        booking={b}
                        onEdit={handleOpenEdit}
                        onCancel={handleOpenCancel}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Section: Upcoming Bookings Sequence ("Today", "Tomorrow", "After Tomorrow") */}
          <div className="bk-panel-card bk-upcoming-sequence-card">
            <div className="bk-panel-header">
              <div className="bk-panel-title">
                <ClockIcon />
                <span>Upcoming Bookings Sequence</span>
              </div>
              <span className="bk-panel-title-badge">
                {(data?.upcomingAgenda.today.length || 0) +
                  (data?.upcomingAgenda.tomorrow.length || 0) +
                  (data?.upcomingAgenda.afterTomorrow.length || 0)}{' '}
                Upcoming
              </span>
            </div>

            <UpcomingSequenceList
              agenda={data?.upcomingAgenda}
              onEdit={handleOpenEdit}
              onCancel={handleOpenCancel}
            />
          </div>
        </div>
      )}

      {/* ── Upcoming Only View ────────────────────────────────────────────── */}
      {activeView === 'upcoming_only' && (
        <div className="bk-panel-card" style={{ maxWidth: '900px', margin: '0 auto' }}>
          <div className="bk-panel-header">
            <div className="bk-panel-title">
              <ClockIcon />
              <span>Chronological Upcoming Agenda (Today, Tomorrow, After Tomorrow)</span>
            </div>
          </div>

          <UpcomingSequenceList
            agenda={data?.upcomingAgenda}
            onEdit={handleOpenEdit}
            onCancel={handleOpenCancel}
          />
        </div>
      )}

      {/* ── Table View ────────────────────────────────────────────────────── */}
      {activeView === 'table_view' && (
        <div className="bk-panel-card">
          <div className="bk-panel-header">
            <div className="bk-panel-title">
              <LayersIcon />
              <span>All Matching Reservations ({data?.bookings.length || 0})</span>
            </div>
          </div>

          {data?.bookings.length === 0 ? (
            <div className="bk-empty-state">
              <h4>No reservations found matching your active filters.</h4>
              <p>Try clearing filters or search term.</p>
            </div>
          ) : (
            <div className="bk-table-wrapper">
              <table className="bk-table">
                <thead>
                  <tr>
                    <th>Date & Time</th>
                    <th>Service</th>
                    <th>Staff / Resource</th>
                    <th>Customer / Guest</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.bookings.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{formatDateDisplay(b.startTime)}</div>
                        <div
                          style={{ fontSize: '11px', color: 'var(--theme-elevation-600, #64748b)' }}
                        >
                          {formatTime(b.startTime)} - {formatTime(b.endTime)}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{b.service?.name || '—'}</div>
                        <div
                          style={{ fontSize: '11px', color: 'var(--theme-elevation-600, #64748b)' }}
                        >
                          {b.service?.duration} mins
                        </div>
                      </td>
                      <td>
                        <span className="bk-booking-staff-tag">
                          <UserCheck />
                          {b.resource?.name || 'Unassigned'}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {b.guest?.name || b.customer?.name || 'Guest'}
                        </div>
                        <div
                          style={{ fontSize: '11px', color: 'var(--theme-elevation-600, #64748b)' }}
                        >
                          {b.guest?.phone || b.guest?.email || 'No contact'}
                        </div>
                      </td>
                      <td>
                        <PaymentBadge
                          status={b.paymentStatus}
                          amountPaid={b.amountPaid}
                          remainingBalance={b.remainingBalance}
                          currency={storeDefaultCurrency}
                        />
                      </td>
                      <td>
                        <StatusBadge status={b.status} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(b)}
                            className="bk-btn bk-btn-outline bk-btn-sm"
                            title="Edit / Reschedule"
                          >
                            <Pencil />
                          </button>
                          {b.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleOpenCancel(b)}
                              className="bk-btn bk-btn-danger bk-btn-sm"
                              title="Cancel Booking"
                            >
                              <CircleX />
                            </button>
                          )}
                          <Link
                            href={`/admin/collections/reservations/${b.id}`}
                            className="bk-btn bk-btn-ghost bk-btn-sm"
                            title="Open in Payload Admin"
                            target="_blank"
                          >
                            <ExternalLink />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Edit / Reschedule Modal ───────────────────────────────────────── */}
      {isEditModalOpen && editingBooking && (
        <div className="bk-modal-overlay" onClick={() => setIsEditModalOpen(false)}>
          <div className="bk-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="bk-modal-header">
              <h3>Edit / Reschedule Booking #{editingBooking.id.slice(-6)}</h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="bk-btn bk-btn-ghost bk-btn-sm bk-btn-icon"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit}>
              <div className="bk-modal-body">
                {/* Service & Staff Row */}
                <div className="bk-form-row">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Booked Service *</label>
                    <select
                      value={formServiceId}
                      onChange={(e) => handleServiceChange(e.target.value)}
                      className="bk-select"
                      required
                    >
                      {data?.services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.duration} min
                          {s.formattedPrice ? ` — ${s.formattedPrice}` : ''})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bk-form-group">
                    <label className="bk-form-label">Assigned Staff / Resource</label>
                    <select
                      value={formResourceId}
                      onChange={(e) => setFormResourceId(e.target.value)}
                      className="bk-select"
                    >
                      <option value="">None / Unassigned</option>
                      {data?.resources.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} {r.title ? `(${r.title})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Real-Time Slot Availability & Conflict Inspector */}
                <AdminResourceSlotPicker
                  resourceId={formResourceId}
                  resources={data?.resources || []}
                  serviceId={formServiceId}
                  services={data?.services || []}
                  currentStartTime={formStartTime}
                  currentEndTime={formEndTime}
                  excludeReservationId={editingBooking.id}
                  allBookings={data?.bookings || []}
                  onSelectSlot={(startIso, endIso) => {
                    setFormStartTime(toUtcInputDateTime(startIso))
                    setFormEndTime(toUtcInputDateTime(endIso))
                  }}
                />

                {/* Date & Time Row */}
                <div className="bk-form-row">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Start Date & Time *</label>
                    <input
                      type="datetime-local"
                      value={formStartTime}
                      onChange={(e) => handleStartTimeChange(e.target.value)}
                      className="bk-input"
                      required
                    />
                  </div>

                  <div className="bk-form-group">
                    <label className="bk-form-label">End Date & Time</label>
                    <input
                      type="datetime-local"
                      value={formEndTime}
                      onChange={(e) => setFormEndTime(e.target.value)}
                      className="bk-input"
                    />
                  </div>
                </div>

                {/* Status & Payment Row */}
                <div className="bk-form-row">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Booking Status</label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value)}
                      className="bk-select"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                      <option value="no_show">No Show</option>
                    </select>
                  </div>

                  <div className="bk-form-group">
                    <label className="bk-form-label">Payment Status</label>
                    <select
                      value={formPaymentStatus}
                      onChange={(e) => setFormPaymentStatus(e.target.value)}
                      className="bk-select"
                    >
                      <option value="free">Free (No Charge)</option>
                      <option value="unpaid">Unpaid / Pay on Arrival</option>
                      <option value="deposit_paid">Deposit Paid</option>
                      <option value="fully_paid">Fully Paid</option>
                      <option value="refunded">Refunded</option>
                    </select>
                  </div>
                </div>

                {/* Financial Amounts Row */}
                <div className="bk-form-row">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Amount Paid ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formAmountPaid}
                      onChange={(e) => setFormAmountPaid(Number(e.target.value))}
                      className="bk-input"
                    />
                  </div>

                  <div className="bk-form-group">
                    <label className="bk-form-label">Remaining Balance ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formRemainingBalance}
                      onChange={(e) => setFormRemainingBalance(Number(e.target.value))}
                      className="bk-input"
                    />
                  </div>
                </div>

                {/* Client / Guest Information */}
                <div className="bk-form-group">
                  <label className="bk-form-label">Guest / Client Name</label>
                  <input
                    type="text"
                    value={formGuestName}
                    onChange={(e) => setFormGuestName(e.target.value)}
                    className="bk-input"
                    placeholder="e.g. John Doe"
                  />
                </div>

                <div className="bk-form-row">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Guest Email</label>
                    <input
                      type="email"
                      value={formGuestEmail}
                      onChange={(e) => setFormGuestEmail(e.target.value)}
                      className="bk-input"
                      placeholder="client@example.com"
                    />
                  </div>

                  <div className="bk-form-group">
                    <label className="bk-form-label">Guest Phone</label>
                    <input
                      type="tel"
                      value={formGuestPhone}
                      onChange={(e) => setFormGuestPhone(e.target.value)}
                      className="bk-input"
                      placeholder="+1 (555) 000-0000"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div className="bk-form-group">
                  <label className="bk-form-label">Customer Notes & Requests</label>
                  <textarea
                    value={formCustomerNotes}
                    onChange={(e) => setFormCustomerNotes(e.target.value)}
                    className="bk-textarea"
                    placeholder="Customer preferences, requests, or notes..."
                  />
                </div>

                <div className="bk-form-group">
                  <label className="bk-form-label">Internal Staff & Admin Notes</label>
                  <textarea
                    value={formInternalNotes}
                    onChange={(e) => setFormInternalNotes(e.target.value)}
                    className="bk-textarea"
                    placeholder="Internal clinic/staff notes (not visible to customer)..."
                  />
                </div>
              </div>

              <div className="bk-modal-footer">
                <Link
                  href={`/admin/collections/reservations/${editingBooking.id}`}
                  className="bk-btn bk-btn-ghost bk-btn-sm"
                  target="_blank"
                  style={{ marginRight: 'auto' }}
                >
                  <ExternalLink /> Open Payload Doc
                </Link>

                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={isSubmitting}
                  className="bk-btn bk-btn-outline"
                >
                  Cancel
                </button>

                <button type="submit" disabled={isSubmitting} className="bk-btn bk-btn-primary">
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Cancel Booking Modal ─────────────────────────────────────────── */}
      {isCancelModalOpen && cancellingBooking && (
        <div className="bk-modal-overlay" onClick={() => setIsCancelModalOpen(false)}>
          <div
            className="bk-modal-card"
            style={{ maxWidth: '480px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bk-modal-header">
              <h3 style={{ color: '#dc2626' }}>
                Cancel Booking #{cancellingBooking.id.slice(-6)}?
              </h3>
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="bk-btn bk-btn-ghost bk-btn-sm bk-btn-icon"
              >
                ✕
              </button>
            </div>

            <div className="bk-modal-body">
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--theme-text, #0f172a)' }}>
                Are you sure you want to cancel the booking for{' '}
                <strong>{cancellingBooking.guest?.name || 'Guest'}</strong> scheduled for{' '}
                <strong>{formatDateDisplay(cancellingBooking.startTime)}</strong> at{' '}
                <strong>{formatTime(cancellingBooking.startTime)}</strong>?
              </p>

              <div className="bk-form-group">
                <label className="bk-form-label">Cancellation Reason (Optional)</label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="bk-textarea"
                  placeholder="e.g. Client requested via phone, doctor unavailable..."
                />
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={notifyCustomerOnCancel}
                  onChange={(e) => setNotifyCustomerOnCancel(e.target.checked)}
                />
                <span>Send cancellation email / SMS notification to client</span>
              </label>
            </div>

            <div className="bk-modal-footer">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                disabled={isSubmitting}
                className="bk-btn bk-btn-outline"
              >
                Keep Booking
              </button>

              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={isSubmitting}
                className="bk-btn bk-btn-danger-solid"
              >
                {isSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Create New Booking Modal ─────────────────────────────────────── */}
      {isNewModalOpen && (
        <div className="bk-modal-overlay" onClick={() => setIsNewModalOpen(false)}>
          <div className="bk-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="bk-modal-header">
              <h3>Create New Booking / Appointment</h3>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="bk-btn bk-btn-ghost bk-btn-sm bk-btn-icon"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateBooking}>
              <div className="bk-modal-body">
                <div className="bk-form-row">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Service *</label>
                    <select
                      value={formServiceId}
                      onChange={(e) => handleServiceChange(e.target.value)}
                      className="bk-select"
                      required
                    >
                      <option value="">Select a service...</option>
                      {data?.services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.duration} min
                          {s.formattedPrice ? ` — ${s.formattedPrice}` : ''})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bk-form-group">
                    <label className="bk-form-label">Assigned Staff / Resource</label>
                    <select
                      value={formResourceId}
                      onChange={(e) => setFormResourceId(e.target.value)}
                      className="bk-select"
                    >
                      <option value="">Select staff / resource...</option>
                      {data?.resources.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} {r.title ? `(${r.title})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Real-Time Slot Availability & Conflict Inspector */}
                <AdminResourceSlotPicker
                  resourceId={formResourceId}
                  resources={data?.resources || []}
                  serviceId={formServiceId}
                  services={data?.services || []}
                  currentStartTime={formStartTime}
                  currentEndTime={formEndTime}
                  allBookings={data?.bookings || []}
                  onSelectSlot={(startIso, endIso) => {
                    setFormStartTime(toUtcInputDateTime(startIso))
                    setFormEndTime(toUtcInputDateTime(endIso))
                  }}
                />

                <div className="bk-form-row">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Start Date & Time *</label>
                    <input
                      type="datetime-local"
                      value={formStartTime}
                      onChange={(e) => handleStartTimeChange(e.target.value)}
                      className="bk-input"
                      required
                    />
                  </div>

                  <div className="bk-form-group">
                    <label className="bk-form-label">End Date & Time (Optional)</label>
                    <input
                      type="datetime-local"
                      value={formEndTime}
                      onChange={(e) => setFormEndTime(e.target.value)}
                      className="bk-input"
                    />
                  </div>
                </div>

                <div className="bk-form-group">
                  <label className="bk-form-label">Client Name *</label>
                  <input
                    type="text"
                    value={formGuestName}
                    onChange={(e) => setFormGuestName(e.target.value)}
                    className="bk-input"
                    placeholder="Full client name"
                    required
                  />
                </div>

                <div className="bk-form-row">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Client Phone</label>
                    <input
                      type="tel"
                      value={formGuestPhone}
                      onChange={(e) => setFormGuestPhone(e.target.value)}
                      className="bk-input"
                      placeholder="+1 (555) 123-4567"
                    />
                  </div>

                  <div className="bk-form-group">
                    <label className="bk-form-label">Client Email</label>
                    <input
                      type="email"
                      value={formGuestEmail}
                      onChange={(e) => setFormGuestEmail(e.target.value)}
                      className="bk-input"
                      placeholder="client@example.com"
                    />
                  </div>
                </div>

                <div className="bk-form-row">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Payment Status</label>
                    <select
                      value={formPaymentStatus}
                      onChange={(e) => setFormPaymentStatus(e.target.value)}
                      className="bk-select"
                    >
                      <option value="free">Free (No Charge)</option>
                      <option value="unpaid">Unpaid / Pay on Arrival</option>
                      <option value="deposit_paid">Deposit Paid</option>
                      <option value="fully_paid">Fully Paid</option>
                    </select>
                  </div>

                  <div className="bk-form-group">
                    <label className="bk-form-label">Amount Paid ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formAmountPaid}
                      onChange={(e) => setFormAmountPaid(Number(e.target.value))}
                      className="bk-input"
                    />
                  </div>
                </div>

                <div className="bk-form-group">
                  <label className="bk-form-label">Notes & Comments</label>
                  <textarea
                    value={formCustomerNotes}
                    onChange={(e) => setFormCustomerNotes(e.target.value)}
                    className="bk-textarea"
                    placeholder="Appointment details or special requests..."
                  />
                </div>
              </div>

              <div className="bk-modal-footer">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  disabled={isSubmitting}
                  className="bk-btn bk-btn-outline"
                >
                  Cancel
                </button>

                <button type="submit" disabled={isSubmitting} className="bk-btn bk-btn-primary">
                  {isSubmitting ? 'Creating...' : 'Create Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Subcomponents
// ---------------------------------------------------------------------------

function UpcomingSequenceList({
  agenda,
  onEdit,
  onCancel,
}: {
  agenda?: {
    today: AdminBookingItem[]
    tomorrow: AdminBookingItem[]
    afterTomorrow: AdminBookingItem[]
    nextSevenDays: AdminBookingItem[]
  }
  onEdit: (b: AdminBookingItem) => void
  onCancel: (b: AdminBookingItem) => void
}) {
  const { formatDate: formatAdminDateOnly } = useAdminDateDisplay()
  const formatDayHeader = (date: Date) => formatAdminDateOnly(date, { timeZone: 'UTC' })
  if (!agenda) return null

  const todayCount = agenda.today.length
  const tomorrowCount = agenda.tomorrow.length
  const afterTomorrowCount = agenda.afterTomorrow.length
  const nextSevenCount = agenda.nextSevenDays.length

  const totalUpcoming = todayCount + tomorrowCount + afterTomorrowCount + nextSevenCount

  if (totalUpcoming === 0) {
    return (
      <div className="bk-empty-state">
        <div className="bk-empty-icon">
          <ClockIcon />
        </div>
        <h4>No upcoming bookings scheduled</h4>
        <p>
          Bookings scheduled for today, tomorrow, and after tomorrow will appear here sequentially.
        </p>
      </div>
    )
  }

  const nowUtc = new Date()
  const todayDate = new Date(
    Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate()),
  )
  const tomorrowDate = new Date(
    Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate() + 1),
  )
  const afterTomorrowDate = new Date(
    Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate() + 2),
  )

  return (
    <div className="bk-agenda-section">
      {/* 1. Today Group */}
      <div className="bk-agenda-group">
        <div className="bk-agenda-group-header">
          <div className="bk-agenda-group-title">
            <span className="bk-agenda-chip bk-chip-today">TODAY</span>
            <span>{formatDayHeader(todayDate)}</span>
          </div>
          <span className="bk-agenda-group-count">
            {todayCount} {todayCount === 1 ? 'Appointment' : 'Appointments'}
          </span>
        </div>

        {todayCount === 0 ? (
          <div style={{ fontSize: '12px', color: '#64748b', padding: '8px 12px' }}>
            No appointments scheduled for today.
          </div>
        ) : (
          agenda.today.map((b) => (
            <BookingCard key={b.id} booking={b} onEdit={onEdit} onCancel={onCancel} />
          ))
        )}
      </div>

      {/* 2. Tomorrow Group */}
      <div className="bk-agenda-group">
        <div className="bk-agenda-group-header">
          <div className="bk-agenda-group-title">
            <span className="bk-agenda-chip bk-chip-tomorrow">TOMORROW</span>
            <span>{formatDayHeader(tomorrowDate)}</span>
          </div>
          <span className="bk-agenda-group-count">
            {tomorrowCount} {tomorrowCount === 1 ? 'Appointment' : 'Appointments'}
          </span>
        </div>

        {tomorrowCount === 0 ? (
          <div style={{ fontSize: '12px', color: '#64748b', padding: '8px 12px' }}>
            No appointments scheduled for tomorrow.
          </div>
        ) : (
          agenda.tomorrow.map((b) => (
            <BookingCard key={b.id} booking={b} onEdit={onEdit} onCancel={onCancel} />
          ))
        )}
      </div>

      {/* 3. After Tomorrow (In 2 Days) Group */}
      <div className="bk-agenda-group">
        <div className="bk-agenda-group-header">
          <div className="bk-agenda-group-title">
            <span className="bk-agenda-chip bk-chip-after-tomorrow">AFTER TOMORROW</span>
            <span>{formatDayHeader(afterTomorrowDate)}</span>
          </div>
          <span className="bk-agenda-group-count">
            {afterTomorrowCount} {afterTomorrowCount === 1 ? 'Appointment' : 'Appointments'}
          </span>
        </div>

        {afterTomorrowCount === 0 ? (
          <div style={{ fontSize: '12px', color: '#64748b', padding: '8px 12px' }}>
            No appointments scheduled for after tomorrow.
          </div>
        ) : (
          agenda.afterTomorrow.map((b) => (
            <BookingCard key={b.id} booking={b} onEdit={onEdit} onCancel={onCancel} />
          ))
        )}
      </div>

      {/* 4. Coming Soon (Next 7 Days) */}
      {nextSevenCount > 0 && (
        <div className="bk-agenda-group">
          <div className="bk-agenda-group-header">
            <div className="bk-agenda-group-title">
              <span className="bk-agenda-chip bk-chip-coming-soon">NEXT 7 DAYS</span>
              <span>Upcoming Later This Week</span>
            </div>
            <span className="bk-agenda-group-count">
              {nextSevenCount} {nextSevenCount === 1 ? 'Appointment' : 'Appointments'}
            </span>
          </div>

          {agenda.nextSevenDays.map((b) => (
            <BookingCard key={b.id} booking={b} onEdit={onEdit} onCancel={onCancel} />
          ))}
        </div>
      )}
    </div>
  )
}

function BookingCard({
  booking,
  onEdit,
  onCancel,
}: {
  booking: AdminBookingItem
  onEdit: (b: AdminBookingItem) => void
  onCancel: (b: AdminBookingItem) => void
}) {
  const { formatTime: formatAdminTimeOnly } = useAdminDateDisplay()
  const formatTime = (iso: string) => formatAdminTimeOnly(iso, { timeZone: 'UTC' })
  const guestName = booking.guest?.name || booking.customer?.name || 'Walk-in Client'
  const contact = booking.guest?.phone || booking.guest?.email || booking.customer?.email

  return (
    <div className="bk-booking-card">
      <div className="bk-booking-card-top">
        <div className="bk-booking-time-badge">
          <ClockIcon />
          <span>
            {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
          </span>
          <span style={{ opacity: 0.7, fontSize: '11px' }}>
            ({booking.service?.duration || 30}m)
          </span>
        </div>

        <div className="bk-booking-badges">
          <StatusBadge status={booking.status} />
          <PaymentBadge
            status={booking.paymentStatus}
            amountPaid={booking.amountPaid}
            remainingBalance={booking.remainingBalance}
          />
        </div>
      </div>

      <h4 className="bk-booking-service-title">{booking.service?.name || 'Service Appointment'}</h4>

      <div className="bk-booking-meta-row">
        <div className="bk-booking-meta-item">
          <UserIcon style={{ color: '#64748b' }} />
          <strong>{guestName}</strong>
          {contact && <span style={{ color: '#64748b', fontSize: '11px' }}>({contact})</span>}
        </div>

        {booking.resource && (
          <span className="bk-booking-staff-tag">
            <UserCheck style={{ color: '#3b82f6' }} />
            <span>{booking.resource.name}</span>
            {booking.resource.title && (
              <span style={{ opacity: 0.6, fontSize: '10px' }}>({booking.resource.title})</span>
            )}
          </span>
        )}
      </div>

      {booking.customerNotes && (
        <div className="bk-booking-notes" style={{ whiteSpace: 'pre-wrap' }}>
          <strong>Client Note:</strong> {booking.customerNotes}
        </div>
      )}

      <div className="bk-booking-actions">
        <button
          type="button"
          onClick={() => onEdit(booking)}
          className="bk-btn bk-btn-outline bk-btn-sm"
        >
          <Pencil />
          Edit / Change
        </button>

        {booking.status !== 'cancelled' && (
          <button
            type="button"
            onClick={() => onCancel(booking)}
            className="bk-btn bk-btn-danger bk-btn-sm"
          >
            <CircleX />
            Cancel
          </button>
        )}

        <Link
          href={`/admin/collections/reservations/${booking.id}`}
          className="bk-btn bk-btn-ghost bk-btn-sm bk-btn-icon"
          title="Open in Payload CMS"
          target="_blank"
        >
          <ExternalLink />
        </Link>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'confirmed':
      return <span className="bk-badge bk-badge-confirmed">● Confirmed</span>
    case 'pending':
      return <span className="bk-badge bk-badge-pending">● Pending</span>
    case 'completed':
      return <span className="bk-badge bk-badge-completed">● Completed</span>
    case 'cancelled':
      return <span className="bk-badge bk-badge-cancelled">● Cancelled</span>
    case 'no_show':
      return <span className="bk-badge bk-badge-no-show">● No Show</span>
    default:
      return <span className="bk-badge">{status}</span>
  }
}

function PaymentBadge({
  status,
  amountPaid,
  remainingBalance,
  currency,
}: {
  status: string
  amountPaid?: number
  remainingBalance?: number
  currency?: string
}) {
  const { defaultCurrency } = useAdminStoreCurrency(currency)
  const curr = (currency || defaultCurrency || 'USD').trim().toUpperCase()
  const paidText =
    amountPaid && amountPaid > 0
      ? ` (${formatAmount(toSmallestUnit(amountPaid, curr), curr)})`
      : ''
  const effectiveStatus = resolveEffectiveReservationPaymentStatus({
    paymentStatus: status,
    amountPaid,
    remainingBalance,
  })

  switch (effectiveStatus) {
    case 'free':
      return <span className="bk-badge bk-badge-confirmed">Free</span>
    case 'fully_paid':
      return <span className="bk-badge bk-badge-fully-paid">Paid{paidText}</span>
    case 'deposit_paid':
      return <span className="bk-badge bk-badge-deposit-paid">Deposit Paid{paidText}</span>
    case 'unpaid':
      return <span className="bk-badge bk-badge-unpaid">Pay on Arrival</span>
    case 'refunded':
      return <span className="bk-badge bk-badge-refunded">Refunded</span>
    default:
      return <span className="bk-badge">{status}</span>
  }
}

// ---------------------------------------------------------------------------
// Smart Resource Availability & Conflict-Free Slot Picker
// ---------------------------------------------------------------------------

function AdminResourceSlotPicker({
  resourceId,
  resources,
  serviceId,
  services,
  currentStartTime,
  currentEndTime,
  excludeReservationId,
  allBookings,
  onSelectSlot,
}: {
  resourceId: string
  resources: AdminResourceOptionIcon[]
  serviceId: string
  services: AdminServiceOptionIcon[]
  currentStartTime: string
  currentEndTime: string
  excludeReservationId?: string
  allBookings?: AdminBookingItem[]
  onSelectSlot: (startTimeIso: string, endTimeIso: string) => void
}) {
  const { formatTime: formatAdminTimeOnly } = useAdminDateDisplay()
  const dateFromStart =
    currentStartTime && currentStartTime.length >= 10 ? currentStartTime.slice(0, 10) : ''
  const [selectedDateOverride, setSelectedDateOverride] = useState<string>('')

  const activeDate = useMemo(() => {
    if (selectedDateOverride) return selectedDateOverride
    if (dateFromStart) return dateFromStart
    const today = new Date()
    return `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-${String(today.getUTCDate()).padStart(2, '0')}`
  }, [selectedDateOverride, dateFromStart])

  const [availability, setAvailability] = useState<ResourceDayAvailabilityIcon | null>(null)
  const [loading, setLoading] = useState<boolean>(false)

  // Service duration
  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId),
    [services, serviceId],
  )
  const serviceDuration = selectedService?.duration || 30

  // Selected Resource
  const selectedResource = useMemo(
    () => resources.find((r) => r.id === resourceId),
    [resources, resourceId],
  )

  // Fetch slot availability cleanly inside effect
  useEffect(() => {
    let isMounted = true

    getResourceDayAvailabilityActionIcon({
      resourceId: resourceId || null,
      date: activeDate,
      serviceDuration,
      excludeReservationId,
    }).then((res) => {
      if (isMounted) {
        if (res.success && res.data) {
          setAvailability(res.data)
        }
        setLoading(false)
      }
    })

    return () => {
      isMounted = false
    }
  }, [resourceId, activeDate, serviceDuration, excludeReservationId])

  // Date Navigation handlers
  const handlePrevDay = () => {
    const [y, m, d] = activeDate.split('-').map(Number)
    const prev = new Date(Date.UTC(y, m - 1, d - 1))
    const str = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}-${String(prev.getUTCDate()).padStart(2, '0')}`
    setSelectedDateOverride(str)
  }

  const handleNextDay = () => {
    const [y, m, d] = activeDate.split('-').map(Number)
    const next = new Date(Date.UTC(y, m - 1, d + 1))
    const str = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`
    setSelectedDateOverride(str)
  }

  const handleToday = () => {
    const today = new Date()
    const str = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-${String(today.getUTCDate()).padStart(2, '0')}`
    setSelectedDateOverride(str)
  }

  // Quick Book Next Available Slot
  const handleBookNextSlot = () => {
    if (!availability?.nextAvailableSlot) return
    const next = availability.nextAvailableSlot
    setSelectedDateOverride(next.date)
    onSelectSlot(next.startTimeIso, next.endTimeIso)
  }

  // Check active conflict with currentStartTime & currentEndTime
  const conflict = useMemo(() => {
    if (!currentStartTime || !availability?.slots) return null
    const startIso = fromUtcInputDateTime(currentStartTime)
    if (!startIso) return null
    const currentSlot = availability.slots.find((s) => s.startTimeIso === startIso)
    if (currentSlot?.conflictBooking) {
      return currentSlot.conflictBooking
    }
    return null
  }, [currentStartTime, availability])

  // Group slots by time period (Morning, Afternoon, Evening)
  const groupedSlots = useMemo(() => {
    if (!availability?.slots) return { morning: [], afternoon: [], evening: [] }
    const morning: ResourceTimeSlotIcon[] = []
    const afternoon: ResourceTimeSlotIcon[] = []
    const evening: ResourceTimeSlotIcon[] = []

    for (const slot of availability.slots) {
      const hour = parseInt(slot.time.split(':')[0], 10)
      if (hour < 12) {
        morning.push(slot)
      } else if (hour < 17) {
        afternoon.push(slot)
      } else {
        evening.push(slot)
      }
    }

    return { morning, afternoon, evening }
  }, [availability])

  const selectedSlotIso = fromUtcInputDateTime(currentStartTime) || ''

  return (
    <div className="bk-slot-picker-wrapper">
      {/* Header */}
      <div className="bk-slot-picker-header">
        <div className="bk-slot-picker-title">
          <ClockIcon style={{ color: '#3b82f6' }} />
          <span>Real-Time Slot Availability & Conflict Inspector</span>
        </div>
        <div style={{ fontSize: '12px', color: 'var(--theme-elevation-600, #64748b)' }}>
          {selectedResource ? (
            <span>
              Staff: <strong>{selectedResource.name}</strong> ({serviceDuration} min slots)
            </span>
          ) : (
            <span>All Staff ({serviceDuration} min slots)</span>
          )}
        </div>
      </div>

      {/* Next Available Slot Quick Banner */}
      {availability?.nextAvailableSlot && (
        <div className="bk-slot-quick-banner">
          <div className="bk-slot-quick-info">
            <span className="bk-slot-quick-badge">
              <Sparkles /> Next Opening
            </span>
            <span>
              <strong>{availability.nextAvailableSlot.formattedDate}</strong> at{' '}
              <strong>{availability.nextAvailableSlot.formattedTime}</strong> (
              {selectedResource?.name || 'Any Staff'})
            </span>
          </div>
          <button
            type="button"
            onClick={handleBookNextSlot}
            className="bk-btn bk-btn-primary bk-btn-sm"
          >
            ⚡ Book Next Free Slot
          </button>
        </div>
      )}

      {/* Date Navigation */}
      <div className="bk-slot-day-nav">
        <button
          type="button"
          onClick={handlePrevDay}
          className="bk-btn bk-btn-outline bk-btn-sm"
          title="Previous Day"
        >
          <ChevronLeft /> Prev Day
        </button>

        <div className="bk-slot-day-info">
          <div className="bk-slot-day-title">{availability?.formattedDate || activeDate}</div>
          <div className="bk-slot-day-subtitle">
            <input
              type="date"
              value={activeDate}
              onChange={(e) => e.target.value && setSelectedDateOverride(e.target.value)}
              className="bk-input"
              style={{ padding: '2px 8px', height: '26px', fontSize: '11px', width: 'auto' }}
            />
            {availability && (
              <span>
                •{' '}
                <span style={{ color: '#16a34a', fontWeight: 700 }}>
                  {availability.availableSlotsCount} Open
                </span>
                {availability.bookedSlotsCount > 0 && (
                  <span style={{ color: '#dc2626', fontWeight: 600 }}>
                    {' '}
                    / {availability.bookedSlotsCount} Booked
                  </span>
                )}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button type="button" onClick={handleToday} className="bk-btn bk-btn-ghost bk-btn-sm">
            Today
          </button>
          <button
            type="button"
            onClick={handleNextDay}
            className="bk-btn bk-btn-outline bk-btn-sm"
            title="Next Day"
          >
            Next Day <ChevronRight />
          </button>
        </div>
      </div>

      {/* Real-time Conflict Alert or Free Slot Confirmation */}
      {conflict ? (
        <div className="bk-conflict-alert">
          <CircleAlert className="bk-conflict-alert-icon" />
          <div>
            <strong>Double Booking Conflict Warning!</strong>
            <div>
              {selectedResource?.name || 'Selected specialist'} already has an active appointment
              with <strong>{conflict.clientName}</strong> for{' '}
              <strong>{conflict.serviceName}</strong> ({formatAdminTimeOnly(conflict.startTime)} –{' '}
              {formatAdminTimeOnly(conflict.endTime)}).
            </div>
            <div style={{ marginTop: '4px', fontSize: '11px', opacity: 0.9 }}>
              Please select one of the available green time slots below to avoid overlapping
              bookings.
            </div>
          </div>
        </div>
      ) : currentStartTime ? (
        <div className="bk-available-indicator">
          <CircleCheck style={{ color: '#16a34a', fontSize: '16px' }} />
          <span>Selected time slot is confirmed available with no conflicts!</span>
        </div>
      ) : null}

      {/* Slots Grid */}
      {loading ? (
        <div
          style={{
            padding: '20px',
            textAlign: 'center',
            color: 'var(--theme-elevation-600, #64748b)',
            fontSize: '13px',
          }}
        >
          <RefreshCw
            className="bk-spin"
            style={{ display: 'inline-block', marginRight: '6px' }}
          />
          Checking staff availability and slots...
        </div>
      ) : availability?.slots.length === 0 ? (
        <div
          style={{
            padding: '16px',
            textAlign: 'center',
            color: 'var(--theme-elevation-600, #64748b)',
            fontSize: '13px',
            background: 'var(--theme-elevation-100, #ffffff)',
            borderRadius: '8px',
          }}
        >
          No scheduled operating hours for this staff member on this day.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Morning */}
          {groupedSlots.morning.length > 0 && (
            <div className="bk-slot-period-group">
              <div className="bk-slot-period-label">
                <span>🌅 Morning (09:00 AM – 12:00 PM)</span>
              </div>
              <div className="bk-slot-grid">
                {groupedSlots.morning.map((slot) => {
                  const isSelected = selectedSlotIso === slot.startTimeIso
                  const isAvailable = slot.status === 'available'
                  const isCurrent = slot.status === 'current'
                  const isBooked = slot.status === 'booked'

                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={slot.status === 'past' || isBooked}
                      onClick={() => onSelectSlot(slot.startTimeIso, slot.endTimeIso)}
                      className={`bk-slot-btn ${
                        isSelected
                          ? 'bk-slot-btn-selected'
                          : isCurrent
                            ? 'bk-slot-btn-current'
                            : isBooked
                              ? 'bk-slot-btn-booked'
                              : isAvailable
                                ? 'bk-slot-btn-available'
                                : 'bk-slot-btn-past'
                      }`}
                      title={
                        isBooked
                          ? `Booked: ${slot.conflictBooking?.clientName || 'Patient'}`
                          : isCurrent
                            ? 'Current slot of this booking'
                            : `Available slot: ${slot.formattedTime}`
                      }
                    >
                      <span>{slot.formattedTime}</span>
                      <span className="bk-slot-btn-sublabel">
                        {isSelected
                          ? '✓ Selected'
                          : isCurrent
                            ? 'Current'
                            : isBooked
                              ? `Busy (${slot.conflictBooking?.clientName?.split(' ')[0] || 'Booked'})`
                              : isAvailable
                                ? 'Free'
                                : 'Past'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Afternoon */}
          {groupedSlots.afternoon.length > 0 && (
            <div className="bk-slot-period-group">
              <div className="bk-slot-period-label">
                <span>☀️ Afternoon (12:00 PM – 05:00 PM)</span>
              </div>
              <div className="bk-slot-grid">
                {groupedSlots.afternoon.map((slot) => {
                  const isSelected = selectedSlotIso === slot.startTimeIso
                  const isAvailable = slot.status === 'available'
                  const isCurrent = slot.status === 'current'
                  const isBooked = slot.status === 'booked'

                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={slot.status === 'past' || isBooked}
                      onClick={() => onSelectSlot(slot.startTimeIso, slot.endTimeIso)}
                      className={`bk-slot-btn ${
                        isSelected
                          ? 'bk-slot-btn-selected'
                          : isCurrent
                            ? 'bk-slot-btn-current'
                            : isBooked
                              ? 'bk-slot-btn-booked'
                              : isAvailable
                                ? 'bk-slot-btn-available'
                                : 'bk-slot-btn-past'
                      }`}
                      title={
                        isBooked
                          ? `Booked: ${slot.conflictBooking?.clientName || 'Patient'}`
                          : isCurrent
                            ? 'Current slot of this booking'
                            : `Available slot: ${slot.formattedTime}`
                      }
                    >
                      <span>{slot.formattedTime}</span>
                      <span className="bk-slot-btn-sublabel">
                        {isSelected
                          ? '✓ Selected'
                          : isCurrent
                            ? 'Current'
                            : isBooked
                              ? `Busy (${slot.conflictBooking?.clientName?.split(' ')[0] || 'Booked'})`
                              : isAvailable
                                ? 'Free'
                                : 'Past'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Evening */}
          {groupedSlots.evening.length > 0 && (
            <div className="bk-slot-period-group">
              <div className="bk-slot-period-label">
                <span>🌙 Evening (05:00 PM onwards)</span>
              </div>
              <div className="bk-slot-grid">
                {groupedSlots.evening.map((slot) => {
                  const isSelected = selectedSlotIso === slot.startTimeIso
                  const isAvailable = slot.status === 'available'
                  const isCurrent = slot.status === 'current'
                  const isBooked = slot.status === 'booked'

                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={slot.status === 'past' || isBooked}
                      onClick={() => onSelectSlot(slot.startTimeIso, slot.endTimeIso)}
                      className={`bk-slot-btn ${
                        isSelected
                          ? 'bk-slot-btn-selected'
                          : isCurrent
                            ? 'bk-slot-btn-current'
                            : isBooked
                              ? 'bk-slot-btn-booked'
                              : isAvailable
                                ? 'bk-slot-btn-available'
                                : 'bk-slot-btn-past'
                      }`}
                      title={
                        isBooked
                          ? `Booked: ${slot.conflictBooking?.clientName || 'Patient'}`
                          : isCurrent
                            ? 'Current slot of this booking'
                            : `Available slot: ${slot.formattedTime}`
                      }
                    >
                      <span>{slot.formattedTime}</span>
                      <span className="bk-slot-btn-sublabel">
                        {isSelected
                          ? '✓ Selected'
                          : isCurrent
                            ? 'Current'
                            : isBooked
                              ? `Busy (${slot.conflictBooking?.clientName?.split(' ')[0] || 'Booked'})`
                              : isAvailable
                                ? 'Free'
                                : 'Past'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default BookingsCalendarView
