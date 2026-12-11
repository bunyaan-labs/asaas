import type { Payload } from 'payload'
import type Stripe from 'stripe'
import { fromSmallestUnit } from '@/core'
import { ASAAS_SLUGS } from '../../asaas/constants'
import { generateSubscriptionKey } from '../../../collections/Subscriptions'
import { sendSubscriptionActivationEmail } from '../../../utils/sendSubscriptionEmail'
import { linkSubscriptionToOrder } from '../../../services/createOrderRecord'
import { unpackJsonFromStripeMetadata } from '../stripeMetadata'

async function resolveLatestPaymentIntentId(params: {
  subscription: Stripe.Subscription
  stripe?: Stripe
  connectedAccountId?: string
}): Promise<string | null> {
  const { subscription, stripe, connectedAccountId } = params
  const latestInvoice = subscription.latest_invoice
  if (!latestInvoice) return null

  if (typeof latestInvoice === 'object') {
    const pi = (latestInvoice as any).payment_intent
    if (typeof pi === 'string') return pi
    if (pi && typeof pi === 'object' && pi.id) return String(pi.id)
    const paymentObj = (latestInvoice as any)?.payments?.data?.[0]?.payment?.payment_intent
    if (typeof paymentObj === 'string') return paymentObj
    if (paymentObj && typeof paymentObj === 'object' && paymentObj.id) return String(paymentObj.id)
  }

  const invoiceId = typeof latestInvoice === 'string' ? latestInvoice : (latestInvoice as any)?.id
  if (!invoiceId || !stripe?.invoices?.retrieve) return null

  try {
    const reqOpts = connectedAccountId ? { stripeAccount: connectedAccountId } : undefined
    const inv: any = await stripe.invoices.retrieve(
      invoiceId,
      { expand: ['payment_intent', 'payments.data.payment.payment_intent'] } as any,
      reqOpts,
    )
    const pi = inv?.payment_intent
    if (typeof pi === 'string') return pi
    if (pi && typeof pi === 'object' && pi.id) return String(pi.id)

    const paymentObj = inv?.payments?.data?.[0]?.payment?.payment_intent
    if (typeof paymentObj === 'string') return paymentObj
    if (paymentObj && typeof paymentObj === 'object' && paymentObj.id) return String(paymentObj.id)
  } catch {
    // Non-critical lookup
  }

  return null
}

export async function handleSubscriptionUpdate({
  event,
  payload,
  stripe,
  connectedAccountId,
}: {
  event: Stripe.Event
  payload: Payload
  stripe: Stripe
  connectedAccountId?: string
  userId?: string | null
}) {
  const subscription = event.data.object as Stripe.Subscription

  /** Safely convert a Unix timestamp (seconds) to ISO string. Returns null if falsy. */
  const toISO = (unixSeconds: number | null | undefined): string | null => {
    if (!unixSeconds) return null
    const ms = unixSeconds * 1000
    const d = new Date(ms)
    return isNaN(d.getTime()) ? null : d.toISOString()
  }

  const stripeSubscriptionId = subscription.id
  const status = subscription.status
  const subItems = Array.isArray(subscription.items?.data) ? subscription.items.data : []

  // Stripe API 2025-03-31.basil+ moved `current_period_start` / `current_period_end`
  // from root `Subscription` to each item in `subscription.items.data`.
  const itemWithPeriod = subItems.find(
    (it: any) =>
      typeof it?.current_period_start === 'number' || typeof it?.current_period_end === 'number',
  ) as any
  const expandedInvoice =
    subscription.latest_invoice && typeof subscription.latest_invoice === 'object'
      ? (subscription.latest_invoice as any)
      : null
  const invoiceSubLine = Array.isArray(expandedInvoice?.lines?.data)
    ? expandedInvoice.lines.data.find((l: any) => l?.period?.start || l?.period?.end)
    : null

  const rawPeriodStart =
    (subscription as any).current_period_start ??
    itemWithPeriod?.current_period_start ??
    invoiceSubLine?.period?.start ??
    expandedInvoice?.period_start
  const rawPeriodEnd =
    (subscription as any).current_period_end ??
    itemWithPeriod?.current_period_end ??
    invoiceSubLine?.period?.end ??
    expandedInvoice?.period_end

  const currentPeriodStart = toISO(rawPeriodStart)
  const currentPeriodEnd = toISO(rawPeriodEnd)
  const canceledAt = toISO(subscription.canceled_at ?? null)

  const price = subItems[0]?.price
  const currency = (price?.currency || 'USD').toUpperCase()
  const totalRecurringSmallest = subItems.reduce((sum, item: any) => {
    const unit = Number(item?.price?.unit_amount || 0)
    const qty = typeof item?.quantity === 'number' && item.quantity > 0 ? item.quantity : 1
    return sum + unit * qty
  }, 0)
  const amount = totalRecurringSmallest > 0 ? fromSmallestUnit(totalRecurringSmallest, currency) : 0
  const interval = price?.recurring?.interval || 'month'

  const stripeCustomerId: string | null =
    typeof subscription.customer === 'string'
      ? subscription.customer
      : ((subscription.customer as any)?.id ?? null)

  const unpackedMetaItems = unpackJsonFromStripeMetadata<any[]>(subscription.metadata, 'items')
  const reqOpts = connectedAccountId ? { stripeAccount: connectedAccountId } : undefined

  // Resolve current product(s) directly from Stripe Subscription items first so plan
  // upgrades/downgrades done inside Stripe Customer Portal update Payload DB cleanly.
  const stripeResolvedItems: Array<{
    id: string
    title: string
    quantity: number
    amountMajor?: number
  }> = []

  for (const subItem of subItems) {
    const rawProd = subItem?.price?.product
    let stripeProdObj: Stripe.Product | null =
      rawProd && typeof rawProd === 'object' && !('deleted' in rawProd)
        ? (rawProd as Stripe.Product)
        : null

    if (!stripeProdObj && typeof rawProd === 'string' && typeof stripe?.products?.retrieve === 'function') {
      const fetchedProd = await stripe.products.retrieve(rawProd, reqOpts).catch(() => null)
      if (fetchedProd && !('deleted' in fetchedProd)) {
        stripeProdObj = fetchedProd as Stripe.Product
      }
    }

    let matchedPayloadId = stripeProdObj?.metadata?.payloadProductId
      ? String(stripeProdObj.metadata.payloadProductId).trim()
      : ''
    let stripeProdTitle = stripeProdObj?.name
      ? String(stripeProdObj.name).replace(/\s+[x×]\d+$/i, '').trim()
      : ''

    if (matchedPayloadId && typeof payload?.findByID === 'function') {
      const authoritativeProd: any = await payload
        .findByID({
          collection: 'products' as any,
          id: matchedPayloadId,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)
      if (authoritativeProd?.title) {
        stripeProdTitle = String(authoritativeProd.title).trim()
      }
    }

    if (!matchedPayloadId && stripeProdTitle && typeof payload?.find === 'function') {
      const matchedByTitle = await payload
        .find({
          collection: 'products' as any,
          where: {
            and: [
              { title: { equals: stripeProdTitle } },
              { isSubscription: { equals: true } },
            ],
          },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => ({ docs: [] as any[] }))
      if (matchedByTitle.docs[0]?.id) {
        matchedPayloadId = String(matchedByTitle.docs[0].id)
      }
    }

    if (matchedPayloadId || stripeProdTitle) {
      const qty = typeof subItem?.quantity === 'number' && subItem.quantity > 0 ? subItem.quantity : 1
      const lineSmallest = Number(subItem?.price?.unit_amount || 0) * qty
      stripeResolvedItems.push({
        id: matchedPayloadId,
        title: stripeProdTitle || 'Subscription',
        quantity: qty,
        ...(lineSmallest > 0 ? { amountMajor: fromSmallestUnit(lineSmallest, currency) } : {}),
      })
    }
  }

  let productId: string | null =
    stripeResolvedItems.find((it) => Boolean(it.id))?.id ||
    (subscription.metadata?.productId as string) ||
    null

  if (!productId && Array.isArray(unpackedMetaItems) && unpackedMetaItems[0]) {
    const subFirst = unpackedMetaItems.find((i) => i?.isSubscription !== false) || unpackedMetaItems[0]
    productId =
      typeof subFirst === 'object'
        ? subFirst.id || subFirst.productId || subFirst.product
        : String(subFirst)
  }

  const subscriptionItemsSummary =
    stripeResolvedItems.length > 0
      ? stripeResolvedItems
      : Array.isArray(unpackedMetaItems)
        ? unpackedMetaItems
            .filter((it: any) => it && typeof it === 'object')
            .map((it: any) => ({
              id: String(it.id || it.productId || it.product || ''),
              title: String(it.title || 'Subscription').replace(/\s+x\d+$/i, '').trim(),
              variantTitle: it.variantTitle || null,
              quantity: Math.max(1, Number(it.quantity || 1)),
              amountMajor:
                typeof it.price === 'number' ? fromSmallestUnit(it.price, currency) : undefined,
            }))
        : undefined

  const resolvedTitle = stripeResolvedItems[0]?.title
  const cleanMetaTitle = subscription.metadata?.productTitle
    ? String(subscription.metadata.productTitle).replace(/\s+[x×]\d+$/i, '').trim()
    : ''
  const metadata = {
    ...subscription.metadata,
    ...(cleanMetaTitle ? { productTitle: cleanMetaTitle } : {}),
    ...(productId ? { productId } : {}),
    ...(resolvedTitle ? { productTitle: resolvedTitle } : {}),
    ...(subscriptionItemsSummary && subscriptionItemsSummary.length > 0
      ? { subscriptionItems: subscriptionItemsSummary }
      : {}),
    ...(connectedAccountId ? { connectedAccountId } : {}),
  }

  const userId = subscription.metadata?.userId
  let guestEmail: string | null =
    subscription.metadata?.guestEmail?.trim().toLowerCase() ||
    subscription.metadata?.email?.trim().toLowerCase() ||
    null

  if (!userId && !guestEmail) {
    payload.logger.warn(
      `[Webhook] Missing both userId and guestEmail in metadata for subscription ${stripeSubscriptionId}`,
    )
  }

  try {
    const existing = await payload.find({
      collection: ASAAS_SLUGS.subscriptions,
      where: { stripeSubscriptionId: { equals: stripeSubscriptionId } },
      limit: 1,
      depth: 0,
    })

    if (existing.totalDocs > 0) {
      // Update existing subscription
      const doc: any = existing.docs[0]
      const previousStatus = doc.status

      const updatedMetadata = {
        ...(doc.metadata || {}),
        ...metadata,
        ...(status === 'active' ? { activationEmailSent: 'true' } : {}),
      }

      const currentDocProductId =
        typeof doc.product === 'object' && doc.product !== null ? doc.product.id : doc.product

      const updated = await payload.update({
        collection: ASAAS_SLUGS.subscriptions,
        id: doc.id,
        data: {
          status: status as any,
          ...(amount > 0 ? { amount } : {}),
          ...(currentPeriodStart ? { currentPeriodStart } : {}),
          ...(currentPeriodEnd ? { currentPeriodEnd } : {}),
          ...(canceledAt ? { canceledAt } : {}),
          metadata: updatedMetadata,
          ...(!doc.stripeCustomerId && stripeCustomerId ? { stripeCustomerId } : {}),
          ...(productId && String(productId) !== String(currentDocProductId || '')
            ? { product: productId }
            : {}),
          ...(!doc.guestEmail && guestEmail && !doc.user ? { guestEmail } : {}),
        },
      })
      payload.logger.info(`[Webhook] ✅ Subscription ${stripeSubscriptionId} updated to ${status}`)

      // Link existing Order (via latest invoice PaymentIntent) and send activation email once
      if (status === 'active') {
        const latestPiId = await resolveLatestPaymentIntentId({
          subscription,
          stripe,
          connectedAccountId,
        })
        let linkedOrderId: string | null = null
        if (latestPiId) {
          linkedOrderId = await linkSubscriptionToOrder({
            payload,
            subscriptionId: String(doc.id),
            paymentIntentId: latestPiId,
          }).catch(() => null)
        }

        if (previousStatus !== 'active' && !doc.metadata?.activationEmailSent) {
          sendSubscriptionActivationEmail({
            payload,
            subscription: linkedOrderId ? { ...updated, order: linkedOrderId } : updated,
          }).catch((err) =>
            payload.logger.error(`[Webhook] Failed to send subscription email: ${err?.message}`),
          )
        }
      }
    } else {
      // Create new subscription if userId OR guestEmail exists
      if (!userId && !guestEmail) return

      // Ignore 'incomplete' and 'canceled' subscriptions to prevent ghost DB records
      // when users abandon Stripe checkout and use offline methods.
      // The subscription will be cleanly created once its status updates to 'active'.
      if (status === 'incomplete' || status === 'canceled') {
        payload.logger.info(
          `[Webhook] Ignoring initial ${status} subscription ${stripeSubscriptionId} to prevent duplicate records`,
        )
        return
      }

      const subscriptionKey =
        (subscription.metadata?.subscriptionKey as string) || generateSubscriptionKey()

      const created = await payload.create({
        collection: ASAAS_SLUGS.subscriptions,
        data: {
          stripeSubscriptionId,
          stripeCustomerId: stripeCustomerId ?? undefined,
          product: productId ?? undefined,
          user: userId || undefined,
          guestEmail: !userId && guestEmail ? guestEmail : undefined,
          subscriptionKey,
          status: status as any,
          amount,
          currency: currency as any,
          interval: interval as any,
          paymentGateway: 'stripe',
          currentPeriodStart,
          currentPeriodEnd,
          canceledAt,
          metadata: {
            ...metadata,
            ...(status === 'active' ? { activationEmailSent: 'true' } : {}),
          },
        },
      })
      payload.logger.info(
        `[Webhook] ✅ Subscription ${stripeSubscriptionId} created with status ${status} (key: ${subscriptionKey})`,
      )

      // Link to the existing Order created by the PaymentIntent settlement (never duplicate Orders)
      const latestPiId = await resolveLatestPaymentIntentId({
        subscription,
        stripe,
        connectedAccountId,
      })
      let linkedOrderId: string | null = null
      if (latestPiId) {
        linkedOrderId = await linkSubscriptionToOrder({
          payload,
          subscriptionId: String(created.id),
          paymentIntentId: latestPiId,
        }).catch(() => null)
      }

      if (status === 'active') {
        sendSubscriptionActivationEmail({
          payload,
          subscription: linkedOrderId ? { ...created, order: linkedOrderId } : created,
        }).catch((err) =>
          payload.logger.error(`[Webhook] Failed to send subscription email: ${err?.message}`),
        )
      }
    }
  } catch (err: any) {
    payload.logger.error(
      `[Webhook] ❌ Failed to handle subscription update ${stripeSubscriptionId}: ${err.message}`,
    )
  }
}
