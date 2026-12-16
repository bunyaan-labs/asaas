'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useLocale } from '../../essentials/providers/Locale.provider'
import { useOptionalCurrency } from '../../essentials/providers/Currency.provider'
import { useOptionalAppSettings } from '../../essentials/providers/AppSettings.provider'
import {
  useOptionalPaymentSettings,
  type PublicPaymentSettings,
} from '../../payments/PaymentSettings.provider'
import { useOptionalCheckout } from '../../ecommerce/providers/Checkout.provider'
import { analyzeCartComposition, useCart } from '../../ecommerce/providers/Cart.provider'
import { useSession } from '../../auth/client'
import { useOptionalPageUrls } from '../../core/hooks/usePageUrls'
import { isCartItemShippable } from '../../ecommerce/utils/shippable'
import { fromSmallestUnit, toSmallestUnit } from '../../core/utils/currency'
import {
  registerAdapters,
  type AdapterRegistryConfig,
  type PaymentAdapter,
} from '../../payments/client'
import {
  compactCheckoutItemsForStripe,
  packJsonToStripeMetadata,
} from '../../payments/adapters/stripe/stripeMetadata'
import { findSanctionedStripeLocation } from '../../payments/utils/stripeGeoRules'
import {
  PENDING_BOOKING_STORAGE_KEY,
  releasePendingBookingHold,
} from '../../reservations/utils/slotHold'
import { asaasClient } from '../client/createAsaasClient'
import { buildExtendedPageUrls } from '../themeTokens'

export interface PendingBookingSnapshot {
  holdId?: string
  holdToken?: string
  serviceId: string | number
  serviceName: string
  resourceId?: string | number
  resourceName?: string
  duration?: number
  startTime: string
  endTime: string
  guestName?: string
  guestEmail?: string
  guestPhone?: string
  guestsCount?: number
  notes?: string
  paymentMode?: string
  fullPrice?: number
  fullPriceSmallest?: number
  amountPaid?: number
  amountPaidSmallest?: number
  remainingBalance?: number
  remainingBalanceSmallest?: number
  isDeposit?: boolean
  shippable?: boolean
  currency?: string
}

/**
 * Safely reads a staged paid reservation hold snapshot from `sessionStorage`,
 * allowing custom checkout pages to survive full page refreshes cleanly.
 */
export function readPendingBookingSnapshot(): PendingBookingSnapshot | null {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return null
  }
  try {
    const raw = window.sessionStorage.getItem(PENDING_BOOKING_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PendingBookingSnapshot | null
    if (!parsed || typeof parsed !== 'object' || !parsed.serviceId) return null
    return parsed
  } catch {
    return null
  }
}

/**
 * Converts sanitized `PublicPaymentSettings` into an `AdapterRegistryConfig`
 * accepted by `registerAdapters()`.
 */
export function buildCheckoutGatewayConfig(
  settings: PublicPaymentSettings | null | undefined,
  overrides?: {
    stripeGeoBlocked?: boolean
    stripeGeoCountry?: string | null
    isAdmin?: boolean
  },
): AdapterRegistryConfig {
  const stripeSettings = settings?.stripe
  const resolvedMode = stripeSettings?.mode ?? 'direct'

  return {
    stripe: {
      enabled: Boolean(stripeSettings?.enabled && stripeSettings?.platformPublicKey),
      publishableKey: stripeSettings?.platformPublicKey ?? null,
      connectedAccountId: stripeSettings?.connectedAccountId ?? null,
      mode: resolvedMode,
      geoBlocked: Boolean(overrides?.stripeGeoBlocked ?? stripeSettings?.geoBlocked),
      geoCountry: overrides?.stripeGeoCountry ?? stripeSettings?.geoCountry ?? null,
    },
    paypal: {
      enabled: Boolean(settings?.paypal?.enabled && settings?.paypal?.clientId),
      clientId: settings?.paypal?.clientId ?? null,
    },
    mollie: {
      enabled: Boolean(settings?.mollie?.enabled),
    },
    bankTransfer: {
      enabled: Boolean(settings?.bankTransfer?.enabled),
      bankName: settings?.bankTransfer?.bankName ?? null,
      accountHolderName: settings?.bankTransfer?.accountHolderName ?? null,
      accountNumber: settings?.bankTransfer?.accountNumber ?? null,
      sortCode: settings?.bankTransfer?.sortCode ?? null,
      bic: settings?.bankTransfer?.bic ?? null,
      swiftCode: settings?.bankTransfer?.swiftCode ?? null,
    },
    moneyTransfer: {
      enabled: Boolean(settings?.moneyTransfer?.enabled),
      serviceName: settings?.moneyTransfer?.serviceName ?? null,
      instructions: settings?.moneyTransfer?.serviceInstructions ?? null,
    },
    cash: {
      instantCashEnabled: Boolean(settings?.cash?.instantCashEnabled),
      cashOnDeliveryEnabled: Boolean(settings?.cash?.cashOnDeliveryEnabled),
      cashOnDeliveryInstructions: settings?.cash?.cashOnDeliveryInstructions ?? null,
      isAdmin: Boolean(overrides?.isAdmin),
    },
  }
}

export interface BuildCheckoutMetadataParams {
  cartItems: any[]
  checkoutData: Record<string, any> | null
  customerEmail?: string
  customerName?: string
  customerPhone?: string
  taxAmount?: number
  shippingTaxAmount?: number
  deliveryCost?: number
  appliedCoupon?: { code: string } | null
  appliedVoucher?: { code: string } | null
  isAuthenticated?: boolean
  pendingBooking?: PendingBookingSnapshot | null
}

/**
 * Builds Stripe-compliant chunked checkout metadata + tax/discount/booking keys
 * consumed by Stripe/Mollie/PayPal verification and offline checkout processing.
 */
export function buildCheckoutMetadata(
  params: BuildCheckoutMetadataParams,
): Record<string, string> | undefined {
  const {
    cartItems,
    checkoutData,
    customerEmail: rawEmail,
    customerName: rawName,
    customerPhone: rawPhone,
    taxAmount = 0,
    shippingTaxAmount = 0,
    deliveryCost = 0,
    appliedCoupon,
    appliedVoucher,
    isAuthenticated = false,
    pendingBooking,
  } = params

  if (!checkoutData || !cartItems || cartItems.length === 0) return undefined

  const existingMeta = (checkoutData.metadata ?? {}) as Record<string, string>
  const customerEmail = (
    rawEmail ||
    existingMeta.customerEmail ||
    pendingBooking?.guestEmail ||
    ''
  ).trim()
  const recipientName = (
    rawName ||
    existingMeta.recipientName ||
    pendingBooking?.guestName ||
    ''
  ).trim()
  const phone = (rawPhone || existingMeta.phone || pendingBooking?.guestPhone || '').trim()

  const compactItems = compactCheckoutItemsForStripe(cartItems)
  const packedItemsMeta = packJsonToStripeMetadata('items', compactItems)
  const composition = analyzeCartComposition(cartItems)
  const subItem = composition.subscriptionItems[0]
  const isSubCheckout = Boolean(
    composition.hasSubscriptions || checkoutData.isSubscription === true,
  )

  const resolvedLabel =
    checkoutData.label ||
    cartItems
      .map((i) =>
        String(i.title || '')
          .replace(/\s+x\d+$/i, '')
          .trim(),
      )
      .filter(Boolean)
      .join(', ')

  return {
    ...existingMeta,
    ...packedItemsMeta,
    taxes: JSON.stringify((checkoutData.taxes ?? []).map((t: any) => t.id)),
    taxAmount: String(Math.max(0, Math.round(taxAmount + shippingTaxAmount))),
    ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
    ...(appliedVoucher?.code ? { voucherCode: appliedVoucher.code } : {}),
    customerEmail,
    guestEmail: !isAuthenticated ? customerEmail : existingMeta.guestEmail || '',
    receiptEmail: customerEmail,
    recipientName,
    phone,
    ...(isSubCheckout
      ? {
          isSubscription: 'true',
          subscriptionInterval:
            composition.subscriptionInterval ||
            subItem?.subscriptionInterval ||
            checkoutData.subscriptionInterval ||
            'month',
          productId: String(subItem?.docId || subItem?.id || ''),
          productTitle: String(subItem?.title || resolvedLabel || '').slice(0, 200),
        }
      : {}),
    deliveryMethodTitle: existingMeta.deliveryMethodTitle || '',
    deliveryMethodCode: existingMeta.deliveryMethodCode || '',
    deliveryCost: String(deliveryCost || Number(existingMeta.deliveryCost || 0) || 0),
    deliveryZoneName: existingMeta.deliveryZoneName || '',
    estimatedDeliveryDays: existingMeta.estimatedDeliveryDays || '',
    freeDeliveryApplied: existingMeta.freeDeliveryApplied ?? 'true',
  }
}

export interface UseCheckoutFlowOptions {
  /** Custom booking slug when cancelling a booking hold from a custom checkout block. */
  returnBookingSlug?: string
  /** Custom confirmation slug overriding Website Settings `orderConfirmationSlug`. */
  confirmationSlug?: string
  /** Optional fallback cart URL if returning with no booking context. */
  fallbackCartSlug?: string
  /** Automatically redirect to cart when no checkout items exist after hydration. @default false */
  autoRedirectOnEmpty?: boolean
  /** Callback fired right before navigating to confirmation on successful payment. */
  onPaymentSuccess?: (reference?: string) => void
  /** Callback fired when an unrecoverable payment error occurs. */
  onPaymentError?: (error: Error) => void
}

/**
 * Headless checkout controller hook for custom branded Checkout replacement blocks & pages.
 * Handles sessionStorage pending-booking recovery on page refresh, automatic tax calculation,
 * multi-currency formatting, coupon & gift voucher redemption, geo-block evaluation,
 * payment adapter registration (`PaymentMethodTabs`), free/offline order settlement, and
 * clean slot hold release on cancellation.
 */
export function useCheckoutFlow(options: UseCheckoutFlowOptions = {}) {
  const {
    returnBookingSlug,
    confirmationSlug: propConfirmationSlug,
    fallbackCartSlug,
    autoRedirectOnEmpty = false,
    onPaymentSuccess,
    onPaymentError,
  } = options

  const router = useRouter()
  const { locale, dir, t } = useLocale()
  const currencyCtx = useOptionalCurrency()
  const appSettings = useOptionalAppSettings()
  const paymentSettingsCtx = useOptionalPaymentSettings()
  const pageUrlsCtx = useOptionalPageUrls()
  const checkoutCtx = useOptionalCheckout()
  const { validateCartBeforePayment } = useCart()
  const { data: sessionData } = useSession()

  const urls = useMemo(
    () => buildExtendedPageUrls(pageUrlsCtx, appSettings),
    [pageUrlsCtx, appSettings],
  )

  const [pendingBooking, setPendingBooking] = useState<PendingBookingSnapshot | null>(() =>
    readPendingBookingSnapshot(),
  )
  const [isHydrating, setIsHydrating] = useState<boolean>(() => {
    const snap = readPendingBookingSnapshot()
    return Boolean(snap && !(checkoutCtx?.cartItems?.length && checkoutCtx?.checkoutData))
  })
  const [adapters, setAdapters] = useState<PaymentAdapter[]>([])
  const [activeAdapterId, setActiveAdapterId] = useState<string>('')
  const [loadingAdapters, setLoadingAdapters] = useState<boolean>(false)

  const [customerEmail, setCustomerEmail] = useState<string>('')
  const [customerName, setCustomerName] = useState<string>('')
  const [customerPhone, setCustomerPhone] = useState<string>('')

  const [validatingPromo, setValidatingPromo] = useState<boolean>(false)
  const [promoError, setPromoError] = useState<string | null>(null)
  const [isSubmittingFreeOrder, setIsSubmittingFreeOrder] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const cartItems = checkoutCtx?.cartItems ?? null
  const checkoutData = checkoutCtx?.checkoutData ?? null
  const replaceCartItems = checkoutCtx?.replaceCartItems
  const startCheckout = checkoutCtx?.startCheckout
  const setSuccessData = checkoutCtx?.setSuccessData
  const clearCart = checkoutCtx?.clearCart
  const applyCoupon = checkoutCtx?.applyCoupon
  const removeCoupon = checkoutCtx?.removeCoupon
  const applyVoucher = checkoutCtx?.applyVoucher
  const removeVoucher = checkoutCtx?.removeVoucher

  // 1. Recover pending booking state from sessionStorage after page refresh or direct arrival
  useEffect(() => {
    const snapshot = readPendingBookingSnapshot()
    setPendingBooking(snapshot)

    if (
      snapshot &&
      (!cartItems || cartItems.length === 0 || !checkoutData) &&
      replaceCartItems &&
      startCheckout
    ) {
      const currencyLower = (
        snapshot.currency ||
        currencyCtx?.currency ||
        appSettings?.defaultCurrency ||
        'USD'
      ).toLowerCase()
      const chargeSmallest =
        typeof snapshot.amountPaidSmallest === 'number'
          ? snapshot.amountPaidSmallest
          : typeof snapshot.amountPaid === 'number'
            ? toSmallestUnit(snapshot.amountPaid, currencyLower)
            : typeof snapshot.fullPriceSmallest === 'number'
              ? snapshot.fullPriceSmallest
              : toSmallestUnit(snapshot.fullPrice || 0, currencyLower)

      const fullPriceSmallest =
        typeof snapshot.fullPriceSmallest === 'number'
          ? snapshot.fullPriceSmallest
          : toSmallestUnit(snapshot.fullPrice || 0, currencyLower)

      const remainingSmallest =
        typeof snapshot.remainingBalanceSmallest === 'number'
          ? snapshot.remainingBalanceSmallest
          : toSmallestUnit(snapshot.remainingBalance || 0, currencyLower)

      replaceCartItems([
        {
          id: String(snapshot.serviceId),
          collection: 'services',
          docId: String(snapshot.serviceId),
          title: `${snapshot.serviceName || 'Service'}${snapshot.isDeposit ? ' (Deposit)' : ''}`,
          price: chargeSmallest,
          quantity: 1,
          isDeposit: Boolean(snapshot.isDeposit),
          shippable: Boolean(snapshot.shippable),
          requiresShipping: Boolean(snapshot.shippable),
        },
      ])

      startCheckout({
        currency: currencyLower,
        taxes: [],
        label: snapshot.guestName
          ? `${snapshot.serviceName || 'Booking'} - ${snapshot.guestName}`
          : snapshot.serviceName || 'Booking',
        isSubscription: false,
        metadata: {
          customerEmail: snapshot.guestEmail || '',
          recipientName: snapshot.guestName || '',
          phone: snapshot.guestPhone || '',
          serviceId: String(snapshot.serviceId),
          resourceId: snapshot.resourceId ? String(snapshot.resourceId) : '',
          bookingServiceName: snapshot.serviceName || '',
          bookingResourceName: snapshot.resourceName || '',
          bookingStartTime: snapshot.startTime || '',
          bookingEndTime: snapshot.endTime || '',
          bookingDuration: String(snapshot.duration || 60),
          bookingGuestsCount: String(snapshot.guestsCount || 1),
          bookingPaymentMode: snapshot.paymentMode || (snapshot.isDeposit ? 'deposit' : 'full'),
          bookingFullPriceSmallest: String(fullPriceSmallest),
          bookingRemainingBalanceSmallest: String(remainingSmallest),
        },
      })
    }

    setIsHydrating(false)
    // Intentionally inspect initial checkout state / storage on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const isBookingCheckout = useMemo(
    () =>
      Boolean(
        cartItems?.some((i) => i.collection === 'services' || i.reservationId) ||
          checkoutData?.metadata?.serviceId ||
          pendingBooking?.serviceId,
      ),
    [cartItems, checkoutData?.metadata?.serviceId, pendingBooking?.serviceId],
  )

  const currency = useMemo(() => {
    const raw = isBookingCheckout
      ? checkoutData?.currency ||
        pendingBooking?.currency ||
        currencyCtx?.currency ||
        appSettings?.defaultCurrency ||
        'USD'
      : currencyCtx?.currency ||
        checkoutData?.currency ||
        appSettings?.defaultCurrency ||
        'USD'
    return String(raw).toUpperCase()
  }, [
    isBookingCheckout,
    checkoutData?.currency,
    pendingBooking?.currency,
    currencyCtx?.currency,
    appSettings?.defaultCurrency,
  ])

  const requiresShipping = useMemo(
    () => Boolean(cartItems?.some((item) => isCartItemShippable(item))),
    [cartItems],
  )

  // 2. Populate initial contact fields without overwriting user edits
  useEffect(() => {
    const emailCandidate =
      sessionData?.user?.email ||
      checkoutData?.metadata?.customerEmail ||
      pendingBooking?.guestEmail ||
      ''
    const nameCandidate =
      (sessionData?.user as any)?.name ||
      checkoutData?.metadata?.recipientName ||
      pendingBooking?.guestName ||
      ''
    const phoneCandidate =
      checkoutData?.metadata?.phone || pendingBooking?.guestPhone || ''

    if (!customerEmail && emailCandidate) setCustomerEmail(emailCandidate)
    if (!customerName && nameCandidate) setCustomerName(nameCandidate)
    if (!customerPhone && phoneCandidate) setCustomerPhone(phoneCandidate)
  }, [
    sessionData?.user,
    checkoutData?.metadata?.customerEmail,
    checkoutData?.metadata?.recipientName,
    checkoutData?.metadata?.phone,
    pendingBooking?.guestEmail,
    pendingBooking?.guestName,
    pendingBooking?.guestPhone,
    customerEmail,
    customerName,
    customerPhone,
  ])

  // 3. Populate checkout taxes if missing
  useEffect(() => {
    if (!cartItems || cartItems.length === 0 || !checkoutData || !startCheckout) return
    if ((checkoutData.taxes ?? []).length > 0) return

    const productTypes: Array<'physical' | 'digital' | 'service'> = isBookingCheckout
      ? ['service']
      : ['physical', 'digital']

    asaasClient.commerce
      .getCheckoutTaxes({ productTypes, includesShipping: requiresShipping })
      .then((res) => {
        if (res?.success && res.data?.taxes?.length) {
          startCheckout({ ...checkoutData, taxes: res.data.taxes })
        }
      })
      .catch(() => {})
    // Only re-evaluate when checkoutData changes until taxes are populated
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutData])

  // 4. Register client payment adapters & Stripe geo-block state
  const storeDefaultCountry = useMemo(
    () => appSettings?.defaultCountry || undefined,
    [appSettings?.defaultCountry],
  )

  const stripeGeoStatus = useMemo(
    () =>
      findSanctionedStripeLocation([
        ...(checkoutData?.metadata?.country
          ? [
              {
                country: checkoutData.metadata.country,
                region: checkoutData.metadata.state,
              },
            ]
          : []),
        ...(storeDefaultCountry && requiresShipping ? [{ country: storeDefaultCountry }] : []),
      ]),
    [checkoutData?.metadata?.country, checkoutData?.metadata?.state, storeDefaultCountry, requiresShipping],
  )

  const paymentSettings = paymentSettingsCtx?.settings
  const effectiveStripeGeoBlocked = Boolean(
    paymentSettings?.stripe?.geoBlocked || !stripeGeoStatus.allowed,
  )
  const effectiveStripeGeoCountry =
    paymentSettings?.stripe?.geoCountry || stripeGeoStatus.countryCode || null
  const stripeConfiguredOnStore = Boolean(
    paymentSettings?.stripe?.enabled && paymentSettings?.stripe?.platformPublicKey,
  )

  const gatewayConfig = useMemo<AdapterRegistryConfig>(
    () =>
      buildCheckoutGatewayConfig(paymentSettings, {
        stripeGeoBlocked: effectiveStripeGeoBlocked,
        stripeGeoCountry: effectiveStripeGeoCountry,
        isAdmin: false,
      }),
    [paymentSettings, effectiveStripeGeoBlocked, effectiveStripeGeoCountry],
  )

  useEffect(() => {
    let cancelled = false
    setLoadingAdapters(true)
    registerAdapters(gatewayConfig)
      .then((result) => {
        if (cancelled) return
        setAdapters(result)
        setActiveAdapterId((prev) =>
          prev && result.some((a) => a.id === prev) ? prev : result[0]?.id ?? '',
        )
      })
      .finally(() => {
        if (!cancelled) setLoadingAdapters(false)
      })
    return () => {
      cancelled = true
    }
  }, [gatewayConfig])

  // Optional auto-redirect on empty checkout (off by default for reusable blocks & tests)
  const fallbackReturnPath = useMemo(() => {
    const clean = (fallbackCartSlug || urls.cart || '/cart').trim().replace(/^\/+/, '')
    return `/${clean}`
  }, [fallbackCartSlug, urls.cart])

  const hasItems = Boolean(cartItems && cartItems.length > 0 && checkoutData)

  useEffect(() => {
    if (!autoRedirectOnEmpty || isHydrating || hasItems) return
    router.push(fallbackReturnPath)
  }, [autoRedirectOnEmpty, isHydrating, hasItems, fallbackReturnPath, router])

  // Computed booking breakdown & totals
  const subtotal = checkoutCtx?.subtotal ?? 0
  const appliedCoupon = checkoutCtx?.appliedCoupon ?? null
  const discountAmount = checkoutCtx?.discountAmount ?? 0
  const appliedVoucher = checkoutCtx?.appliedVoucher ?? null
  const voucherDiscountAmount = checkoutCtx?.voucherDiscountAmount ?? 0
  const totalDiscountAmount = checkoutCtx?.totalDiscountAmount ?? 0
  const discountedSubtotal = checkoutCtx?.discountedSubtotal ?? 0
  const taxBreakdown = checkoutCtx?.taxBreakdown ?? []
  const taxAmount = checkoutCtx?.taxAmount ?? 0
  const totalAmount = checkoutCtx?.total ?? 0

  const isDepositBooking = useMemo(
    () =>
      Boolean(
        cartItems?.some((i) => i.isDeposit) ||
          checkoutData?.metadata?.bookingPaymentMode === 'deposit' ||
          pendingBooking?.isDeposit,
      ),
    [cartItems, checkoutData?.metadata?.bookingPaymentMode, pendingBooking?.isDeposit],
  )

  const bookingMeta = checkoutData?.metadata ?? {}
  const bookingFullPriceSmallest = useMemo(() => {
    const metaVal = Number(bookingMeta.bookingFullPriceSmallest)
    if (Number.isFinite(metaVal) && metaVal > 0) return metaVal
    if (typeof pendingBooking?.fullPriceSmallest === 'number') {
      return pendingBooking.fullPriceSmallest
    }
    if (typeof pendingBooking?.fullPrice === 'number') {
      return toSmallestUnit(pendingBooking.fullPrice, currency)
    }
    return subtotal
  }, [bookingMeta.bookingFullPriceSmallest, pendingBooking, currency, subtotal])

  const bookingRemainingBalanceSmallest = useMemo(() => {
    const metaVal = Number(bookingMeta.bookingRemainingBalanceSmallest)
    if (Number.isFinite(metaVal) && metaVal >= 0 && bookingMeta.bookingRemainingBalanceSmallest) {
      return metaVal
    }
    if (typeof pendingBooking?.remainingBalanceSmallest === 'number') {
      return pendingBooking.remainingBalanceSmallest
    }
    if (typeof pendingBooking?.remainingBalance === 'number') {
      return toSmallestUnit(pendingBooking.remainingBalance, currency)
    }
    return 0
  }, [bookingMeta.bookingRemainingBalanceSmallest, pendingBooking, currency])

  const label = useMemo(
    () => checkoutData?.label || (cartItems || []).map((i) => i.title).join(', '),
    [checkoutData?.label, cartItems],
  )

  const metadata = useMemo(
    () =>
      buildCheckoutMetadata({
        cartItems: cartItems || [],
        checkoutData,
        customerEmail,
        customerName,
        customerPhone,
        taxAmount,
        appliedCoupon,
        appliedVoucher,
        isAuthenticated: Boolean(sessionData?.user),
        pendingBooking,
      }),
    [
      cartItems,
      checkoutData,
      customerEmail,
      customerName,
      customerPhone,
      taxAmount,
      appliedCoupon,
      appliedVoucher,
      sessionData?.user,
      pendingBooking,
    ],
  )

  const bookingReturnHref = useMemo(() => {
    if (!isBookingCheckout) return fallbackReturnPath
    const rawSlug = returnBookingSlug || (appSettings as any)?.bookingSlug || 'booking'
    const slug = String(rawSlug).trim().replace(/^\/+/, '')
    const serviceId = bookingMeta.serviceId || pendingBooking?.serviceId
    return serviceId ? `/${slug}?serviceId=${encodeURIComponent(String(serviceId))}` : `/${slug}`
  }, [
    isBookingCheckout,
    fallbackReturnPath,
    returnBookingSlug,
    appSettings,
    bookingMeta.serviceId,
    pendingBooking?.serviceId,
  ])

  const cancelAndReturnToBooking = useCallback(async () => {
    await releasePendingBookingHold().catch(() => false)
    clearCart?.()
    router.push(bookingReturnHref)
  }, [clearCart, router, bookingReturnHref])

  const applyPromoCode = useCallback(
    async (rawCode: string): Promise<{ success: boolean; error?: string }> => {
      const code = rawCode.trim().toUpperCase()
      if (!code || subtotal <= 0) {
        return { success: false }
      }

      setValidatingPromo(true)
      setPromoError(null)
      try {
        const subtotalMajor = fromSmallestUnit(subtotal, currency)

        if (!appliedVoucher) {
          const couponRes = await asaasClient.commerce
            .validateCoupon({ code, subtotal: subtotalMajor })
            .catch(() => null)
          if (couponRes?.valid && applyCoupon) {
            const discountSmallest = Math.min(
              subtotal,
              Math.max(0, toSmallestUnit(Number(couponRes.discountAmount) || 0, currency)),
            )
            applyCoupon({
              code: String(couponRes.code || code),
              type: couponRes.type === 'fixed' ? 'fixed' : 'percentage',
              value: Number(couponRes.value) || 0,
              discountAmount: discountSmallest,
            })
            setValidatingPromo(false)
            return { success: true }
          }
        }

        if (!appliedCoupon) {
          const voucherRes: any = await asaasClient.commerce
            .validateVoucher({
              code,
              subtotal: subtotalMajor,
              currency,
              userId: sessionData?.user?.id ? String(sessionData.user.id) : undefined,
            })
            .catch((err: any) => ({ valid: false as const, error: err?.message }))
          if (voucherRes?.valid && applyVoucher) {
            const rawApplied = Number(
              voucherRes.applicableAmount ?? voucherRes.appliedAmount ?? 0,
            )
            const rawRemaining = Number(
              voucherRes.newBalance ?? voucherRes.remainingBalance ?? 0,
            )
            const appliedSmallest = Math.min(
              subtotal,
              Math.max(0, toSmallestUnit(rawApplied, currency)),
            )
            applyVoucher({
              code: String(voucherRes.code || code),
              voucherId: String(voucherRes.voucherId || voucherRes.id || ''),
              appliedAmount: appliedSmallest,
              initialValue: toSmallestUnit(Number(voucherRes.initialValue) || 0, currency),
              remainingBalance: toSmallestUnit(rawRemaining, currency),
              fullyRedeemed: rawRemaining === 0,
            })
            setValidatingPromo(false)
            return { success: true }
          }
          const msg =
            voucherRes?.error ||
            (locale === 'ar'
              ? 'رمز الخصم أو البطاقة غير صالح.'
              : 'Invalid promo code or gift voucher.')
          setPromoError(msg)
          setValidatingPromo(false)
          return { success: false, error: msg }
        }

        const conflictMsg =
          locale === 'ar'
            ? 'يرجى إزالة الرمز المطبق حالياً قبل إضافة رمز آخر.'
            : 'Remove the currently applied code before adding another.'
        setPromoError(conflictMsg)
        setValidatingPromo(false)
        return { success: false, error: conflictMsg }
      } catch (err: any) {
        const msg =
          err?.message ||
          (locale === 'ar'
            ? 'تعذر التحقق من رمز الخصم.'
            : 'Could not verify promo code. Please try again.')
        setPromoError(msg)
        setValidatingPromo(false)
        return { success: false, error: msg }
      }
    },
    [subtotal, currency, appliedCoupon, appliedVoucher, applyCoupon, applyVoucher, sessionData?.user?.id, locale],
  )

  const handlePaymentError = useCallback(
    (err: Error) => {
      const msg =
        err?.message ||
        t('paymentBlock.paymentFailed') ||
        (locale === 'ar' ? 'تعذر إتمام عملية الدفع.' : 'Payment failed.')
      setError(msg)
      toast.error(msg, {
        duration: 5000,
        position: dir === 'rtl' ? 'top-left' : 'top-right',
      })
      onPaymentError?.(err)
    },
    [t, locale, dir, onPaymentError],
  )

  const handleBeforePay = useCallback(async (): Promise<boolean> => {
    setError(null)
    const composition = analyzeCartComposition(cartItems || [])
    if (composition.hasConflictingIntervals) {
      const msg =
        locale === 'ar'
          ? 'لا يمكن دمج اشتراكات بدورات فوترة مختلفة في طلب واحد.'
          : 'Subscriptions with different billing cycles cannot be combined in a single checkout.'
      handlePaymentError(new Error(msg))
      return false
    }

    const resolvedEmail = (
      customerEmail ||
      metadata?.customerEmail ||
      sessionData?.user?.email ||
      ''
    ).trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedEmail)) {
      const msg =
        locale === 'ar'
          ? 'يرجى إدخال بريد إلكتروني صحيح لاستلام تأكيد الحجز.'
          : 'Please enter a valid email address for your confirmation receipt.'
      handlePaymentError(new Error(msg))
      return false
    }

    if (!isBookingCheckout) {
      try {
        const validation = await validateCartBeforePayment()
        if (validation.hasPriceChanges || validation.hasUnavailableItems) {
          const msg =
            locale === 'ar'
              ? 'تم تحديث أسعار أو توفر بعض المنتجات. يرجى المراجعة قبل المتابعة.'
              : 'Some cart prices or availability changed. Please review before continuing.'
          handlePaymentError(new Error(msg))
          return false
        }
      } catch {
        // Allow payment validation step to proceed if cart validation check is offline
      }
    }

    return true
  }, [
    cartItems,
    customerEmail,
    metadata?.customerEmail,
    sessionData?.user?.email,
    isBookingCheckout,
    locale,
    handlePaymentError,
    validateCartBeforePayment,
  ])

  const confirmationUrl = useMemo(() => {
    const rawSlug =
      propConfirmationSlug || (appSettings as any)?.orderConfirmationSlug || 'order-confirmation'
    const normalized = String(rawSlug).trim().replace(/^\/+/, '')
    return `/${normalized}`
  }, [propConfirmationSlug, appSettings])

  const handlePaymentSuccess = useCallback(
    async (reference?: string) => {
      const activeAdapter = adapters.find((a) => a.id === activeAdapterId)
      let verifiedResult: any = null

      if (reference && activeAdapter?.verifyAndRecord) {
        try {
          const res = await activeAdapter.verifyAndRecord(reference, {
            amount: totalAmount,
            currency,
            label,
            metadata,
            isSubscription: checkoutData?.isSubscription,
            subscriptionInterval: checkoutData?.subscriptionInterval,
          })
          if (res?.success) verifiedResult = res
        } catch {
          // Non-fatal: webhook or confirmation view can reconcile
        }
      }

      const verifiedRef = verifiedResult?.orderRef || verifiedResult?.orderId || reference
      const orderItemsSummary = (cartItems || []).map((i) => ({
        title:
          String(i.title || '')
            .replace(/\s+x\d+$/i, '')
            .trim() || 'Item',
        quantity: Math.max(1, Number(i.quantity || 1)),
        variantTitle: i.variantTitle || null,
        price: i.price,
      }))

      setSuccessData?.({
        reference: verifiedRef,
        paymentReference: verifiedResult?.paymentReference || reference || undefined,
        orderId: verifiedResult?.orderId,
        orderRef: verifiedResult?.orderRef || verifiedRef,
        orders: verifiedResult?.orders,
        isSubscription: verifiedResult?.isSubscription ?? checkoutData?.isSubscription,
        subscriptionInterval:
          verifiedResult?.subscriptionInterval ?? checkoutData?.subscriptionInterval,
        subscriptionKey: verifiedResult?.subscriptionKey,
        subscriptionId: verifiedResult?.subscriptionId,
        portalUrl: verifiedResult?.portalUrl,
        customerEmail:
          verifiedResult?.customerEmail ||
          metadata?.customerEmail ||
          sessionData?.user?.email ||
          undefined,
        amount: totalAmount,
        currency,
        method: activeAdapter?.id || 'free',
        label,
        items: orderItemsSummary,
      })

      onPaymentSuccess?.(verifiedRef)
      router.push(confirmationUrl)
    },
    [
      adapters,
      activeAdapterId,
      totalAmount,
      currency,
      label,
      metadata,
      checkoutData?.isSubscription,
      checkoutData?.subscriptionInterval,
      cartItems,
      setSuccessData,
      sessionData?.user?.email,
      onPaymentSuccess,
      router,
      confirmationUrl,
    ],
  )

  const completeFreeOrder = useCallback(async () => {
    setIsSubmittingFreeOrder(true)
    try {
      const canProceed = await handleBeforePay()
      if (!canProceed) {
        setIsSubmittingFreeOrder(false)
        return
      }

      const res = await asaasClient.commerce.processOfflineCheckout({
        amount: 0,
        currency: currency.toLowerCase(),
        paymentGateway: 'free' as any,
        paymentMethod: 'free' as any,
        metadata: metadata || {},
      })

      if (!res?.success) {
        handlePaymentError(new Error((res as any)?.error || 'Failed to complete order.'))
        setIsSubmittingFreeOrder(false)
        return
      }

      await handlePaymentSuccess((res as any)?.reference || `free_${Date.now()}`)
    } catch (err: any) {
      handlePaymentError(err instanceof Error ? err : new Error('Failed to complete order.'))
      setIsSubmittingFreeOrder(false)
    }
  }, [currency, metadata, handleBeforePay, handlePaymentError, handlePaymentSuccess])

  return {
    // Lifecycle
    isHydrating,
    hasItems,
    error,
    setError,

    // Order & booking summary
    cartItems: cartItems || [],
    checkoutData,
    pendingBooking,
    isBookingCheckout,
    isDepositBooking,
    requiresShipping,
    bookingMeta: {
      serviceId: bookingMeta.serviceId || (pendingBooking?.serviceId ? String(pendingBooking.serviceId) : ''),
      serviceName: bookingMeta.bookingServiceName || pendingBooking?.serviceName || '',
      resourceName: bookingMeta.bookingResourceName || pendingBooking?.resourceName || '',
      startTime: bookingMeta.bookingStartTime || pendingBooking?.startTime || '',
      endTime: bookingMeta.bookingEndTime || pendingBooking?.endTime || '',
      duration: Number(bookingMeta.bookingDuration) || pendingBooking?.duration || 60,
      guestsCount: Number(bookingMeta.bookingGuestsCount) || pendingBooking?.guestsCount || 1,
      paymentMode: bookingMeta.bookingPaymentMode || pendingBooking?.paymentMode || 'full',
      fullPriceSmallest: bookingFullPriceSmallest,
      remainingBalanceSmallest: bookingRemainingBalanceSmallest,
    },

    // Monetary breakdown (smallest units)
    currency,
    subtotal,
    appliedCoupon,
    discountAmount,
    appliedVoucher,
    voucherDiscountAmount,
    totalDiscountAmount,
    discountedSubtotal,
    taxBreakdown,
    taxAmount,
    totalAmount,
    label,
    metadata,

    // Customer contact fields
    customerEmail,
    setCustomerEmail,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,

    // Coupons & gift vouchers
    validatingPromo,
    promoError,
    setPromoError,
    applyPromoCode,
    removeCoupon,
    removeVoucher,

    // Gateway adapters
    adapters,
    activeAdapterId,
    setActiveAdapterId,
    loadingAdapters,
    stripeConfiguredOnStore,
    stripeGeoBlocked: stripeConfiguredOnStore && effectiveStripeGeoBlocked,
    stripeGeoCountry: effectiveStripeGeoCountry,

    // Settlement & navigation actions
    isSubmittingFreeOrder,
    handleBeforePay,
    handlePaymentSuccess,
    handlePaymentError,
    completeFreeOrder,
    cancelAndReturnToBooking,
    bookingReturnHref,
    fallbackReturnPath,
  }
}

export type UseCheckoutFlowReturn = ReturnType<typeof useCheckoutFlow>
