'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle as AlertTriangleIcon,
  AlertCircle as AlertCircleIcon,
  Loader2,
  Tag,
  X,
  Gift,
} from 'lucide-react'
import {
  ShoppingBag as ShoppingBagIcon,
  Pencil,
  ChevronDown,
  ChevronUp,
  Package as PackageIcon,
  Truck,
  ShieldCheck,
  Check as CheckIcon,
  Sparkles,
  Info as InfoIcon,
  Calendar as CalendarIcon,
  Clock as ClockIcon,
  User as UserIcon,
} from 'lucide-react'
import { useCart, analyzeCartComposition } from '@/ecommerce/providers/Cart.provider'
import { useCheckout } from '@/ecommerce/providers/Checkout.provider'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useCurrency } from '@/essentials/providers/Currency.provider'
import { formatAmount, fromSmallestUnit, toSmallestUnit } from '@/core'
import { MediaRenderer } from '@/ui'
import { cn } from '@/core'
import type { DeliveryOption } from '@/ecommerce/services/deliveryCalculator.service'
import { isCartItemShippable } from '@/ecommerce/utils/shippable'
import { resolveRenderableMedia } from '@/ecommerce/utils/productGallery'
import { usePageUrl } from '@/core/hooks/usePageUrls'

/** Discount redemption mode from Marketing Settings */
type DiscountRedemptionMode = 'exclusive' | 'voucher_first' | 'coupon_first'

interface CheckoutItemsReviewProps {
  className?: string
  defaultExpanded?: boolean
  deliveryOption?: DeliveryOption | null
  /** User ID for voucher validation (optional - when user is logged in) */
  userId?: string | null
}

export const CheckoutItemsReview: React.FC<CheckoutItemsReviewProps> = ({
  className,
  defaultExpanded = true,
  deliveryOption,
  userId,
}) => {
  const { t, dir, locale } = useLocale()
  const { currency: globalCurrency } = useCurrency()
  const isRtl = dir === 'rtl'
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)
  const cartUrl = usePageUrl('cart')

  const {
    items: cartProviderItems,
    totalCount: cartTotalCount,
    subtotal: cartSubtotal,
    totalSavings: cartTotalSavings,
    currency: cartCurrency,
    hasPriceAlerts,
    clearAllPriceAlerts,
  } = useCart()

  const {
    cartItems: checkoutItems,
    total: checkoutTotal,
    checkoutData,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    appliedVoucher,
    applyVoucher,
    removeVoucher,
    voucherDiscountAmount,
    totalDiscountAmount,
  } = useCheckout()

  const [discountInput, setDiscountInput] = useState('')
  const [discountError, setDiscountError] = useState<string | null>(null)
  const [isValidatingDiscount, setIsValidatingDiscount] = useState(false)
  const [redemptionMode, setRedemptionMode] = useState<DiscountRedemptionMode>('exclusive')
  const lastValidatedSubtotalRef = useRef<number | null>(null)
  const lastValidatedCurrencyRef = useRef<string | null>(null)

  // Fetch redemption mode on mount
  useEffect(() => {
    const fetchRedemptionMode = async () => {
      try {
        const res = await fetch('/api/globals/marketing-settings')
        const data = await res.json()
        if (data?.discountRedemptionMode) {
          setRedemptionMode(data.discountRedemptionMode)
        }
      } catch {
        // Default to exclusive on error
        setRedemptionMode('exclusive')
      }
    }
    fetchRedemptionMode()
  }, [])

  // Use reactive currency from useCurrency() hook - updates when user switches currency via header
  const currency = globalCurrency || checkoutData?.currency || cartCurrency || 'USD'
  const isDirectBookingCheckout = Boolean(
    checkoutItems?.some((i) => i.collection === 'services' || i.reservationId),
  )
  const bookingMeta = checkoutData?.metadata || {}
  const bookingServiceName = bookingMeta.bookingServiceName || ''
  const bookingResourceName = bookingMeta.bookingResourceName || ''
  const bookingStartTime = bookingMeta.bookingStartTime || ''
  const bookingEndTime = bookingMeta.bookingEndTime || ''
  const bookingDuration = Number(bookingMeta.bookingDuration) || 0
  const bookingFullPriceSmallest = Number(bookingMeta.bookingFullPriceSmallest) || 0
  const bookingRemainingBalanceSmallest = Number(bookingMeta.bookingRemainingBalanceSmallest) || 0
  const isDepositBooking = Boolean(
    checkoutItems?.some((i) => i.isDeposit) || bookingMeta.bookingPaymentMode === 'deposit',
  )
  const formatBookingSlot = (startIso?: string, endIso?: string): string => {
    if (!startIso) return ''
    try {
      const start = new Date(startIso)
      const dateStr = start.toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      })
      const startTimeStr = start.toLocaleTimeString(locale === 'ar' ? 'ar-SA' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      })
      if (endIso) {
        const end = new Date(endIso)
        const endTimeStr = end.toLocaleTimeString(locale === 'ar' ? 'ar-SA' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'UTC',
        })
        return `${dateStr} (${startTimeStr} - ${endTimeStr})`
      }
      return `${dateStr} (${startTimeStr})`
    } catch {
      return startIso
    }
  }
  const hasRichCartItems =
    !isDirectBookingCheckout && cartProviderItems && cartProviderItems.length > 0
  const hasCheckoutItems = checkoutItems && checkoutItems.length > 0

  const itemsSubtotal = hasRichCartItems
    ? cartSubtotal
    : checkoutItems?.reduce((acc, item) => acc + item.price, 0) || checkoutTotal

  const validateAndApplyCode = useCallback(
    async (rawCode: string, subtotalSmallest: number, curr: string) => {
      const trimmed = rawCode.trim().toUpperCase()
      if (!trimmed) return

      setIsValidatingDiscount(true)
      setDiscountError(null)

      // In exclusive mode, only one type allowed at a time
      // In voucher_first/coupon_first modes, both can be applied

      // Helper to validate as coupon
      const tryValidateCoupon = async (): Promise<{
        success: boolean
        data?: any
        error?: string
      }> => {
        try {
          const res = await fetch('/api/coupons/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              code: trimmed,
              subtotal: fromSmallestUnit(subtotalSmallest, curr),
            }),
          })
          const data = await res.json().catch(() => null)
          if (data?.valid === true) {
            return { success: true, data }
          }
          return { success: false, error: data?.error }
        } catch {
          return { success: false, error: 'Network error' }
        }
      }

      // Helper to validate as voucher
      const tryValidateVoucher = async (): Promise<{
        success: boolean
        data?: any
        error?: string
      }> => {
        try {
          const res = await fetch('/api/vouchers/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              code: trimmed,
              subtotal: fromSmallestUnit(subtotalSmallest, curr),
              userId: userId || undefined,
              currency: curr, // Pass currency for multi-currency support
            }),
          })
          const data = await res.json().catch(() => null)
          if (data?.valid === true) {
            return { success: true, data }
          }
          return { success: false, error: data?.error }
        } catch {
          return { success: false, error: 'Network error' }
        }
      }

      try {
        // Check what can be applied based on redemption mode
        const canApplyCoupon =
          redemptionMode === 'exclusive'
            ? !appliedVoucher
            : redemptionMode === 'coupon_first'
              ? true
              : !appliedCoupon // voucher_first: can apply coupon after voucher

        const canApplyVoucher =
          redemptionMode === 'exclusive'
            ? !appliedCoupon
            : redemptionMode === 'voucher_first'
              ? true
              : !appliedVoucher // coupon_first: can apply voucher after coupon

        // Track validation errors for better user feedback
        let lastVoucherError: string | undefined

        // Try coupon first (most common), then voucher
        if (canApplyCoupon) {
          const couponResult = await tryValidateCoupon()
          if (couponResult.success && couponResult.data) {
            const data = couponResult.data
            const discountSmallest = Math.min(
              subtotalSmallest,
              Math.max(0, toSmallestUnit(Number(data.discountAmount) || 0, curr)),
            )
            applyCoupon({
              code: String(data.code || trimmed),
              type: data.type === 'fixed' ? 'fixed' : 'percentage',
              value: Number(data.value) || 0,
              discountAmount: discountSmallest,
            })
            lastValidatedSubtotalRef.current = subtotalSmallest
            lastValidatedCurrencyRef.current = curr
            setDiscountInput('')
            setDiscountError(null)
            setIsValidatingDiscount(false)
            return
          }
        }

        // Try voucher if coupon didn't work
        if (canApplyVoucher) {
          const voucherResult = await tryValidateVoucher()
          if (voucherResult.success && voucherResult.data) {
            const data = voucherResult.data
            const appliedSmallest = Math.min(
              subtotalSmallest,
              Math.max(0, toSmallestUnit(Number(data.applicableAmount) || 0, curr)),
            )
            applyVoucher({
              code: String(data.code || trimmed),
              voucherId: data.voucherId,
              appliedAmount: appliedSmallest,
              initialValue: toSmallestUnit(Number(data.initialValue) || 0, curr),
              remainingBalance: toSmallestUnit(Number(data.newBalance) || 0, curr),
              fullyRedeemed: data.newBalance === 0,
            })
            lastValidatedSubtotalRef.current = subtotalSmallest
            lastValidatedCurrencyRef.current = curr
            setDiscountInput('')
            setDiscountError(null)
            setIsValidatingDiscount(false)
            return
          }
          // Track voucher error for more specific feedback
          lastVoucherError = voucherResult.error
        }

        // Neither coupon nor voucher worked - show the most relevant error
        if (redemptionMode === 'exclusive') {
          if (appliedCoupon) {
            setDiscountError(
              t('checkout.voucherOnlyWhenNoCoupon') ||
                'A coupon is already applied. Remove it first to use a gift card.',
            )
          } else if (appliedVoucher) {
            setDiscountError(
              t('checkout.couponOnlyWhenNoVoucher') ||
                'A gift card is already applied. Remove it first to use a coupon.',
            )
          } else {
            // Show voucher error if it's more specific (e.g., expired, not active yet, assigned to different user)
            const displayError =
              lastVoucherError &&
              lastVoucherError !== 'Invalid voucher code.' &&
              lastVoucherError !== 'Invalid voucher code format.'
                ? lastVoucherError
                : t('checkout.invalidDiscountCode') ||
                  'Invalid discount code. Please check and try again.'
            setDiscountError(displayError)
          }
        } else {
          setDiscountError(
            t('checkout.invalidDiscountCode') ||
              'Invalid discount code. Please check and try again.',
          )
        }
      } catch {
        setDiscountError(
          t('checkout.discountValidationFailed') ||
            'Could not validate discount code. Please try again.',
        )
      } finally {
        setIsValidatingDiscount(false)
      }
    },
    [applyCoupon, applyVoucher, appliedCoupon, appliedVoucher, redemptionMode, userId, t],
  )

  // Re-validate when subtotal or currency changes (if a discount is applied)
  useEffect(() => {
    if (!appliedCoupon?.code && !appliedVoucher?.code) return

    // Check if subtotal or currency has changed
    const subtotalChanged = lastValidatedSubtotalRef.current !== itemsSubtotal
    const currencyChanged = lastValidatedCurrencyRef.current !== currency

    if (!subtotalChanged && !currencyChanged) return

    // When currency changes, we need to re-validate the discount code for the new currency
    // This is important for multi-currency vouchers/coupons
    if (appliedCoupon?.code) {
      void validateAndApplyCode(appliedCoupon.code, itemsSubtotal, currency)
    } else if (appliedVoucher?.code) {
      void validateAndApplyCode(appliedVoucher.code, itemsSubtotal, currency)
    }
  }, [appliedCoupon?.code, appliedVoucher?.code, itemsSubtotal, currency, validateAndApplyCode])

  const handleApplyDiscount = () => {
    void validateAndApplyCode(discountInput, itemsSubtotal, currency)
  }

  const handleRemoveCoupon = () => {
    removeCoupon()
    lastValidatedSubtotalRef.current = null
    lastValidatedCurrencyRef.current = null
    setDiscountError(null)
  }

  const handleRemoveVoucher = () => {
    removeVoucher()
    lastValidatedSubtotalRef.current = null
    lastValidatedCurrencyRef.current = null
    setDiscountError(null)
  }

  if (!hasRichCartItems && !hasCheckoutItems) {
    return null
  }

  const itemsToEvaluate = hasRichCartItems ? cartProviderItems : checkoutItems || []
  const hasShippableItems = itemsToEvaluate.some((item) => isCartItemShippable(item))
  const hasNonShippableItems = itemsToEvaluate.some((item) => !isCartItemShippable(item))
  const isMixedOrder = hasShippableItems && hasNonShippableItems
  const cartComposition = analyzeCartComposition<{
    isSubscription?: boolean
    subscriptionInterval?: string
  }>(itemsToEvaluate)

  const itemCount = hasRichCartItems ? cartTotalCount : checkoutItems?.length || 0

  const totalSavings = hasRichCartItems ? cartTotalSavings : 0
  const couponDiscountAmount = appliedCoupon
    ? Math.min(itemsSubtotal, Math.max(0, Math.round(appliedCoupon.discountAmount)))
    : 0
  const voucherDiscountDisplay = appliedVoucher
    ? Math.min(
        itemsSubtotal - couponDiscountAmount,
        Math.max(0, Math.round(appliedVoucher.appliedAmount)),
      )
    : 0
  const totalDiscountDisplay = couponDiscountAmount + voucherDiscountDisplay
  const discountedSubtotal = Math.max(0, itemsSubtotal - totalDiscountDisplay)
  const deliveryFee = deliveryOption ? deliveryOption.cost : 0
  const computedTaxes = (checkoutData?.taxes ?? []).map((tax: any) => {
    // Taxes that apply to shipping are charged on (items + delivery); others on items only.
    const taxableBase = tax.appliesToShipping
      ? discountedSubtotal + deliveryFee
      : discountedSubtotal
    return {
      ...tax,
      amount: Math.round((taxableBase * tax.percent) / 100),
    }
  })
  const computedTaxTotal = computedTaxes.reduce((sum: number, tx: any) => sum + tx.amount, 0)
  const finalTotal = discountedSubtotal + computedTaxTotal + deliveryFee

  // Determine if user can add more discounts based on redemption mode
  const canAddMoreDiscounts = redemptionMode !== 'exclusive' && (!appliedCoupon || !appliedVoucher)

  return (
    <div
      id="checkout-order-review"
      dir={dir}
      className={cn(
        'mb-8 overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all',
        className,
      )}
    >
      {/* ── Header Bar ────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 border-b border-border bg-muted/40 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {isDirectBookingCheckout ? (
              <CalendarIcon className="h-5 w-5" />
            ) : (
              <ShoppingBagIcon className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-foreground text-base truncate">
                {isDirectBookingCheckout
                  ? t('checkout.bookingReview') !== 'checkout.bookingReview'
                    ? t('checkout.bookingReview')
                    : 'Booking Summary'
                  : t('checkout.orderReview') || 'Order Review'}
              </h2>
              <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {itemCount === 1
                  ? t('checkout.singleItem') || '1 item'
                  : t('checkout.itemsCount')?.replace('{count}', String(itemCount)) ||
                    `${itemCount} items`}
              </span>
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {isDirectBookingCheckout
                ? t('checkout.bookingReviewDesc') !== 'checkout.bookingReviewDesc'
                  ? t('checkout.bookingReviewDesc')
                  : 'Review your appointment schedule and payment breakdown before paying.'
                : t('checkout.orderReviewDesc') ||
                  'Please review your items and order summary before completing payment.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasRichCartItems && (
            <Link
              href={cartUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted hover:text-primary"
            >
              <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{t('checkout.editCart') || 'Edit Cart'}</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label={isExpanded ? 'Collapse order review' : 'Expand order review'}
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* ── Expandable Items & Summary Body ─────────────────────────── */}
      {isExpanded && (
        <div className="divide-y divide-border/60">
          {/* Price Change Notice Banner */}
          {hasPriceAlerts && (
            <div className="flex items-start gap-3 bg-amber-500/15 p-4 text-amber-950 dark:text-amber-200 animate-in fade-in">
              <AlertTriangleIcon className="size-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div className="flex-1 text-sm">
                <p className="font-bold">
                  {t('checkout.priceChangeNoticeTitle', 'Price Adjustment Notice')}
                </p>
                <p className="text-xs text-amber-900/90 dark:text-amber-300/90 mt-0.5">
                  {t(
                    'checkout.priceChangeNoticeDesc',
                    'Prices for one or more items have changed. We halted the payment process so you can review the updated prices and total.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={clearAllPriceAlerts}
                className="text-xs font-semibold text-amber-700 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100 underline underline-offset-2 shrink-0"
              >
                {t('cart.dismissAll', t('general.dismiss', 'Dismiss'))}
              </button>
            </div>
          )}

          {/* Mixed Order Notice Banner */}
          {(isMixedOrder || cartComposition.isMixedCart) && (
            <div className="flex items-start gap-2.5 bg-sky-500/10 border-b border-sky-500/20 px-5 py-3 text-xs text-sky-950 dark:text-sky-200">
              <InfoIcon className="size-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
              <div className="flex-1">
                <p className="font-semibold">
                  {cartComposition.isMixedCart
                    ? dir === 'rtl'
                      ? 'طلب مشترك (منتجات عادية + اشتراكات)'
                      : 'Mixed Checkout (Regular Products + Subscriptions)'
                    : t(
                        'checkout.mixedOrderNoticeTitle',
                        'Mixed Order (Physical & Digital/Service)',
                      )}
                </p>
                <p className="mt-0.5 text-sky-900/80 dark:text-sky-300/80">
                  {cartComposition.isMixedCart
                    ? dir === 'rtl'
                      ? 'ستدفع دفعة واحدة الآن، وسيتم إصدار أوردرين وإيميلين منفصلين (طلب للمنتجات العادية وطلب للاشتراكات). المنتجات العادية والشحن لا يتكرران عند التجديد.'
                      : 'You will complete a single payment today and receive two separate orders & confirmation emails: one for your regular products and one for your recurring subscription(s). Regular items and shipping are charged once and will not renew.'
                    : t(
                        'checkout.mixedOrderNoticeDesc',
                        'This order contains both physical items and digital/service items. Delivery fees apply only to items that require physical shipment.',
                      )}
                </p>
              </div>
            </div>
          )}

          {/* Items List */}
          <div className="max-h-80 overflow-y-auto p-5 space-y-4">
            {hasRichCartItems
              ? cartProviderItems.map((item) => {
                  const lineTotal = item.price * item.quantity
                  const unitFormatted = formatAmount(item.price, item.currency || currency)
                  const compareFormatted =
                    item.compareAtPrice && item.compareAtPrice > item.price
                      ? formatAmount(item.compareAtPrice, item.currency || currency)
                      : null
                  const totalFormatted = formatAmount(lineTotal, item.currency || currency)

                  const isItemShippable = isCartItemShippable(item)

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-background/50 p-3.5 transition-colors hover:bg-background"
                    >
                      {/* Product Thumbnail & Titles */}
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                          {(() => {
                            const thumbnailSrc = resolveRenderableMedia(item.thumbnail)
                            return thumbnailSrc ? (
                              <MediaRenderer
                                src={thumbnailSrc}
                                collection={
                                  item.collection === 'services' ? 'service-media' : 'product-media'
                                }
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                <PackageIcon className="h-6 w-6 opacity-40" />
                              </div>
                            )
                          })()}
                        </div>

                        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {item.slug ? (
                              <Link
                                href={`/products/${item.slug}`}
                                className="text-sm font-semibold text-foreground hover:text-primary transition-colors line-clamp-1"
                              >
                                {item.title}
                              </Link>
                            ) : (
                              <span className="text-sm font-semibold text-foreground line-clamp-1">
                                {item.title}
                              </span>
                            )}

                            {/* Fulfillment & Subscription Badges */}
                            {isItemShippable ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300 border border-sky-500/20">
                                <Truck className="size-3" />
                                <span>{t('checkout.shippableBadge', 'Physical Delivery')}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 px-2 py-0.5 text-[10px] font-medium text-purple-700 dark:text-purple-300 border border-purple-500/20">
                                <Sparkles className="size-3" />
                                <span>
                                  {item.collection === 'services'
                                    ? t('checkout.serviceBadge', 'Service Appointment')
                                    : t('checkout.digitalBadge', 'Digital / No Shipping')}
                                </span>
                              </span>
                            )}
                            {item.isSubscription && (
                              <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary border border-primary/20">
                                {dir === 'rtl'
                                  ? item.subscriptionInterval === 'year'
                                    ? 'اشتراك سنوي'
                                    : 'اشتراك شهري'
                                  : `Recurring / ${item.subscriptionInterval || 'month'}`}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {item.variantTitle && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                                {item.variantTitle}
                              </span>
                            )}
                            <span className="font-medium text-foreground">{unitFormatted}</span>
                            {compareFormatted && (
                              <span className="line-through text-muted-foreground">
                                {compareFormatted}
                              </span>
                            )}
                            <span className="rounded-md bg-primary/10 px-1.5 py-0.2 text-[11px] font-bold text-primary">
                              × {item.quantity}
                            </span>
                          </div>

                          {item.priceAlert && (
                            <div className="mt-1.5 flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in">
                              <AlertCircleIcon className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                              <span>
                                <strong className="font-semibold">
                                  {t('cart.priceChanged', 'Price updated:')}
                                </strong>{' '}
                                {t('cart.was', 'was')}{' '}
                                <span className="line-through opacity-75">
                                  {formatAmount(
                                    item.priceAlert.oldPrice,
                                    item.currency || currency,
                                  )}
                                </span>
                                {' ➔ '}
                                <strong className="font-bold text-foreground">
                                  {formatAmount(
                                    item.priceAlert.newPrice,
                                    item.currency || currency,
                                  )}
                                </strong>
                                {item.priceAlert.difference !== 0 && (
                                  <span
                                    className={cn(
                                      'ms-1.5 inline-flex items-center rounded px-1.5 py-0.2 text-[10px] font-bold',
                                      item.priceAlert.difference > 0
                                        ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                        : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300',
                                    )}
                                  >
                                    {item.priceAlert.difference > 0
                                      ? `+${formatAmount(item.priceAlert.difference, item.currency || currency)}`
                                      : `-${formatAmount(Math.abs(item.priceAlert.difference), item.currency || currency)}`}
                                  </span>
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Line Item Total */}
                      <div className="shrink-0 text-end">
                        <span className="text-sm font-bold text-foreground">{totalFormatted}</span>
                      </div>
                    </div>
                  )
                })
              : checkoutItems?.map((item) => {
                  const isItemShippable = isCartItemShippable(item)
                  const isService = item.collection === 'services' || Boolean(item.reservationId)
                  const displayTitle =
                    isService && bookingServiceName ? bookingServiceName : item.title
                  const formattedBookingTime = isService
                    ? formatBookingSlot(bookingStartTime, bookingEndTime)
                    : ''

                  return (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-4 rounded-xl border border-border/50 bg-background/50 p-3.5"
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        {(() => {
                          const checkoutThumbSrc = resolveRenderableMedia((item as any).thumbnail)
                          if (checkoutThumbSrc) {
                            return (
                              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                                <MediaRenderer
                                  src={checkoutThumbSrc}
                                  collection={
                                    isService || item.collection === 'services'
                                      ? 'service-media'
                                      : 'product-media'
                                  }
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            )
                          }
                          return (
                            <div
                              className={cn(
                                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                                isService
                                  ? 'bg-primary/10 text-primary'
                                  : 'bg-primary/10 text-primary',
                              )}
                            >
                              {isService ? (
                                <CalendarIcon className="h-5 w-5" />
                              ) : (
                                <PackageIcon className="h-5 w-5" />
                              )}
                            </div>
                          )
                        })()}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-foreground truncate">
                              {displayTitle}
                            </span>
                            {isService && (
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold border',
                                  item.isDeposit || isDepositBooking
                                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                                    : 'bg-primary/10 text-primary border-primary/20',
                                )}
                              >
                                {item.isDeposit || isDepositBooking
                                  ? t('checkout.depositPaymentBadge') !==
                                    'checkout.depositPaymentBadge'
                                    ? t('checkout.depositPaymentBadge')
                                    : isRtl
                                      ? 'عربون مستحق الآن'
                                      : 'Deposit Due Now'
                                  : t('checkout.fullPrepaymentBadge') !==
                                      'checkout.fullPrepaymentBadge'
                                    ? t('checkout.fullPrepaymentBadge')
                                    : isRtl
                                      ? 'الدفع الكامل مقدماً'
                                      : 'Full Prepayment'}
                              </span>
                            )}
                            {/* Fulfillment Badge */}
                            {isItemShippable ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300 border border-sky-500/20">
                                <Truck className="size-3" />
                                <span>{t('checkout.shippableBadge', 'Physical Delivery')}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 px-2 py-0.5 text-[10px] font-medium text-purple-700 dark:text-purple-300 border border-purple-500/20">
                                <Sparkles className="size-3" />
                                <span>
                                  {isService
                                    ? t('checkout.serviceBadge', 'Service Appointment')
                                    : t('checkout.digitalBadge', 'Digital / No Shipping')}
                                </span>
                              </span>
                            )}
                          </div>

                          {isService &&
                            (formattedBookingTime ||
                              bookingResourceName ||
                              bookingDuration > 0) && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                {formattedBookingTime && (
                                  <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
                                    <ClockIcon className="size-3 text-primary shrink-0" />
                                    <span>{formattedBookingTime}</span>
                                  </span>
                                )}
                                {bookingResourceName && (
                                  <span className="inline-flex items-center gap-1">
                                    <UserIcon className="size-3 text-muted-foreground shrink-0" />
                                    <span>{bookingResourceName}</span>
                                  </span>
                                )}
                                {bookingDuration > 0 && (
                                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold">
                                    {bookingDuration} {isRtl ? 'دقيقة' : 'min'}
                                  </span>
                                )}
                              </div>
                            )}

                          {item.quantity && item.quantity > 1 && (
                            <span className="text-xs text-muted-foreground mt-0.5 block">
                              Qty: {item.quantity}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-end">
                        {isService && (item.isDeposit || isDepositBooking) && (
                          <span className="block text-[10px] font-semibold uppercase tracking-wide text-primary">
                            {isRtl ? 'المستحق الآن' : 'Due Now'}
                          </span>
                        )}
                        <span className="text-sm font-bold text-foreground">
                          {formatAmount(item.price, currency)}
                        </span>
                        {isService &&
                          bookingFullPriceSmallest > item.price &&
                          bookingFullPriceSmallest > 0 && (
                            <span className="block text-[11px] text-muted-foreground">
                              {isRtl ? 'الإجمالي:' : 'of'}{' '}
                              {formatAmount(bookingFullPriceSmallest, currency)}
                            </span>
                          )}
                      </div>
                    </div>
                  )
                })}
          </div>

          {/* Pricing Calculation Summary */}
          <div className="bg-muted/20 p-5 space-y-3">
            {/* Unified Discount Code Section (supports both coupon and voucher) */}
            <div className="pb-3 border-b border-border/50">
              {/* Applied Coupon Display */}
              {appliedCoupon && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-2.5 py-0.5 font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      <Tag className="h-3 w-3 shrink-0" />
                      <span className="truncate">{appliedCoupon.code}</span>
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-300 font-medium truncate">
                      {appliedCoupon.type === 'percentage'
                        ? `${appliedCoupon.value}%`
                        : formatAmount(couponDiscountAmount, currency)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    disabled={isValidatingDiscount}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-500/15 dark:text-emerald-200 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <X className="h-3 w-3" />
                    <span>{t('checkout.removeCoupon') || 'Remove'}</span>
                  </button>
                </div>
              )}

              {/* Applied Voucher Display */}
              {appliedVoucher && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-purple-500/30 bg-purple-500/10 px-3 py-2 text-xs mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-purple-600/15 px-2.5 py-0.5 font-mono font-bold text-purple-700 dark:text-purple-300">
                      <Gift className="h-3 w-3 shrink-0" />
                      <span className="truncate">{appliedVoucher.code}</span>
                    </span>
                    <span className="text-purple-700 dark:text-purple-300 font-medium truncate">
                      {formatAmount(voucherDiscountDisplay, currency)}
                    </span>
                    {!appliedVoucher.fullyRedeemed && (
                      <span className="text-[10px] text-purple-600 dark:text-purple-400">
                        ({t('checkout.voucherBalanceRemaining') || 'Balance remaining'}:{' '}
                        {formatAmount(appliedVoucher.remainingBalance, currency)})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveVoucher}
                    disabled={isValidatingDiscount}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-purple-800 hover:bg-purple-500/15 dark:text-purple-200 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <X className="h-3 w-3" />
                    <span>{t('checkout.removeVoucher') || 'Remove'}</span>
                  </button>
                </div>
              )}

              {/* Discount Code Input - Show when no discount applied or when both can be applied */}
              {(!appliedCoupon && !appliedVoucher) || canAddMoreDiscounts ? (
                <div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={discountInput}
                      onChange={(e) => {
                        setDiscountInput(e.target.value)
                        if (discountError) setDiscountError(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleApplyDiscount()
                        }
                      }}
                      placeholder={
                        redemptionMode === 'exclusive'
                          ? t('checkout.discountCodePlaceholder') || 'Discount code or gift card'
                          : appliedCoupon
                            ? t('checkout.giftCardPlaceholder') || 'Gift card code'
                            : appliedVoucher
                              ? t('checkout.couponPlaceholder') || 'Coupon code'
                              : t('checkout.discountCodePlaceholder') ||
                                'Discount code or gift card'
                      }
                      disabled={isValidatingDiscount}
                      aria-label={t('checkout.discountCodePlaceholder') || 'Discount code'}
                      className="flex-1 h-9 min-w-0 rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={handleApplyDiscount}
                      disabled={isValidatingDiscount || !discountInput.trim()}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      {isValidatingDiscount ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <span>{t('checkout.applyDiscount') || 'Apply'}</span>
                      )}
                    </button>
                  </div>
                  {discountError && (
                    <p
                      role="alert"
                      className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive"
                    >
                      <AlertCircleIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{discountError}</span>
                    </p>
                  )}
                  {/* Hint for non-exclusive modes */}
                  {redemptionMode !== 'exclusive' && (appliedCoupon || appliedVoucher) && (
                    <p className="mt-1.5 text-[11px] text-muted-foreground flex items-center gap-1">
                      <InfoIcon className="h-3 w-3 shrink-0" />
                      <span>
                        {appliedCoupon
                          ? t('checkout.canAddGiftCard') || 'You can also add a gift card code.'
                          : t('checkout.canAddCoupon') || 'You can also add a coupon code.'}
                      </span>
                    </p>
                  )}
                </div>
              ) : null}
            </div>

            {/* Booking Full Service Price (when deposit or booking metadata present) */}
            {isDirectBookingCheckout && bookingFullPriceSmallest > 0 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {t('checkout.serviceTotalPrice') !== 'checkout.serviceTotalPrice'
                    ? t('checkout.serviceTotalPrice')
                    : isRtl
                      ? 'إجمالي سعر الخدمة'
                      : 'Service Total Price'}
                </span>
                <span className="font-medium text-foreground">
                  {formatAmount(bookingFullPriceSmallest, currency)}
                </span>
              </div>
            )}

            {/* Subtotal */}
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {isDirectBookingCheckout && isDepositBooking
                  ? t('checkout.depositDueNow') !== 'checkout.depositDueNow'
                    ? t('checkout.depositDueNow')
                    : isRtl
                      ? 'العربون المستحق الآن'
                      : 'Deposit Due Now'
                  : t('checkout.subtotal') || 'Subtotal'}
              </span>
              <span className="font-medium text-foreground">
                {formatAmount(itemsSubtotal, currency)}
              </span>
            </div>

            {isDirectBookingCheckout && bookingRemainingBalanceSmallest > 0 && (
              <div className="flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-300">
                <span>
                  {t('checkout.dueOnArrival') !== 'checkout.dueOnArrival'
                    ? t('checkout.dueOnArrival')
                    : isRtl
                      ? 'المتبقي عند الحضور'
                      : 'Due on Arrival'}
                </span>
                <span>{formatAmount(bookingRemainingBalanceSmallest, currency)}</span>
              </div>
            )}

            {/* Coupon Discount (applied before tax and shipping) */}
            {appliedCoupon && couponDiscountAmount > 0 && (
              <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400">
                <span className="flex items-center gap-1.5 font-medium">
                  <Tag className="h-3 w-3" />
                  <span>
                    {t('checkout.couponLabel') || 'Coupon'} ({appliedCoupon.code})
                  </span>
                </span>
                <span className="font-bold">-{formatAmount(couponDiscountAmount, currency)}</span>
              </div>
            )}

            {/* Voucher/Gift Card Discount */}
            {appliedVoucher && voucherDiscountDisplay > 0 && (
              <div className="flex items-center justify-between text-xs text-purple-600 dark:text-purple-400">
                <span className="flex items-center gap-1.5 font-medium">
                  <Gift className="h-3 w-3" />
                  <span>
                    {t('checkout.giftCardLabel') || 'Gift Card'} ({appliedVoucher.code})
                  </span>
                </span>
                <span className="font-bold">-{formatAmount(voucherDiscountDisplay, currency)}</span>
              </div>
            )}

            {/* Total Savings if any */}
            {totalSavings > 0 && (
              <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400">
                <span className="flex items-center gap-1">
                  <CheckIcon className="h-3 w-3" />
                  {t('checkout.totalSavings') || 'Total Savings'}
                </span>
                <span className="font-bold">-{formatAmount(totalSavings, currency)}</span>
              </div>
            )}

            {/* Delivery / Shipping (Only shown if cart contains shippable items) */}
            {hasShippableItems && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Truck className="h-3.5 w-3.5 text-primary" />
                  {deliveryOption?.methodTitle || t('checkout.shippingBadge') || 'Delivery'}
                  {deliveryOption?.estimatedDays && (
                    <span className="text-[10px] opacity-75">({deliveryOption.estimatedDays})</span>
                  )}
                </span>
                {deliveryOption?.isFree ? (
                  <span className="inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {t('checkout.freeShippingBadge') || 'Free Delivery'}
                  </span>
                ) : deliveryOption ? (
                  <span className="font-medium text-foreground">
                    {formatAmount(deliveryOption.cost, currency)}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    {t('checkout.calculatedNext') || 'Calculated below'}
                  </span>
                )}
              </div>
            )}

            {/* Taxes if any in checkoutData (computed on discounted subtotal) */}
            {computedTaxes.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-border/40">
                {computedTaxes.map((tax: any) => (
                  <div
                    key={tax.id}
                    className="flex items-center justify-between text-xs text-muted-foreground"
                  >
                    <span>
                      {tax.label} ({tax.percent}%)
                    </span>
                    <span className="font-medium text-foreground">
                      {formatAmount(tax.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Grand Total */}
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <div>
                <span className="text-sm font-bold text-foreground">
                  {isDirectBookingCheckout && isDepositBooking
                    ? t('checkout.depositDueNow') !== 'checkout.depositDueNow'
                      ? t('checkout.depositDueNow')
                      : isRtl
                        ? 'العربون المستحق الآن'
                        : 'Deposit Due Now'
                    : t('checkout.grandTotal') || 'Grand Total'}
                </span>
                <p className="text-[11px] text-muted-foreground">
                  {isDirectBookingCheckout && !hasShippableItems
                    ? t('checkout.bookingSummaryTaxNote') !== 'checkout.bookingSummaryTaxNote'
                      ? t('checkout.bookingSummaryTaxNote')
                      : isRtl
                        ? 'يُدفع أي مبلغ متبقٍ (إن وجد) عند الحضور للموعد.'
                        : 'Remaining balance (if any) is payable in person on arrival.'
                    : t('cart.taxNote') || 'Taxes and shipping calculated at checkout.'}
                </p>
              </div>
              <span className="text-xl font-extrabold text-primary">
                {formatAmount(finalTotal, currency)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CheckoutItemsReview
