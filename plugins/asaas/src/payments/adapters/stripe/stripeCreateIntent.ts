'use server'

import { toSmallestUnit } from '@/core'
import type { AdapterBaseArgs, CreateIntentResult } from '../../types'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { callStripe } from './stripeProxy.action'
import type { PaymentGateway } from '../../types'
import type Stripe from 'stripe'
import { validatePricingOrFallback } from '../../utils/pricing'
import { RateLimiters } from '../../../core/middleware'
import { getClientIp } from '../../../core/middleware/rateLimiter'
import type { PayableItem } from '../../types/payable'
import {
  packJsonToStripeMetadata,
  sanitizeStripeMetadata,
  unpackJsonFromStripeMetadata,
} from './stripeMetadata'
import {
  resolveStripePaymentRequestGeo,
  STRIPE_GEO_BLOCKED_ERROR_CODE,
  STRIPE_GEO_BLOCKED_MESSAGE,
} from '../../utils/stripeGeoCompliance'

interface CreatePaymentIntentInput {
  amount: number
  currency: string
  paymentGateway?: PaymentGateway
  metadata: Record<string, string>
  receiptEmail?: string
  isSubscription?: boolean
  subscriptionInterval?: 'month' | 'year' | 'week' | 'day'
}

interface CreatePaymentIntentResult {
  success: boolean
  clientSecret?: string
  paymentIntentId?: string
  error?: string
}

/**
 * [SERVER] Creates a Stripe PaymentIntent via the existing server action.
 *
 * Wraps `createPaymentIntent` so the StripeAdapter doesn't need to know
 * about the underlying implementation — it just calls this function.
 */
export async function stripeCreateIntent(args: AdapterBaseArgs): Promise<CreateIntentResult> {
  const stripeAmount = Math.round(args.amount)

  const customerEmail =
    args.metadata?.customerEmail || args.metadata?.email || args.metadata?.receiptEmail || undefined

  const result = await createPaymentIntent({
    amount: stripeAmount,
    currency: args.currency,
    paymentGateway: 'stripe',
    metadata: {
      label: args.label ?? '',
      ...args.metadata,
    },
    receiptEmail: customerEmail,
    isSubscription: args.isSubscription,
    subscriptionInterval: args.subscriptionInterval,
  })

  return {
    success: result.success,
    clientSecret: result.clientSecret,
    intentId: result.paymentIntentId,
    error: result.error,
  }
}

async function createPaymentIntent(
  input: CreatePaymentIntentInput,
): Promise<CreatePaymentIntentResult> {
  const {
    amount,
    currency,
    paymentGateway = 'stripe',
    metadata,
    receiptEmail,
    isSubscription,
    subscriptionInterval,
  } = input

  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  // Rate limit payment intent creation (10 per minute per user/IP)
  try {
    const rateLimitKey = user?.id ? `user:${user.id}` : `ip:${await getClientIp()}`
    await RateLimiters.payment.consume(rateLimitKey)
  } catch (error: any) {
    if (error?.code === 'ASAAS_6001') {
      return {
        success: false,
        error: 'RATE_LIMITED: Too many payment attempts. Please wait a moment and try again.',
      }
    }
    // Log but don't block on rate limit errors
    payload.logger.warn(`[Stripe] Rate limit check failed: ${error?.message}`)
  }

  if (!currency) {
    return { success: false, error: 'CURRENCY_REQUIRED: Currency is required.' }
  }

  if (!metadata || (!metadata.items && !unpackJsonFromStripeMetadata(metadata, 'items'))) {
    return { success: false, error: 'METADATA_REQUIRED: Metadata with items list is required.' }
  }

  if (paymentGateway !== 'stripe') {
    return { success: false, error: `INVALID_GATEWAY: Only 'stripe' is supported here.` }
  }

  if (!amount || amount <= 0) {
    return {
      success: false,
      error: `INVALID_AMOUNT: The amount must be greater than 0.`,
    }
  }

  const geoCheck = await resolveStripePaymentRequestGeo(headers, metadata)
  if (!geoCheck.allowed) {
    return {
      success: false,
      error: `${STRIPE_GEO_BLOCKED_ERROR_CODE}: ${STRIPE_GEO_BLOCKED_MESSAGE}`,
    }
  }

  // Server-side price verification
  let authoritativeAmount = amount
  let validatedPayableItems: PayableItem[] = []
  let validatedCouponCode: string | undefined
  let validatedDiscountSmallest = 0
  let validatedVoucherCode: string | undefined
  let validatedVoucherId: string | undefined
  let validatedVoucherSmallest = 0
  try {
    const parsedItems = unpackJsonFromStripeMetadata<any[]>(metadata, 'items')
    if (Array.isArray(parsedItems) && parsedItems.length > 0) {
      let parsedRatesSnapshot: Record<string, number> | undefined
      if (metadata.ratesSnapshot) {
        try {
          parsedRatesSnapshot = JSON.parse(metadata.ratesSnapshot)
        } catch {
          parsedRatesSnapshot = undefined
        }
      }
      const priceCheck = await validatePricingOrFallback({
        payload,
        user,
        amount,
        currency,
        items: parsedItems,
        deliveryFeeInSmallestUnit: Number(metadata.deliveryCost || 0) || 0,
        taxAmountInSmallestUnit: Number(metadata.taxAmount || 0) || 0,
        couponCode: metadata.couponCode,
        voucherCode: metadata.voucherCode,
        ratesSnapshot: parsedRatesSnapshot,
      })

      if (!priceCheck.valid) {
        return { success: false, error: priceCheck.error || 'Cart price verification failed.' }
      }
      if (typeof priceCheck.calculatedAmount === 'number') {
        authoritativeAmount = priceCheck.calculatedAmount
      }
      if (Array.isArray(priceCheck.payableItems)) {
        validatedPayableItems = priceCheck.payableItems
      }
      if (priceCheck.couponCode) {
        validatedCouponCode = priceCheck.couponCode
        validatedDiscountSmallest = Math.max(
          0,
          Math.round(priceCheck.discountAmountInSmallestUnit || 0),
        )
      }
      if (priceCheck.voucherCode) {
        validatedVoucherCode = priceCheck.voucherCode
        validatedVoucherId = priceCheck.voucherId
        validatedVoucherSmallest = Math.max(
          0,
          Math.round(priceCheck.voucherAmountInSmallestUnit || 0),
        )
      }
    }
  } catch {
    // Non-JSON items metadata fallback
  }

  // Never trust any client-supplied discountAmount; keep only server-validated coupon/voucher metadata
  const sanitizedInputMetadata: Record<string, string> = { ...metadata }
  delete sanitizedInputMetadata.couponCode
  delete sanitizedInputMetadata.discountAmount
  delete sanitizedInputMetadata.voucherCode
  delete sanitizedInputMetadata.voucherId
  delete sanitizedInputMetadata.voucherAmount
  if (validatedCouponCode) {
    sanitizedInputMetadata.couponCode = validatedCouponCode
    sanitizedInputMetadata.discountAmount = String(validatedDiscountSmallest)
  }
  if (validatedVoucherCode) {
    sanitizedInputMetadata.voucherCode = validatedVoucherCode
    if (validatedVoucherId) {
      sanitizedInputMetadata.voucherId = validatedVoucherId
    }
    sanitizedInputMetadata.voucherAmount = String(validatedVoucherSmallest)
  }

  try {
    const normalizedEmail = (
      receiptEmail ||
      user?.email ||
      metadata?.guestEmail ||
      metadata?.customerEmail ||
      metadata?.email ||
      ''
    )
      .trim()
      .toLowerCase()

    const subPayableItems = validatedPayableItems.filter(
      (item) => item.type === 'subscription' || item.metadata?.isSubscription === true,
    )
    const regularPayableItems = validatedPayableItems.filter(
      (item) => !(item.type === 'subscription' || item.metadata?.isSubscription === true),
    )

    // Stripe requires all items within a single Subscription to share the exact same billing interval
    const uniqueIntervals = Array.from(
      new Set(
        subPayableItems.map(
          (item) =>
            ((item.metadata?.subscriptionInterval as string) || subscriptionInterval || 'month') as
              | 'day'
              | 'week'
              | 'month'
              | 'year',
        ),
      ),
    )

    if (uniqueIntervals.length > 1) {
      return {
        success: false,
        error:
          'MIXED_SUBSCRIPTION_INTERVALS: Subscriptions with different billing cycles (e.g. Monthly and Yearly) cannot be combined in a single checkout.',
      }
    }

    const isRecurring =
      subPayableItems.length > 0 || (validatedPayableItems.length === 0 && isSubscription === true)

    if (isRecurring) {
      const resolvedInterval = uniqueIntervals[0] || subscriptionInterval || 'month'
      const deliverySmallest = Number(metadata.deliveryCost || 0) || 0
      const taxSmallest = Number(metadata.taxAmount || 0) || 0
      const oneTimeFees = Math.max(0, Math.round(deliverySmallest + taxSmallest))

      let recurringAmount = 0
      if (subPayableItems.length > 0) {
        recurringAmount = subPayableItems.reduce(
          (sum, it) => sum + Math.round(it.unitAmount) * Math.max(1, it.quantity),
          0,
        )
      } else {
        recurringAmount =
          oneTimeFees > 0 && authoritativeAmount > oneTimeFees
            ? authoritativeAmount - oneTimeFees
            : authoritativeAmount
      }

      const preDiscountTotal = authoritativeAmount + validatedDiscountSmallest
      const oneTimeAmount = Math.max(0, preDiscountTotal - recurringAmount)

      const recurringItemsPayload =
        subPayableItems.length > 0
          ? subPayableItems.map((it) => ({
              productId: it.id,
              title: it.subtitle ? `${it.title} (${it.subtitle})` : it.title,
              unitAmount: Math.round(it.unitAmount),
              quantity: Math.max(1, it.quantity),
              interval: resolvedInterval,
            }))
          : [
              {
                productId: metadata.productId,
                title: metadata.productTitle || metadata.label || 'Subscription',
                unitAmount: recurringAmount,
                quantity: 1,
                interval: resolvedInterval,
              },
            ]

      const oneTimeItemsPayload = regularPayableItems.map((it) => ({
        productId: it.id,
        title: it.subtitle ? `${it.title} (${it.subtitle})` : it.title,
        unitAmount: Math.round(it.unitAmount),
        quantity: Math.max(1, it.quantity),
      }))

      // Subscription-level metadata stores ONLY recurring items so future renewals
      // never re-trigger one-time regular product orders, physical shipping, or one-time coupons.
      const compactRecurringMetaItems = recurringItemsPayload.map((it) => ({
        collection: 'products',
        id: String(it.productId || ''),
        title: it.title.slice(0, 80),
        price: it.unitAmount * it.quantity,
        quantity: it.quantity,
        isSubscription: true,
        subscriptionInterval: resolvedInterval,
      }))

      const subscriptionMetadata = sanitizeStripeMetadata({
        userId: user?.id ? String(user.id) : '',
        ...(normalizedEmail ? { guestEmail: normalizedEmail, customerEmail: normalizedEmail } : {}),
        ...(metadata.recipientName ? { recipientName: metadata.recipientName } : {}),
        isSubscription: 'true',
        subscriptionInterval: resolvedInterval,
        productId: String(subPayableItems[0]?.id || metadata.productId || ''),
        productTitle: String(
          subPayableItems[0]?.title || metadata.productTitle || metadata.label || '',
        ).slice(0, 200),
        ...packJsonToStripeMetadata('items', compactRecurringMetaItems),
      })

      // Initial PaymentIntent metadata retains the full checkout snapshot (regular + recurring + shipping + coupon)
      const paymentIntentMetadata = sanitizeStripeMetadata({
        ...sanitizedInputMetadata,
        userId: user?.id ? String(user.id) : '',
        ...(normalizedEmail ? { guestEmail: normalizedEmail, customerEmail: normalizedEmail } : {}),
        isSubscription: 'true',
        subscriptionInterval: resolvedInterval,
        hasRegularItems: regularPayableItems.length > 0 ? 'true' : 'false',
        hasSubscriptionItems: 'true',
        regularSubtotalSmallest: String(
          regularPayableItems.reduce((s, it) => s + it.unitAmount * it.quantity, 0),
        ),
        subscriptionSubtotalSmallest: String(recurringAmount),
        ...packJsonToStripeMetadata('subscriptionItems', compactRecurringMetaItems),
      })

      const res = await callStripe('custom.createSubscription', [
        {
          amount: authoritativeAmount,
          recurringAmount,
          oneTimeAmount,
          ...(validatedDiscountSmallest > 0
            ? {
                discountAmount: validatedDiscountSmallest,
                couponCode: validatedCouponCode,
              }
            : {}),
          recurringItems: recurringItemsPayload,
          oneTimeItems: oneTimeItemsPayload,
          currency: currency.toLowerCase(),
          receipt_email: normalizedEmail || undefined,
          label:
            subPayableItems.map((i) => i.title).join(', ') ||
            metadata.productTitle ||
            metadata.label ||
            'Subscription',
          productId: subPayableItems[0]?.id || metadata.productId,
          subscriptionInterval: resolvedInterval,
          metadata: paymentIntentMetadata,
          subscriptionMetadata,
          paymentIntentMetadata,
        },
      ])

      if (res.status !== 200 || !res.data) {
        return {
          success: false,
          error: res.message || 'Failed to create subscription intent',
        }
      }

      const intent = res.data as Stripe.PaymentIntent
      return {
        success: true,
        clientSecret: intent.client_secret || undefined,
        paymentIntentId: intent.id,
      }
    }

    const intentParams: Stripe.PaymentIntentCreateParams = {
      amount: authoritativeAmount,
      currency: currency.toLowerCase(),
      metadata: sanitizeStripeMetadata({
        ...sanitizedInputMetadata,
        userId: user?.id ? String(user.id) : '',
        isSubscription: 'false',
        subscriptionInterval: '',
      }),
      ...(normalizedEmail ? { receipt_email: normalizedEmail } : {}),
      automatic_payment_methods: { enabled: true },
    }

    const res = await callStripe('paymentIntents.create', [intentParams])
    if (res.status !== 200 || !res.data) {
      return {
        success: false,
        error: res.message || 'Failed to create payment intent',
      }
    }
    const intent = res.data as Stripe.PaymentIntent

    return {
      success: true,
      clientSecret: intent.client_secret || undefined,
      paymentIntentId: intent.id,
    }
  } catch (err: any) {
    payload.logger.error(`[Stripe] PaymentIntent creation failed: ${err?.message}`)
    return {
      success: false,
      error: err?.message || 'Failed to create payment intent.',
    }
  }
}
