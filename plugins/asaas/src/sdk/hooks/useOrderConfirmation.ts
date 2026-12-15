'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useLocale } from '../../essentials/providers/Locale.provider'
import { useOptionalCheckout } from '../../ecommerce/providers/Checkout.provider'
import { useCart } from '../../ecommerce/providers/Cart.provider'
import { useSession } from '../../auth/client'
import { finalizeBookingAction } from '../../reservations/actions/finalizeBooking.action'
import { resolveConfirmationByPaymentIntent } from '../../payments/adapters/stripe/verifyStripePayment'
import type { PaymentSuccessData } from '../../payments/types'
import { resolveEffectiveReservationPaymentStatus } from '../../reservations/utils/servicePayment'
import {
  CONFIRMED_BOOKING_STORAGE_KEY,
  PENDING_BOOKING_STORAGE_KEY,
} from '../../reservations/utils/slotHold'
import { localizeText } from '../themeTokens'

const LAST_ORDER_STORAGE_KEY = 'asaas_last_order_confirmation'

export interface ConfirmedBookingDetails {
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

export interface UseOrderConfirmationOptions {
  /** Automatically clear checkout and shopping cart contexts on mount. @default true */
  clearCartOnMount?: boolean
  /** Optional explicit query parameter source (useful in unit tests). */
  searchParams?: Record<string, string | null | undefined>
  /** Skip network side-effects during Frontend Editor edit mode. */
  isEditModeActive?: boolean
}

/**
 * Normalizes a customer-facing reference string, never leaking raw Stripe
 * PaymentIntent (`pi_...`) or Checkout Session (`cs_...`) internal IDs.
 */
export function sanitizeConfirmationReference(
  ref: string | null | undefined,
  orderOrResId?: string | null,
): string {
  if (orderOrResId && !orderOrResId.startsWith('pi_') && !orderOrResId.startsWith('cs_')) {
    return String(orderOrResId)
  }
  if (!ref) return 'CONFIRMED'
  if (ref.startsWith('pi_') || ref.startsWith('cs_')) {
    return ref.slice(-8).toUpperCase()
  }
  return ref
}

function useSafeSearchParams(): URLSearchParams | null {
  try {
    return useSearchParams()
  } catch {
    return null
  }
}

/**
 * Headless controller hook for building custom `/order-confirmation` replacement blocks.
 * Resolves `?payment_intent=pi_...` 3DS returns, restores `asaas_last_order_confirmation`
 * across refreshes, finalizes staged `asaas_pending_booking` holds cleanly, and loads
 * confirmed bookings via `asaas_confirmed_booking` / `/api/reservations/[id]`.
 */
export function useOrderConfirmation(options: UseOrderConfirmationOptions = {}) {
  const { clearCartOnMount = true, searchParams: explicitParams, isEditModeActive = false } = options
  const { locale, currency } = useLocale()
  const checkoutCtx = useOptionalCheckout()
  const cartCtx = useCart()
  const { data: session } = useSession()
  const routerSearchParams = useSafeSearchParams()

  const readParam = (key: string): string | null => {
    if (explicitParams && key in explicitParams) {
      return explicitParams[key] ?? null
    }
    return routerSearchParams?.get(key) ?? null
  }

  const queryStatus = readParam('status')
  const queryCanceled = readParam('canceled')
  const queryError = readParam('error')
  const queryType = readParam('type')
  const queryReservationId = readParam('id') || readParam('reservation_id')
  const queryPaymentIntent = readParam('payment_intent')
  const queryRedirectStatus = readParam('redirect_status')

  const isFailed =
    queryStatus === 'failed' ||
    queryStatus === 'canceled' ||
    queryStatus === 'cancelled' ||
    queryCanceled === 'true' ||
    queryRedirectStatus === 'failed' ||
    Boolean(queryError)

  const successData = checkoutCtx?.successData ?? null
  const [persistedSuccessData, setPersistedSuccessData] = useState<PaymentSuccessData | null>(null)
  const [resolvingPaymentIntent, setResolvingPaymentIntent] = useState<boolean>(false)
  const [bookingDetails, setBookingDetails] = useState<ConfirmedBookingDetails | null>(null)
  const [loadingBooking, setLoadingBooking] = useState<boolean>(false)
  const [bookingFinalized, setBookingFinalized] = useState<boolean>(false)
  const [bookingError, setBookingError] = useState<string | null>(null)

  const orderData = successData || persistedSuccessData
  const clearCheckoutCart = checkoutCtx?.clearCart
  const clearUserCart = cartCtx?.clearCart

  useEffect(() => {
    if (!clearCartOnMount) return
    try {
      clearCheckoutCart?.()
      clearUserCart?.()
    } catch {
      // Ignore cart cleanup errors outside providers
    }
  }, [clearCartOnMount, clearCheckoutCart, clearUserCart])

  // Restore persisted order summary or resolve Stripe 3DS return `?payment_intent=pi_...`
  useEffect(() => {
    if (typeof window === 'undefined' || isEditModeActive || isFailed) return

    if (successData) {
      try {
        window.sessionStorage?.setItem(LAST_ORDER_STORAGE_KEY, JSON.stringify(successData))
      } catch {}
      return
    }

    if (queryPaymentIntent && queryPaymentIntent.startsWith('pi_')) {
      let cancelled = false
      setResolvingPaymentIntent(true)
      resolveConfirmationByPaymentIntent(queryPaymentIntent)
        .then((res) => {
          if (cancelled || !res?.success || !res.data) return
          setPersistedSuccessData(res.data)
          try {
            window.sessionStorage?.setItem(LAST_ORDER_STORAGE_KEY, JSON.stringify(res.data))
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
      const saved = window.sessionStorage?.getItem(LAST_ORDER_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          setPersistedSuccessData(parsed)
        }
      }
    } catch {}
  }, [successData, queryPaymentIntent, isEditModeActive, isFailed])

  const activeRawReference =
    orderData?.reference ||
    readParam('reference') ||
    readParam('session_id') ||
    readParam('order_id') ||
    queryPaymentIntent ||
    (isEditModeActive ? 'ORD-78921' : null)

  // Finalize staged paid booking or hydrate instant booking confirmation
  useEffect(() => {
    if (typeof window === 'undefined' || isFailed) return

    const pendingRaw = !queryReservationId
      ? window.sessionStorage?.getItem(PENDING_BOOKING_STORAGE_KEY)
      : null

    if (pendingRaw) {
      try {
        const pending = JSON.parse(pendingRaw)
        setLoadingBooking(true)

        const resolvedPaymentReference =
          orderData?.paymentReference ||
          queryPaymentIntent ||
          (!orderData?.orderId || activeRawReference !== orderData?.orderId
            ? activeRawReference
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
          orderId: orderData?.orderId || undefined,
          currency: pending.currency || orderData?.currency || currency || 'USD',
          holdToken: pending.holdToken || undefined,
        })
          .then((res) => {
            if (!res || !res.success) {
              setBookingError(res?.message || 'Scheduling conflict or validation error')
              setBookingDetails({
                id: sanitizeConfirmationReference(activeRawReference),
                serviceName:
                  pending.serviceName || (locale === 'ar' ? 'خدمة محجوزة' : 'Booked Service'),
                resourceName: pending.resourceName,
                startTime: pending.startTime,
                endTime: pending.endTime,
                guestName: pending.guestName,
                guestEmail: pending.guestEmail,
                guestPhone: pending.guestPhone,
                status: 'pending',
                paymentStatus: resolveEffectiveReservationPaymentStatus({
                  paymentStatus: pending.isDeposit ? 'deposit_paid' : undefined,
                  amountPaid: pending.amountPaid,
                  remainingBalance: pending.remainingBalance,
                }),
                amountPaid: pending.amountPaid,
                remainingBalance: pending.remainingBalance,
                currency: pending.currency || orderData?.currency || currency || 'USD',
              })
            } else {
              const resId = res.reservationId || 'CONFIRMED'
              const finalRef = (res as any)?.reference || sanitizeConfirmationReference(activeRawReference, resId)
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
                paymentStatus: resolveEffectiveReservationPaymentStatus({
                  paymentStatus: pending.isDeposit ? 'deposit_paid' : undefined,
                  amountPaid: pending.amountPaid,
                  remainingBalance: pending.remainingBalance,
                }),
                amountPaid: pending.amountPaid,
                remainingBalance: pending.remainingBalance,
                currency:
                  (res as any)?.currency ||
                  pending.currency ||
                  orderData?.currency ||
                  currency ||
                  'USD',
              })
            }
            window.sessionStorage?.removeItem(PENDING_BOOKING_STORAGE_KEY)
            setBookingFinalized(true)
          })
          .catch((err) => {
            setBookingError(err?.message || 'Network communication error')
            window.sessionStorage?.removeItem(PENDING_BOOKING_STORAGE_KEY)
            setBookingFinalized(true)
          })
          .finally(() => {
            setLoadingBooking(false)
          })
        return
      } catch {
        // Ignore invalid pending payload and fall back to query lookup
      }
    }

    if (queryReservationId && !bookingDetails) {
      try {
        const confirmedRaw = window.sessionStorage?.getItem(CONFIRMED_BOOKING_STORAGE_KEY)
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

      let cancelled = false
      setLoadingBooking(true)
      fetch(`/api/reservations/${encodeURIComponent(queryReservationId)}?depth=2`)
        .then((r) => (r.ok ? r.json() : null))
        .then((doc) => {
          if (cancelled) return
          if (doc) {
            setBookingDetails({
              id: String(doc.bookingReference || doc.id || queryReservationId),
              serviceName:
                typeof doc.service === 'object'
                  ? localizeText(doc.service?.name, locale)
                  : String(doc.service || ''),
              resourceName:
                typeof doc.resource === 'object'
                  ? localizeText(doc.resource?.name, locale)
                  : String(doc.resource || ''),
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
                orderData?.currency ||
                currency ||
                'USD',
            })
          } else {
            setBookingDetails({ id: queryReservationId, status: 'confirmed' })
          }
        })
        .catch(() => {
          if (!cancelled) setBookingDetails({ id: queryReservationId, status: 'confirmed' })
        })
        .finally(() => {
          if (!cancelled) setLoadingBooking(false)
        })

      return () => {
        cancelled = true
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryReservationId, queryPaymentIntent, isFailed])

  return {
    isFailed,
    isLoading: resolvingPaymentIntent || loadingBooking,
    isBooking: Boolean(queryType === 'booking' || bookingDetails || queryReservationId),
    isGuest: !session?.user,
    reference: sanitizeConfirmationReference(
      activeRawReference,
      orderData?.orderRef || orderData?.orderId || bookingDetails?.id,
    ),
    rawReference: activeRawReference,
    errorReason: queryError,
    orderData,
    bookingDetails,
    bookingError,
    bookingFinalized,
  }
}

export type UseOrderConfirmationReturn = ReturnType<typeof useOrderConfirmation>
