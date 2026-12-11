'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useSession } from '@/auth/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import {
  AsaasButton,
  AsaasInput,
  MediaRenderer,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/ui'
import {
  Calendar,
  Clock,
  User,
  CheckCircle2,
  AlertCircle,
  XCircle,
  RotateCcw,
  CalendarCheck,
  CalendarX,
  ChevronRight,
  ChevronLeft,
  Loader2,
  CalendarPlus,
  Share2,
  DollarSign,
  FileText,
  X,
} from 'lucide-react'
import { cn, toSmallestUnit, formatAmount } from '@/core'
import {
  getUserBookingByIdAction,
  userCancelBookingAction,
  userRescheduleBookingAction,
  type UserReservationItem,
} from '@/reservations/actions/userBooking.action'
import { getBookingPaymentStatusLabel } from '@/reservations/utils/servicePayment'

export interface BookingDetailClientProps {
  bookingId?: string
  bannerNode?: React.ReactNode
  titleNode?: React.ReactNode
  subtitleNode?: React.ReactNode
  allowReschedule?: boolean
  allowCancel?: boolean
  showAddToCalendar?: boolean
  alternateBgColor?: boolean
}

export const BookingDetailClient: React.FC<BookingDetailClientProps> = ({
  bookingId: propBookingId,
  bannerNode,
  titleNode,
  subtitleNode,
  allowReschedule = true,
  allowCancel = true,
  showAddToCalendar = true,
  alternateBgColor = false,
}) => {
  const searchParams = useSearchParams()
  const resolvedBookingId = propBookingId || searchParams?.get('id') || ''

  const { data: session, isPending: sessionLoading } = useSession()
  const { dir, locale, currency } = useLocale()
  const appSettings = useOptionalAppSettings()
  const isRtl = dir === 'rtl'
  const loginPath = `/${(appSettings?.loginSlug || 'login').trim().replace(/^\/+/, '')}`
  const bookingsPath = `/${(appSettings?.bookingsSlug || 'bookings').trim().replace(/^\/+/, '')}`
  const bookingDetailPath = `/${(appSettings?.bookingDetailSlug || 'booking-detail').trim().replace(/^\/+/, '')}`

  const [booking, setBooking] = useState<UserReservationItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Reschedule state
  const [showRescheduleModal, setShowRescheduleModal] = useState(false)
  const [newDate, setNewDate] = useState('')
  const [newTime, setNewTime] = useState('10:00')
  const [rescheduleNotes, setRescheduleNotes] = useState('')
  const [submittingReschedule, setSubmittingReschedule] = useState(false)
  const [rescheduleError, setRescheduleError] = useState<string | null>(null)

  // Cancel state
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [submittingCancel, setSubmittingCancel] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)

  // Feedback notification
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  )

  // Fetch booking details
  const loadBooking = useCallback(async () => {
    if (!resolvedBookingId || !session?.user) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const res = await getUserBookingByIdAction({ bookingId: resolvedBookingId })
    if (res.success && res.booking) {
      setBooking(res.booking)
    } else {
      setError(res.error || 'Failed to load booking details.')
    }
    setLoading(false)
  }, [resolvedBookingId, session?.user])

  useEffect(() => {
    loadBooking()
  }, [loadBooking])

  // Handle Reschedule submit
  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!booking || !newDate || !newTime) return

    setSubmittingReschedule(true)
    setRescheduleError(null)

    const fullStartTime = new Date(`${newDate}T${newTime}:00.000Z`).toISOString()

    const res = await userRescheduleBookingAction({
      reservationId: booking.id,
      newStartTime: fullStartTime,
      notes: rescheduleNotes,
    })

    setSubmittingReschedule(false)

    if (res.success) {
      setShowRescheduleModal(false)
      setFeedback({
        type: 'success',
        message:
          locale === 'ar'
            ? 'تمت إعادة جدولة الموعد بنجاح!'
            : 'Appointment rescheduled successfully!',
      })
      loadBooking()
    } else {
      setRescheduleError(res.error || 'Failed to reschedule appointment.')
    }
  }

  // Handle Cancel submit
  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!booking) return

    setSubmittingCancel(true)
    setCancelError(null)

    const res = await userCancelBookingAction({
      reservationId: booking.id,
      reason: cancelReason,
    })

    setSubmittingCancel(false)

    if (res.success) {
      setShowCancelModal(false)
      setCancelReason('')
      setFeedback({
        type: 'success',
        message: locale === 'ar' ? 'تم إلغاء الموعد بنجاح.' : 'Booking cancelled successfully.',
      })
      loadBooking()
    } else {
      setCancelError(res.error || 'Failed to cancel appointment.')
    }
  }

  // Add to Calendar: Google Calendar URL
  const getGoogleCalendarUrl = () => {
    if (!booking) return '#'
    const title = encodeURIComponent(booking.service?.name || 'Appointment')
    const start = new Date(booking.startTime).toISOString().replace(/-|:|\.\d\d\d/g, '')
    const end = booking.endTime
      ? new Date(booking.endTime).toISOString().replace(/-|:|\.\d\d\d/g, '')
      : start
    const details = encodeURIComponent(
      `Appointment with ${booking.resource?.name || 'Specialist'}. Notes: ${booking.customerNotes || 'None'}`,
    )
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${start}/${end}&details=${details}`
  }

  // Add to Calendar: Download ICS File
  const downloadIcsFile = () => {
    if (!booking) return
    const title = booking.service?.name || 'Appointment'
    const start = new Date(booking.startTime).toISOString().replace(/-|:|\.\d\d\d/g, '')
    const end = booking.endTime
      ? new Date(booking.endTime).toISOString().replace(/-|:|\.\d\d\d/g, '')
      : start
    const description = `Appointment with ${booking.resource?.name || 'Specialist'}`

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Asaas Foundation//Appointments//EN',
      'BEGIN:VEVENT',
      `UID:booking-${booking.id}@asaas`,
      `DTSTAMP:${new Date().toISOString().replace(/-|:|\.\d\d\d/g, '')}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${description}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' })
    const link = document.createElement('a')
    link.href = window.URL.createObjectURL(blob)
    link.setAttribute('download', `appointment-${booking.id}.ics`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Localized date formatting
  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '-'
    const d = new Date(dateStr)
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(d)
  }

  // Future check
  const isFuture = booking ? new Date(booking.startTime).getTime() > Date.now() : false
  const eligibleForChanges =
    booking && booking.status !== 'cancelled' && booking.status !== 'completed' && isFuture

  // ── Render Guard ──────────────────────────────────────────────────────────
  if (sessionLoading || loading) {
    return (
      <section
        className={cn(
          'py-12 sm:py-16 transition-colors',
          alternateBgColor ? 'theme-alt-bg' : 'bg-background',
        )}
        dir={dir}
      >
        <div className="container mx-auto max-w-4xl px-4 sm:px-6">
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm">
            <Loader2 className="size-8 animate-spin mx-auto text-primary" />
            <p className="mt-3 text-sm text-muted-foreground font-medium">
              {locale === 'ar' ? 'جاري تحميل تفاصيل الموعد...' : 'Loading appointment details...'}
            </p>
          </div>
        </div>
      </section>
    )
  }

  if (!session?.user) {
    return (
      <section
        className={cn(
          'py-12 sm:py-16 transition-colors',
          alternateBgColor ? 'theme-alt-bg' : 'bg-background',
        )}
        dir={dir}
      >
        <div className="container mx-auto max-w-xl px-4 sm:px-6 text-center">
          <div className="rounded-3xl border border-border bg-card p-8 sm:p-12 shadow-sm flex flex-col items-center gap-5">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Calendar className="size-8" />
            </div>
            <div>
              <h2 className="text-2xl font-heading font-bold text-foreground">
                {locale === 'ar' ? 'تفاصيل الموعد' : 'Appointment Details'}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {locale === 'ar'
                  ? 'يرجى تسجيل الدخول إلى حسابك لعرض تفاصيل هذا الموعد وإدارته.'
                  : 'Please sign in to view the complete details and manage this appointment.'}
              </p>
            </div>
            <AsaasButton
              href={`${loginPath}?callbackUrl=${encodeURIComponent(resolvedBookingId ? `${bookingDetailPath}?id=${resolvedBookingId}` : bookingsPath)}`}
              variant="primary"
              size="medium"
              label={locale === 'ar' ? 'تسجيل الدخول' : 'Sign In to Your Account'}
              className="w-full justify-center"
              dir={dir}
            />
          </div>
        </div>
      </section>
    )
  }

  if (!booking || error) {
    return (
      <section
        className={cn(
          'py-12 sm:py-16 transition-colors',
          alternateBgColor ? 'theme-alt-bg' : 'bg-background',
        )}
        dir={dir}
      >
        <div className="container mx-auto max-w-xl px-4 sm:px-6 text-center">
          <div className="rounded-3xl border border-border bg-card p-10 shadow-sm flex flex-col items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <CalendarX className="size-7 opacity-50" />
            </div>
            <h3 className="text-lg font-bold text-foreground">
              {locale === 'ar' ? 'لم يتم العثور على الموعد' : 'Appointment Not Found'}
            </h3>
            <p className="text-xs text-muted-foreground">
              {error ||
                (locale === 'ar'
                  ? 'تعذر العثور على بيانات الموعد المطلوب، ربما تم حذفه أو ليس لديك صلاحية الوصول إليه.'
                  : 'Unable to locate this appointment. It may have been deleted or you do not have permission.')}
            </p>
            <AsaasButton
              href={bookingsPath}
              variant="outline"
              size="small"
              label={locale === 'ar' ? 'العودة لقائمة المواعيد' : 'Back to Appointments'}
              dir={dir}
            />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      className={cn(
        'py-12 sm:py-16 transition-colors',
        alternateBgColor ? 'theme-alt-bg' : 'bg-background',
      )}
      dir={dir}
    >
      <div className="container mx-auto max-w-4xl px-4 sm:px-6">
        {bannerNode}

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link
                href={bookingsPath}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                {isRtl ? (
                  <ChevronRight className="size-3.5" />
                ) : (
                  <ChevronLeft className="size-3.5" />
                )}
                {locale === 'ar' ? 'العودة لكافة المواعيد' : 'Back to appointments'}
              </Link>
            </div>
            {titleNode || (
              <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
                {booking.service?.name ||
                  (locale === 'ar' ? 'تفاصيل الموعد' : 'Appointment Details')}
              </h1>
            )}
            {subtitleNode || (
              <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                {locale === 'ar' ? 'معرّف الحجز:' : 'Booking Reference:'}{' '}
                {booking.bookingReference || `#${booking.id.slice(-8).toUpperCase()}`}
              </p>
            )}
          </div>

          {/* Quick Actions in Header */}
          <div className="flex items-center gap-2">
            {showAddToCalendar && booking.status !== 'cancelled' && (
              <div className="relative flex items-center gap-2">
                <a
                  href={getGoogleCalendarUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-all shadow-sm"
                >
                  <CalendarPlus className="size-3.5 text-primary" />
                  <span>Google Calendar</span>
                </a>
                <button
                  onClick={downloadIcsFile}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-all shadow-sm"
                  title="Apple Calendar / Outlook / iCal"
                >
                  <span>.iCal</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── Feedback Notification ───────────────────────────────────────── */}
        {feedback && (
          <div
            className={cn(
              'mb-6 flex items-center justify-between rounded-2xl p-4 text-sm border',
              feedback.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
            )}
          >
            <span>{feedback.message}</span>
            <button
              onClick={() => setFeedback(null)}
              className="text-xs font-semibold hover:opacity-75 transition-opacity"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* ── Main Appointment Breakdown Card ─────────────────────────────── */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-10 shadow-sm space-y-8">
          {/* Status banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
            <div className="flex items-center gap-3">
              {booking.status === 'confirmed' ? (
                <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="size-6" />
                </div>
              ) : booking.status === 'cancelled' ? (
                <div className="flex size-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  <XCircle className="size-6" />
                </div>
              ) : (
                <div className="flex size-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Clock className="size-6" />
                </div>
              )}
              <div>
                <span className="text-xs uppercase tracking-wider font-bold text-muted-foreground">
                  {locale === 'ar' ? 'حالة الموعد' : 'Booking Status'}
                </span>
                <h3 className="text-lg font-bold text-foreground capitalize">
                  {booking.status === 'confirmed'
                    ? locale === 'ar'
                      ? 'مؤكد ومجدول'
                      : 'Confirmed & Scheduled'
                    : booking.status === 'cancelled'
                      ? locale === 'ar'
                        ? 'تم الإلغاء'
                        : 'Cancelled'
                      : locale === 'ar'
                        ? 'قيد الانتظار'
                        : 'Pending Confirmation'}
                </h3>
              </div>
            </div>

            <div className="text-sm font-semibold text-muted-foreground">
              {locale === 'ar' ? 'تاريخ الحجز:' : 'Booked on:'}{' '}
              {new Date(booking.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US')}
            </div>
          </div>

          {/* Timing details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-border/80 bg-muted/20 p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Calendar className="size-4 text-primary" />
                <span>{locale === 'ar' ? 'الموعد المحدد' : 'Scheduled Time'}</span>
              </div>
              <p className="text-base sm:text-lg font-bold text-foreground">
                {formatDateTime(booking.startTime)}
              </p>
              {booking.service?.duration && (
                <p className="text-xs text-muted-foreground">
                  {locale === 'ar' ? 'المدة التقديرية:' : 'Duration:'} {booking.service.duration}{' '}
                  {locale === 'ar' ? 'دقيقة' : 'minutes'}
                </p>
              )}
            </div>

            {/* Specialist / Resource */}
            <div className="rounded-2xl border border-border/80 bg-muted/20 p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <User className="size-4 text-primary" />
                <span>{locale === 'ar' ? 'الاختصاصي / مقدم الخدمة' : 'Assigned Specialist'}</span>
              </div>
              <p className="text-base sm:text-lg font-bold text-foreground">
                {booking.resource?.name || (locale === 'ar' ? 'الفريق المخصص' : 'Staff Member')}
              </p>
              {booking.resource?.title && (
                <p className="text-xs text-muted-foreground">{booking.resource.title}</p>
              )}
            </div>
          </div>

          {/* Service Description */}
          {booking.service?.description && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {locale === 'ar' ? 'تفاصيل الخدمة' : 'Service Description'}
              </h4>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {booking.service.description}
              </p>
            </div>
          )}

          {/* Customer Notes */}
          {booking.customerNotes && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {locale === 'ar' ? 'ملاحظاتك أثناء الحجز' : 'Your Special Instructions'}
              </h4>
              <p className="text-xs sm:text-sm text-foreground bg-muted/30 p-3 rounded-2xl border border-border whitespace-pre-wrap">
                {booking.customerNotes}
              </p>
            </div>
          )}

          {/* Payment & Price Summary */}
          {typeof booking.totalPrice === 'number' && (() => {
            const bookingCurr = booking.currency || currency || 'USD'
            return (
              <div className="flex flex-wrap items-start justify-between gap-4 pt-6 border-t border-border">
                <div>
                  <span className="text-xs text-muted-foreground block">
                    {locale === 'ar' ? 'حالة السداد' : 'Payment Status'}
                  </span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {getBookingPaymentStatusLabel(booking.paymentStatus, locale, {
                      amountPaid: booking.amountPaid,
                      remainingBalance: booking.remainingBalance,
                    })}
                  </span>
                  {typeof booking.amountPaid === 'number' && booking.amountPaid > 0 && (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {locale === 'ar' ? 'المبلغ المدفوع:' : 'Paid:'}{' '}
                      <strong className="text-foreground">
                        {formatAmount(
                          toSmallestUnit(booking.amountPaid, bookingCurr),
                          bookingCurr,
                          locale,
                        )}
                      </strong>
                    </span>
                  )}
                  {typeof booking.remainingBalance === 'number' &&
                    booking.remainingBalance > 0 && (
                      <span className="mt-0.5 block text-xs text-amber-600 dark:text-amber-400 font-semibold">
                        {locale === 'ar' ? 'المتبقي عند الوصول:' : 'Due on arrival:'}{' '}
                        {formatAmount(
                          toSmallestUnit(booking.remainingBalance, bookingCurr),
                          bookingCurr,
                          locale,
                        )}
                      </span>
                    )}
                </div>
                <div className="text-end">
                  <span className="text-xs text-muted-foreground block">
                    {locale === 'ar' ? 'إجمالي السعر' : 'Total Amount'}
                  </span>
                  <span className="text-xl sm:text-2xl font-bold font-heading text-foreground">
                    {formatAmount(
                      toSmallestUnit(booking.totalPrice, bookingCurr),
                      bookingCurr,
                      locale,
                    )}
                  </span>
                </div>
              </div>
            )
          })()}

          {/* Action Modals Footer */}
          {eligibleForChanges && (
            <div className="flex flex-wrap items-center justify-end gap-3 pt-6 border-t border-border">
              {allowCancel && (
                <button
                  onClick={() => {
                    setShowCancelModal(true)
                    setCancelReason('')
                  }}
                  className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-all"
                >
                  {locale === 'ar' ? 'إلغاء الموعد' : 'Cancel Appointment'}
                </button>
              )}

              {allowReschedule && (
                <AsaasButton
                  onClick={() => {
                    setShowRescheduleModal(true)
                    const dt = new Date(booking.startTime)
                    const y = dt.getUTCFullYear()
                    const m = String(dt.getUTCMonth() + 1).padStart(2, '0')
                    const d = String(dt.getUTCDate()).padStart(2, '0')
                    setNewDate(`${y}-${m}-${d}`)
                    setNewTime(
                      `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')}`,
                    )
                    setRescheduleNotes(booking.customerNotes || '')
                  }}
                  variant="primary"
                  size="small"
                  label={locale === 'ar' ? 'إعادة جدولة الموعد' : 'Reschedule Appointment'}
                  dir={dir}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Reschedule Dialog Modal ────────────────────────────────────────── */}
      <Dialog
        open={showRescheduleModal}
        onOpenChange={(open) => {
          if (!open) {
            setShowRescheduleModal(false)
            setRescheduleError(null)
          }
        }}
      >
        <DialogContent
          className="sm:max-w-md rounded-3xl border-border bg-card p-6 sm:p-8"
          dir={dir}
        >
          <DialogHeader>
            <DialogTitle className="text-xl font-heading font-bold text-foreground">
              {locale === 'ar' ? 'إعادة جدولة الموعد' : 'Reschedule Appointment'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              {locale === 'ar'
                ? 'يرجى اختيار التاريخ والوقت الجديد لموعدك مع الاختصاصي.'
                : 'Select a new date and time slot for your appointment.'}
            </DialogDescription>
          </DialogHeader>

          {rescheduleError && (
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400">
              {rescheduleError}
            </div>
          )}

          <form onSubmit={handleRescheduleSubmit} className="space-y-4 mt-2">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                {locale === 'ar' ? 'التاريخ الجديد' : 'New Date'}
              </label>
              <AsaasInput
                type="date"
                required
                min={new Date().toISOString().split('T')[0]}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                {locale === 'ar' ? 'الوقت الجديد' : 'New Time'}
              </label>
              <AsaasInput
                type="time"
                required
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                {locale === 'ar' ? 'ملاحظات إضافية (اختياري)' : 'Additional Notes (Optional)'}
              </label>
              <textarea
                rows={3}
                value={rescheduleNotes}
                onChange={(e) => setRescheduleNotes(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'أي تفاصيل ترغب في إبلاغ الاختصاصي بها...'
                    : 'Any special requests for your specialist...'
                }
                className="w-full rounded-xl border border-border bg-background p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setShowRescheduleModal(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
              >
                {locale === 'ar' ? 'إلغاء' : 'Close'}
              </button>
              <AsaasButton
                type="submit"
                variant="primary"
                size="small"
                disabled={submittingReschedule}
                label={
                  submittingReschedule
                    ? locale === 'ar'
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : locale === 'ar'
                      ? 'تأكيد إعادة الجدولة'
                      : 'Confirm Reschedule'
                }
                dir={dir}
              />
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Cancel Dialog Modal ────────────────────────────────────────────── */}
      <Dialog
        open={showCancelModal}
        onOpenChange={(open) => {
          if (!open) {
            setShowCancelModal(false)
            setCancelError(null)
          }
        }}
      >
        <DialogContent
          className="sm:max-w-md rounded-3xl border-border bg-card p-6 sm:p-8"
          dir={dir}
        >
          <DialogHeader>
            <DialogTitle className="text-xl font-heading font-bold text-foreground">
              {locale === 'ar' ? 'إلغاء الموعد' : 'Cancel Appointment'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              {locale === 'ar'
                ? 'هل أنت متأكد من رغبتك في إلغاء هذا الحجز؟ سيتم إخطار المركز والاختصاصي فوراً.'
                : 'Are you sure you want to cancel this booking? The specialist will be notified immediately.'}
            </DialogDescription>
          </DialogHeader>

          {cancelError && (
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400">
              {cancelError}
            </div>
          )}

          <form onSubmit={handleCancelSubmit} className="space-y-4 mt-2">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                {locale === 'ar' ? 'سبب الإلغاء (اختياري)' : 'Reason for Cancellation (Optional)'}
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'يرجى توضيح سبب الإلغاء لمساعدتنا في تحسين خدماتنا...'
                    : 'Please share why you are cancelling...'
                }
                className="w-full rounded-xl border border-border bg-background p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
              >
                {locale === 'ar' ? 'تراجع' : 'Keep Booking'}
              </button>
              <button
                type="submit"
                disabled={submittingCancel}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition-colors disabled:opacity-50"
              >
                {submittingCancel
                  ? locale === 'ar'
                    ? 'جاري الإلغاء...'
                    : 'Cancelling...'
                  : locale === 'ar'
                    ? 'تأكيد الإلغاء'
                    : 'Confirm Cancellation'}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  )
}

export default BookingDetailClient
