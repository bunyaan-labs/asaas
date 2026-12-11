'use server'

import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { callStripe } from './stripeProxy.action'
import type Stripe from 'stripe'
import { fromSmallestUnit } from '@/core'
import type {
  AdapterBaseArgs,
  PaymentMethod,
  PaymentSuccessData,
  SplitOrderSummary,
  VerifyResult,
} from '../../types'
import {
  linkSubscriptionToOrder,
  settleStripeTransactionAndOrder,
} from '../../services/createOrderRecord'
import { dispatchPayablePaymentSuccess } from '../../services/payableLifecycle.service'
import { ASAAS_SLUGS } from '../asaas/constants'
import { generateSubscriptionKey } from '../../collections/Subscriptions'
import { sendSubscriptionActivationEmail } from '../../utils/sendSubscriptionEmail'
import { signPortalToken } from '../../utils/portalToken'
import { unpackJsonFromStripeMetadata } from './stripeMetadata'

function mapStripeMethod(stripeMethod?: string): PaymentMethod {
  const map: Record<string, PaymentMethod> = {
    card: 'card',
    apple_pay: 'apple_pay',
    google_pay: 'google_pay',
    paypal: 'paypal',
  }
  return (map[stripeMethod || ''] || 'card') as PaymentMethod
}

export interface VerifyStripePaymentInput {
  paymentIntentId: string
  amount: number
  currency: string
}

export interface VerifyStripePaymentResult {
  success: boolean
  amount?: number
  currency?: string
  paymentIntent?: Stripe.PaymentIntent
  error?: string
}

/**
 * [SERVER] Verifies a Stripe PaymentIntent is genuine **after** the browser
 * reports success, confirms the financial details match what the server
 * expects, and ensures an official Order record with a clean human reference (ORD-XXXXXX)
 * is immediately available for the confirmation page.
 */
export async function stripeVerifyAndRecord(
  reference: string,
  args: AdapterBaseArgs,
): Promise<VerifyResult> {
  if (!reference || !reference.startsWith('pi_')) {
    return {
      success: false,
      error: 'INVALID_REFERENCE: Expected a Stripe PaymentIntent ID (pi_...)',
    }
  }

  const stripeAmount = Math.round(args.amount)

  const result = await verifyStripePayment({
    paymentIntentId: reference,
    amount: stripeAmount,
    currency: args.currency,
  })

  if (!result.success || !result.paymentIntent) {
    return { success: false, error: result.error }
  }

  const pi = result.paymentIntent
  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  const isSub = Boolean(
    args.isSubscription === true ||
    pi.metadata?.isSubscription === 'true' ||
    Boolean(pi.metadata?.stripeSubscriptionId),
  )

  const subInterval = isSub
    ? args.subscriptionInterval || (pi.metadata?.subscriptionInterval as any) || 'month'
    : undefined

  const itemsRaw = pi.metadata?.items || args.metadata?.items
  const isBookingPayment = Boolean(
    pi.metadata?.serviceId ||
    args.metadata?.serviceId ||
    pi.metadata?.reservationId ||
    args.metadata?.reservationId ||
    (typeof itemsRaw === 'string' && itemsRaw.includes('services')),
  )

  const effectiveUserId = user?.id || pi.metadata?.userId || null
  const effectiveEmail =
    pi.metadata?.guestEmail ||
    pi.metadata?.customerEmail ||
    pi.metadata?.email ||
    pi.receipt_email ||
    user?.email ||
    null

  // Parse items from metadata (supporting both plain JSON and Stripe-chunked items keys)
  let parsedItems: any[] =
    unpackJsonFromStripeMetadata<any[]>(pi.metadata, 'items') ||
    unpackJsonFromStripeMetadata<any[]>(args.metadata, 'items') ||
    []
  if (!Array.isArray(parsedItems)) parsedItems = []
  if (parsedItems.length === 0 && (args.metadata?.productId || pi.metadata?.productId)) {
    parsedItems = [
      {
        product: args.metadata?.productId || pi.metadata?.productId,
        quantity: 1,
      },
    ]
  }

  // Force server-verified coupon fields exclusively from Stripe PaymentIntent metadata
  const mergedMetadata: Record<string, any> = {
    ...pi.metadata,
    ...args.metadata,
    ...(args.label && !pi.metadata?.label ? { label: args.label } : {}),
    productId: args.metadata?.productId || pi.metadata?.productId,
    productTitle: args.metadata?.productTitle || pi.metadata?.productTitle || args.label,
    couponCode: pi.metadata?.couponCode || '',
    discountAmount: pi.metadata?.discountAmount || '0',
  }

  // Transaction-First atomic settlement: creates/reuses 1 Transaction and splits into
  // 2 Orders (Regular Product Order + Subscription Order) whenever a cart mixes both types
  const settlement = await settleStripeTransactionAndOrder({
    payload,
    paymentIntentId: pi.id,
    amountInSmallestUnit: pi.amount,
    currency: pi.currency,
    paymentMethod: mapStripeMethod(pi.payment_method_types?.[0]),
    userId: effectiveUserId,
    customerEmail: effectiveEmail,
    orderType: isBookingPayment ? 'booking' : isSub ? 'subscription' : 'product',
    items: parsedItems,
    reservationId: (args.metadata?.reservationId || pi.metadata?.reservationId) as
      | string
      | undefined,
    serviceId: (args.metadata?.serviceId || pi.metadata?.serviceId) as string | undefined,
    metadata: mergedMetadata,
  })

  // Run payable fulfillment (e.g., inventory deduction) & coupon usage increment strictly once per transaction
  if (settlement.isNewTransaction) {
    await dispatchPayablePaymentSuccess({
      payload,
      transactionId: String(settlement.transaction.id),
      orderId: settlement.regularOrder?.id || settlement.order?.id,
      currency: (pi.currency || args.currency || 'USD').toUpperCase(),
      rawItems: parsedItems,
      user: effectiveUserId,
    }).catch((err) =>
      payload.logger.error(`[verifyStripePayment] Payable fulfillment hook error: ${err}`),
    )

    if (pi.metadata?.couponCode) {
      const { incrementCouponUsage } = await import('@bunyaan/payload-marketing')
      await incrementCouponUsage({
        payload,
        code: pi.metadata.couponCode,
      }).catch((err) =>
        payload.logger.error(`[verifyStripePayment] Coupon usage increment error: ${err}`),
      )
    }

    // Redeem voucher if one was used
    if (pi.metadata?.voucherCode && pi.metadata?.voucherAmount) {
      try {
        const { redeemVoucher, getMarketingSettings } = await import('@bunyaan/payload-marketing')
        const { fromSmallestUnit } = await import('../../../core/utils/currency')
        const piCurrency = (pi.currency || args.currency || 'USD').toUpperCase()
        const amountInMajor = fromSmallestUnit(Number(pi.metadata.voucherAmount) || 0, piCurrency)
        const marketingSettings = await getMarketingSettings(payload)
        await redeemVoucher({
          payload,
          code: pi.metadata.voucherCode,
          voucherId: pi.metadata.voucherId,
          amount: amountInMajor,
          userId: effectiveUserId || undefined,
          orderCollection: marketingSettings.defaultOrdersCollectionSlug,
          orderId: settlement.regularOrder?.id || settlement.order?.id,
          currency: piCurrency,
        })
      } catch (err) {
        payload.logger.error(`[verifyStripePayment] Voucher redemption error: ${err}`)
      }
    }
  }

  // Ensure Subscription record, 32-char key, Order link, Portal URL, and Guest/User activation email
  let subscriptionKey: string | undefined
  let subscriptionId: string | undefined
  let portalUrl: string | undefined
  const settledSubItems =
    settlement.subscriptionItems && settlement.subscriptionItems.length > 0
      ? settlement.subscriptionItems
      : parsedItems.filter((it: any) => it?.isSubscription === true)
  const effectiveSubItems = settledSubItems.length > 0 ? settledSubItems : parsedItems

  if (isSub) {
    try {
      const stripeSubId = (
        pi.metadata?.stripeSubscriptionId ||
        pi.metadata?.subscriptionId ||
        ''
      ).trim()
      const stripeCustId = (
        typeof pi.customer === 'string'
          ? pi.customer
          : (pi.customer as any)?.id || pi.metadata?.stripeCustomerId || ''
      ).trim()
      const firstSubItem = effectiveSubItems[0]
      const prodId = (
        firstSubItem?.product ||
        firstSubItem?.productId ||
        firstSubItem?.docId ||
        firstSubItem?.id ||
        args.metadata?.productId ||
        pi.metadata?.productId ||
        ''
      )
        .toString()
        .trim()
      const cleanEmail = effectiveEmail ? effectiveEmail.trim().toLowerCase() : ''

      const currUpper = (pi.currency || args.currency || 'USD').toUpperCase()
      const deliverySmallest = Number(mergedMetadata.deliveryCost || 0) || 0
      const taxSmallest = Number(mergedMetadata.taxAmount || 0) || 0
      const recurringSmallest =
        typeof settlement.recurringAmountSmallest === 'number' &&
        settlement.recurringAmountSmallest > 0
          ? settlement.recurringAmountSmallest
          : Math.max(0, pi.amount - deliverySmallest - taxSmallest)
      const subscriptionAmountMajor = fromSmallestUnit(recurringSmallest, currUpper)

      const subscriptionItemsSummary = effectiveSubItems
        .filter((it: any) => it && typeof it === 'object')
        .map((it: any) => ({
          id: String(it.product || it.productId || it.docId || it.id || ''),
          title: String(it.title || 'Subscription')
            .replace(/\s+x\d+$/i, '')
            .trim(),
          variantTitle: it.variantTitle || null,
          quantity: Math.max(1, Number(it.quantity || 1)),
          amountMajor:
            typeof it.lineSmallestAmount === 'number'
              ? fromSmallestUnit(it.lineSmallestAmount, currUpper)
              : typeof it.price === 'number'
                ? fromSmallestUnit(it.price, currUpper)
                : undefined,
        }))

      const linkedSubOrderId =
        settlement.subscriptionOrder?.id || settlement.order?.doc?.id || undefined

      let subDoc: any = null

      if (stripeSubId) {
        const byStripeSub = await payload.find({
          collection: ASAAS_SLUGS.subscriptions,
          where: { stripeSubscriptionId: { equals: stripeSubId } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
        subDoc = byStripeSub.docs[0] || null
      }

      if (!subDoc && stripeSubId && (effectiveUserId || cleanEmail)) {
        const generatedKey = generateSubscriptionKey()
        subDoc = await payload.create({
          collection: ASAAS_SLUGS.subscriptions,
          data: {
            stripeSubscriptionId: stripeSubId,
            ...(stripeCustId ? { stripeCustomerId: stripeCustId } : {}),
            ...(prodId ? { product: prodId } : {}),
            ...(effectiveUserId ? { user: effectiveUserId } : {}),
            ...(!effectiveUserId && cleanEmail ? { guestEmail: cleanEmail } : {}),
            subscriptionKey: generatedKey,
            status: 'active',
            amount: subscriptionAmountMajor,
            currency: currUpper as any,
            interval: (subInterval || 'month') as any,
            paymentGateway: 'stripe',
            currentPeriodStart: new Date().toISOString(),
            ...(linkedSubOrderId ? { order: linkedSubOrderId } : {}),
            metadata: {
              ...mergedMetadata,
              ...(subscriptionItemsSummary.length > 0
                ? { subscriptionItems: subscriptionItemsSummary }
                : {}),
              activationEmailSent: 'true',
            },
          } as any,
          overrideAccess: true,
        })

        // Send activation email with 32-char key + Stripe Customer Portal button (only once)
        sendSubscriptionActivationEmail({ payload, subscription: subDoc }).catch((err) =>
          payload.logger.error(
            `[verifyStripePayment] Failed to send subscription email: ${err?.message}`,
          ),
        )
      } else if (!subDoc) {
        const orClauses: any[] = []
        if (effectiveUserId) orClauses.push({ user: { equals: effectiveUserId } })
        if (cleanEmail) orClauses.push({ guestEmail: { equals: cleanEmail } })
        if (orClauses.length > 0) {
          const existingSubs = await payload.find({
            collection: ASAAS_SLUGS.subscriptions,
            where: { or: orClauses },
            sort: '-createdAt',
            limit: 1,
            depth: 0,
            overrideAccess: true,
          })
          subDoc = existingSubs.docs[0] || null
        }
      }

      if (subDoc) {
        subscriptionId = String(subDoc.id)
        subscriptionKey = subDoc.subscriptionKey || undefined

        if (effectiveUserId) {
          portalUrl = `/api/stripe/portal?subId=${encodeURIComponent(subscriptionId)}`
        } else {
          const portalEmail = (subDoc.guestEmail || effectiveEmail || '').trim().toLowerCase()
          if (portalEmail) {
            const token = signPortalToken({
              email: portalEmail,
              subscriptionId,
              expiresInHours: 24 * 365 * 5,
            })
            portalUrl = `/api/stripe/portal?token=${encodeURIComponent(token)}`
          }
        }

        if (linkedSubOrderId) {
          await linkSubscriptionToOrder({
            payload,
            subscriptionId,
            transactionId: String(settlement.transaction.id),
          }).catch(() => null)
        }
      }
    } catch (subErr: any) {
      payload.logger.warn(
        `[verifyStripePayment] Subscription sync notice: ${subErr?.message || subErr}`,
      )
    }
  }

  const enrichedOrders: SplitOrderSummary[] | undefined = settlement.orders?.map((ord) =>
    ord.orderType === 'subscription'
      ? {
          ...ord,
          ...(subInterval ? { subscriptionInterval: subInterval } : {}),
          ...(subscriptionKey ? { subscriptionKey } : {}),
          ...(subscriptionId ? { subscriptionId } : {}),
          ...(portalUrl ? { portalUrl } : {}),
        }
      : ord,
  )

  const orderRef = settlement.order?.reference || reference
  const orderId = settlement.order?.id || reference

  return {
    success: true,
    reference: orderRef,
    paymentReference: pi.id,
    orderRef,
    orderId,
    ...(enrichedOrders && enrichedOrders.length > 0 ? { orders: enrichedOrders } : {}),
    isSubscription: isSub,
    subscriptionInterval: subInterval,
    subscriptionKey,
    subscriptionId,
    portalUrl,
    customerEmail: effectiveEmail ? effectiveEmail.trim().toLowerCase() : undefined,
    methodLabel: 'Stripe · Card',
  }
}

/**
 * [SERVER] Resolves full order & subscription confirmation details when Stripe redirects back
 * via `return_url` (e.g. after 3D Secure verification with `?payment_intent=pi_...`).
 */
export async function resolveConfirmationByPaymentIntent(
  paymentIntentId: string,
): Promise<{ success: boolean; data?: PaymentSuccessData; error?: string }> {
  const cleanedId = (paymentIntentId || '').trim()
  if (!cleanedId || !cleanedId.startsWith('pi_')) {
    return { success: false, error: 'INVALID_PAYMENT_INTENT' }
  }

  const retrieveRes = await callStripe('paymentIntents.retrieve', [cleanedId])
  if (retrieveRes.status !== 200 || !retrieveRes.data) {
    return { success: false, error: retrieveRes.message || 'Could not retrieve payment.' }
  }

  const pi = retrieveRes.data as Stripe.PaymentIntent
  if (pi.status !== 'succeeded' && pi.status !== 'processing') {
    return { success: false, error: `Payment status is "${pi.status}".` }
  }

  const isSub = Boolean(
    pi.metadata?.isSubscription === 'true' || Boolean(pi.metadata?.stripeSubscriptionId),
  )

  const verified = await stripeVerifyAndRecord(cleanedId, {
    amount: pi.amount,
    currency: pi.currency,
    label: pi.metadata?.productTitle || pi.metadata?.label || 'Order',
    metadata: pi.metadata as Record<string, string>,
    isSubscription: isSub,
    subscriptionInterval: isSub ? (pi.metadata?.subscriptionInterval as any) || 'month' : undefined,
  })

  if (!verified.success) {
    return { success: false, error: verified.error }
  }

  const rawUnpackedItems = unpackJsonFromStripeMetadata<any[]>(pi.metadata, 'items')
  let summaryItems: Array<{
    title: string
    quantity: number
    variantTitle?: string | null
    price?: number
  }> = []
  if (Array.isArray(rawUnpackedItems)) {
    summaryItems = rawUnpackedItems
      .filter((it: any) => it && typeof it === 'object')
      .map((it: any) => ({
        title: String(it.title || 'Product')
          .replace(/\s+x\d+$/i, '')
          .trim(),
        quantity: Math.max(1, Number(it.quantity || 1)),
        variantTitle: it.variantTitle || null,
        price: typeof it.price === 'number' ? it.price : undefined,
      }))
  }

  const derivedLabel =
    pi.metadata?.productTitle ||
    (pi.metadata?.label && !/^Order \(\d+ items?\)$/i.test(pi.metadata.label)
      ? pi.metadata.label
      : summaryItems
          .map((it) => {
            const base = it.variantTitle ? `${it.title} (${it.variantTitle})` : it.title
            return it.quantity > 1 ? `${base} ×${it.quantity}` : base
          })
          .join(', ')) ||
    pi.metadata?.label ||
    'Order'

  return {
    success: true,
    data: {
      reference: verified.orderRef || verified.reference || cleanedId,
      paymentReference: verified.paymentReference || cleanedId,
      orderId: verified.orderId,
      orderRef: verified.orderRef,
      orders: verified.orders,
      amount: pi.amount,
      currency: pi.currency,
      label: derivedLabel,
      items: summaryItems.length > 0 ? summaryItems : undefined,
      method: verified.methodLabel || 'Stripe · Card',
      isSubscription: verified.isSubscription,
      subscriptionInterval: verified.subscriptionInterval,
      subscriptionKey: verified.subscriptionKey,
      subscriptionId: verified.subscriptionId,
      portalUrl: verified.portalUrl,
      customerEmail: verified.customerEmail,
    },
  }
}

async function verifyStripePayment(
  input: VerifyStripePaymentInput,
): Promise<VerifyStripePaymentResult> {
  const { paymentIntentId, amount, currency } = input

  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  const cleanedId = (paymentIntentId || '').trim()

  if (!cleanedId || !cleanedId.startsWith('pi_')) {
    return { success: false, error: 'INVALID_INPUT: Invalid PaymentIntent ID format.' }
  }

  if (!amount || amount <= 0) {
    return { success: false, error: 'INVALID_INPUT: Expected amount is invalid.' }
  }

  if (!currency) {
    return { success: false, error: 'INVALID_INPUT: Expected currency is required.' }
  }

  const verifyRes = await callStripe('paymentIntents.retrieve', [cleanedId])

  if (verifyRes.status !== 200 || !verifyRes.data) {
    payload.logger.error(
      `[verifyStripePayment] PI retrieval failed for ${cleanedId}: ${verifyRes.message || 'Unknown error'}`,
    )
    return {
      success: false,
      error: verifyRes.message || 'STRIPE_ERROR: Could not verify payment with Stripe.',
    }
  }

  const paymentIntent = verifyRes.data as Stripe.PaymentIntent

  // 1. Verify payment status (allow 'succeeded' or 'processing')
  if (paymentIntent.status !== 'succeeded' && paymentIntent.status !== 'processing') {
    payload.logger.warn(
      `[verifyStripePayment] PI ${cleanedId} status is "${paymentIntent.status}", not "succeeded" or "processing"`,
    )
    return {
      success: false,
      error: `PAYMENT_NOT_CONFIRMED: Payment status is "${paymentIntent.status}".`,
    }
  }

  // 2. Verify amount (passed directly in smallest units)
  if (paymentIntent.amount !== amount) {
    payload.logger.error(
      `[verifyStripePayment] Security Alert: Payment amount mismatch for PI ${paymentIntentId}. Expected: ${amount}, Got: ${paymentIntent.amount}`,
    )
    return {
      success: false,
      error: 'SECURITY_ERROR: Payment amount does not match expected amount.',
    }
  }

  // 3. Verify currency
  if (paymentIntent.currency.toLowerCase() !== currency.toLowerCase()) {
    payload.logger.error(
      `[verifyStripePayment] Security Alert: Payment currency mismatch for PI ${paymentIntentId}. Expected: ${currency.toLowerCase()}, Got: ${paymentIntent.currency.toLowerCase()}`,
    )
    return {
      success: false,
      error: 'SECURITY_ERROR: Payment currency does not match expected currency.',
    }
  }

  // 4. Verify user ownership if registered
  const piUserId = paymentIntent.metadata?.userId
  if (piUserId) {
    if (!user || piUserId !== user.id) {
      payload.logger.warn(
        `[verifyStripePayment] User ${user?.id || 'Guest'} tried to claim PI owned by ${piUserId}`,
      )
      return { success: false, error: 'FORBIDDEN: This payment does not belong to you.' }
    }
  }

  return {
    success: true,
    amount: paymentIntent.amount,
    currency: paymentIntent.currency.toUpperCase(),
    paymentIntent,
  }
}
