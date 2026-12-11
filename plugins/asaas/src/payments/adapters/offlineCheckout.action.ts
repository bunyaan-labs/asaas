'use server'

import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import type { PaymentGateway, PaymentMethod } from '../types'
import { ASAAS_SLUGS } from './asaas/constants'
import { notifyPaymentOrderPlaced } from '../utils/notifications'
import { fromSmallestUnit } from '@/core'
import { validatePricingOrFallback } from '../utils/pricing'
import { getRoleChecks } from '@/auth/roleChecks'
import { dispatchPayablePaymentSuccess } from '../services/payableLifecycle.service'
import type { PayableItem } from '../types/payable'

export async function processOfflineCheckout({
  amount,
  currency,
  paymentGateway,
  paymentMethod,
  metadata,
  isSubscription,
  subscriptionInterval,
}: {
  amount: number
  currency: string
  paymentGateway: PaymentGateway
  paymentMethod: PaymentMethod
  metadata: Record<string, string>
  isSubscription?: boolean
  subscriptionInterval?: 'month' | 'year' | 'week' | 'day'
}) {
  const payload = await getPayload({ config })
  const headersList = await getHeaders()
  const { user } = await payload.auth({ headers: headersList })

  try {
    // 1. Validate amount and currency
    if (typeof amount !== 'number' || amount < 0 || isNaN(amount)) {
      throw new Error('Invalid payment amount. Amount cannot be less than zero.')
    }
    if (!currency || !/^[a-zA-Z]{3}$/.test(currency.trim())) {
      throw new Error('Invalid currency specified.')
    }
    const currUpper = currency.trim().toUpperCase()
    const smallestAmount = Math.round(amount)
    const isFreeOrder = smallestAmount === 0

    // 2. Enforce admin/editor authorization for instant cash payments
    const isInstantCash = paymentMethod === 'instant_cash'
    if (
      isInstantCash &&
      (!user || (!getRoleChecks().isAdmin(user) && !getRoleChecks().isEditor(user)))
    ) {
      throw new Error(
        'Forbidden: Only administrators and store managers can authorize instant cash payments.',
      )
    }

    // 3. Server-side cart re-pricing validation if items are attached
    let parsedItems: any[] = []
    if (metadata?.items) {
      try {
        parsedItems = JSON.parse(metadata.items)
      } catch {
        parsedItems = []
      }
    }

    let resolvedPayableItems: PayableItem[] | undefined
    let validatedCouponCode: string | undefined
    let validatedDiscountSmallest = 0
    let validatedVoucherCode: string | undefined
    let validatedVoucherId: string | number | undefined
    let validatedVoucherAmountSmallest = 0
    if (parsedItems.length > 0) {
      let parsedRatesSnapshot: Record<string, number> | undefined
      if (metadata?.ratesSnapshot) {
        try {
          parsedRatesSnapshot = JSON.parse(metadata.ratesSnapshot)
        } catch {
          parsedRatesSnapshot = undefined
        }
      }
      const priceCheck = await validatePricingOrFallback({
        payload,
        user,
        amount: smallestAmount,
        currency: currUpper,
        items: parsedItems,
        deliveryFeeInSmallestUnit: Number(metadata?.deliveryCost || 0) || 0,
        taxAmountInSmallestUnit: Number(metadata?.taxAmount || 0) || 0,
        couponCode: metadata?.couponCode,
        voucherCode: metadata?.voucherCode,
        ratesSnapshot: parsedRatesSnapshot,
      })

      if (!priceCheck.valid) {
        throw new Error(priceCheck.error || 'Cart price verification failed.')
      }
      resolvedPayableItems = priceCheck.payableItems
      if (priceCheck.couponCode) {
        validatedCouponCode = priceCheck.couponCode
        validatedDiscountSmallest = Math.max(
          0,
          Math.round(priceCheck.discountAmountInSmallestUnit || 0),
        )
      }
      if (priceCheck.voucherCode && priceCheck.voucherAmountInSmallestUnit) {
        validatedVoucherCode = priceCheck.voucherCode
        validatedVoucherId = priceCheck.voucherId
        validatedVoucherAmountSmallest = Math.max(
          0,
          Math.round(priceCheck.voucherAmountInSmallestUnit),
        )
      }
    }

    const sanitizedMeta: Record<string, string> = { ...(metadata || {}) }
    delete sanitizedMeta.couponCode
    delete sanitizedMeta.discountAmount
    delete sanitizedMeta.voucherCode
    delete sanitizedMeta.voucherId
    delete sanitizedMeta.voucherAmount
    if (validatedCouponCode) {
      sanitizedMeta.couponCode = validatedCouponCode
      sanitizedMeta.discountAmount = String(validatedDiscountSmallest)
    }
    if (validatedVoucherCode) {
      sanitizedMeta.voucherCode = validatedVoucherCode
      if (validatedVoucherId) {
        sanitizedMeta.voucherId = String(validatedVoucherId)
      }
      sanitizedMeta.voucherAmount = String(validatedVoucherAmountSmallest)
    }

    const transactionStatus = isInstantCash || isFreeOrder ? 'completed' : 'pending'
    const baseAmount = fromSmallestUnit(smallestAmount, currUpper)

    // 4. Create Transaction record
    const transaction = await payload.create({
      collection: ASAAS_SLUGS.transactions,
      data: {
        user: user?.id || undefined,
        type: 'charge',
        amount: baseAmount, // in base unit (e.g. 10.50 USD / 10.50 GBP)
        currency: currUpper as any,
        status: transactionStatus,
        paymentGateway: isFreeOrder ? ('free' as any) : paymentGateway,
        paymentMethod: isFreeOrder ? ('free' as any) : paymentMethod,
        acceptTerms: true,
        metadata: sanitizedMeta,
      },
    })

    // 2. Create an Order record if eCommerce plugin is active
    let createdOrder: any = null
    try {
      let parsedItems = []
      if (metadata?.items) {
        try {
          parsedItems = JSON.parse(metadata.items)
        } catch {
          parsedItems = []
        }
      }

      let parsedShipping: any = null
      if (metadata?.shippingAddressJson) {
        try {
          parsedShipping = JSON.parse(metadata.shippingAddressJson)
        } catch {
          parsedShipping = null
        }
      }

      const recipientName =
        metadata?.recipientName ||
        (parsedShipping ? `${parsedShipping.firstName} ${parsedShipping.lastName}`.trim() : '') ||
        user?.name ||
        'Customer'
      const shippingAddressStr =
        metadata?.shippingAddress ||
        (parsedShipping
          ? `${parsedShipping.addressLine1}${parsedShipping.addressLine2 ? `, ${parsedShipping.addressLine2}` : ''}`
          : '')
      const shippingPhone = metadata?.phone || parsedShipping?.phone || ''
      const shippingCity = metadata?.city || parsedShipping?.city || ''
      const shippingPostal = metadata?.postalCode || parsedShipping?.postalCode || ''

      const formattedOrderItems =
        resolvedPayableItems && resolvedPayableItems.length > 0
          ? resolvedPayableItems.map((pi) => ({
              ...(pi.collection === 'products'
                ? {
                    product: pi.id,
                    ...(pi.variantId ? { variant: pi.variantId } : {}),
                  }
                : {}),
              payableItem: {
                relationTo: pi.collection,
                value: pi.id,
              },
              itemType: pi.type,
              title: pi.title,
              unitAmount: pi.unitAmount,
              quantity: pi.quantity,
            }))
          : Array.isArray(parsedItems)
            ? parsedItems
            : []

      createdOrder = await payload
        .create({
          collection: 'orders' as any,
          data: {
            customer: user?.id || undefined,
            customerEmail: user?.email || metadata?.customerEmail || undefined,
            status: isInstantCash || isFreeOrder ? 'completed' : 'processing',
            paymentMethod: isFreeOrder
              ? 'free'
              : isInstantCash
                ? 'instant_cash'
                : 'cash_on_delivery',
            paymentGateway: isFreeOrder ? ('free' as any) : paymentGateway,
            amount: smallestAmount,
            total: baseAmount,
            currency: currUpper,
            items: formattedOrderItems,
            shippingAddress: {
              firstName: parsedShipping?.firstName || recipientName.split(' ')[0] || '',
              lastName:
                parsedShipping?.lastName || recipientName.split(' ').slice(1).join(' ') || '',
              company: parsedShipping?.company || undefined,
              addressLine1: parsedShipping?.addressLine1 || shippingAddressStr,
              addressLine2: parsedShipping?.addressLine2 || undefined,
              city: parsedShipping?.city || shippingCity,
              state: parsedShipping?.state || undefined,
              postalCode: parsedShipping?.postalCode || shippingPostal,
              country: parsedShipping?.country || 'US',
              phone: parsedShipping?.phone || shippingPhone,
            },
            deliveryMethod: metadata?.deliveryMethodTitle
              ? {
                  zoneName: metadata.deliveryZoneName || undefined,
                  methodTitle: metadata.deliveryMethodTitle,
                  methodCode: metadata.deliveryMethodCode || undefined,
                  estimatedDays: metadata.estimatedDeliveryDays || undefined,
                  deliveryCost: metadata.deliveryCost ? parseFloat(metadata.deliveryCost) : 0,
                  freeDeliveryApplied: metadata.freeDeliveryApplied === 'true',
                }
              : undefined,
            taxAmount: metadata?.taxAmount ? parseFloat(metadata.taxAmount) : 0,
            ...(validatedCouponCode ? { couponCode: validatedCouponCode } : {}),
            discountAmount: validatedDiscountSmallest,
            ...(validatedVoucherCode ? { voucherCode: validatedVoucherCode } : {}),
            ...(validatedVoucherId ? { voucherId: validatedVoucherId } : {}),
            voucherAmount: validatedVoucherAmountSmallest,
            transactions: [String(transaction.id)],
            notes: metadata?.deliveryNotes || undefined,
          } as any,
        })
        .catch(() => null)

      if (isInstantCash || isFreeOrder) {
        await dispatchPayablePaymentSuccess({
          payload,
          transactionId: String(transaction.id),
          orderId: createdOrder ? String((createdOrder as any).id) : undefined,
          currency: currUpper,
          payableItems: resolvedPayableItems,
          rawItems: metadata?.items,
          user,
        }).catch((err) =>
          payload.logger.error(`[OfflineCheckout] Payable fulfillment hook error: ${err}`),
        )

        if (validatedCouponCode) {
          const { incrementCouponUsage } = await import('@bunyaan/payload-marketing')
          await incrementCouponUsage({
            payload,
            code: validatedCouponCode,
          }).catch((err) =>
            payload.logger.error(`[OfflineCheckout] Coupon usage increment error: ${err}`),
          )
        }

        if (validatedVoucherCode && validatedVoucherAmountSmallest > 0) {
          const { redeemVoucher, getMarketingSettings } = await import('@bunyaan/payload-marketing')
          const marketingSettings = await getMarketingSettings(payload)
          await redeemVoucher({
            payload,
            code: validatedVoucherCode,
            voucherId: validatedVoucherId ? String(validatedVoucherId) : undefined,
            amount: fromSmallestUnit(validatedVoucherAmountSmallest, currUpper),
            currency: currUpper,
            userId: user?.id ? String(user.id) : undefined,
            orderCollection: marketingSettings.defaultOrdersCollectionSlug,
            orderId: createdOrder ? String((createdOrder as any).id) : undefined,
          }).catch((err) =>
            payload.logger.error(`[OfflineCheckout] Voucher redemption error: ${err}`),
          )
        }
      }
    } catch (orderErr) {
      payload.logger.warn(`[OfflineCheckout] Order creation notice: ${orderErr}`)
    }

    // 3. Create an Incomplete/Unpaid Subscription if applicable
    if (isSubscription) {
      const now = new Date()
      const currentPeriodEnd = new Date(now)
      if (subscriptionInterval === 'year') {
        currentPeriodEnd.setFullYear(now.getFullYear() + 1)
      } else if (subscriptionInterval === 'week') {
        currentPeriodEnd.setDate(now.getDate() + 7)
      } else if (subscriptionInterval === 'day') {
        currentPeriodEnd.setDate(now.getDate() + 1)
      } else {
        currentPeriodEnd.setMonth(now.getMonth() + 1)
      }

      await payload.create({
        collection: ASAAS_SLUGS.subscriptions,
        data: {
          referenceId: `offline_${transaction.id}`,
          user: user?.id || metadata.userId || undefined,
          status: isInstantCash ? 'active' : 'unpaid',
          amount: baseAmount,
          currency: currUpper,
          interval: subscriptionInterval || 'month',
          paymentGateway,
          currentPeriodStart: now.toISOString(),
          currentPeriodEnd: currentPeriodEnd.toISOString(),
          metadata: {
            transactionId: transaction.id,
            ...metadata,
          },
        } as any,
      })
    }

    // 4. Send Email Notification for completed or pending orders
    let customerEmail = user?.email || metadata?.customerEmail || metadata?.email || ''
    if (customerEmail) {
      let notificationItems: Array<{
        title: string
        quantity: number
        price: number
        thumbnail?: string | null
        variations?: string | null
      }> = []
      if (metadata?.items) {
        try {
          const rawItems = JSON.parse(metadata.items)
          if (Array.isArray(rawItems) && rawItems.length > 0) {
            notificationItems = rawItems.map((it: any) => ({
              title: it.title || it.name || metadata?.label || 'Item',
              quantity: Number(it.quantity) || 1,
              price: Number(
                it.price
                  ? fromSmallestUnit(Number(it.price), currency)
                  : baseAmount / (rawItems.length || 1),
              ),
              thumbnail: it.thumbnail || it.image || null,
              variations: it.variation || it.variations || it.variantTitle || null,
            }))
          }
        } catch {
          // Fall back to label item
        }
      }

      if (notificationItems.length === 0) {
        notificationItems = [
          {
            title: metadata?.label || 'Product Purchase',
            quantity: 1,
            price: baseAmount,
          },
        ]
      }

      let parsedShipping: any = null
      if (metadata?.shippingAddressJson) {
        try {
          parsedShipping = JSON.parse(metadata.shippingAddressJson)
        } catch {
          parsedShipping = null
        }
      }

      const recipientName =
        metadata?.recipientName ||
        (parsedShipping ? `${parsedShipping.firstName} ${parsedShipping.lastName}`.trim() : '') ||
        user?.name ||
        'Customer'
      const shippingAddressStr =
        metadata?.shippingAddress ||
        (parsedShipping
          ? `${parsedShipping.addressLine1}${parsedShipping.addressLine2 ? `, ${parsedShipping.addressLine2}` : ''}`
          : '')
      const shippingPhone = metadata?.phone || parsedShipping?.phone || ''
      const shippingCity = metadata?.city || parsedShipping?.city || ''
      const shippingPostal = metadata?.postalCode || parsedShipping?.postalCode || ''

      const deliveryFeeNum = metadata?.deliveryCost ? parseFloat(metadata.deliveryCost) : 0
      const taxAmountNum = metadata?.taxAmount ? parseFloat(metadata.taxAmount) : 0

      await notifyPaymentOrderPlaced({
        payload,
        orderId: String(createdOrder?.id || transaction.id),
        reference: (createdOrder as any)?.reference || (transaction as any).reference || null,
        customerName: recipientName,
        customerEmail: customerEmail || parsedShipping?.email || '',
        amount: baseAmount,
        currency: currUpper,
        paymentMethod,
        paymentGateway,
        items: notificationItems,
        deliveryMethod: metadata?.deliveryMethodTitle
          ? {
              zoneName: metadata.deliveryZoneName || undefined,
              methodTitle: metadata.deliveryMethodTitle,
              methodCode: metadata.deliveryMethodCode || undefined,
              estimatedDays: metadata.estimatedDeliveryDays || undefined,
              deliveryCost: deliveryFeeNum,
              freeDeliveryApplied: metadata.freeDeliveryApplied === 'true',
            }
          : undefined,
        deliveryCost: deliveryFeeNum,
        taxAmount: taxAmountNum,
        shippingAddress: {
          recipientName,
          firstName: parsedShipping?.firstName || recipientName.split(' ')[0] || '',
          lastName: parsedShipping?.lastName || recipientName.split(' ').slice(1).join(' ') || '',
          phone: shippingPhone,
          address: shippingAddressStr,
          addressLine1: parsedShipping?.addressLine1 || shippingAddressStr,
          addressLine2: parsedShipping?.addressLine2 || undefined,
          city: shippingCity,
          state: parsedShipping?.state || metadata?.state || undefined,
          postalCode: shippingPostal,
          country: parsedShipping?.country || metadata?.country || 'US',
          notes: metadata?.deliveryNotes || '',
        },
      }).catch((err) => payload.logger.error(`[OfflineCheckout] Notification error: ${err}`))
    }

    return { success: true, transactionId: transaction.id }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    payload.logger.error(`[OfflineCheckout] Error: ${errorMessage}`)
    return { success: false, error: errorMessage }
  }
}
