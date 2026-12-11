'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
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
  X,
  Sparkles,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react'
import { cn, toSmallestUnit, formatAmount } from '@/core'
import {
  getUserBookingsAction,
  userCancelBookingAction,
  userRescheduleBookingAction,
  type UserReservationItem,
} from '@/reservations/actions/userBooking.action'
import { getBookingPaymentStatusLabel } from '@/reservations/utils/servicePayment'

export interface BookingHistoryClientProps {
  bannerNode?: React.ReactNode
  titleNode?: React.ReactNode
  subtitleNode?: React.ReactNode
  defaultTab?: 'upcoming' | 'past' | 'all'
  allowReschedule?: boolean
  allowCancel?: boolean
  itemsPerPage?: number
  alternateBgColor?: boolean
}

type TabType = 'upcoming' | 'past' | 'cancelled' | 'all'

export const BookingHistoryClient: React.FC<BookingHistoryClientProps> = ({
  bannerNode,
  titleNode,
  subtitleNode,
  defaultTab = 'upcoming',
  allowReschedule = true,
  allowCancel = true,
  itemsPerPage = 5,
  alternateBgColor = false,
}) => {
  const { data: session, isPending: sessionLoading } = useSession()
  const { dir, locale, currency } = useLocale()
  const appSettings = useOptionalAppSettings()
  const isRtl = dir === 'rtl'
  const loginPath = `/${(appSettings?.loginSlug || 'login').trim().replace(/^\/+/, '')}`
  const bookingsPath = `/${(appSettings?.bookingsSlug || 'bookings').trim().replace(/^\/+/, '')}`
  const servicesPath = `/${(appSettings?.servicesSlug || 'services').trim().replace(/^\/+/, '')}`
  const bookingDetailPath = `/${(appSettings?.bookingDetailSlug || 'booking-detail').trim().replace(/^\/+/, '')}`

  const [activeTab, setActiveTab] = useState<TabType>(defaultTab as TabType)
  const [bookings, setBookings] = useState<UserReservationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalDocs, setTotalDocs] = useState(0)

  // Reschedule state
  const [rescheduleBooking, setRescheduleBooking] = useState<UserReservationItem | null>(null)
  const [newDate, setNewDate] = useState('')
  const [newTime, setNewTime] = useState('10:00')
  const [rescheduleNotes, setRescheduleNotes] = useState('')
  const [submittingReschedule, setSubmittingReschedule] = useState(false)
  const [rescheduleError, setRescheduleError] = useState<string | null>(null)

  // Cancel state
  const [cancelBooking, setCancelBooking] = useState<UserReservationItem | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [submittingCancel, setSubmittingCancel] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)

  // Feedback notification toast
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  )

  // Fetch bookings
  const loadBookings = useCallback(async () => {
    if (!session?.user) {
      setLoading(false)
      return
    }
    setLoading(true)
    const res = await getUserBookingsAction({
      status: activeTab,
      page,
      limit: itemsPerPage,
    })

    if (res.success) {
      setBookings(res.bookings)
      setTotalPages(res.totalPages)
      setTotalDocs(res.totalDocs)
    }
    setLoading(false)
  }, [session?.user, activeTab, page, itemsPerPage])

  useEffect(() => {
    loadBookings()
  }, [loadBookings])

  // Reset page when tab changes
  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab)
    setPage(1)
  }

  // Handle Reschedule submit
  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rescheduleBooking || !newDate || !newTime) return

    setSubmittingReschedule(true)
    setRescheduleError(null)

    const fullStartTime = new Date(`${newDate}T${newTime}:00.000Z`).toISOString()

    const res = await userRescheduleBookingAction({
      reservationId: rescheduleBooking.id,
      newStartTime: fullStartTime,
      notes: rescheduleNotes,
    })

    setSubmittingReschedule(false)

    if (res.success) {
      setRescheduleBooking(null)
      setFeedback({
        type: 'success',
        message:
          locale === 'ar'
            ? 'تمت إعادة جدولة الموعد بنجاح!'
            : 'Appointment rescheduled successfully!',
      })
      loadBookings()
    } else {
      setRescheduleError(res.error || 'Failed to reschedule appointment.')
    }
  }

  // Handle Cancel submit
  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cancelBooking) return

    setSubmittingCancel(true)
    setCancelError(null)

    const res = await userCancelBookingAction({
      reservationId: cancelBooking.id,
      reason: cancelReason,
    })

    setSubmittingCancel(false)

    if (res.success) {
      setCancelBooking(null)
      setCancelReason('')
      setFeedback({
        type: 'success',
        message: locale === 'ar' ? 'تم إلغاء الموعد بنجاح.' : 'Booking cancelled successfully.',
      })
      loadBookings()
    } else {
      setCancelError(res.error || 'Failed to cancel appointment.')
    }
  }

  // Format localized date
  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '-'
    const d = new Date(dateStr)
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(d)
  }

  // Check if booking is in the future
  const isFuture = (dateStr?: string) => {
    if (!dateStr) return false
    return new Date(dateStr).getTime() > Date.now()
  }

  // Status badge helper
  const renderStatusBadge = (status: UserReservationItem['status']) => {
    switch (status) {
      case 'confirmed':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="size-3.5" />
            {locale === 'ar' ? 'مؤكد' : 'Confirmed'}
          </span>
        )
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock className="size-3.5" />
            {locale === 'ar' ? 'قيد المراجعة' : 'Pending'}
          </span>
        )
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <XCircle className="size-3.5" />
            {locale === 'ar' ? 'ملغي' : 'Cancelled'}
          </span>
        )
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground border border-border">
            <CalendarCheck className="size-3.5" />
            {locale === 'ar' ? 'مكتمل' : 'Completed'}
          </span>
        )
    }
  }

  // ── Render Guard ──────────────────────────────────────────────────────────
  if (sessionLoading) {
    return (
      <section
        className={cn('py-12 sm:py-16 transition-colors', alternateBgColor ? 'theme-alt-bg' : 'bg-background')}
        dir={dir}
      >
        <div className="container mx-auto max-w-5xl px-4 sm:px-6">
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm">
            <Loader2 className="size-8 animate-spin mx-auto text-primary" />
            <p className="mt-3 text-sm text-muted-foreground font-medium">
              {locale === 'ar' ? 'جاري تحميل مواعيدك...' : 'Loading appointments...'}
            </p>
          </div>
        </div>
      </section>
    )
  }

  if (!session?.user) {
    return (
      <section
        className={cn('py-12 sm:py-16 transition-colors', alternateBgColor ? 'theme-alt-bg' : 'bg-background')}
        dir={dir}
      >
        <div className="container mx-auto max-w-xl px-4 sm:px-6 text-center">
          <div className="rounded-3xl border border-border bg-card p-8 sm:p-12 shadow-sm flex flex-col items-center gap-5">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Calendar className="size-8" />
            </div>
            <div>
              <h2 className="text-2xl font-heading font-bold text-foreground">
                {locale === 'ar' ? 'مواعيدي وحجوزاتي' : 'My Appointments'}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {locale === 'ar'
                  ? 'يرجى تسجيل الدخول لعرض وإدارة مواعيدك وحجوزاتك السابقة والقادمة.'
                  : 'Please sign in to view and manage your upcoming and past bookings.'}
              </p>
            </div>
            <AsaasButton
              href={`${loginPath}?callbackUrl=${encodeURIComponent(bookingsPath)}`}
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

  return (
    <section
      className={cn('py-12 sm:py-16 transition-colors', alternateBgColor ? 'theme-alt-bg' : 'bg-background')}
      dir={dir}
    >
      <div className="container mx-auto max-w-5xl px-4 sm:px-6">
        {bannerNode}

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            {titleNode || (
              <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
                {locale === 'ar' ? 'مواعيدي وحجوزاتي' : 'My Appointments'}
              </h2>
            )}
            {subtitleNode || (
              <p className="mt-2 text-sm sm:text-base text-muted-foreground">
                {locale === 'ar'
                  ? 'استعراض مواعيدك القادمة، إعادة جدولتها أو إلغاؤها، ومراجعة سجل الحجوزات السابقة.'
                  : 'View upcoming appointments, reschedule or cancel with ease, and review your booking history.'}
              </p>
            )}
          </div>

          <AsaasButton
            href={servicesPath}
            variant="outline"
            size="small"
            label={locale === 'ar' ? '+ حجز موعد جديد' : '+ Book New Appointment'}
            dir={dir}
          />
        </div>

        {/* ── Feedback Alert ──────────────────────────────────────────────── */}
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

        {/* ── Navigation Tabs ──────────────────────────────────────────────── */}
        <div className="mb-8 flex items-center gap-2 overflow-x-auto pb-2 border-b border-border">
          {[
            { id: 'upcoming', label: locale === 'ar' ? 'المواعيد القادمة' : 'Upcoming' },
            { id: 'past', label: locale === 'ar' ? 'المواعيد السابقة' : 'Past' },
            { id: 'cancelled', label: locale === 'ar' ? 'الملغاة' : 'Cancelled' },
            { id: 'all', label: locale === 'ar' ? 'كافة الحجوزات' : 'All Bookings' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id as TabType)}
              className={cn(
                'rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap',
                activeTab === tab.id
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Bookings List ────────────────────────────────────────────────── */}
        {loading ? (
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm">
            <Loader2 className="size-8 animate-spin mx-auto text-primary" />
            <p className="mt-3 text-sm text-muted-foreground font-medium">
              {locale === 'ar' ? 'جاري تحديث المواعيد...' : 'Updating appointments...'}
            </p>
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm flex flex-col items-center gap-5">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <CalendarX className="size-8 opacity-40" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">
                {locale === 'ar' ? 'لا توجد مواعيد في هذا التبويب' : 'No Appointments Found'}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-muted-foreground max-w-sm">
                {locale === 'ar'
                  ? 'لم يتم العثور على أي حجوزات تطابق هذا التصنيف حالياً. يمكنك تصفح الخدمات وحجز موعد جديد في أي وقت.'
                  : 'You do not have any appointments under this tab. Explore our bookable services to schedule your session.'}
              </p>
            </div>
            <AsaasButton
              href={servicesPath}
              variant="primary"
              size="medium"
              label={locale === 'ar' ? 'تصفح الخدمات واحجز الآن' : 'Browse Services & Book'}
              dir={dir}
            />
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const eligibleForChanges =
                booking.status !== 'cancelled' &&
                booking.status !== 'completed' &&
                isFuture(booking.startTime)

              return (
                <div
                  key={booking.id}
                  className="rounded-3xl border border-border bg-card p-6 sm:p-7 shadow-sm transition-all hover:border-primary/30 flex flex-col md:flex-row md:items-center justify-between gap-6"
                >
                  {/* Left: Service & Time details */}
                  <div className="flex items-start gap-4">
                    {booking.service?.image ? (
                      <div className="size-16 sm:size-20 shrink-0 overflow-hidden rounded-2xl border border-border bg-muted">
                        <MediaRenderer
                          src={booking.service.image}
                          className="size-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex size-16 sm:size-20 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20">
                        <Calendar className="size-8" />
                      </div>
                    )}

                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Link
                          href={`${bookingDetailPath}?id=${encodeURIComponent(booking.id)}`}
                          className="text-base sm:text-lg font-bold text-foreground hover:text-primary transition-colors"
                        >
                          {booking.service?.name || 'Service Booking'}
                        </Link>
                        {renderStatusBadge(booking.status)}
                      </div>

                      <div className="space-y-1 text-xs sm:text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Calendar className="size-3.5 text-primary shrink-0" />
                          <span>{formatDateTime(booking.startTime)}</span>
                        </div>

                        {booking.resource && (
                          <div className="flex items-center gap-2">
                            <User className="size-3.5 text-muted-foreground shrink-0" />
                            <span>
                              {booking.resource.name}
                              {booking.resource.title ? ` (${booking.resource.title})` : ''}
                            </span>
                          </div>
                        )}

                        {booking.service?.duration && (
                          <div className="flex items-center gap-2">
                            <Clock className="size-3.5 text-muted-foreground shrink-0" />
                            <span>
                              {booking.service.duration}{' '}
                              {locale === 'ar' ? 'دقيقة' : 'minutes'}
                            </span>
                          </div>
                        )}
                      </div>

                      {booking.customerNotes && (
                        <p className="mt-2 text-xs italic text-muted-foreground bg-muted/30 p-2 rounded-xl border border-border/50 whitespace-pre-wrap">
                          &ldquo;{booking.customerNotes}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Price & Quick Action Buttons */}
                  <div className="flex md:flex-col items-center md:items-end justify-between md:justify-center gap-3 pt-4 md:pt-0 border-t md:border-t-0 border-border">
                    {typeof booking.totalPrice === 'number' && (() => {
                      const bookingCurr = booking.currency || currency || 'USD'
                      const isFreeBooking =
                        booking.totalPrice <= 0 &&
                        (booking.amountPaid ?? 0) <= 0 &&
                        (booking.remainingBalance ?? 0) <= 0
                      return (
                        <div className="text-sm sm:text-base font-bold text-foreground text-end">
                          {isFreeBooking ? (
                            <span className="inline-flex items-center rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                              {locale === 'ar' ? 'مجاني' : 'Free'}
                            </span>
                          ) : (
                            <>
                              {formatAmount(
                                toSmallestUnit(booking.totalPrice, bookingCurr),
                                bookingCurr,
                                locale,
                              )}
                              {typeof booking.remainingBalance === 'number' &&
                                booking.remainingBalance > 0 && (
                                  <div className="text-[11px] font-medium text-muted-foreground">
                                    {typeof booking.amountPaid === 'number' &&
                                      booking.amountPaid > 0 && (
                                        <>
                                          {locale === 'ar' ? 'مدفوع:' : 'Paid:'}{' '}
                                          {formatAmount(
                                            toSmallestUnit(booking.amountPaid, bookingCurr),
                                            bookingCurr,
                                            locale,
                                          )}{' '}
                                          ·{' '}
                                        </>
                                      )}
                                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                      {locale === 'ar' ? 'متبقي عند الحضور:' : 'Due on arrival:'}{' '}
                                      {formatAmount(
                                        toSmallestUnit(booking.remainingBalance, bookingCurr),
                                        bookingCurr,
                                        locale,
                                      )}
                                    </span>
                                  </div>
                                )}
                              {(booking.remainingBalance ?? 0) <= 0 && (
                                <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                  {getBookingPaymentStatusLabel(booking.paymentStatus, locale, {
                                    amountPaid: booking.amountPaid,
                                    remainingBalance: booking.remainingBalance,
                                  })}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )
                    })()}

                    <div className="flex items-center gap-2">
                      {eligibleForChanges && allowReschedule && (
                        <button
                          onClick={() => {
                            setRescheduleBooking(booking)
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
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted/50 hover:border-primary/40 transition-all shadow-sm"
                        >
                          <RotateCcw className="size-3.5" />
                          <span>{locale === 'ar' ? 'إعادة جدولة' : 'Reschedule'}</span>
                        </button>
                      )}

                      {eligibleForChanges && allowCancel && (
                        <button
                          onClick={() => {
                            setCancelBooking(booking)
                            setCancelReason('')
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-all"
                        >
                          <CalendarX className="size-3.5" />
                          <span>{locale === 'ar' ? 'إلغاء' : 'Cancel'}</span>
                        </button>
                      )}

                      {!eligibleForChanges && (
                        <AsaasButton
                          href={servicesPath}
                          variant="secondary"
                          size="small"
                          label={locale === 'ar' ? 'حجز مجدداً' : 'Book Again'}
                          dir={dir}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )
            })}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-between border-t border-border pt-4">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-40 transition-all shadow-sm"
                >
                  {isRtl ? <ChevronRight className="size-3.5" /> : <ChevronLeft className="size-3.5" />}
                  <span>{locale === 'ar' ? 'السابق' : 'Previous'}</span>
                </button>
                <span className="text-xs font-medium text-muted-foreground">
                  {locale === 'ar'
                    ? `صفحة ${page} من ${totalPages}`
                    : `Page ${page} of ${totalPages}`}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-40 transition-all shadow-sm"
                >
                  <span>{locale === 'ar' ? 'التالي' : 'Next'}</span>
                  {isRtl ? <ChevronLeft className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Reschedule Dialog Modal ────────────────────────────────────────── */}
      <Dialog
        open={!!rescheduleBooking}
        onOpenChange={(open) => {
          if (!open) {
            setRescheduleBooking(null)
            setRescheduleError(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md rounded-3xl border-border bg-card p-6 sm:p-8" dir={dir}>
          <DialogHeader>
            <DialogTitle className="text-xl font-heading font-bold text-foreground">
              {locale === 'ar' ? 'إعادة جدولة الموعد' : 'Reschedule Appointment'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              {locale === 'ar'
                ? 'يرجى اختيار التاريخ والوقت الجديد لموعدك مع الاختصاصي.'
                : 'Select a new date and time slot for your upcoming appointment.'}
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
                    ? 'أي ملاحظات ترغب في إبلاغ الاختصاصي بها...'
                    : 'Any special requests or details for your specialist...'
                }
                className="w-full rounded-xl border border-border bg-background p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setRescheduleBooking(null)}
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
        open={!!cancelBooking}
        onOpenChange={(open) => {
          if (!open) {
            setCancelBooking(null)
            setCancelError(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md rounded-3xl border-border bg-card p-6 sm:p-8" dir={dir}>
          <DialogHeader>
            <DialogTitle className="text-xl font-heading font-bold text-foreground">
              {locale === 'ar' ? 'إلغاء الموعد' : 'Cancel Appointment'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              {locale === 'ar'
                ? 'هل أنت متأكد من رغبتك في إلغاء هذا الحجز؟ سيتم إخطار الاختصاصي فوراً.'
                : 'Are you sure you want to cancel this booking? Your specialist will be notified immediately.'}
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
                    : 'Please share why you are cancelling to help us improve...'
                }
                className="w-full rounded-xl border border-border bg-background p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setCancelBooking(null)}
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

export default BookingHistoryClient
