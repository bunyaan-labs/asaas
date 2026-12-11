'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useCurrency } from '@/essentials/providers/Currency.provider'
import { useCheckout } from '@/ecommerce/providers/Checkout.provider'
import { useCart, analyzeCartComposition } from '@/ecommerce/providers/Cart.provider'
import {
  compactCheckoutItemsForStripe,
  packJsonToStripeMetadata,
} from '@/payments/adapters/stripe/stripeMetadata'
import { useSession } from '@/auth/client'
import { processOfflineCheckout } from '@/payments/adapters/offlineCheckout.action'
import { getCheckoutTaxesAction } from '@/tax/actions/getCheckoutTaxes.action'
import {
  PaymentMethodTabs,
  registerAdapters,
  type AdapterRegistryConfig,
  type PaymentAdapter,
} from '@/payments/client'
import {
  CheckoutAddressStep,
  type ConfirmedAddressData,
} from '@/ecommerce/components/checkout/CheckoutAddressStep'
import { CheckoutDeliveryStep } from '@/ecommerce/components/checkout/CheckoutDeliveryStep'
import { CheckoutItemsReview } from '@/ecommerce/components/checkout/CheckoutItemsReview'
import { saveCheckoutAddressesAction } from '@/ecommerce/actions/userAddresses.action'
import type { DeliveryOption } from '@/ecommerce/services/deliveryCalculator.service'
import { formatAmount, getCountryByCode } from '@/core'
import { isCartItemShippable } from '@/ecommerce/utils/shippable'
import { findSanctionedStripeLocation } from '@/payments/utils/stripeGeoRules'
import { usePageUrl } from '@/core/hooks/usePageUrls'
import { releasePendingBookingHold } from '@/reservations/utils/slotHold'

interface CheckoutViewProps {
  gatewayConfig: AdapterRegistryConfig
  title?: React.ReactNode
}

export default function PageClient({ gatewayConfig, title }: CheckoutViewProps) {
  const { t, dir } = useLocale()
  const { settings } = useAppSettings()
  const { currency: globalCurrency } = useCurrency()
  const router = useRouter()
  const { data: session } = useSession()
  const cartUrl = usePageUrl('cart')
  const {
    cartItems,
    taxAmount,
    appliedCoupon,
    appliedVoucher,
    total: contextTotal,
    setSuccessData,
    checkoutData,
    replaceCartItems,
    startCheckout,
  } = useCheckout()
  const { validateCartBeforePayment } = useCart()

  // Use reactive currency from useCurrency() hook - updates when user switches currency via header
  const currency = globalCurrency || checkoutData?.currency || 'USD'

  const storeDefaultCountry = useMemo(() => {
    const raw = settings?.defaultCountry || 'united_kingdom'
    const matched = getCountryByCode(raw)
    return matched?.flagCode ? matched.flagCode.toUpperCase() : 'GB'
  }, [settings?.defaultCountry])

  const [adapters, setAdapters] = useState<PaymentAdapter[]>([])
  const [activeAdapterId, setActiveAdapterId] = useState<string>(adapters[0]?.id ?? '')
  const [addressData, setAddressData] = useState<ConfirmedAddressData | null>(null)
  const [shippingCountry, setShippingCountry] = useState<string>(() => {
    const raw = settings?.defaultCountry || 'united_kingdom'
    const matched = getCountryByCode(raw)
    return matched?.flagCode ? matched.flagCode.toUpperCase() : 'GB'
  })
  const [selectedDeliveryOption, setSelectedDeliveryOption] = useState<DeliveryOption | null>(null)
  const [isShippingUnavailable, setIsShippingUnavailable] = useState<boolean>(false)
  const [shippingUnavailableMessage, setShippingUnavailableMessage] = useState<string | null>(null)
  const [guestEmailInput, setGuestEmailInput] = useState<string>('')
  const [isFreeOrderSubmitting, setIsFreeOrderSubmitting] = useState(false)

  // Synchronize initial shippingCountry when store settings defaultCountry resolves
  useEffect(() => {
    if (settings?.defaultCountry && (!shippingCountry || shippingCountry === 'US')) {
      const raw = settings.defaultCountry
      const matched = getCountryByCode(raw)
      const code = matched?.flagCode ? matched.flagCode.toUpperCase() : 'GB'
      if (code && code !== shippingCountry) {
        setShippingCountry(code)
      }
    }
  }, [settings?.defaultCountry])

  const handleAddressConfirmed = (data: ConfirmedAddressData) => {
    setAddressData(data)
    if (data.shippingAddress?.country) {
      setShippingCountry(data.shippingAddress.country)
    }
    // Persist to user account if logged in and opted-in
    saveCheckoutAddressesAction(data).catch(() => {})
  }

  const handleCountryChange = (countryCode: string) => {
    if (countryCode && countryCode !== shippingCountry) {
      setShippingCountry(countryCode)
    }
  }

  const handleDeliveryAvailabilityChange = (isAvailable: boolean, message?: string) => {
    setIsShippingUnavailable(!isAvailable)
    setShippingUnavailableMessage(message || null)
  }

  const requiresAnyShipping = useMemo(() => {
    if (!cartItems || cartItems.length === 0) return false
    return cartItems.some((item) => isCartItemShippable(item))
  }, [cartItems])

  const isBookingCheckout = useMemo(
    () =>
      Boolean(
        cartItems?.some((i) => i.collection === 'services' || i.reservationId) ||
        checkoutData?.metadata?.serviceId,
      ),
    [cartItems, checkoutData?.metadata?.serviceId],
  )

  const isDepositBooking = useMemo(
    () =>
      Boolean(
        cartItems?.some((i) => i.isDeposit) ||
        checkoutData?.metadata?.bookingPaymentMode === 'deposit',
      ),
    [cartItems, checkoutData?.metadata?.bookingPaymentMode],
  )

  const bookingReturnHref = useMemo(() => {
    const slug = String((settings as any)?.bookingSlug || 'booking').replace(/^\/+/, '')
    const serviceId = checkoutData?.metadata?.serviceId
    return serviceId ? `/${slug}?serviceId=${encodeURIComponent(serviceId)}` : `/${slug}`
  }, [settings, checkoutData?.metadata?.serviceId])

  const handleBackToBooking = async () => {
    await releasePendingBookingHold().catch(() => {})
    router.push(bookingReturnHref)
  }

  const cartItemProductIds = useMemo(() => {
    if (!cartItems) return []
    return cartItems
      .filter((i) => {
        const isProduct = !i.collection || i.collection === 'products'
        return isProduct && isCartItemShippable(i)
      })
      .map((i) => String(i.docId || i.id))
  }, [cartItems])

  const deliveryFee =
    requiresAnyShipping && selectedDeliveryOption ? selectedDeliveryOption.cost : 0

  // Tax on the shipping cost itself (for taxes that have appliesToShipping: true).
  // The provider's taxAmount only covers the item subtotal, so we add shipping tax here.
  const shippingTaxAmount = useMemo(() => {
    if (!deliveryFee || !checkoutData?.taxes?.length) return 0
    return checkoutData.taxes
      .filter((t: any) => t.appliesToShipping)
      .reduce((sum: number, t: any) => sum + Math.round((deliveryFee * t.percent) / 100), 0)
  }, [deliveryFee, checkoutData?.taxes])

  const metadata = useMemo(() => {
    if (!checkoutData || !cartItems) return undefined
    const ship = addressData?.shippingAddress
    const bill = addressData?.billingAddress
    let customerEmail =
      bill?.email ||
      ship?.email ||
      session?.user?.email ||
      guestEmailInput.trim() ||
      checkoutData?.metadata?.customerEmail ||
      ''
    let recipientName = ship
      ? `${ship.firstName} ${ship.lastName}`.trim()
      : checkoutData?.metadata?.recipientName || ''
    let phone = ship?.phone || bill?.phone || checkoutData?.metadata?.phone || ''

    if (!customerEmail && typeof window !== 'undefined') {
      try {
        const pendingRaw = sessionStorage.getItem('asaas_pending_booking')
        if (pendingRaw) {
          const pending = JSON.parse(pendingRaw)
          if (pending.guestEmail) customerEmail = pending.guestEmail
          if (!recipientName && pending.guestName) recipientName = pending.guestName
          if (!phone && pending.guestPhone) phone = pending.guestPhone
        }
      } catch {}
    }

    const compactItems = compactCheckoutItemsForStripe(cartItems)
    const packedItemsMeta = packJsonToStripeMetadata('items', compactItems)
    const packedBillingMeta = bill
      ? packJsonToStripeMetadata('billingAddressJson', bill)
      : { billingAddressJson: '' }
    const packedShippingMeta = ship
      ? packJsonToStripeMetadata('shippingAddressJson', ship)
      : { shippingAddressJson: '' }

    const composition = analyzeCartComposition(cartItems)
    const subItem = composition.subscriptionItems[0]
    const isSubCheckout = Boolean(
      composition.hasSubscriptions || checkoutData.isSubscription === true,
    )
    const resolvedLabel =
      checkoutData?.label ||
      cartItems
        .map((i) =>
          String(i.title || '')
            .replace(/\s+x\d+$/i, '')
            .trim(),
        )
        .filter(Boolean)
        .join(', ')

    return {
      ...packedItemsMeta,
      taxes: JSON.stringify((checkoutData.taxes ?? []).map((t: any) => t.id)),
      taxAmount: String((taxAmount || 0) + shippingTaxAmount),
      ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
      ...(appliedVoucher?.code ? { voucherCode: appliedVoucher.code } : {}),
      customerEmail,
      guestEmail: !session?.user ? customerEmail : '',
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
      shippingAddress: ship
        ? `${ship.addressLine1}${ship.addressLine2 ? `, ${ship.addressLine2}` : ''}`
        : '',
      city: ship?.city || bill?.city || '',
      state: ship?.state || bill?.state || '',
      postalCode: ship?.postalCode || bill?.postalCode || '',
      country: ship?.country || bill?.country || 'US',
      ...packedBillingMeta,
      ...packedShippingMeta,
      deliveryMethodTitle: requiresAnyShipping ? selectedDeliveryOption?.methodTitle || '' : '',
      deliveryMethodCode: requiresAnyShipping ? selectedDeliveryOption?.methodCode || '' : '',
      deliveryCost:
        requiresAnyShipping && selectedDeliveryOption ? String(selectedDeliveryOption.cost) : '0',
      deliveryZoneName: requiresAnyShipping ? selectedDeliveryOption?.zoneName || '' : '',
      estimatedDeliveryDays: requiresAnyShipping ? selectedDeliveryOption?.estimatedDays || '' : '',
      freeDeliveryApplied: String(
        requiresAnyShipping ? (selectedDeliveryOption?.isFree ?? false) : true,
      ),
    }
  }, [
    cartItems,
    checkoutData,
    addressData,
    selectedDeliveryOption,
    session,
    guestEmailInput,
    taxAmount,
    shippingTaxAmount,
    appliedCoupon,
    appliedVoucher,
    requiresAnyShipping,
  ])

  useEffect(() => {
    if (!cartItems || cartItems.length === 0 || !checkoutData || contextTotal < 0) {
      router.push(cartUrl)
    }
  }, [cartItems, checkoutData, contextTotal, router, cartUrl])

  const stripeAddressGeoStatus = useMemo(
    () =>
      findSanctionedStripeLocation([
        { country: addressData?.billingAddress?.country, region: addressData?.billingAddress?.state },
        { country: addressData?.shippingAddress?.country, region: addressData?.shippingAddress?.state },
        ...(requiresAnyShipping ? [{ country: shippingCountry }] : []),
      ]),
    [
      addressData?.billingAddress?.country,
      addressData?.billingAddress?.state,
      addressData?.shippingAddress?.country,
      addressData?.shippingAddress?.state,
      requiresAnyShipping,
      shippingCountry,
    ],
  )

  const stripeConfiguredOnStore = Boolean(
    gatewayConfig.stripe?.enabled && gatewayConfig.stripe?.publishableKey,
  )
  const effectiveStripeGeoBlocked = Boolean(
    gatewayConfig.stripe?.geoBlocked || !stripeAddressGeoStatus.allowed,
  )
  const effectiveStripeGeoCountry =
    gatewayConfig.stripe?.geoCountry || stripeAddressGeoStatus.countryCode || null

  const effectiveGatewayConfig = useMemo<AdapterRegistryConfig>(
    () => ({
      ...gatewayConfig,
      stripe: {
        ...gatewayConfig.stripe,
        geoBlocked: effectiveStripeGeoBlocked,
        geoCountry: effectiveStripeGeoCountry,
      },
    }),
    [gatewayConfig, effectiveStripeGeoBlocked, effectiveStripeGeoCountry],
  )

  useEffect(() => {
    if (!cartItems || cartItems.length === 0 || !checkoutData) return
    if ((checkoutData.taxes ?? []).length > 0) return // already populated

    const isBooking = cartItems.some((i) => i.collection === 'services')
    const hasShippable = cartItems.some((i) => isCartItemShippable(i))
    const productTypes: Array<'physical' | 'digital' | 'service'> = isBooking
      ? ['service']
      : ['physical', 'digital']

    getCheckoutTaxesAction({ productTypes, includesShipping: hasShippable })
      .then((result) => {
        if (result.success && result.data?.taxes?.length) {
          startCheckout({ ...checkoutData, taxes: result.data.taxes })
        }
      })
      .catch(() => {})
    // Run only when checkoutData changes (taxes going from empty → populated ends the loop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutData])

  useEffect(() => {
    let cancelled = false
    registerAdapters(effectiveGatewayConfig).then((result: any) => {
      if (!cancelled) {
        setAdapters(result)
        if (result[0]?.id) setActiveAdapterId(result[0].id)
      }
    })
    return () => {
      cancelled = true
    }
  }, [effectiveGatewayConfig])

  if (!cartItems || cartItems.length === 0 || !checkoutData || contextTotal < 0) {
    return null
  }

  const amount = contextTotal + deliveryFee + shippingTaxAmount
  // currency is now defined at the top of the component from useCurrency()
  const label = checkoutData?.label || cartItems.map((i) => i.title).join(', ')

  const handleError = (error: Error) => {
    const errorMsg = error.message || t('paymentBlock.paymentFailed')
    toast.error(errorMsg, {
      duration: 5000,
      position: dir === 'rtl' ? 'top-left' : 'top-right',
    })
    console.error('[Checkout Error]', {
      amount,
      currency,
      error: errorMsg,
      timestamp: new Date().toISOString(),
    })
  }

  const handleSuccess = async (reference?: string) => {
    const activeAdapter = adapters.find((a) => a.id === activeAdapterId)

    let verifiedResult: any = null

    if (reference && activeAdapter?.verifyAndRecord) {
      try {
        const result = await activeAdapter.verifyAndRecord(reference, {
          amount,
          currency,
          label,
          metadata,
          isSubscription: checkoutData?.isSubscription,
          subscriptionInterval: checkoutData?.subscriptionInterval,
        })

        if (!result.success) {
          console.warn('[Checkout verifyAndRecord notice]', result?.error)
        } else {
          verifiedResult = result
        }
      } catch (error) {
        console.warn('[Checkout verifyAndRecord notice]', error)
      }
    }

    const verifiedRef = verifiedResult?.orderRef || verifiedResult?.orderId || reference

    const orderItemsSummary = (cartItems || []).map((i) => ({
      title:
        String(i.title || '')
          .replace(/\s+x\d+$/i, '')
          .trim() || 'Product',
      quantity: Math.max(1, Number(i.quantity || 1)),
      variantTitle: i.variantTitle || null,
      price: i.price,
    }))

    const resolvedLabel =
      checkoutData?.label ||
      orderItemsSummary
        .map((i) => (i.quantity > 1 ? `${i.title} ×${i.quantity}` : i.title))
        .join(', ')

    setSuccessData({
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
        session?.user?.email ||
        undefined,
      amount,
      currency,
      method: activeAdapter?.id || 'free',
      label: resolvedLabel,
      items: orderItemsSummary,
    })

    const confirmSlug = (settings as any)?.orderConfirmationSlug || 'order-confirmation'
    router.push(confirmSlug.startsWith('/') ? confirmSlug : `/${confirmSlug}`)
  }

  const handleCompleteFreeOrder = async () => {
    setIsFreeOrderSubmitting(true)
    try {
      const canProceed = await handleBeforePay()
      if (!canProceed) {
        setIsFreeOrderSubmitting(false)
        return
      }

      const res = await processOfflineCheckout({
        amount: 0,
        currency: currency || 'usd',
        paymentGateway: 'free' as any,
        paymentMethod: 'free' as any,
        metadata: metadata || {},
      })

      if (!res.success) {
        handleError(new Error((res as any).error || 'Failed to complete free order.'))
        setIsFreeOrderSubmitting(false)
        return
      }

      await handleSuccess((res as any).reference || `free_${Date.now()}`)
    } catch (err) {
      handleError(err instanceof Error ? err : new Error('Failed to complete free order.'))
      setIsFreeOrderSubmitting(false)
    }
  }

  const handleBeforePay = async (): Promise<boolean> => {
    const composition = analyzeCartComposition(cartItems || [])
    if (composition.hasConflictingIntervals) {
      toast.error(
        dir === 'rtl'
          ? 'لا يمكن الدفع لاشتراكات بدورات فوترة مختلفة في طلب واحد. يرجى تعديل السلة.'
          : 'Subscriptions with different billing cycles cannot be combined in a single checkout. Please update your cart.',
        {
          duration: 6000,
          position: dir === 'rtl' ? 'top-left' : 'top-right',
        },
      )
      return false
    }

    const emailCandidate = (metadata?.customerEmail || session?.user?.email || '').trim()
    const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailCandidate)

    if (requiresAnyShipping) {
      if (!addressData && !session?.user) {
        toast.error(
          dir === 'rtl'
            ? 'يرجى تأكيد عنوان الفوترة والبريد الإلكتروني أولاً قبل إتمام الدفع.'
            : 'Please confirm your billing email and shipping address before proceeding to payment.',
          {
            duration: 5000,
            position: dir === 'rtl' ? 'top-left' : 'top-right',
          },
        )
        return false
      }
      if (isShippingUnavailable) {
        toast.error(
          shippingUnavailableMessage ||
            t('checkout.noShippingToCountryToast') ||
            'There is no shipping method available to your country. Please select a supported destination.',
          {
            duration: 6000,
            position: dir === 'rtl' ? 'top-left' : 'top-right',
          },
        )
        return false
      }

      if (!selectedDeliveryOption) {
        toast.error(
          t('checkout.selectDeliveryOptionFirst') ||
            'Please select a delivery method before proceeding to payment.',
          {
            duration: 5000,
            position: dir === 'rtl' ? 'top-left' : 'top-right',
          },
        )
        return false
      }
    }

    if (!session?.user && !hasValidEmail) {
      toast.error(
        dir === 'rtl'
          ? 'يرجى إدخال بريد إلكتروني صحيح لاستلام تأكيد الطلب ورابط إدارة الاشتراك.'
          : 'Please enter a valid email address to receive your order confirmation and subscription details.',
        {
          duration: 5000,
          position: dir === 'rtl' ? 'top-left' : 'top-right',
        },
      )
      const emailEl = document.getElementById('checkout-guest-email-input')
      if (emailEl) {
        emailEl.focus()
        emailEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return false
    }

    try {
      const result = await validateCartBeforePayment()

      if (result.hasPriceChanges || result.hasUnavailableItems) {
        // Synchronously update CheckoutProvider with new items and prices
        if (result.freshItems && replaceCartItems) {
          replaceCartItems(
            result.freshItems.map((item) => ({
              id: item.id,
              collection: item.collection || 'products',
              docId: item.productId || item.id,
              variantId: item.variantId ?? null,
              variantTitle: item.variantTitle ?? null,
              quantity: item.quantity,
              shippable: isCartItemShippable(item),
              requiresShipping: isCartItemShippable(item),
              ...(item.shippingRule !== undefined ? { shippingRule: item.shippingRule } : {}),
              isSubscription: Boolean(item.isSubscription),
              ...(item.isSubscription && item.subscriptionInterval
                ? { subscriptionInterval: item.subscriptionInterval }
                : {}),
              title: item.variantTitle
                ? `${item.title} (${item.variantTitle}) x${item.quantity}`
                : `${item.title} x${item.quantity}`,
              price: item.price * item.quantity,
              thumbnail: item.thumbnail ?? null,
            })),
          )
        }

        if (result.hasPriceChanges) {
          toast.error(
            t(
              'checkout.priceChangeHaltNotice',
              dir === 'rtl'
                ? 'تنبيه: لقد تغيرت أسعار بعض المنتجات في طلبك. تم إيقاف عملية الدفع لتتمكن من مراجعة الأسعار المحدثة.'
                : 'Notice: Some item prices have changed. We stopped the payment process so you can review the updated prices before proceeding.',
            ),
            {
              duration: 7000,
              position: dir === 'rtl' ? 'top-left' : 'top-right',
            },
          )
        } else if (result.hasUnavailableItems) {
          toast.error(
            t(
              'checkout.itemUnavailableHaltNotice',
              dir === 'rtl'
                ? 'تنبيه: أحد المنتجات في طلبك لم يعد متوفراً. تم تحديث سلة طلبك.'
                : 'Notice: One or more items in your cart are no longer available. Your order review has been updated.',
            ),
            {
              duration: 7000,
              position: dir === 'rtl' ? 'top-left' : 'top-right',
            },
          )
        }

        // Smoothly scroll to the order review element
        const reviewEl = document.getElementById('checkout-order-review')
        if (reviewEl) {
          reviewEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }

        return false
      }

      return true
    } catch {
      return true
    }
  }

  return (
    <div dir={dir} className="min-h-screen w-full bg-background">
      <div
        data-testid="checkout-container"
        className="mx-auto w-full px-4 py-10 sm:px-6 md:py-16 lg:w-1/2"
      >
        {isBookingCheckout ? (
          <button
            type="button"
            onClick={handleBackToBooking}
            className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            {t('checkout.backToBooking') !== 'checkout.backToBooking'
              ? t('checkout.backToBooking')
              : dir === 'rtl'
                ? 'العودة إلى صفحة الحجز'
                : 'Back to Booking'}
          </button>
        ) : (
          <Link
            href={cartUrl}
            className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            {t('checkout.backToCart') || t('checkout.backToHome') || 'Back to Cart'}
          </Link>
        )}

        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            {title || t('checkout.pageTitle')}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isBookingCheckout
              ? isDepositBooking
                ? t('checkout.bookingDepositDesc') !== 'checkout.bookingDepositDesc'
                  ? t('checkout.bookingDepositDesc')
                  : dir === 'rtl'
                    ? 'ادفع العربون الآن لتثبيت موعدك، ويُسدد المبلغ المتبقي عند الحضور.'
                    : 'Pay your deposit now to lock in your slot. Remaining balance is due on arrival.'
                : t('checkout.bookingPageDesc') !== 'checkout.bookingPageDesc'
                  ? t('checkout.bookingPageDesc')
                  : dir === 'rtl'
                    ? 'أتمّ الدفع بأمان لتأكيد حجز موعدك فوراً.'
                    : 'Complete your payment securely to confirm your appointment.'
              : t('checkout.pageDescription')}
          </p>
        </div>

        {/* ── Order Items Breakdown & Final Review ─────────────────── */}
        <CheckoutItemsReview
          deliveryOption={requiresAnyShipping ? selectedDeliveryOption : null}
          userId={session?.user?.id ? String(session.user.id) : null}
        />

        {/* ── Delivery Method Selection Step ────────────────────────── */}
        {requiresAnyShipping && (
          <CheckoutDeliveryStep
            countryCode={
              shippingCountry || addressData?.shippingAddress?.country || storeDefaultCountry
            }
            currency={currency || 'usd'}
            subtotal={contextTotal}
            cartItemProductIds={cartItemProductIds}
            selectedOption={selectedDeliveryOption}
            onSelectOption={setSelectedDeliveryOption}
            onDeliveryAvailabilityChange={handleDeliveryAvailabilityChange}
          />
        )}

        {/* ── Checkout Billing & Shipping Address Step ──────────────── */}
        {requiresAnyShipping && (
          <CheckoutAddressStep
            onAddressesConfirmed={handleAddressConfirmed}
            onCountryChange={handleCountryChange}
            defaultCountry={storeDefaultCountry}
          />
        )}

        {/* ── Guest Contact Email (Digital / Non-Shippable Items) ───── */}
        {!requiresAnyShipping && !session?.user && !checkoutData?.metadata?.customerEmail && (
          <section
            id="checkout-guest-email"
            className="mb-8 rounded-3xl border border-border/70 bg-card p-6 shadow-sm space-y-3"
          >
            <div className="space-y-1">
              <label
                htmlFor="checkout-guest-email-input"
                className="block text-sm font-semibold text-foreground"
              >
                {t('checkout.email') || (dir === 'rtl' ? 'البريد الإلكتروني' : 'Email Address')}
                <span className="text-destructive ms-1">*</span>
              </label>
              <p className="text-xs text-muted-foreground">
                {checkoutData?.isSubscription
                  ? dir === 'rtl'
                    ? 'سنرسل مفتاح الاشتراك ورابط إدارة الاشتراك عبر Stripe إلى هذا البريد.'
                    : 'We will send your 32-character access key and Stripe management link to this email.'
                  : dir === 'rtl'
                    ? 'سنرسل إيصال الطلب وتفاصيل الشراء إلى هذا البريد.'
                    : 'We will send your order confirmation and receipt to this email.'}
              </p>
            </div>
            <input
              id="checkout-guest-email-input"
              type="email"
              required
              autoComplete="email"
              value={guestEmailInput}
              onChange={(e) => setGuestEmailInput(e.target.value)}
              placeholder="name@example.com"
              className="w-full h-11 rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </section>
        )}

        {/* ── Payment Methods Step ──────────────────────────────────── */}
        {requiresAnyShipping && isShippingUnavailable ? (
          <div className="rounded-3xl border border-destructive/30 bg-destructive/5 p-6 sm:p-8 text-center space-y-4 shadow-sm animate-in fade-in duration-200">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
              <AlertCircle className="h-7 w-7" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-base sm:text-lg font-bold text-destructive">
                {t('checkout.paymentDisabledNoShippingTitle') ||
                  'Payment Disabled — No Shipping Method Available'}
              </h3>
              <p className="text-xs sm:text-sm text-destructive/80 leading-relaxed">
                {shippingUnavailableMessage ||
                  t('checkout.paymentDisabledNoShippingDesc') ||
                  'There is no shipping method available to your country. Payment cannot proceed until a supported shipping destination is selected.'}
              </p>
            </div>
          </div>
        ) : amount > 0 ? (
          <div id="checkout-payment-methods">
            <PaymentMethodTabs
              adapters={adapters}
              amount={amount}
              currency={currency || 'usd'}
              label={label}
              metadata={metadata}
              isSubscription={checkoutData?.isSubscription}
              subscriptionInterval={checkoutData?.subscriptionInterval}
              onSuccess={handleSuccess}
              onError={handleError}
              onBeforePay={handleBeforePay}
              onTabChange={setActiveAdapterId}
              stripeGeoBlocked={stripeConfiguredOnStore && effectiveStripeGeoBlocked}
              stripeGeoCountry={effectiveStripeGeoCountry}
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  {t('checkout.freeOrderTitle') || 'Free Order'}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t('checkout.freeOrderDesc') || 'No payment is required for this order.'}
                </p>
              </div>
              <span className="rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold px-3 py-1 text-sm border border-emerald-500/20">
                {t('checkout.free') || 'FREE'}
              </span>
            </div>
            <button
              type="button"
              disabled={isFreeOrderSubmitting}
              onClick={handleCompleteFreeOrder}
              className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isFreeOrderSubmitting ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
              ) : (
                <>
                  <CheckCircle2 className="size-5" />
                  <span>{t('checkout.completeFreeOrder') || 'Complete Free Order'}</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="mt-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <span>{t('paymentBlock.securePayment')}</span>
        </div>
      </div>
    </div>
  )
}
