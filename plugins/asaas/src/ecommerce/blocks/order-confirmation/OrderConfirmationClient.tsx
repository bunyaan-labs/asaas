'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  CheckCircle2,
  XCircle,
  CalendarCheck,
  Calendar,
  Clock,
  User,
  Mail,
  Phone,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  AlertCircle,
  Copy,
  Check,
  Key,
} from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useCheckout } from '@/ecommerce/providers/Checkout.provider'
import { useCart } from '@/ecommerce/providers/Cart.provider'
import { finalizeBookingAction } from '@/reservations/actions/finalizeBooking.action'
import { resolveConfirmationByPaymentIntent } from '@/payments/adapters/stripe/verifyStripePayment'
import type { PaymentSuccessData } from '@/payments'
import { AsaasButton } from '@/ui'
import { cn, formatAmount, toSmallestUnit } from '@/core'
import { useSession } from '@/auth/client'
import { usePageUrls } from '@/core/hooks/usePageUrls'
import {
  getBookingPaymentStatusLabel,
  resolveEffectiveReservationPaymentStatus,
} from '@/reservations/utils/servicePayment'

export interface OrderConfirmationClientProps {
  bannerNode?: React.ReactNode
  titleNode?: React.ReactNode
  subtitleNode?: React.ReactNode
  failTitleNode?: React.ReactNode
  failMessageNode?: React.ReactNode
  alternateBgColor?: boolean
  homeSlug?: string | null
  ordersSlug?: string | null
  bookingsSlug?: string | null
  servicesSlug?: string | null
  isEditModeActive?: boolean
}
interface BookingDetails {
  id: string
  serviceName?: string
  resourceName?: string
  startTime?: string
  endTime?: string
  guestName?: string
  guestEmail?: string
  guestPhone?: string
  status?: string
  paymentStatus?: string
  amountPaid?: number
  remainingBalance?: number
  currency?: string
}

export const OrderConfirmationClient: React.FC<OrderConfirmationClientProps> = ({
  bannerNode,
  titleNode,
  subtitleNode,
  failTitleNode,
  failMessageNode,
  alternateBgColor = false,
  homeSlug = '/',
  ordersSlug,
  bookingsSlug,
  servicesSlug,
  isEditModeActive = false,
}) => {
  const { t, dir, locale, currency } = useLocale()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { clearCart: clearCheckoutCart, successData } = useCheckout()
  const { clearCart: clearUserCart } = useCart()
  const isRtl = dir === 'rtl'
  const { data: session } = useSession()
  const isGuest = !session?.user
  const pageUrls = usePageUrls()

  const [bookingDetails, setBookingDetails] = useState<BookingDetails | null>(null)
  const [loadingBooking, setLoadingBooking] = useState(false)
  const [bookingFinalized, setBookingFinalized] = useState(false)
  const [bookingError, setBookingError] = useState<string | null>(null)
  const [persistedSuccessData, setPersistedSuccessData] = useState<PaymentSuccessData | null>(null)
  const [resolvingPaymentIntent, setResolvingPaymentIntent] = useState(false)

  // Status checks from query
  const queryStatus = searchParams?.get('status')
  const queryCanceled = searchParams?.get('canceled')
  const queryError = searchParams?.get('error')
  const queryType = searchParams?.get('type')
  const queryReservationId = searchParams?.get('id') || searchParams?.get('reservation_id')
  const queryPaymentIntent = searchParams?.get('payment_intent')
  const queryRedirectStatus = searchParams?.get('redirect_status')

  const isFailed =
    queryStatus === 'failed' ||
    queryStatus === 'canceled' ||
    queryStatus === 'cancelled' ||
    queryCanceled === 'true' ||
    queryRedirectStatus === 'failed' ||
    Boolean(queryError)

  const effectiveSuccessData = successData || persistedSuccessData

  const activeReference =
    effectiveSuccessData?.reference ||
    searchParams?.get('reference') ||
    searchParams?.get('session_id') ||
    searchParams?.get('order_id') ||
    queryPaymentIntent ||
    (isEditModeActive ? 'ORD-78921' : null)

  const [copiedKey, setCopiedKey] = useState(false)
  const handleCopyKey = (key: string) => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(key)
      setCopiedKey(true)
      setTimeout(() => setCopiedKey(false), 2000)
    }
  }

  /**
   * Returns a user-facing booking/order reference (using the authoritative DB Order ID).
   * Never exposes internal Stripe PaymentIntent IDs (pi_...) or Checkout Session IDs (cs_...).
   */
  const sanitizeReference = (
    ref: string | null | undefined,
    orderOrResId?: string | null,
  ): string => {
    if (orderOrResId && !orderOrResId.startsWith('pi_') && !orderOrResId.startsWith('cs_')) {
      return String(orderOrResId)
    }
    if (!ref) return 'CONFIRMED'
    if (ref.startsWith('pi_') || ref.startsWith('cs_')) {
      return ref.slice(-8).toUpperCase()
    }
    return ref
  }

  // Clear cart on mount
  useEffect(() => {
    try {
      clearCheckoutCart()
      clearUserCart()
    } catch {}
  }, [clearCheckoutCart, clearUserCart])

  // Persist successData to sessionStorage so refreshing /order-confirmation preserves order details,
  // and resolve 3D Secure `return_url` (?payment_intent=pi_...) redirects via server verification.
  useEffect(() => {
    if (typeof window === 'undefined' || isEditModeActive || isFailed) return

    const STORAGE_KEY = 'asaas_last_order_confirmation'

    if (successData) {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(successData))
      } catch {}
      return
    }

    if (queryPaymentIntent && queryPaymentIntent.startsWith('pi_')) {
      let cancelled = false
      setResolvingPaymentIntent(true)
      resolveConfirmationByPaymentIntent(queryPaymentIntent)
        .then((res) => {
          if (cancelled || !res.success || !res.data) return
          setPersistedSuccessData(res.data)
          try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(res.data))
          } catch {}
        })
        .catch(() => null)
        .finally(() => {
          if (!cancelled) setResolvingPaymentIntent(false)
        })
      return () => {
        cancelled = true
      }
    }

    try {
      const saved = sessionStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          setPersistedSuccessData(parsed)
        }
      }
    } catch {}
  }, [successData, queryPaymentIntent, isEditModeActive, isFailed])

  // Process and finalize pending booking if present in sessionStorage
  useEffect(() => {
    if (typeof window === 'undefined') return

    const pendingRaw = !queryReservationId ? sessionStorage.getItem('asaas_pending_booking') : null
    if (pendingRaw) {
      try {
        const pending = JSON.parse(pendingRaw)
        setLoadingBooking(true)

        const resolvedPaymentReference =
          effectiveSuccessData?.paymentReference ||
          queryPaymentIntent ||
          (!effectiveSuccessData?.orderId || activeReference !== effectiveSuccessData?.orderId
            ? activeReference
            : null) ||
          undefined

        finalizeBookingAction({
          serviceId: pending.serviceId,
          resourceId: pending.resourceId || undefined,
          startTime: pending.startTime,
          endTime: pending.endTime,
          guestName: pending.guestName,
          guestEmail: pending.guestEmail,
          guestPhone: pending.guestPhone,
          guestsCount: pending.guestsCount,
          notes: pending.notes,
          amountPaid: pending.amountPaid,
          remainingBalance: pending.remainingBalance,
          isDeposit: pending.isDeposit,
          paymentMethod: successData?.method || 'card',
          paymentReference: resolvedPaymentReference,
          orderId: effectiveSuccessData?.orderId || undefined,
          currency: pending.currency || effectiveSuccessData?.currency || currency || 'USD',
          holdToken: pending.holdToken || undefined,
        })
          .then((res) => {
            if (!res || !res.success) {
              console.error('Finalize booking failed:', res?.message)
              setBookingError(res?.message || 'Scheduling conflict or validation error')
              setBookingDetails({
                id: sanitizeReference(activeReference),
                serviceName:
                  pending.serviceName || (locale === 'ar' ? 'خدمة محجوزة' : 'Booked Service'),
                resourceName: pending.resourceName,
                startTime: pending.startTime,
                endTime: pending.endTime,
                guestName: pending.guestName,
                guestEmail: pending.guestEmail,
                guestPhone: pending.guestPhone,
                status: 'pending',
                paymentStatus: pending.isDeposit
                  ? 'deposit_paid'
                  : Number(pending.amountPaid) > 0
                    ? 'fully_paid'
                    : Number(pending.remainingBalance) > 0
                      ? 'unpaid'
                      : 'free',
                amountPaid: pending.amountPaid,
                remainingBalance: pending.remainingBalance,
                currency: pending.currency || effectiveSuccessData?.currency || currency || 'USD',
              })
              sessionStorage.removeItem('asaas_pending_booking')
              setBookingFinalized(true)
              return
            }
            const resId = res.reservationId || 'CONFIRMED'
            const finalRef = (res as any)?.reference || sanitizeReference(activeReference, resId)
            setBookingDetails({
              id: finalRef,
              serviceName:
                pending.serviceName || (locale === 'ar' ? 'خدمة محجوزة' : 'Booked Service'),
              resourceName: (res as any)?.resourceName || pending.resourceName,
              startTime: pending.startTime,
              endTime: pending.endTime,
              guestName: pending.guestName,
              guestEmail: pending.guestEmail,
              guestPhone: pending.guestPhone,
              status: 'confirmed',
              paymentStatus: pending.isDeposit
                ? 'deposit_paid'
                : Number(pending.amountPaid) > 0
                  ? 'fully_paid'
                  : Number(pending.remainingBalance) > 0
                    ? 'unpaid'
                    : 'free',
              amountPaid: pending.amountPaid,
              remainingBalance: pending.remainingBalance,
              currency:
                (res as any)?.currency ||
                pending.currency ||
                effectiveSuccessData?.currency ||
                currency ||
                'USD',
            })
            sessionStorage.removeItem('asaas_pending_booking')
            setBookingFinalized(true)
          })
          .catch((err) => {
            console.error('Finalize booking error:', err)
            setBookingError(err?.message || 'Network communication error')
            setBookingDetails({
              id: sanitizeReference(activeReference),
              serviceName:
                pending.serviceName || (locale === 'ar' ? 'خدمة محجوزة' : 'Booked Service'),
              resourceName: pending.resourceName,
              startTime: pending.startTime,
              endTime: pending.endTime,
              guestName: pending.guestName,
              guestEmail: pending.guestEmail,
              status: 'pending',
              paymentStatus: pending.isDeposit
                ? 'deposit_paid'
                : Number(pending.amountPaid) > 0
                  ? 'fully_paid'
                  : Number(pending.remainingBalance) > 0
                    ? 'unpaid'
                    : 'free',
              amountPaid: pending.amountPaid,
              remainingBalance: pending.remainingBalance,
              currency: pending.currency || effectiveSuccessData?.currency || currency || 'USD',
            })
            sessionStorage.removeItem('asaas_pending_booking')
            setBookingFinalized(true)
          })
          .finally(() => {
            setLoadingBooking(false)
          })
        return
      } catch {
        // Fallback
      }
    }

    // If query has explicit reservation ID (e.g. from free booking redirect)
    if (queryReservationId && !bookingDetails) {
      try {
        const confirmedRaw = sessionStorage.getItem('asaas_confirmed_booking')
        if (confirmedRaw) {
          const confirmed = JSON.parse(confirmedRaw)
          if (confirmed && String(confirmed.reservationId) === String(queryReservationId)) {
            setBookingDetails({
              id: String(confirmed.id || queryReservationId),
              serviceName: confirmed.serviceName,
              resourceName: confirmed.resourceName,
              startTime: confirmed.startTime,
              endTime: confirmed.endTime,
              guestName: confirmed.guestName,
              guestEmail: confirmed.guestEmail,
              guestPhone: confirmed.guestPhone,
              status: confirmed.status || 'confirmed',
              paymentStatus: resolveEffectiveReservationPaymentStatus({
                paymentStatus: confirmed.paymentStatus,
                amountPaid: confirmed.amountPaid,
                remainingBalance: confirmed.remainingBalance,
              }),
              amountPaid: confirmed.amountPaid ?? 0,
              remainingBalance: confirmed.remainingBalance ?? 0,
              currency: confirmed.currency || currency || 'USD',
            })
            return
          }
        }
      } catch {}

      setLoadingBooking(true)
      fetch(`/api/reservations/${encodeURIComponent(queryReservationId)}?depth=2`)
        .then((r) => (r.ok ? r.json() : null))
        .then((doc) => {
          if (doc) {
            const resolveName = (val: unknown): string => {
              if (!val) return ''
              if (typeof val === 'string') return val
              if (typeof val === 'object') {
                const record = val as Record<string, unknown>
                const localized = record[locale] || record.en || record.ar
                if (typeof localized === 'string' && localized) return localized
                const first = Object.values(record).find((v) => typeof v === 'string')
                if (typeof first === 'string') return first
              }
              return String(val)
            }
            setBookingDetails({
              id: String(doc.bookingReference || doc.id || queryReservationId),
              serviceName:
                typeof doc.service === 'object' ? resolveName(doc.service?.name) : String(doc.service || ''),
              resourceName:
                typeof doc.resource === 'object' ? resolveName(doc.resource?.name) : String(doc.resource || ''),
              startTime: doc.startTime,
              endTime: doc.endTime,
              guestName: doc.guest?.name || doc.customer?.name,
              guestEmail: doc.guest?.email || doc.customer?.email,
              guestPhone: doc.guest?.phone || doc.customer?.phone,
              status: doc.status || 'confirmed',
              paymentStatus: resolveEffectiveReservationPaymentStatus({
                paymentStatus: doc.paymentStatus,
                amountPaid: doc.amountPaid,
                remainingBalance: doc.remainingBalance,
              }),
              amountPaid: doc.amountPaid,
              remainingBalance: doc.remainingBalance,
              currency:
                (typeof doc.order === 'object' ? doc.order?.currency : null) ||
                doc.currency ||
                effectiveSuccessData?.currency ||
                currency ||
                'USD',
            })
          } else {
            setBookingDetails({
              id: queryReservationId,
              status: 'confirmed',
            })
          }
        })
        .catch(() => {
          setBookingDetails({
            id: queryReservationId,
            status: 'confirmed',
          })
        })
        .finally(() => {
          setLoadingBooking(false)
        })
    }
  }, [activeReference, currency, locale, queryReservationId, successData?.method])

  // Resolved order data (standard store order / subscription / live checkout)
  const resolvedOrderData = useMemo(() => {
    if (effectiveSuccessData) {
      const rawRef = effectiveSuccessData.reference || activeReference
      return {
        amount: effectiveSuccessData.amount,
        currency: effectiveSuccessData.currency || currency,
        label: effectiveSuccessData.label,
        items: effectiveSuccessData.items,
        method: effectiveSuccessData.method,
        reference: sanitizeReference(rawRef, effectiveSuccessData.orderId),
        orderId: effectiveSuccessData.orderId,
        orders: effectiveSuccessData.orders,
        isSubscription: effectiveSuccessData.isSubscription,
        subscriptionInterval: effectiveSuccessData.subscriptionInterval,
        subscriptionKey: effectiveSuccessData.subscriptionKey,
        subscriptionId: effectiveSuccessData.subscriptionId,
        portalUrl: effectiveSuccessData.portalUrl,
        customerEmail: effectiveSuccessData.customerEmail,
      }
    }
    if (isEditModeActive) {
      return {
        amount: toSmallestUnit(120.0, currency || 'USD'),
        currency: currency || 'USD',
        label: locale === 'ar' ? 'طلب متجر أساس' : 'Asaas Order',
        items: undefined,
        method: 'Card / Online',
        reference: sanitizeReference(activeReference) || 'ORD-78921',
        orderId: 'ORD-78921',
        orders: undefined,
        isSubscription: false,
        subscriptionInterval: undefined,
        subscriptionKey: undefined,
        subscriptionId: undefined,
        portalUrl: undefined,
        customerEmail: undefined,
      }
    }
    if (activeReference && !resolvingPaymentIntent) {
      return {
        amount: undefined,
        currency: currency || 'USD',
        label: locale === 'ar' ? 'طلب متجر أساس' : 'Asaas Order',
        items: undefined,
        method: 'Card / Online',
        reference: sanitizeReference(activeReference),
        orderId: activeReference,
        orders: undefined,
        isSubscription: false,
        subscriptionInterval: undefined,
        subscriptionKey: undefined,
        subscriptionId: undefined,
        portalUrl: undefined,
        customerEmail: undefined,
      }
    }
    return null
  }, [
    effectiveSuccessData,
    isEditModeActive,
    activeReference,
    resolvingPaymentIntent,
    currency,
    locale,
  ])

  const effectivePortalUrl = useMemo(() => {
    if (!resolvedOrderData?.isSubscription) return null
    if (resolvedOrderData.portalUrl) return resolvedOrderData.portalUrl
    if (!isGuest && resolvedOrderData.subscriptionId) {
      return `/api/stripe/portal?subId=${encodeURIComponent(resolvedOrderData.subscriptionId)}`
    }
    if (!isGuest) return pageUrls.accountOrders
    return null
  }, [resolvedOrderData, isGuest, pageUrls.accountOrders])

  // Settled historical amounts must be formatted directly in the currency they were paid/recorded in,
  // never re-converted through CurrencyProvider.formatPrice() (which treats numbers as defaultCurrency prices
  // and returns '—' in manual mode when payment currency !== defaultCurrency).
  const formatSettledMinor = (smallestAmount: number, txCurrency?: string | null) => {
    const code = (txCurrency || currency || 'USD').trim().toUpperCase()
    return formatAmount(Math.round(smallestAmount), code, locale)
  }

  const formatSettledMajor = (majorAmount: number, txCurrency?: string | null) => {
    const code = (txCurrency || currency || 'USD').trim().toUpperCase()
    return formatAmount(toSmallestUnit(majorAmount, code), code, locale)
  }

  const formattedOrderAmount =
    resolvedOrderData?.amount != null && !isNaN(Number(resolvedOrderData.amount))
      ? formatSettledMinor(Number(resolvedOrderData.amount), resolvedOrderData.currency)
      : null

  // Date formatting helper — slots are stored and interpreted in UTC (timezone: 'UTC' per reservePlugin).
  // Formatting without timeZone would shift the displayed time to the browser's local offset,
  // so we pin to 'UTC' to show exactly the wall-clock time the user selected.
  const formatDateTime = (startIso?: string, endIso?: string) => {
    if (!startIso) return '—'
    try {
      const d = new Date(startIso)
      const baseStr = d.toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      })
      if (endIso) {
        const endD = new Date(endIso)
        const endTimeStr = endD.toLocaleTimeString(locale === 'ar' ? 'ar-EG' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'UTC',
        })
        return `${baseStr} - ${endTimeStr}`
      }
      return baseStr
    } catch {
      return startIso
    }
  }

  // Determine if this confirmation is a booking
  const isBookingFlow = Boolean(
    bookingDetails ||
    loadingBooking ||
    bookingError ||
    queryType === 'booking' ||
    queryReservationId ||
    bookingFinalized,
  )

  // ── Failure State View ────────────────────────────────────────────────────────
  if (isFailed) {
    return (
      <div
        dir={dir}
        className={cn(
          'flex min-h-[80vh] w-full items-center justify-center px-4 py-16 md:py-24 transition-colors relative overflow-hidden',
          alternateBgColor ? 'theme-alt-bg' : 'bg-background',
        )}
      >
        <div className="w-full max-w-lg flex flex-col items-center text-center">
          <div className="relative mb-6">
            <div className="absolute inset-0 scale-110 rounded-full bg-destructive/20 blur-xl" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-destructive/10 ring-4 ring-destructive/20">
              <XCircle className="h-10 w-10 text-destructive" strokeWidth={2} />
            </div>
          </div>

          <div className="mb-8">
            {failTitleNode || (
              <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                {locale === 'ar' ? 'تعذر إتمام المعاملة' : 'Transaction Failed'}
              </h1>
            )}
            {failMessageNode || (
              <p className="mt-3 text-[15px] text-muted-foreground leading-relaxed max-w-[90%] mx-auto">
                {locale === 'ar'
                  ? 'حدثت مشكلة أثناء المعالجة أو تم إلغاء العملية. يرجى إعادة المحاولة أو التواصل مع الدعم الفني.'
                  : 'There was a problem processing your request or it was canceled. Please try again.'}
              </p>
            )}
            {queryError && (
              <div className="mt-4 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs font-semibold text-destructive">
                {queryError}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full">
            <AsaasButton
              href={pageUrls.checkout}
              variant="primary"
              size="medium"
              label={locale === 'ar' ? 'إعادة المحاولة' : 'Try Again'}
              icon={<RotateCcw className="size-4" />}
              iconPosition={isRtl ? 'right' : 'left'}
              dir={dir}
            />
            <AsaasButton
              href={homeSlug || '/'}
              variant="outline"
              size="medium"
              label={locale === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}
              icon={isRtl ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
              iconPosition="right"
              dir={dir}
            />
          </div>
        </div>
      </div>
    )
  }

  // ── Loading State (Booking finalization or 3DS PaymentIntent resolution) ──────
  if (loadingBooking || resolvingPaymentIntent) {
    return (
      <div
        dir={dir}
        className={cn(
          'flex min-h-[60vh] w-full items-center justify-center px-4 transition-colors',
          alternateBgColor ? 'theme-alt-bg' : 'bg-background',
        )}
      >
        <div className="text-center">
          <div className="size-10 mx-auto mb-4 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm font-semibold text-muted-foreground">
            {locale === 'ar' ? 'جارٍ تأكيد وتثبيت الحجز...' : 'Finalizing appointment booking…'}
          </p>
        </div>
      </div>
    )
  }

  // ── Main Success View ─────────────────────────────────────────────────────────
  return (
    <div
      dir={dir}
      className={cn(
        'flex min-h-[80vh] w-full items-start justify-center px-4 py-16 md:py-24 transition-colors relative overflow-hidden',
        alternateBgColor ? 'theme-alt-bg' : 'bg-background',
      )}
    >
      {/* Ambient background glow */}
      <div
        className="absolute top-1/4 start-1/2 -translate-x-1/2 -translate-y-1/2 size-96 rounded-full blur-3xl opacity-15 pointer-events-none"
        style={{ backgroundColor: 'var(--primary)' }}
      />

      <div className="w-full max-w-lg flex flex-col items-center relative z-10">
        {bannerNode}

        {/* Success Icon */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-6">
            <div className="absolute inset-0 scale-110 rounded-full bg-emerald-500/20 blur-xl" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 ring-4 ring-emerald-500/20 dark:bg-emerald-500/10">
              <CheckCircle2
                className="h-10 w-10 text-emerald-600 dark:text-emerald-400"
                strokeWidth={2}
              />
            </div>
          </div>

          {titleNode || (
            <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
              {isBookingFlow
                ? bookingError
                  ? locale === 'ar'
                    ? 'تم استلام الدفع وبانتظار اعتماد الموعد 📅'
                    : 'Payment Received — Booking Under Review 📅'
                  : locale === 'ar'
                    ? 'تم تأكيد الحجز بنجاح! 📅'
                    : 'Booking Confirmed! 📅'
                : locale === 'ar'
                  ? 'تم تأكيد طلبك بنجاح! 🎉'
                  : 'Order Confirmed! 🎉'}
            </h1>
          )}

          {subtitleNode || (
            <p className="mt-3 text-[15px] text-muted-foreground leading-relaxed max-w-[90%] mx-auto">
              {isBookingFlow
                ? bookingError
                  ? locale === 'ar'
                    ? 'تم استلام وتوثيق عملية الدفع. نظراً لوجود تعارض في التوقيت، سيقوم فريقنا بالتواصل معك لتأكيد الموعد.'
                    : 'Your payment was successfully recorded. Due to a schedule conflict, our team will contact you directly to confirm your appointment.'
                  : locale === 'ar'
                    ? 'نتطلع لرؤيتكم. تم إرسال تفاصيل الموعد بالكامل إلى بريدك الإلكتروني.'
                    : 'We look forward to seeing you. Complete appointment details have been sent to your email.'
                : locale === 'ar'
                  ? 'شكراً لك. تم تأكيد طلبك بنجاح وإرسال إشعار بالفاتورة إلى بريدك الإلكتروني.'
                  : 'Thank you. Your order has been confirmed and a receipt has been sent to your email.'}
            </p>
          )}
        </div>

        {/* ── NOTICE: Booking Conflict / Review Alert ────────────────────── */}
        {bookingError && (
          <div className="w-full mb-6 p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs leading-relaxed flex items-start gap-3 shadow-sm">
            <AlertCircle className="size-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div className="flex-1">
              <p className="font-extrabold text-sm mb-1 text-amber-900 dark:text-amber-100">
                {locale === 'ar' ? 'إشعار بخصوص حجز الموعد' : 'Booking Notice'}
              </p>
              <p>
                {locale === 'ar'
                  ? `تم استلام الدفعة بنجاح برقم المرجع (${bookingDetails?.id || sanitizeReference(activeReference)}). نظراً لوجود تعارض في الموعد المختار (${bookingError})، تم تحويل الحجز للمراجعة الفورية وسيتواصل معك فريقنا لتأكيد الموعد المناسب لك.`
                  : `Your payment was successfully received with reference (${bookingDetails?.id || sanitizeReference(activeReference)}). Due to a slot scheduling notice (${bookingError}), your reservation has been queued for immediate review and our team will contact you to finalize the schedule.`}
              </p>
            </div>
          </div>
        )}

        {/* ── CARD: Booking Details ──────────────────────────────────────── */}
        {isBookingFlow && (bookingDetails || isEditModeActive) && (
          <div className="w-full overflow-hidden rounded-2xl border border-border bg-card shadow-sm mb-8">
            <div className="flex items-center gap-3 px-6 py-4 border-b border-border/60 bg-primary/10">
              <CalendarCheck className="size-5 text-primary shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-muted-foreground font-bold uppercase tracking-wider">
                  {locale === 'ar' ? 'رقم الطلب' : 'Order ID'}
                </p>
                <p className="text-sm font-mono font-black text-foreground truncate">
                  {bookingDetails?.id || 'CONFIRMED'}
                </p>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase border',
                  bookingError || bookingDetails?.status === 'pending'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                )}
              >
                {bookingError || bookingDetails?.status === 'pending'
                  ? locale === 'ar'
                    ? 'قيد المراجعة'
                    : 'Under Review'
                  : locale === 'ar'
                    ? 'مؤكد'
                    : 'Confirmed'}
              </span>
            </div>

            <div className="divide-y divide-border/60 px-6">
              {bookingDetails?.serviceName && (
                <DetailRow
                  label={locale === 'ar' ? 'الخدمة' : 'Service'}
                  value={bookingDetails.serviceName}
                />
              )}
              {bookingDetails?.resourceName && (
                <DetailRow
                  label={locale === 'ar' ? 'المختص / المهندس' : 'Specialist'}
                  value={bookingDetails.resourceName}
                />
              )}
              {bookingDetails?.startTime && (
                <DetailRow
                  label={locale === 'ar' ? 'الموعد' : 'Date & Time'}
                  value={formatDateTime(bookingDetails.startTime, bookingDetails.endTime)}
                />
              )}
              {bookingDetails?.guestName && (
                <DetailRow
                  label={locale === 'ar' ? 'الاسم' : 'Customer Name'}
                  value={bookingDetails.guestName}
                />
              )}
              {bookingDetails?.guestEmail && (
                <DetailRow
                  label={locale === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                  value={bookingDetails.guestEmail}
                />
              )}
              {bookingDetails?.amountPaid != null && bookingDetails.amountPaid > 0 && (
                <DetailRow
                  label={locale === 'ar' ? 'المبلغ المدفوع' : 'Amount Paid'}
                  value={formatSettledMajor(bookingDetails.amountPaid, bookingDetails.currency)}
                />
              )}
              {bookingDetails?.remainingBalance != null && bookingDetails.remainingBalance > 0 && (
                <DetailRow
                  label={locale === 'ar' ? 'المتبقي للدفع عند الحضور' : 'Due on Arrival'}
                  value={formatSettledMajor(
                    bookingDetails.remainingBalance,
                    bookingDetails.currency,
                  )}
                  highlight
                />
              )}
              <DetailRow
                label={locale === 'ar' ? 'حالة الدفع' : 'Payment Status'}
                value={getBookingPaymentStatusLabel(bookingDetails?.paymentStatus, locale, {
                  amountPaid: bookingDetails?.amountPaid,
                  remainingBalance: bookingDetails?.remainingBalance,
                })}
              />
            </div>
          </div>
        )}

        {/* Guest Email Reminder Notice */}
        {isBookingFlow && (bookingDetails || isEditModeActive) && isGuest && (
          <div className="w-full rounded-2xl border border-primary/20 bg-primary/5 p-4 mb-8 text-sm text-foreground/80 flex items-center gap-3 text-start">
            <Mail className="size-5 text-primary shrink-0" />
            <p className="leading-relaxed">
              {locale === 'ar'
                ? `يرجى مراجعة بريدك الإلكتروني${bookingDetails?.guestEmail ? ` (${bookingDetails.guestEmail})` : ''} للاطلاع على تفاصيل موعدك كاملة وإرشادات الحضور.`
                : `Please check your email${bookingDetails?.guestEmail ? ` (${bookingDetails.guestEmail})` : ''} for complete appointment details and instructions.`}
            </p>
          </div>
        )}

        {/* ── CARD: Split Mixed Orders OR Single Standard/Subscription Order ── */}
        {!isBookingFlow &&
          resolvedOrderData &&
          (resolvedOrderData.orders && resolvedOrderData.orders.length > 1 ? (
            <div className="w-full space-y-5 mb-8">
              {resolvedOrderData.orders.map((splitOrd) => {
                const isSubOrd = splitOrd.orderType === 'subscription'
                const splitPortalUrl = splitOrd.portalUrl || effectivePortalUrl
                const splitKey = splitOrd.subscriptionKey || resolvedOrderData.subscriptionKey
                const splitInterval =
                  splitOrd.subscriptionInterval || resolvedOrderData.subscriptionInterval
                return (
                  <div
                    key={splitOrd.orderId}
                    className="w-full overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
                  >
                    <div className="border-b border-border/60 bg-muted/40 px-6 py-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                        {isSubOrd
                          ? locale === 'ar'
                            ? 'طلب الاشتراك التلقائي'
                            : 'Subscription Order'
                          : locale === 'ar'
                            ? 'طلب المنتجات العادية'
                            : 'Product Order'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{locale === 'ar' ? 'مؤكد' : 'Confirmed'}</span>
                      </span>
                    </div>

                    <div className="divide-y divide-border/60 px-6">
                      <DetailRow
                        label={locale === 'ar' ? 'رقم الطلب' : 'Order Reference'}
                        value={splitOrd.orderRef || splitOrd.orderId}
                        isMono
                      />

                      {splitOrd.items &&
                        splitOrd.items.length > 0 &&
                        (splitOrd.items.length > 1 ? (
                          <div className="py-3.5 space-y-2 text-start">
                            <p className="text-sm text-muted-foreground">
                              {isSubOrd
                                ? locale === 'ar'
                                  ? 'خطط الاشتراك'
                                  : 'Subscription Plans'
                                : locale === 'ar'
                                  ? 'المنتجات المطلوبة'
                                  : 'Items Ordered'}
                            </p>
                            <ul className="space-y-1.5">
                              {splitOrd.items.map((item, idx) => {
                                const itemTitle =
                                  item.variantTitle &&
                                  !item.title.includes(`(${item.variantTitle})`)
                                    ? `${item.title} (${item.variantTitle})`
                                    : item.title
                                return (
                                  <li
                                    key={idx}
                                    className="flex items-center justify-between gap-3 text-sm font-semibold text-foreground"
                                  >
                                    <span className="truncate">{itemTitle}</span>
                                    <span className="shrink-0 font-mono text-xs px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
                                      ×{item.quantity}
                                    </span>
                                  </li>
                                )
                              })}
                            </ul>
                          </div>
                        ) : (
                          <DetailRow
                            label={
                              isSubOrd
                                ? locale === 'ar'
                                  ? 'خطة الاشتراك'
                                  : 'Subscription Plan'
                                : locale === 'ar'
                                  ? 'المنتج / البيان'
                                  : 'Product'
                            }
                            value={(() => {
                              const it = splitOrd.items![0]
                              const base =
                                it.variantTitle && !it.title.includes(`(${it.variantTitle})`)
                                  ? `${it.title} (${it.variantTitle})`
                                  : it.title
                              return it.quantity > 1 ? `${base} ×${it.quantity}` : base
                            })()}
                          />
                        ))}

                      {isSubOrd && (
                        <DetailRow
                          label={locale === 'ar' ? 'نظام الفوترة' : 'Billing Plan'}
                          value={
                            splitInterval === 'year'
                              ? locale === 'ar'
                                ? 'اشتراك سنوي (يتجدد تلقائياً)'
                                : 'Yearly (Auto-renewing)'
                              : splitInterval === 'week'
                                ? locale === 'ar'
                                  ? 'اشتراك أسبوعي (يتجدد تلقائياً)'
                                  : 'Weekly (Auto-renewing)'
                                : locale === 'ar'
                                  ? 'اشتراك شهري (يتجدد تلقائياً)'
                                  : 'Monthly (Auto-renewing)'
                          }
                        />
                      )}

                      {splitOrd.deliveryCost != null && splitOrd.deliveryCost > 0 && (
                        <DetailRow
                          label={locale === 'ar' ? 'رسوم التوصيل' : 'Delivery Fee'}
                          value={formatSettledMinor(
                            Number(splitOrd.deliveryCost),
                            (splitOrd as any).currency || resolvedOrderData.currency,
                          )}
                        />
                      )}

                      <DetailRow
                        label={
                          isSubOrd
                            ? locale === 'ar'
                              ? 'قيمة الاشتراك الدورية'
                              : 'Order Amount (Recurring)'
                            : locale === 'ar'
                              ? 'إجمالي الطلب'
                              : 'Order Total'
                        }
                        value={formatSettledMinor(
                          Number(splitOrd.amount),
                          (splitOrd as any).currency || resolvedOrderData.currency,
                        )}
                      />
                    </div>

                    {isSubOrd && splitKey && (
                      <div className="border-t border-border/80 bg-primary/5 p-5 text-start">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                            <Key className="size-4" />
                            {locale === 'ar'
                              ? 'مفتاح تفعيل الاشتراك الخاص بك'
                              : 'Your Unique Subscription Key'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyKey(splitKey)}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-background border border-border shadow-xs hover:bg-muted text-foreground transition-colors cursor-pointer"
                          >
                            {copiedKey ? (
                              <>
                                <Check className="size-3 text-emerald-600" />
                                <span>{locale === 'ar' ? 'تم النسخ' : 'Copied!'}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="size-3 text-muted-foreground" />
                                <span>{locale === 'ar' ? 'نسخ المفتاح' : 'Copy Key'}</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="font-mono text-sm font-bold bg-background/80 border border-border/70 rounded-lg p-2.5 break-all select-all text-foreground">
                          {splitKey}
                        </p>
                      </div>
                    )}

                    {isSubOrd && splitPortalUrl && splitPortalUrl !== effectivePortalUrl && (
                      <div className="border-t border-border/60 bg-muted/20 px-6 py-3 flex justify-end">
                        <a
                          href={splitPortalUrl}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                        >
                          <span>
                            {locale === 'ar'
                              ? 'إدارة أو إلغاء الاشتراك'
                              : 'Manage or Cancel Subscription'}
                          </span>
                          <ExternalLink className="size-3.5" />
                        </a>
                      </div>
                    )}
                  </div>
                )
              })}

              {formattedOrderAmount && (
                <div className="w-full overflow-hidden rounded-2xl border border-border/80 bg-muted/30 px-6 py-3.5 flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground">
                    {locale === 'ar' ? 'المبلغ الإجمالي المدفوع اليوم' : 'Total Paid Today'}
                  </span>
                  <span className="text-base font-bold text-foreground">
                    {formattedOrderAmount}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="w-full overflow-hidden rounded-2xl border border-border bg-card shadow-sm mb-8">
              <div className="divide-y divide-border/60 px-6">
                {resolvedOrderData.reference && (
                  <DetailRow
                    label={locale === 'ar' ? 'رقم الطلب' : 'Order Reference'}
                    value={resolvedOrderData.reference}
                    isMono
                  />
                )}
                {resolvedOrderData.items && resolvedOrderData.items.length > 1 ? (
                  <div className="py-3.5 space-y-2 text-start">
                    <p className="text-sm text-muted-foreground">
                      {locale === 'ar' ? 'المنتجات المطلوبة' : 'Items Ordered'}
                    </p>
                    <ul className="space-y-1.5">
                      {resolvedOrderData.items.map((item, idx) => {
                        const title =
                          item.variantTitle && !item.title.includes(`(${item.variantTitle})`)
                            ? `${item.title} (${item.variantTitle})`
                            : item.title
                        return (
                          <li
                            key={idx}
                            className="flex items-center justify-between gap-3 text-sm font-semibold text-foreground"
                          >
                            <span className="truncate">{title}</span>
                            <span className="shrink-0 font-mono text-xs px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
                              ×{item.quantity}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ) : (
                  (resolvedOrderData.items?.[0] || resolvedOrderData.label) && (
                    <DetailRow
                      label={locale === 'ar' ? 'المنتج / البيان' : 'Product'}
                      value={
                        resolvedOrderData.items?.[0]
                          ? (() => {
                              const it = resolvedOrderData.items[0]
                              const base =
                                it.variantTitle && !it.title.includes(`(${it.variantTitle})`)
                                  ? `${it.title} (${it.variantTitle})`
                                  : it.title
                              return it.quantity > 1 ? `${base} ×${it.quantity}` : base
                            })()
                          : resolvedOrderData.label!
                      }
                    />
                  )
                )}
                {resolvedOrderData.isSubscription && (
                  <DetailRow
                    label={locale === 'ar' ? 'نظام الفوترة' : 'Billing Plan'}
                    value={
                      resolvedOrderData.subscriptionInterval === 'year'
                        ? locale === 'ar'
                          ? 'اشتراك سنوي (يتجدد تلقائياً)'
                          : 'Yearly (Auto-renewing)'
                        : resolvedOrderData.subscriptionInterval === 'week'
                          ? locale === 'ar'
                            ? 'اشتراك أسبوعي (يتجدد تلقائياً)'
                            : 'Weekly (Auto-renewing)'
                          : locale === 'ar'
                            ? 'اشتراك شهري (يتجدد تلقائياً)'
                            : 'Monthly (Auto-renewing)'
                    }
                  />
                )}
                {formattedOrderAmount && (
                  <DetailRow
                    label={locale === 'ar' ? 'المبلغ الإجمالي' : 'Total Amount'}
                    value={formattedOrderAmount}
                  />
                )}
                <div className="flex items-center justify-between py-4">
                  <p className="text-sm text-muted-foreground">
                    {locale === 'ar' ? 'حالة الدفع' : 'Payment Status'}
                  </p>
                  <div className="flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{locale === 'ar' ? 'مؤكد' : 'Confirmed'}</span>
                    {resolvedOrderData.method && (
                      <span className="text-muted-foreground font-normal">
                        {' '}
                        · {resolvedOrderData.method}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Unique 32-Character Subscription Key Showcase */}
              {resolvedOrderData.subscriptionKey && (
                <div className="border-t border-border/80 bg-primary/5 p-5 text-start">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Key className="size-4" />
                      {locale === 'ar'
                        ? 'مفتاح تفعيل الاشتراك الخاص بك'
                        : 'Your Unique Subscription Key'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyKey(resolvedOrderData.subscriptionKey!)}
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-background border border-border shadow-xs hover:bg-muted text-foreground transition-colors cursor-pointer"
                    >
                      {copiedKey ? (
                        <>
                          <Check className="size-3 text-emerald-600" />
                          <span>{locale === 'ar' ? 'تم النسخ' : 'Copied!'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3 text-muted-foreground" />
                          <span>{locale === 'ar' ? 'نسخ المفتاح' : 'Copy Key'}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="font-mono text-sm font-bold bg-background/80 border border-border/70 rounded-lg p-2.5 break-all select-all text-foreground">
                    {resolvedOrderData.subscriptionKey}
                  </p>
                  <p className="text-[12px] text-muted-foreground mt-2">
                    {locale === 'ar'
                      ? 'احتفظ بهذا المفتاح، فهو خاص باشتراكك ومكون من 32 خانة لتمكينك من تفعيل أو الوصول للخدمات والبرمجيات المرتبطة.'
                      : 'Save this unique 32-character key to activate your external software or access associated services.'}
                  </p>
                </div>
              )}
            </div>
          ))}

        {/* ── Guest Email Reminder (Store / Subscription) ───────────────── */}
        {!isBookingFlow && resolvedOrderData && isGuest && (
          <div className="w-full rounded-2xl border border-primary/20 bg-primary/5 p-4 mb-8 text-sm text-foreground/80 flex items-center gap-3 text-start">
            <Mail className="size-5 text-primary shrink-0" />
            <p className="leading-relaxed">
              {resolvedOrderData.orders && resolvedOrderData.orders.length > 1
                ? locale === 'ar'
                  ? `تم إرسال إيميلين منفصلين إلى بريدك الإلكتروني${resolvedOrderData.customerEmail ? ` (${resolvedOrderData.customerEmail})` : ''}: أحدهما لطلب المنتجات العادية والآخر لتفعيل اشتراكك ومفتاح الوصول.`
                  : `We have sent two separate emails to ${resolvedOrderData.customerEmail || 'your inbox'}: one for your regular product order receipt and one for your subscription key & portal link.`
                : resolvedOrderData.isSubscription
                  ? locale === 'ar'
                    ? `يرجى مراجعة بريدك الإلكتروني${resolvedOrderData.customerEmail ? ` (${resolvedOrderData.customerEmail})` : ''} للحصول على مفتاح التفعيل ورابط إدارة أو إلغاء اشتراكك في أي وقت.`
                    : `Please check your email${resolvedOrderData.customerEmail ? ` (${resolvedOrderData.customerEmail})` : ''} for your 32-character access key and permanent link to manage or cancel your subscription.`
                  : locale === 'ar'
                    ? `يرجى مراجعة بريدك الإلكتروني${resolvedOrderData.customerEmail ? ` (${resolvedOrderData.customerEmail})` : ''} للاطلاع على إيصال وتفاصيل طلبك.`
                    : `Please check your email${resolvedOrderData.customerEmail ? ` (${resolvedOrderData.customerEmail})` : ''} for your order confirmation and receipt.`}
            </p>
          </div>
        )}

        {/* ── Navigation Action Buttons ──────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full">
          {isBookingFlow ? (
            !isGuest ? (
              <>
                <AsaasButton
                  href={
                    bookingsSlug
                      ? bookingsSlug.startsWith('/')
                        ? bookingsSlug
                        : `/${bookingsSlug}`
                      : pageUrls.accountBookings
                  }
                  variant="primary"
                  size="medium"
                  label={locale === 'ar' ? 'عرض حجوزاتي' : 'View My Bookings'}
                  icon={
                    isRtl ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />
                  }
                  iconPosition="right"
                  dir={dir}
                />
                <AsaasButton
                  href={homeSlug || '/'}
                  variant="outline"
                  size="medium"
                  label={locale === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}
                  icon={
                    isRtl ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />
                  }
                  iconPosition="left"
                  dir={dir}
                />
              </>
            ) : (
              <>
                <AsaasButton
                  href={
                    servicesSlug
                      ? servicesSlug.startsWith('/')
                        ? servicesSlug
                        : `/${servicesSlug}`
                      : pageUrls.services
                  }
                  variant="primary"
                  size="medium"
                  label={locale === 'ar' ? 'حجز خدمة أخرى' : 'Book Another Service'}
                  icon={
                    isRtl ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />
                  }
                  iconPosition="right"
                  dir={dir}
                />
                <AsaasButton
                  href={homeSlug || '/'}
                  variant="outline"
                  size="medium"
                  label={locale === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}
                  icon={
                    isRtl ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />
                  }
                  iconPosition="left"
                  dir={dir}
                />
              </>
            )
          ) : (
            <>
              {resolvedOrderData?.isSubscription && effectivePortalUrl && (
                <AsaasButton
                  href={effectivePortalUrl}
                  variant={isGuest ? 'primary' : 'outline'}
                  size="medium"
                  label={locale === 'ar' ? 'إدارة الاشتراك (Stripe Portal)' : 'Manage Subscription'}
                  icon={<ExternalLink className="size-4" />}
                  iconPosition="right"
                  dir={dir}
                />
              )}
              {!isGuest && (
                <AsaasButton
                  href={
                    ordersSlug
                      ? ordersSlug.startsWith('/')
                        ? ordersSlug
                        : `/${ordersSlug}`
                      : pageUrls.accountOrders
                  }
                  variant="primary"
                  size="medium"
                  label={locale === 'ar' ? 'عرض سجل الطلبات' : 'View Order History'}
                  icon={
                    isRtl ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />
                  }
                  iconPosition="right"
                  dir={dir}
                />
              )}
              <AsaasButton
                href={homeSlug || '/'}
                variant={
                  isGuest && !(resolvedOrderData?.isSubscription && effectivePortalUrl)
                    ? 'primary'
                    : 'outline'
                }
                size="medium"
                label={locale === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}
                icon={isRtl ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
                iconPosition="left"
                dir={dir}
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function DetailRow({
  label,
  value,
  highlight,
  isMono,
}: {
  label: string
  value: string
  highlight?: boolean
  isMono?: boolean
}) {
  return (
    <div className="flex items-center justify-between py-3.5 gap-4">
      <p className="text-sm text-muted-foreground shrink-0">{label}</p>
      <p
        className={cn(
          'text-sm font-semibold text-foreground text-end',
          isMono && 'font-mono font-bold',
          highlight && 'text-amber-600 dark:text-amber-400 font-bold',
        )}
      >
        {value}
      </p>
    </div>
  )
}

export default OrderConfirmationClient
