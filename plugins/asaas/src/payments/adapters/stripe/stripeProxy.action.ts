'use server'

import { requireMerchantStripeContext } from './getStripeClient'
import { callExpressBroker } from '../../utils/expressGateway'
import type Stripe from 'stripe'

/**
 * Stripe Proxy Server Action
 *
 * - Default Express Mode (no `.env` Stripe keys): forwards API calls via signed
 *   server-to-server requests to Bunyaan Billing Broker (`billing.bunyaan.io`).
 * - Direct Mode (`.env` `STRIPE_SECRET_KEY` only): calls Stripe SDK directly.
 * - Platform Connect (`.env` `STRIPE_SECRET_KEY` + `STRIPE_CONNECT_CLIENT_ID`):
 *   resolves `payment-settings.stripe.merchantUserId` or seller account from DB.
 *
 * When a cart/order system is added, this action will accept a cartId (a DB
 * identifier, not a seller ID). The server will:
 *   1. Look up the cart by cartId
 *   2. Verify the cart belongs to the authenticated user (session check)
 *   3. Resolve the seller from cart.items[0].product.seller (DB relationship)
 *   4. Pass the resolved seller ID to requireMerchantStripeContext()
 *
 * The seller ID will NEVER come from the client directly.
 */
import { headers as getHeaders } from 'next/headers'
import { getResolvedPayload } from '../../../core/utils/getResolvedPayload'
import { sanitizeStripeMetadata } from './stripeMetadata'
import {
  ensureReusableStripeRecurringPrice,
  findOrCreateStripeProductForPayload,
} from './stripePortalCatalog'
import {
  resolveStripePaymentRequestGeo,
  STRIPE_GEO_BLOCKED_ERROR_CODE,
  STRIPE_GEO_BLOCKED_MESSAGE,
} from '../../utils/stripeGeoCompliance'

export async function callStripe(
  stripeMethod: string,
  stripeArgs: unknown[],
): Promise<{ data?: unknown; message?: string; status: number }> {
  const ALLOWED_METHODS = [
    'paymentIntents.create',
    'paymentIntents.retrieve',
    'custom.createSubscription',
  ]
  if (!ALLOWED_METHODS.includes(stripeMethod)) {
    return { status: 400, message: `UNSUPPORTED_METHOD: ${stripeMethod}` }
  }

  try {
    const payload = await getResolvedPayload()
    const headersList = await getHeaders()
    const { user } = await payload.auth({ headers: headersList })

    if (stripeMethod === 'paymentIntents.create' || stripeMethod === 'custom.createSubscription') {
      const firstArg = (stripeArgs[0] || {}) as Record<string, any>
      const candidateMeta =
        firstArg?.paymentIntentMetadata || firstArg?.metadata || firstArg?.subscriptionMetadata || null
      const geo = await resolveStripePaymentRequestGeo(headersList, candidateMeta)
      if (!geo.allowed) {
        return {
          status: 403,
          message: `${STRIPE_GEO_BLOCKED_ERROR_CODE}: ${STRIPE_GEO_BLOCKED_MESSAGE}`,
        }
      }
    }

    // Seller resolved from DB only — no client input accepted
    const ctx = await requireMerchantStripeContext()

    if (stripeMethod === 'custom.createSubscription') {
      const args = stripeArgs[0] as any
      const {
        amount,
        recurringAmount,
        oneTimeAmount,
        recurringItems,
        oneTimeItems,
        currency,
        receipt_email,
        metadata,
        subscriptionMetadata,
        paymentIntentMetadata,
        label,
      } = args

      // Enforce user or verified email for subscriptions
      const effectiveEmail = (
        user?.email ||
        receipt_email ||
        metadata?.guestEmail ||
        metadata?.customerEmail ||
        metadata?.email ||
        ''
      )
        .trim()
        .toLowerCase()

      if (!effectiveEmail) {
        return { status: 400, message: 'EMAIL_REQUIRED: A valid email is required for subscriptions.' }
      }

      if (ctx.mode === 'express') {
        const expressRes = await callExpressBroker({
          provider: 'stripe',
          action: 'subscriptions.create',
          body: {
            email: effectiveEmail,
            amount,
            recurringAmount,
            oneTimeAmount,
            recurringItems,
            oneTimeItems,
            currency,
            discountAmount: args.discountAmount,
            couponCode: args.couponCode,
            subscriptionInterval: args.subscriptionInterval,
            metadata: sanitizeStripeMetadata({
              ...(metadata || {}),
              ...(user?.id ? { userId: user.id } : {}),
              ...(user?.email ? { customerEmail: user.email } : {}),
            }),
            subscriptionMetadata: subscriptionMetadata
              ? sanitizeStripeMetadata(subscriptionMetadata)
              : undefined,
            paymentIntentMetadata: paymentIntentMetadata
              ? sanitizeStripeMetadata(paymentIntentMetadata)
              : undefined,
            label,
          },
          connection: ctx.expressConnection!,
        })
        if (!expressRes.ok) {
          return {
            status: expressRes.status || 500,
            message: expressRes.error || 'Failed to create Express subscription',
          }
        }
        return { status: 200, data: expressRes.data }
      }

      const stripe = ctx.stripe
      if (!stripe) {
        return { status: 500, message: 'Stripe SDK client is not initialized.' }
      }

      // 1. Create or retrieve Customer on the resolved Stripe account
      const customers = await stripe.customers.list(
        { email: effectiveEmail, limit: 1 },
        ctx.stripeAccountOptions(),
      )
      let customerId = customers.data[0]?.id
      if (!customerId) {
        const newCustomer = await stripe.customers.create(
          { email: effectiveEmail },
          ctx.stripeAccountOptions(),
        )
        customerId = newCustomer.id
      }

      const findOrCreateStripeProduct = async (
        name: string,
        payloadProductId?: string | null,
      ): Promise<string> =>
        findOrCreateStripeProductForPayload({
          stripe,
          stripeAccountOptions: ctx.stripeAccountOptions(),
          payloadProductId,
          title: name,
        })

      // 2. Create or reuse recurring Stripe Price(s) for all subscription line items (same interval)
      const billedRecurringAmount =
        typeof recurringAmount === 'number' && recurringAmount > 0 ? recurringAmount : amount
      const billedOneTimeAmount =
        typeof oneTimeAmount === 'number' && oneTimeAmount > 0 ? oneTimeAmount : 0

      const recurringSpecs: Array<{
        productId?: string
        title: string
        unitAmount: number
        quantity: number
        interval: Stripe.PriceCreateParams.Recurring.Interval
      }> =
        Array.isArray(recurringItems) && recurringItems.length > 0
          ? recurringItems
              .filter((it: any) => Number(it?.unitAmount) > 0 && Number(it?.quantity || 1) > 0)
              .map((it: any) => ({
                productId: it.productId ? String(it.productId) : undefined,
                title: String(it.title || 'Subscription').trim(),
                unitAmount: Math.round(Number(it.unitAmount)),
                quantity: Math.max(1, Math.round(Number(it.quantity || 1))),
                interval: (it.interval || args.subscriptionInterval || 'month') as any,
              }))
          : [
              {
                productId: args.productId || metadata?.productId,
                title: String(label || metadata?.productTitle || 'Subscription').trim(),
                unitAmount: Math.round(billedRecurringAmount),
                quantity: 1,
                interval: (args.subscriptionInterval || 'month') as any,
              },
            ]

      const stripeSubscriptionItems: Stripe.SubscriptionCreateParams.Item[] = []
      for (const spec of recurringSpecs) {
        const stripeProductId = await findOrCreateStripeProduct(spec.title, spec.productId)
        const price = await ensureReusableStripeRecurringPrice({
          stripe,
          stripeAccountOptions: ctx.stripeAccountOptions(),
          stripeProductId,
          unitAmount: spec.unitAmount,
          currency,
          interval: spec.interval,
        })
        stripeSubscriptionItems.push({
          price: price.id,
          quantity: spec.quantity,
        })
      }

      // 3. Attach one-time items (e.g. non-recurring cart items + shipping/taxes) to initial invoice ONLY
      let addInvoiceItems: Stripe.SubscriptionCreateParams.AddInvoiceItem[] | undefined
      if (billedOneTimeAmount > 0) {
        const invoiceItemsList: Stripe.SubscriptionCreateParams.AddInvoiceItem[] = []
        let remainingOneTime = billedOneTimeAmount

        const oneTimeSpecs: Array<{ title: string; unitAmount: number; quantity: number }> =
          Array.isArray(oneTimeItems)
            ? oneTimeItems.filter((it: any) => Number(it?.unitAmount) > 0 && Number(it?.quantity || 1) > 0)
            : []

        // Keep well under Stripe's 10-item limit for add_invoice_items
        const MAX_INDIVIDUAL_ADD_ITEMS = 8
        const directSpecs = oneTimeSpecs.slice(0, MAX_INDIVIDUAL_ADD_ITEMS)
        const overflowSpecs = oneTimeSpecs.slice(MAX_INDIVIDUAL_ADD_ITEMS)

        for (const spec of directSpecs) {
          const lineAmt = Math.round(Number(spec.unitAmount))
          const qty = Math.max(1, Math.round(Number(spec.quantity || 1)))
          if (lineAmt * qty <= remainingOneTime) {
            const pId = await findOrCreateStripeProduct(spec.title)
            invoiceItemsList.push({
              price_data: {
                currency,
                product: pId,
                unit_amount: lineAmt,
              },
              quantity: qty,
            })
            remainingOneTime -= lineAmt * qty
          }
        }

        if (overflowSpecs.length > 0) {
          const overflowTotal = overflowSpecs.reduce(
            (sum, s) => sum + Math.round(Number(s.unitAmount)) * Math.max(1, Math.round(Number(s.quantity || 1))),
            0,
          )
          if (overflowTotal > 0 && overflowTotal <= remainingOneTime) {
            const extraProdId = await findOrCreateStripeProduct('Additional Store Items (One-time)')
            invoiceItemsList.push({
              price_data: {
                currency,
                product: extraProdId,
                unit_amount: overflowTotal,
              },
              quantity: 1,
            })
            remainingOneTime -= overflowTotal
          }
        }

        if (remainingOneTime > 0) {
          const feeTitle =
            oneTimeSpecs.length > 0 && invoiceItemsList.length === 0
              ? 'One-Time Items & Fees'
              : 'Shipping & Taxes (One-time)'
          const feeProductId = await findOrCreateStripeProduct(feeTitle)
          invoiceItemsList.push({
            price_data: {
              currency,
              product: feeProductId,
              unit_amount: remainingOneTime,
            },
            quantity: 1,
          })
        }

        if (invoiceItemsList.length > 0) {
          addInvoiceItems = invoiceItemsList
        }
      }

      // 4. Create Subscription (clean recurring-only metadata so renewals never carry regular items)
      const feeParams =
        ctx.platformFeePercent > 0 ? { application_fee_percent: ctx.platformFeePercent } : {}

      const resolvedProductId = args.productId || metadata?.productId
      const baseEnrichedMetadata: Record<string, string> = {
        ...(metadata || {}),
        isSubscription: 'true',
        ...(user?.id ? { userId: String(user.id) } : {}),
        ...(effectiveEmail ? { guestEmail: effectiveEmail, customerEmail: effectiveEmail } : {}),
        ...(resolvedProductId ? { productId: String(resolvedProductId) } : {}),
        ...(label ? { productTitle: String(label) } : {}),
        subscriptionInterval: String(args.subscriptionInterval || 'month'),
      }

      const subMetaToWrite = sanitizeStripeMetadata(subscriptionMetadata || baseEnrichedMetadata)
      const piMetaToWrite = sanitizeStripeMetadata(paymentIntentMetadata || baseEnrichedMetadata)

      let initialInvoiceDiscounts: Array<{ coupon: string }> | undefined
      const oneTimeDiscountSmallest =
        typeof args.discountAmount === 'number' && Number.isFinite(args.discountAmount)
          ? Math.max(0, Math.round(args.discountAmount))
          : 0
      if (oneTimeDiscountSmallest > 0) {
        const stripeCoupon = await stripe.coupons.create(
          {
            amount_off: oneTimeDiscountSmallest,
            currency,
            duration: 'once',
            ...(args.couponCode ? { name: `Coupon ${String(args.couponCode).slice(0, 32)}` } : {}),
          },
          ctx.stripeAccountOptions(),
        )
        initialInvoiceDiscounts = [{ coupon: stripeCoupon.id }]
      }

      const subscription = await stripe.subscriptions.create(
        {
          customer: customerId,
          items: stripeSubscriptionItems,
          ...(addInvoiceItems ? { add_invoice_items: addInvoiceItems } : {}),
          ...(initialInvoiceDiscounts ? { discounts: initialInvoiceDiscounts } : {}),
          payment_behavior: 'default_incomplete',
          expand: ['latest_invoice.payment_intent'],
          metadata: subMetaToWrite,
          payment_settings: {
            save_default_payment_method: 'on_subscription',
            payment_method_options: {
              card: { request_three_d_secure: 'automatic' },
            },
          },
          ...feeParams,
        },
        ctx.stripeAccountOptions(),
      )

      const resolveIntent = async (): Promise<Stripe.PaymentIntent | null> => {
        const rawInv = subscription.latest_invoice
        const invoiceId: string | null =
          rawInv && typeof rawInv === 'object'
            ? ((rawInv as Stripe.Invoice).id ?? null)
            : typeof rawInv === 'string'
              ? rawInv
              : null

        if (!invoiceId) return null

        const invoice: any = await stripe.invoices.retrieve(
          invoiceId,
          { expand: ['payment_intent', 'payments.data.payment.payment_intent'] } as any,
          ctx.stripeAccountOptions(),
        )

        const rawIntent = invoice.payment_intent
        if (rawIntent && typeof rawIntent === 'object') {
          return rawIntent as Stripe.PaymentIntent
        }
        if (rawIntent && typeof rawIntent === 'string') {
          return stripe.paymentIntents.retrieve(rawIntent, ctx.stripeAccountOptions())
        }

        // Stripe API 2025-05-28.basil invoice.payments path
        const paymentObj = invoice?.payments?.data?.[0]?.payment?.payment_intent
        if (paymentObj && typeof paymentObj === 'object') {
          return paymentObj as Stripe.PaymentIntent
        }
        if (paymentObj && typeof paymentObj === 'string') {
          return stripe.paymentIntents.retrieve(paymentObj, ctx.stripeAccountOptions())
        }

        // Fallback: list recent customer PIs and match by invoice ID / order_reference
        const piList = await stripe.paymentIntents.list(
          { customer: customerId, limit: 10 },
          ctx.stripeAccountOptions(),
        )
        const matched = piList.data.find(
          (pi) =>
            pi.invoice === invoiceId ||
            (pi.invoice &&
              typeof pi.invoice === 'object' &&
              (pi.invoice as any).id === invoiceId) ||
            ((pi as any).payment_details &&
              (pi as any).payment_details.order_reference === invoiceId),
        )
        return matched ?? null
      }

      let intent = await resolveIntent()

      if (!intent) {
        return {
          status: 500,
          message:
            'Subscription created on Stripe but no PaymentIntent was found. ' +
            `Subscription ID: ${subscription.id}`,
        }
      }

      // Preserve full subscription + customer + order metadata on the underlying PaymentIntent
      intent = await stripe.paymentIntents.update(
        intent.id,
        {
          receipt_email: effectiveEmail,
          metadata: sanitizeStripeMetadata({
            ...piMetaToWrite,
            stripeSubscriptionId: subscription.id,
            stripeCustomerId: customerId,
          }),
        },
        ctx.stripeAccountOptions(),
      )

      return { status: 200, data: intent }
    }

    // ── Retrieve a PaymentIntent (used by server-side verification) ─────────
    if (stripeMethod === 'paymentIntents.retrieve') {
      const rawId = stripeArgs[0] as string
      const paymentIntentId = rawId ? String(rawId).trim() : ''
      if (!paymentIntentId) {
        return { status: 400, message: 'PAYMENT_INTENT_ID_REQUIRED' }
      }

      if (ctx.mode === 'express') {
        const expressRes = await callExpressBroker({
          provider: 'stripe',
          action: 'payment-intents.retrieve',
          body: { paymentIntentId },
          connection: ctx.expressConnection!,
        })
        if (!expressRes.ok) {
          return {
            status: expressRes.status || 500,
            message: expressRes.error || 'Failed to retrieve PaymentIntent via Express',
          }
        }
        return { status: 200, data: expressRes.data }
      }

      if (!ctx.stripe) {
        return { status: 500, message: 'Stripe SDK client is not initialized.' }
      }

      let data: Stripe.PaymentIntent | undefined

      try {
        data = await ctx.stripe.paymentIntents.retrieve(
          paymentIntentId,
          ctx.stripeAccountOptions(),
        )
      } catch (err: any) {
        // Fallback: If retrieve failed with Connect options (e.g. account mismatch),
        // try direct retrieval on platform account
        if (ctx.connectedAccountId) {
          try {
            data = await ctx.stripe.paymentIntents.retrieve(paymentIntentId)
          } catch {
            console.error('[callStripe:paymentIntents.retrieve fallback error]', err?.message)
            throw err
          }
        } else {
          console.error('[callStripe:paymentIntents.retrieve error]', err?.message)
          throw err
        }
      }

      return { status: 200, data }
    }

    const intentParams = stripeArgs[0] as Stripe.PaymentIntentCreateParams
    const amount = intentParams.amount as number

    // Sanitize metadata: prevent unverified user attribution spoofing
    const safeMetadata = {
      ...(intentParams.metadata || {}),
      ...(user?.id ? { userId: user.id } : {}),
      ...(user?.email ? { customerEmail: user.email } : {}),
    }

    if (ctx.mode === 'express') {
      const expressRes = await callExpressBroker({
        provider: 'stripe',
        action: 'payment-intents.create',
        body: {
          ...intentParams,
          metadata: safeMetadata,
        },
        connection: ctx.expressConnection!,
      })
      if (!expressRes.ok) {
        return {
          status: expressRes.status || 500,
          message: expressRes.error || 'Failed to create PaymentIntent via Express',
        }
      }
      return { status: 200, data: expressRes.data }
    }

    if (!ctx.stripe) {
      return { status: 500, message: 'Stripe SDK client is not initialized.' }
    }

    const data = await ctx.stripe.paymentIntents.create(
      {
        ...intentParams,
        metadata: safeMetadata,
        automatic_payment_methods: { enabled: true },
        ...ctx.applicationFeeParams(amount),
      },
      ctx.stripeAccountOptions(),
    )

    return { status: 200, data }
  } catch (err: any) {
    return { status: 500, message: err?.message || 'Payment processing error' }
  }
}
