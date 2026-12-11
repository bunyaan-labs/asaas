'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useCart, buildCartCheckoutPayload } from '@/ecommerce/providers/Cart.provider'
import { useCheckout } from '@/ecommerce/providers/Checkout.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { toSmallestUnit } from '@/core'
import { usePageUrl } from '@/core/hooks/usePageUrls'
import { getCheckoutTaxesAction } from '@/tax/actions/getCheckoutTaxes.action'
import type { CheckoutTax } from '@/payments'

/**
 * CheckoutCartSync ensures the in-memory CheckoutProvider is populated
 * with persistent Cart items OR an active Booking reservation hold
 * before the checkout page renders.
 */
export const CheckoutCartSync: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter()
  const { settings } = useAppSettings()
  const { items, isLoaded, currency, refreshCart } = useCart()
  const cartUrl = usePageUrl('cart')
  const {
    cartItems: checkoutItems,
    total: checkoutTotal,
    taxAmount: checkoutTaxAmount,
    addToCart: addCheckoutItems,
    startCheckout,
    clearCart: clearCheckout,
  } = useCheckout()

  const [isSynced, setIsSynced] = useState(false)

  // Revalidate cart items with server on mount to ensure fresh prices before checkout
  useEffect(() => {
    if (isLoaded && items.length > 0) {
      void refreshCart()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded])

  useEffect(() => {
    const syncCheckout = async () => {
      if (settings?.enableEcommerce === false) {
        router.replace('/')
        return
      }

      if (!isLoaded) return

      // Guard: do not allow entering checkout if cart contains items unavailable in active currency
      const hasUnavailableItems = items.some(
        (i) => i.isAvailable === false || i.price == null || i.price < 0,
      )
      if (hasUnavailableItems) {
        router.replace(cartUrl)
        return
      }

      // 1. If CheckoutProvider already has items matching the current cart count and subtotal, proceed
      if (checkoutItems && checkoutItems.length > 0 && checkoutTotal >= 0) {
        const cartSubtotal = items.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0)
        const countMatches = items.length === 0 || checkoutItems.length === items.length
        // Subtract tax from checkoutTotal before comparing: once taxes are set, checkoutTotal
        // includes taxAmount and would never equal the raw cartSubtotal, causing an endless re-sync.
        const checkoutBase = checkoutTotal - checkoutTaxAmount
        if (countMatches && (items.length === 0 || checkoutBase === cartSubtotal)) {
          //eslint-disable-next-line
          setIsSynced(true)
          return
        }
      }

      // Fetch applicable taxes from server
      const fetchTaxes = async (
        productTypes: Array<'physical' | 'digital' | 'service'>,
        includesShipping: boolean,
      ): Promise<CheckoutTax[]> => {
        try {
          const result = await getCheckoutTaxesAction({ productTypes, includesShipping })
          if (result.success && result.data?.taxes) {
            return result.data.taxes
          }
        } catch {
          // Fall through to empty taxes
        }
        return []
      }

      // 2. Check if this is a direct Booking checkout from sessionStorage
      if (typeof window !== 'undefined') {
        const pendingRaw = sessionStorage.getItem('asaas_pending_booking')
        if (pendingRaw) {
          try {
            const pending = JSON.parse(pendingRaw)
            const rawCurrency = (pending.currency || currency || 'USD').trim().toUpperCase()
            const smallestPrice =
              typeof pending.amountPaidSmallest === 'number' &&
              Number.isFinite(pending.amountPaidSmallest) &&
              pending.amountPaidSmallest > 0
                ? Math.round(pending.amountPaidSmallest)
                : typeof pending.amountPaid === 'number' &&
                    Number.isFinite(pending.amountPaid) &&
                    pending.amountPaid > 0
                  ? toSmallestUnit(pending.amountPaid, rawCurrency)
                  : 0

            if (pending && smallestPrice > 0) {
              const fullPriceSmallest =
                typeof pending.fullPriceSmallest === 'number' &&
                Number.isFinite(pending.fullPriceSmallest) &&
                pending.fullPriceSmallest > 0
                  ? Math.round(pending.fullPriceSmallest)
                  : typeof pending.fullPrice === 'number' &&
                      Number.isFinite(pending.fullPrice) &&
                      pending.fullPrice > 0
                    ? toSmallestUnit(pending.fullPrice, rawCurrency)
                    : smallestPrice
              const remainingSmallest =
                typeof pending.remainingBalanceSmallest === 'number' &&
                Number.isFinite(pending.remainingBalanceSmallest) &&
                pending.remainingBalanceSmallest > 0
                  ? Math.round(pending.remainingBalanceSmallest)
                  : typeof pending.remainingBalance === 'number' &&
                      Number.isFinite(pending.remainingBalance) &&
                      pending.remainingBalance > 0
                    ? toSmallestUnit(pending.remainingBalance, rawCurrency)
                    : 0

              // Fetch taxes for service bookings
              const bookingTaxes = await fetchTaxes(['service'], false)

              clearCheckout()
              const isBookingShippable = Boolean(pending.shippable ?? false)
              addCheckoutItems([
                {
                  id: String(pending.serviceId || 'booking'),
                  collection: 'services',
                  docId: String(pending.serviceId || 'booking'),
                  quantity: 1,
                  isDeposit: Boolean(pending.isDeposit),
                  reservationId: pending.reservationId ? String(pending.reservationId) : undefined,
                  shippable: isBookingShippable,
                  requiresShipping: isBookingShippable,
                  title: `${pending.serviceName || 'Service Appointment'}${pending.isDeposit ? ' (Deposit)' : ''}`,
                  price: smallestPrice,
                },
              ])

              startCheckout({
                currency: rawCurrency.toLowerCase(),
                taxes: bookingTaxes,
                label: `Booking Reservation: ${pending.guestName || 'Guest'}`,
                isSubscription: false,
                metadata: {
                  customerEmail: pending.guestEmail || '',
                  recipientName: pending.guestName || '',
                  phone: pending.guestPhone || '',
                  serviceId: String(pending.serviceId || ''),
                  resourceId: String(pending.resourceId || ''),
                  bookingServiceName: String(pending.serviceName || ''),
                  bookingResourceName: String(pending.resourceName || ''),
                  bookingStartTime: String(pending.startTime || ''),
                  bookingEndTime: String(pending.endTime || ''),
                  bookingDuration: pending.duration ? String(pending.duration) : '',
                  bookingGuestsCount: pending.guestsCount ? String(pending.guestsCount) : '1',
                  bookingPaymentMode: String(
                    pending.paymentMode || (pending.isDeposit ? 'deposit' : 'full'),
                  ),
                  bookingFullPriceSmallest: String(fullPriceSmallest),
                  bookingRemainingBalanceSmallest: String(remainingSmallest),
                },
              })

              setIsSynced(true)
              return
            }
          } catch {
            // Fall through to cart check
          }
        }
      }

      // 3. If CartProvider has items, sync them into CheckoutProvider
      if (items.length > 0) {
        // Determine product types in cart for tax filtering
        const productTypes: Array<'physical' | 'digital' | 'service'> = ['physical', 'digital']
        const hasShippableItems = items.some((i) => i.shippable || i.requiresShipping)

        // Fetch applicable taxes
        const cartTaxes = await fetchTaxes(productTypes, hasShippableItems)

        clearCheckout()
        const { checkoutItems, checkoutData } = buildCartCheckoutPayload(items, currency || 'usd')
        addCheckoutItems(checkoutItems)
        // Override taxes with fetched values
        startCheckout({
          ...checkoutData,
          taxes: cartTaxes,
        })

        setIsSynced(true)
      } else {
        // Cart is completely empty and no booking session found, redirect to cart page
        router.replace(cartUrl)
      }
    }

    void syncCheckout()
  }, [
    isLoaded,
    items,
    currency,
    checkoutItems,
    checkoutTotal,
    clearCheckout,
    addCheckoutItems,
    startCheckout,
    router,
    settings?.enableEcommerce,
    cartUrl,
  ])

  if (!isLoaded || !isSynced) {
    return (
      <div className="container py-24">
        <div className="flex min-h-[350px] flex-col items-center justify-center gap-4 text-center">
          <div className="size-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm font-medium text-muted-foreground">
            Preparing your checkout session...
          </p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

export default CheckoutCartSync
