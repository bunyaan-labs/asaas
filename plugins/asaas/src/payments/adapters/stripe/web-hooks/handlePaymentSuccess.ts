import type { Payload } from 'payload'
import type Stripe from 'stripe'
import type { PaymentMethod } from '../../../types'
import { fromSmallestUnit } from '@/core'
import { ASAAS_SLUGS } from '../../asaas/constants'
import { notifyPaymentOrderPlaced } from '../../../utils/notifications'
import { dispatchPayablePaymentSuccess } from '../../../services/payableLifecycle.service'
import { settleStripeTransactionAndOrder } from '../../../services/createOrderRecord'
import { unpackJsonFromStripeMetadata } from '../stripeMetadata'

function mapStripePaymentMethod(stripeMethod?: string): PaymentMethod {
  const map: Record<string, PaymentMethod> = {
    card: 'card',
    apple_pay: 'apple_pay',
    google_pay: 'google_pay',
    paypal: 'paypal',
  }
  return (map[stripeMethod || ''] || 'card') as PaymentMethod
}

export async function handlePaymentSuccess({
  event,
  payload,
  stripe,
  connectedAccountId,
}: {
  event: Stripe.Event
  payload: Payload
  stripe: Stripe
  connectedAccountId?: string
  [key: string]: unknown
}) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent

  payload.logger.info(
    `[Webhook] payment_intent.succeeded | PI: ${paymentIntent.id} | Event: ${event.id}`,
  )

  let { userId, paymentGateway, ...otherMetadata } = paymentIntent.metadata ?? {}
  let invoiceBillingReason: string | null = null

  // For recurring subscription payments (especially Month 2+ renewals), pull metadata from Subscription via invoice
  if (paymentIntent.invoice) {
    try {
      const invoiceId =
        typeof paymentIntent.invoice === 'string' ? paymentIntent.invoice : paymentIntent.invoice.id
      const reqOpts = connectedAccountId ? { stripeAccount: connectedAccountId } : undefined
      const invoice = await stripe.invoices.retrieve(invoiceId!, reqOpts)
      invoiceBillingReason = (invoice as any)?.billing_reason || null

      if (invoice.subscription) {
        const subId =
          typeof invoice.subscription === 'string' ? invoice.subscription : invoice.subscription.id
        const subscription = await stripe.subscriptions.retrieve(subId, reqOpts)

        userId = userId || subscription.metadata?.userId
        paymentGateway = paymentGateway || subscription.metadata?.paymentGateway
        // For renewal cycles, strictly prefer subscription's recurring-only metadata over anything stale
        if (
          invoiceBillingReason === 'subscription_cycle' ||
          invoiceBillingReason === 'subscription_update'
        ) {
          otherMetadata = { ...otherMetadata, ...subscription.metadata }
        } else {
          otherMetadata = { ...subscription.metadata, ...otherMetadata }
        }

        payload.logger.info(
          `[Webhook] Retrieved metadata from Subscription ${subId} (billing_reason: ${invoiceBillingReason || 'initial'}) for PI ${paymentIntent.id}`,
        )
      }
    } catch (err) {
      payload.logger.error(
        `[Webhook] Failed to retrieve subscription metadata for PI ${paymentIntent.id}: ${err}`,
      )
    }
  }

  if (!userId) {
    payload.logger.info('[Webhook] Processing guest payment (no userId)')
  }

  try {
    const piCurrency = (paymentIntent.currency || 'USD').toUpperCase()
    const majorAmount = fromSmallestUnit(paymentIntent.amount, piCurrency)

    const isRenewalCycle =
      invoiceBillingReason === 'subscription_cycle' ||
      invoiceBillingReason === 'subscription_update'

    // For renewals, pull recurring-only items from subscription metadata (`otherMetadata`);
    // for initial checkouts, unpack full cart items from `paymentIntent.metadata` first.
    const rawUnpackedItems = isRenewalCycle
      ? unpackJsonFromStripeMetadata<any[]>(otherMetadata, 'items') ||
        unpackJsonFromStripeMetadata<any[]>(paymentIntent.metadata, 'subscriptionItems') ||
        unpackJsonFromStripeMetadata<any[]>(paymentIntent.metadata, 'items')
      : unpackJsonFromStripeMetadata<any[]>(paymentIntent.metadata, 'items') ||
        unpackJsonFromStripeMetadata<any[]>(otherMetadata, 'items')

    const itemsRaw = rawUnpackedItems ?? paymentIntent.metadata?.items ?? otherMetadata?.items
    const isBookingPayment = Boolean(
      !isRenewalCycle &&
      (paymentIntent.metadata?.serviceId ||
        otherMetadata?.serviceId ||
        paymentIntent.metadata?.reservationId ||
        otherMetadata?.reservationId ||
        (typeof itemsRaw === 'string' && itemsRaw.includes('services')) ||
        (Array.isArray(rawUnpackedItems) &&
          rawUnpackedItems.some((it: any) => it?.collection === 'services'))),
    )

    const isSubPayment = Boolean(
      isRenewalCycle ||
      paymentIntent.metadata?.isSubscription === 'true' ||
      otherMetadata?.isSubscription === 'true' ||
      Boolean(paymentIntent.invoice) ||
      Boolean(paymentIntent.metadata?.stripeSubscriptionId),
    )

    let parsedOrderItems: Array<{
      product?: string
      variant?: string
      title: string
      quantity: number
      price: number
      isSubscription?: boolean
      shippable?: boolean
      requiresShipping?: boolean
      thumbnail?: string | null
      variations?: string | null
    }> = []
    if (Array.isArray(rawUnpackedItems)) {
      parsedOrderItems = rawUnpackedItems.map((it: any, idx: number) => {
        if (typeof it === 'object' && it !== null) {
          return {
            product: it.id || it.docId || it.productId,
            variant: it.variantId || it.variant,
            title: it.title || it.name || `Product #${idx + 1}`,
            quantity: Number(it.quantity || 1),
            price: Number(
              it.price ?? Math.round(paymentIntent.amount / (rawUnpackedItems.length || 1)),
            ),
            ...(typeof it.isSubscription === 'boolean'
              ? { isSubscription: it.isSubscription }
              : {}),
            ...(typeof it.shippable === 'boolean' ? { shippable: it.shippable } : {}),
            ...(typeof it.requiresShipping === 'boolean'
              ? { requiresShipping: it.requiresShipping }
              : {}),
            thumbnail: it.thumbnail || it.image || null,
            variations: it.variation || it.variations || it.variantTitle || null,
          }
        }
        return {
          product: String(it),
          title: `Product #${it}`,
          quantity: 1,
          price: Math.round(paymentIntent.amount / (rawUnpackedItems.length || 1)),
        }
      })
    }

    const mergedMetadata = isRenewalCycle
      ? {
          ...otherMetadata,
          // Never reuse Month-1 delivery/shipping, one-time items, or one-time coupons on automatic renewal invoices
          deliveryCost: '0',
          taxAmount: '0',
          couponCode: '',
          discountAmount: '0',
          deliveryMethodTitle: '',
          shippingAddress: '',
          shippingAddressJson: '',
        }
      : {
          ...paymentIntent.metadata,
          ...otherMetadata,
        }

    // Transaction-First atomic settlement: idempotently creates or retrieves
    // 1 Transaction (by stripePaymentIntentId) and 1 or 2 Orders (Regular + Subscription if mixed)
    const settlement = await settleStripeTransactionAndOrder({
      payload,
      paymentIntentId: paymentIntent.id,
      amountInSmallestUnit: paymentIntent.amount,
      currency: piCurrency,
      paymentMethod: mapStripePaymentMethod(paymentIntent.payment_method_types?.[0]),
      userId: userId || null,
      customerEmail:
        paymentIntent.receipt_email ||
        paymentIntent.metadata?.guestEmail ||
        paymentIntent.metadata?.customerEmail ||
        paymentIntent.metadata?.email ||
        otherMetadata?.guestEmail ||
        otherMetadata?.customerEmail ||
        otherMetadata?.email,
      orderType: isBookingPayment ? 'booking' : isSubPayment ? 'subscription' : 'product',
      items: parsedOrderItems,
      reservationId: (paymentIntent.metadata?.reservationId || otherMetadata?.reservationId) as
        | string
        | undefined,
      serviceId: (paymentIntent.metadata?.serviceId || otherMetadata?.serviceId) as
        | string
        | undefined,
      metadata: mergedMetadata,
      connectedAccountId,
    })

    const { transaction, isNewTransaction, order: orderRecord } = settlement

    if (!isNewTransaction) {
      payload.logger.info(
        `[Webhook] Transaction ${transaction.id} already exists for PI ${paymentIntent.id}. Skipping duplicate fulfillment.`,
      )
      return
    }

    payload.logger.info(`[Webhook] ✅ Transaction ${transaction.id} fully processed`)

    if (!isRenewalCycle) {
      await dispatchPayablePaymentSuccess({
        payload,
        transactionId: String(transaction.id),
        orderId: settlement.regularOrder?.id || orderRecord?.id,
        currency: piCurrency,
        rawItems: rawUnpackedItems ?? itemsRaw,
        user: userId || null,
      }).catch((err) => payload.logger.error(`[Webhook] Payable fulfillment hook error: ${err}`))

      const appliedCouponCode = paymentIntent.metadata?.couponCode
      if (appliedCouponCode) {
        const { incrementCouponUsage } = await import('@bunyaan/payload-marketing')
        await incrementCouponUsage({
          payload,
          code: appliedCouponCode,
        }).catch((err) => payload.logger.error(`[Webhook] Coupon usage increment error: ${err}`))
      }

      // Redeem voucher if one was used
      const appliedVoucherCode = paymentIntent.metadata?.voucherCode
      const appliedVoucherAmount = paymentIntent.metadata?.voucherAmount
      if (appliedVoucherCode && appliedVoucherAmount) {
        const piCurrency = (paymentIntent.currency || 'usd').toUpperCase()
        try {
          const { redeemVoucher, getMarketingSettings } = await import('@bunyaan/payload-marketing')
          const { fromSmallestUnit } = await import('../../../../core/utils/currency')
          const amountInMajor = fromSmallestUnit(Number(appliedVoucherAmount) || 0, piCurrency)
          const marketingSettings = await getMarketingSettings(payload)
          await redeemVoucher({
            payload,
            code: appliedVoucherCode,
            voucherId: paymentIntent.metadata?.voucherId,
            amount: amountInMajor,
            userId: userId || undefined,
            orderCollection: marketingSettings.defaultOrdersCollectionSlug,
            orderId: settlement.regularOrder?.id || orderRecord?.id,
            currency: piCurrency,
          })
        } catch (err) {
          payload.logger.error(`[Webhook] Voucher redemption error: ${err}`)
        }
      }
    }

    let customerEmail =
      paymentIntent.receipt_email ||
      paymentIntent.metadata?.customerEmail ||
      paymentIntent.metadata?.guestEmail ||
      paymentIntent.metadata?.email ||
      otherMetadata?.customerEmail ||
      otherMetadata?.guestEmail ||
      otherMetadata?.email

    if (!customerEmail && (transaction as any)?.user) {
      const txUserId =
        typeof (transaction as any).user === 'object'
          ? (transaction as any).user.id
          : (transaction as any).user
      if (txUserId) {
        const u: any = await payload
          .findByID({
            collection: 'users' as any,
            id: String(txUserId),
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null)
        if (u?.email) customerEmail = u.email
      }
    }

    // Only send fallback email notification here if no regular/product Order was created
    // (because Orders.afterChange dispatches notifyOrderPlaced upon Order creation,
    //  and subscription-only orders receive their dedicated Subscription Activation Email).
    const anyOrderCreated = Boolean(orderRecord?.created || settlement.subscriptionOrder?.created)
    const shouldSkipFallbackEmail =
      isSubPayment && (!settlement.regularItems || settlement.regularItems.length === 0)
    if (!isBookingPayment && !shouldSkipFallbackEmail && customerEmail && !anyOrderCreated) {
      let notificationItems: Array<{
        title: string
        quantity: number
        price: number
        thumbnail?: string | null
        variations?: string | null
      }> = []
      const fallbackRawItems =
        unpackJsonFromStripeMetadata<any[]>(paymentIntent.metadata, 'items') ||
        unpackJsonFromStripeMetadata<any[]>(otherMetadata, 'items')
      if (Array.isArray(fallbackRawItems)) {
        notificationItems = fallbackRawItems.map((it: any, idx: number) => {
          if (typeof it === 'object' && it !== null) {
            return {
              title: it.title || it.name || `Product #${idx + 1}`,
              quantity: Number(it.quantity || 1),
              price: Number(
                typeof it.price === 'number'
                  ? fromSmallestUnit(it.price, piCurrency) / Math.max(1, Number(it.quantity || 1))
                  : majorAmount / (fallbackRawItems.length || 1),
              ),
              thumbnail: it.thumbnail || it.image || null,
              variations: it.variation || it.variations || it.variantTitle || null,
            }
          }
          return {
            title: `Product #${it}`,
            quantity: 1,
            price: Number(majorAmount / (fallbackRawItems.length || 1)),
          }
        })
      }
      if (notificationItems.length === 0) {
        notificationItems = [
          {
            title: paymentIntent.metadata?.label || otherMetadata?.label || 'Online Purchase',
            quantity: 1,
            price: majorAmount,
          },
        ]
      }

      const parsedShipping =
        unpackJsonFromStripeMetadata<any>(paymentIntent.metadata, 'shippingAddressJson') ||
        unpackJsonFromStripeMetadata<any>(otherMetadata, 'shippingAddressJson')

      const recipientName =
        paymentIntent.metadata?.recipientName ||
        otherMetadata?.recipientName ||
        (parsedShipping ? `${parsedShipping.firstName} ${parsedShipping.lastName}`.trim() : '') ||
        'Customer'
      const shippingAddressStr =
        paymentIntent.metadata?.shippingAddress ||
        otherMetadata?.shippingAddress ||
        (parsedShipping
          ? `${parsedShipping.addressLine1}${parsedShipping.addressLine2 ? `, ${parsedShipping.addressLine2}` : ''}`
          : '')
      const shippingPhone =
        paymentIntent.metadata?.phone || otherMetadata?.phone || parsedShipping?.phone || ''
      const shippingCity =
        paymentIntent.metadata?.city || otherMetadata?.city || parsedShipping?.city || ''
      const shippingPostal =
        paymentIntent.metadata?.postalCode ||
        otherMetadata?.postalCode ||
        parsedShipping?.postalCode ||
        ''

      const deliveryCostStr = paymentIntent.metadata?.deliveryCost || otherMetadata?.deliveryCost
      const deliveryFeeNum = deliveryCostStr
        ? fromSmallestUnit(parseFloat(deliveryCostStr) || 0, piCurrency)
        : 0
      const taxAmountStr = paymentIntent.metadata?.taxAmount || otherMetadata?.taxAmount
      const taxAmountNum = taxAmountStr
        ? fromSmallestUnit(parseFloat(taxAmountStr) || 0, piCurrency)
        : 0

      const deliveryMethodTitle =
        paymentIntent.metadata?.deliveryMethodTitle || otherMetadata?.deliveryMethodTitle
      const deliveryZoneName =
        paymentIntent.metadata?.deliveryZoneName || otherMetadata?.deliveryZoneName
      const estimatedDeliveryDays =
        paymentIntent.metadata?.estimatedDeliveryDays || otherMetadata?.estimatedDeliveryDays

      await notifyPaymentOrderPlaced({
        payload,
        orderId: String(transaction.id),
        reference: (transaction as any).reference || String(transaction.id).slice(-8),
        customerName: recipientName,
        customerEmail,
        amount: majorAmount,
        currency: piCurrency,
        paymentMethod: mapStripePaymentMethod(paymentIntent.payment_method_types?.[0]),
        paymentGateway: 'stripe',
        items: notificationItems,
        deliveryMethod: deliveryMethodTitle
          ? {
              zoneName: deliveryZoneName || undefined,
              methodTitle: deliveryMethodTitle,
              estimatedDays: estimatedDeliveryDays || undefined,
              deliveryCost: deliveryFeeNum,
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
          state: parsedShipping?.state || undefined,
          postalCode: shippingPostal,
          country: parsedShipping?.country || 'US',
        },
      }).catch((err) => payload.logger.error(`[Webhook] notifyOrderPlaced error: ${err}`))
    }
  } catch (error) {
    payload.logger.error(`[Webhook] ❌ Failed to process payment_intent.succeeded: ${error}`)
  }
}
