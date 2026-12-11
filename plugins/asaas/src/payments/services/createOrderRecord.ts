import type { Payload } from 'payload'
import { fromSmallestUnit, toSmallestUnit } from '@/core'
import { ASAAS_SLUGS } from '../adapters/asaas/constants'
import { unpackJsonFromStripeMetadata } from '../adapters/stripe/stripeMetadata'
import type { PaymentMethod, SplitOrderSummary } from '../types'
import type { PayableItem } from '../types/payable'
import { isCartItemShippable, isProductShippable } from '../../ecommerce/utils/shippable'
import { isHoldTokenUuid } from '../../reservations/utils/slotHold'

export interface CreateOrderRecordParams {
  payload: Payload
  userId?: string | null
  customerEmail?: string | null
  /** Order amount. Interpreted via `amountUnit` (defaults to 'smallest'). */
  amount: number
  amountUnit?: 'smallest' | 'major'
  currency: string
  transactionId?: string
  subscriptionId?: string
  reservationId?: string
  serviceId?: string
  orderType?: 'product' | 'booking' | 'subscription'
  items?: any[]
  shippingAddress?: Record<string, any> | null
  deliveryMethod?: {
    zoneName?: string
    methodTitle?: string
    methodCode?: string
    estimatedDays?: string
    deliveryCost?: number
    freeDeliveryApplied?: boolean
  } | null
  taxAmount?: number | null
  couponCode?: string | null
  discountAmount?: number | null
  metadata?: Record<string, any>
  /** Internal flag used when creating an explicit split order alongside a sibling order sharing the same transaction. */
  skipTransactionLookup?: boolean
}

export interface CreateOrderRecordResult {
  id: string
  reference: string
  doc: any
  created: boolean
}

export interface SettleStripePaymentParams {
  payload: Payload
  paymentIntentId: string
  /** Amount in smallest currency unit (e.g. Stripe `paymentIntent.amount`). */
  amountInSmallestUnit: number
  currency: string
  paymentMethod?: PaymentMethod
  userId?: string | null
  customerEmail?: string | null
  orderType?: 'product' | 'booking' | 'subscription'
  items?: any[]
  /** Optional pre-resolved authoritative PayableItems (e.g. from validateCheckoutPricing). */
  payableItems?: PayableItem[]
  subscriptionId?: string | null
  reservationId?: string | null
  serviceId?: string | null
  metadata?: Record<string, any>
  connectedAccountId?: string
}

export interface SettleStripePaymentResult {
  transaction: any
  isNewTransaction: boolean
  order: CreateOrderRecordResult | null
  regularOrder?: CreateOrderRecordResult | null
  subscriptionOrder?: CreateOrderRecordResult | null
  orders?: SplitOrderSummary[]
  /** Total recurring subscription amount in smallest currency units (excluding one-time items/shipping/taxes). */
  recurringAmountSmallest?: number
  /** Resolved list of subscription line items when present. */
  subscriptionItems?: any[]
  /** Resolved list of regular / non-subscription line items when present. */
  regularItems?: any[]
}

/**
 * Process-wide settlement lock stored on `globalThis` keyed by Stripe PaymentIntent ID.
 * Using `globalThis` ensures Next.js Route Handlers (`/api/stripe-webhook`) and Server
 * Actions (`verifyStripePayment`) — which may live in separate webpack bundles within the
 * same Node.js process — serialize onto the same in-flight promise instead of racing.
 */
const globalForSettlement = globalThis as typeof globalThis & {
  __asaasPendingStripeSettlements?: Map<string, Promise<SettleStripePaymentResult>>
}
const pendingStripeSettlements: Map<string, Promise<SettleStripePaymentResult>> =
  globalForSettlement.__asaasPendingStripeSettlements ??
  (globalForSettlement.__asaasPendingStripeSettlements = new Map<
    string,
    Promise<SettleStripePaymentResult>
  >())

async function findExistingOrdersForTransaction(
  payload: Payload,
  txId: string,
): Promise<any[]> {
  if (!txId || typeof payload?.find !== 'function') return []
  const res = await payload
    .find({
      collection: 'orders' as any,
      where: { transactions: { contains: txId } },
      limit: 10,
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => ({ docs: [] as any[] }))
  return Array.isArray(res?.docs) ? res.docs : []
}

function buildShippingAddress(
  explicit: Record<string, any> | null | undefined,
  metadata: Record<string, any>,
) {
  if (explicit && typeof explicit === 'object') {
    return explicit
  }

  const parsedShipping = unpackJsonFromStripeMetadata<Record<string, any>>(
    metadata,
    'shippingAddressJson',
  )

  const recipientName =
    metadata.recipientName ||
    (parsedShipping ? `${parsedShipping.firstName || ''} ${parsedShipping.lastName || ''}`.trim() : '')
  const addressLine1 =
    parsedShipping?.addressLine1 || metadata.shippingAddress || ''
  const city = parsedShipping?.city || metadata.city || ''
  const state = parsedShipping?.state || metadata.state || ''
  const postalCode = parsedShipping?.postalCode || metadata.postalCode || ''
  const country = parsedShipping?.country || metadata.country || ''
  const phone = parsedShipping?.phone || metadata.phone || ''

  const hasAnyAddressData = Boolean(
    recipientName || addressLine1 || city || state || postalCode || phone || parsedShipping?.company,
  )
  if (!hasAnyAddressData) {
    return undefined
  }

  const firstName = parsedShipping?.firstName || recipientName?.split(' ')[0] || ''
  const lastName =
    parsedShipping?.lastName || recipientName?.split(' ').slice(1).join(' ') || ''

  return {
    ...(firstName ? { firstName } : {}),
    ...(lastName ? { lastName } : {}),
    ...(parsedShipping?.company ? { company: parsedShipping.company } : {}),
    ...(addressLine1 ? { addressLine1 } : {}),
    ...(parsedShipping?.addressLine2 ? { addressLine2: parsedShipping.addressLine2 } : {}),
    ...(city ? { city } : {}),
    ...(state ? { state } : {}),
    ...(postalCode ? { postalCode } : {}),
    ...(country ? { country } : {}),
    ...(phone ? { phone } : {}),
  }
}

function buildDeliveryMethod(metadata: Record<string, any>) {
  if (!metadata.deliveryMethodTitle) return undefined
  return {
    ...(metadata.deliveryZoneName ? { zoneName: String(metadata.deliveryZoneName) } : {}),
    methodTitle: String(metadata.deliveryMethodTitle),
    ...(metadata.deliveryMethodCode ? { methodCode: String(metadata.deliveryMethodCode) } : {}),
    ...(metadata.estimatedDeliveryDays
      ? { estimatedDays: String(metadata.estimatedDeliveryDays) }
      : {}),
    deliveryCost: metadata.deliveryCost ? parseFloat(String(metadata.deliveryCost)) || 0 : 0,
    freeDeliveryApplied: String(metadata.freeDeliveryApplied) === 'true',
  }
}

function extractItemProductId(it: any): string {
  if (!it || typeof it !== 'object') return ''
  const raw =
    typeof it.product === 'object' && it.product !== null
      ? it.product.id
      : it.product || it.productId || it.docId || it.id
  return raw != null ? String(raw).trim() : ''
}

function extractItemVariantId(it: any): string {
  if (!it || typeof it !== 'object') return ''
  const raw =
    typeof it.variant === 'object' && it.variant !== null
      ? it.variant.id
      : it.variantId || it.variant
  return raw != null ? String(raw).trim() : ''
}

function formatOrderItems(items: any[] | undefined, metadata: Record<string, any>) {
  let formatted: Array<{ product?: string; variant?: string; quantity: number }> = []

  if (Array.isArray(items) && items.length > 0) {
    formatted = items
      .map((it: any) => {
        if (!it) return null
        const prodId = extractItemProductId(it)
        if (!prodId) return null

        const variantVal = extractItemVariantId(it)
        return {
          product: prodId,
          ...(variantVal ? { variant: variantVal } : {}),
          quantity: Math.max(1, Number(it.quantity || 1)),
        }
      })
      .filter(Boolean) as any[]
  } else if (metadata.productId) {
    formatted = [
      {
        product: String(metadata.productId),
        quantity: 1,
      },
    ]
  }

  return formatted
}

function resolveOrderReference(doc: any): string {
  return doc?.reference ? String(doc.reference) : String(doc?.id || '')
}

async function backfillSubscriptionLinks(params: {
  payload: Payload
  orderDoc: any
  subscriptionId?: string | null
  forceOrderTypeSubscription?: boolean
}) {
  const { payload, orderDoc, subscriptionId, forceOrderTypeSubscription = true } = params
  if (!orderDoc?.id || !subscriptionId) return

  const existingSubId =
    typeof orderDoc.subscription === 'object' ? orderDoc.subscription?.id : orderDoc.subscription

  if (!existingSubId) {
    await payload
      .update({
        collection: 'orders' as any,
        id: orderDoc.id,
        data: {
          subscription: subscriptionId,
          ...(forceOrderTypeSubscription && orderDoc.orderType !== 'subscription'
            ? { orderType: 'subscription' }
            : {}),
        } as any,
        overrideAccess: true,
      })
      .catch(() => null)
  }

  await payload
    .update({
      collection: ASAAS_SLUGS.subscriptions as any,
      id: subscriptionId,
      data: { order: orderDoc.id } as any,
      overrideAccess: true,
    })
    .catch(() => null)
}

function doesItemRequireShipping(item: any, prodDoc?: Record<string, any> | null): boolean {
  if (prodDoc) {
    return isProductShippable(prodDoc, (item?.collection || 'products') === 'products')
  }
  return isCartItemShippable(item)
}

function resolveLineSmallestAmount(params: {
  item: any
  payableItem?: PayableItem
  prodDoc?: Record<string, any> | null
  variantDoc?: Record<string, any> | null
  currencyUpper: string
}): number {
  const { item, payableItem, prodDoc, variantDoc, currencyUpper } = params
  const qty = Math.max(1, Number(item?.quantity || 1))

  if (payableItem && typeof payableItem.unitAmount === 'number') {
    return Math.round(payableItem.unitAmount) * Math.max(1, payableItem.quantity)
  }

  if (typeof item?.price === 'number' && Number.isFinite(item.price) && item.price >= 0) {
    return Math.round(item.price)
  }

  const priceSource = variantDoc && typeof variantDoc[`priceIn${currencyUpper}`] === 'number'
    ? variantDoc
    : prodDoc
  if (priceSource && typeof priceSource[`priceIn${currencyUpper}`] === 'number') {
    return Math.round(Number(priceSource[`priceIn${currencyUpper}`])) * qty
  }

  return 0
}

function buildOrderSummaryItems(list: any[], prodMap: Map<string, any>, fallbackCurrency: string) {
  return list.map((it: any) => {
    const prodId = extractItemProductId(it)
    const prod = prodMap.get(prodId)
    const rawTitle = String(it.title || prod?.title || 'Product')
      .replace(/\s+x\d+$/i, '')
      .trim()
    return {
      title: rawTitle || 'Product',
      quantity: Math.max(1, Number(it.quantity || 1)),
      variantTitle: it.variantTitle || it.variations || null,
      ...(typeof it.lineSmallestAmount === 'number'
        ? { price: Math.round(it.lineSmallestAmount / Math.max(1, Number(it.quantity || 1))) }
        : typeof it.price === 'number'
          ? { price: it.price }
          : {}),
      currency: fallbackCurrency,
    }
  })
}

/**
 * Centrally creates or retrieves an official Order in Payload CMS using strictly
 * schema-compliant fields (`@payloadcms/plugin-ecommerce` + Asaas order extensions).
 */
export async function createOrderRecord(
  params: CreateOrderRecordParams,
): Promise<CreateOrderRecordResult> {
  const {
    payload,
    userId,
    customerEmail,
    amount,
    amountUnit = 'smallest',
    currency,
    transactionId,
    subscriptionId,
    reservationId,
    serviceId,
    orderType = 'product',
    items,
    shippingAddress,
    deliveryMethod,
    taxAmount,
    couponCode,
    discountAmount,
    metadata = {},
    skipTransactionLookup = false,
  } = params

  const currUpper = (currency || 'USD').trim().toUpperCase()

  // 1. Idempotency check via the official `transactions` array relationship on `orders`
  if (transactionId && !skipTransactionLookup) {
    try {
      const existing = await payload.find({
        collection: 'orders' as any,
        where: {
          transactions: { contains: String(transactionId) },
        },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        const doc: any = existing.docs[0]
        await backfillSubscriptionLinks({ payload, orderDoc: doc, subscriptionId })
        return {
          id: String(doc.id),
          reference: resolveOrderReference(doc),
          doc,
          created: false,
        }
      }
    } catch (findErr: any) {
      payload.logger?.warn?.(
        `[createOrderRecord] Order lookup by transaction ${transactionId} failed: ${findErr?.message}`,
      )
    }
  }

  const formattedItems = formatOrderItems(items, metadata)
  const smallestAmount =
    amountUnit === 'major' ? toSmallestUnit(amount, currUpper) : Math.round(amount)

  const resolvedEmail = (
    customerEmail ||
    metadata.guestEmail ||
    metadata.customerEmail ||
    metadata.email ||
    ''
  )
    .trim()
    .toLowerCase()

  const safeShipping = shippingAddress === null ? undefined : buildShippingAddress(shippingAddress, metadata)
  const safeDelivery = deliveryMethod === null ? undefined : (deliveryMethod ?? buildDeliveryMethod(metadata))
  const parsedTax =
    taxAmount === null
      ? undefined
      : typeof taxAmount === 'number'
        ? taxAmount
        : metadata.taxAmount
          ? parseFloat(String(metadata.taxAmount))
          : undefined

  const resolvedCouponCode =
    couponCode === null
      ? undefined
      : typeof couponCode === 'string' && couponCode.trim()
        ? couponCode.trim().toUpperCase()
        : typeof metadata.couponCode === 'string' && metadata.couponCode.trim()
          ? metadata.couponCode.trim().toUpperCase()
          : undefined

  const parsedDiscountRaw =
    discountAmount === null
      ? 0
      : typeof discountAmount === 'number'
        ? discountAmount
        : metadata.discountAmount
          ? parseFloat(String(metadata.discountAmount))
          : 0
  const resolvedDiscountAmount =
    Number.isFinite(parsedDiscountRaw) && parsedDiscountRaw > 0 ? Math.round(parsedDiscountRaw) : 0

  try {
    const orderData: Record<string, any> = {
      orderType,
      status: 'completed',
      amount: smallestAmount,
      currency: currUpper,
      items: formattedItems,
      ...(userId ? { customer: userId } : {}),
      ...(resolvedEmail ? { customerEmail: resolvedEmail } : {}),
      ...(safeShipping ? { shippingAddress: safeShipping } : {}),
      ...(safeDelivery ? { deliveryMethod: safeDelivery } : {}),
      ...(typeof parsedTax === 'number' && Number.isFinite(parsedTax) ? { taxAmount: parsedTax } : {}),
      ...(resolvedCouponCode ? { couponCode: resolvedCouponCode } : {}),
      discountAmount: resolvedDiscountAmount,
      ...(transactionId ? { transactions: [String(transactionId)] } : {}),
      ...(subscriptionId ? { subscription: String(subscriptionId) } : {}),
      ...(reservationId && !isHoldTokenUuid(reservationId)
        ? { reservation: String(reservationId) }
        : {}),
      ...(serviceId ? { service: String(serviceId) } : {}),
    }

    const created: any = await payload.create({
      collection: 'orders' as any,
      data: orderData,
      overrideAccess: true,
    })

    const createdId = String(created.id)
    payload.logger?.info?.(
      `[createOrderRecord] ✅ Order created successfully (${orderType}): ID ${createdId}`,
    )

    if (subscriptionId) {
      await payload
        .update({
          collection: ASAAS_SLUGS.subscriptions as any,
          id: subscriptionId,
          data: { order: created.id } as any,
          overrideAccess: true,
        })
        .catch(() => null)
    }

    return {
      id: createdId,
      reference: createdId,
      doc: created,
      created: true,
    }
  } catch (err: any) {
    payload.logger?.error?.(`[createOrderRecord] Error creating order: ${err?.message}`)
    return {
      id: '',
      reference: '',
      doc: null,
      created: false,
    }
  }
}

/**
 * Transaction-First Atomic Settlement for Stripe Payments.
 *
 * Shared by both `verifyStripePayment` (browser fast-path) and `handlePaymentSuccess`
 * (authoritative Stripe webhook) to eliminate duplicate Transactions and duplicate Orders:
 * 1. Serializes concurrent same-instance calls by `paymentIntentId`.
 * 2. Finds or creates a single `transactions` document keyed by `stripePaymentIntentId`.
 * 3. When a cart mixes regular products and recurring subscriptions in a single charge,
 *    atomically creates/reuses 2 clean Orders (`product` and `subscription`) linked to
 *    that transaction; otherwise creates/reuses 1 Order.
 */
export async function settleStripeTransactionAndOrder(
  params: SettleStripePaymentParams,
): Promise<SettleStripePaymentResult> {
  const piId = params.paymentIntentId.trim()
  const existingPromise = pendingStripeSettlements.get(piId)
  if (existingPromise) {
    return existingPromise
  }

  const work = (async (): Promise<SettleStripePaymentResult> => {
    const {
      payload,
      amountInSmallestUnit,
      currency,
      paymentMethod = 'card',
      userId,
      customerEmail,
      orderType = 'product',
      items,
      payableItems,
      subscriptionId,
      reservationId,
      serviceId,
      metadata = {},
      connectedAccountId,
    } = params

    const currUpper = (currency || 'USD').trim().toUpperCase()
    const majorAmount = fromSmallestUnit(amountInSmallestUnit, currUpper)

    // ── Step 1: Transaction-First lookup/create by `stripePaymentIntentId` ──
    const existingTxQuery = await payload.find({
      collection: ASAAS_SLUGS.transactions as any,
      where: { stripePaymentIntentId: { equals: piId } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    let transaction: any = existingTxQuery.docs[0] || null
    let isNewTransaction = false

    if (transaction) {
      if (transaction.status !== 'completed') {
        transaction = await payload
          .update({
            collection: ASAAS_SLUGS.transactions as any,
            id: transaction.id,
            data: {
              status: 'completed',
              processedAt: new Date().toISOString(),
            } as any,
            overrideAccess: true,
          })
          .catch(() => transaction)
      }
    } else {
      const normalizedEmail = (
        customerEmail ||
        metadata.guestEmail ||
        metadata.customerEmail ||
        metadata.email ||
        ''
      )
        .trim()
        .toLowerCase()

      transaction = await payload.create({
        collection: ASAAS_SLUGS.transactions as any,
        data: {
          user: userId || undefined,
          type: 'charge',
          amount: majorAmount,
          currency: currUpper as any,
          status: 'completed',
          paymentGateway: 'stripe',
          paymentMethod,
          acceptTerms: true,
          stripePaymentIntentId: piId,
          metadata: {
            ...metadata,
            ...(normalizedEmail && !metadata.customerEmail ? { customerEmail: normalizedEmail } : {}),
            ...(connectedAccountId ? { connectedAccountId } : {}),
          },
          processedAt: new Date().toISOString(),
        } as any,
        overrideAccess: true,
      })
      isNewTransaction = true
      payload.logger?.info?.(
        `[settleStripeTransactionAndOrder] ✅ Transaction ${transaction.id} recorded for PI ${piId}`,
      )
    }

    const txId = String(transaction.id)

    // ── Step 2: Partition items into Regular vs Subscription using DB + PayableItems ──
    const rawItems = Array.isArray(items) ? items : []
    const prodIds = Array.from(
      new Set(rawItems.map((it) => extractItemProductId(it)).filter(Boolean)),
    )
    const variantIds = Array.from(
      new Set(rawItems.map((it) => extractItemVariantId(it)).filter(Boolean)),
    )

    const prodMap = new Map<string, any>()
    const variantMap = new Map<string, any>()

    if (prodIds.length > 0 && typeof payload.find === 'function') {
      const prodRes = await payload
        .find({
          collection: 'products' as any,
          where: { id: { in: prodIds } },
          limit: prodIds.length,
          pagination: false,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)
      for (const doc of prodRes?.docs ?? []) {
        if (doc?.id) prodMap.set(String(doc.id), doc)
      }
    }

    if (variantIds.length > 0 && typeof payload.find === 'function') {
      const varRes = await payload
        .find({
          collection: 'variants' as any,
          where: { id: { in: variantIds } },
          limit: variantIds.length,
          pagination: false,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)
      for (const v of varRes?.docs ?? []) {
        if (v?.id) variantMap.set(String(v.id), v)
      }
    }

    const subscriptionItems: any[] = []
    const regularItems: any[] = []

    for (const it of rawItems) {
      if (!it || typeof it !== 'object') continue
      const prodId = extractItemProductId(it)
      const varId = extractItemVariantId(it)
      const prodDoc = prodMap.get(prodId)
      const varDoc = variantMap.get(varId)
      const payableMatch = payableItems?.find(
        (p) =>
          String(p.id) === prodId &&
          String(p.variantId || '') === String(varId || ''),
      )

      const isSubItem =
        typeof payableMatch !== 'undefined'
          ? payableMatch.type === 'subscription' || payableMatch.metadata?.isSubscription === true
          : typeof prodDoc?.isSubscription === 'boolean'
            ? prodDoc.isSubscription
            : Boolean(it.isSubscription)

      const lineSmallestAmount = resolveLineSmallestAmount({
        item: it,
        payableItem: payableMatch,
        prodDoc,
        variantDoc: varDoc,
        currencyUpper: currUpper,
      })

      const enrichedItem = {
        ...it,
        ...(prodDoc?.title && !it.title ? { title: prodDoc.title } : {}),
        ...(varDoc?.title && !it.variantTitle ? { variantTitle: varDoc.title } : {}),
        isSubscription: isSubItem,
        requiresShipping: doesItemRequireShipping(it, prodDoc),
        lineSmallestAmount,
      }

      if (isSubItem) {
        subscriptionItems.push(enrichedItem)
      } else {
        regularItems.push(enrichedItem)
      }
    }

    const isSplitMixedOrder =
      orderType !== 'booking' && regularItems.length > 0 && subscriptionItems.length > 0

    const deliverySmallest = Math.max(
      0,
      Math.round(parseFloat(String(metadata.deliveryCost || 0)) || 0),
    )
    const taxSmallest = Math.max(
      0,
      Math.round(parseFloat(String(metadata.taxAmount || 0)) || 0),
    )

    // ── Step 3: Split vs Single Order Settlement ─────────────────────────────
    if (!isSplitMixedOrder) {
      const order = await createOrderRecord({
        payload,
        userId: userId || null,
        customerEmail,
        amount: amountInSmallestUnit,
        amountUnit: 'smallest',
        currency: currUpper,
        transactionId: txId,
        subscriptionId: subscriptionId || undefined,
        reservationId: reservationId || undefined,
        serviceId: serviceId || undefined,
        orderType,
        items: rawItems,
        metadata,
      }).catch((err: any) => {
        payload.logger?.error?.(
          `[settleStripeTransactionAndOrder] Order settlement error for tx ${txId}: ${err?.message}`,
        )
        return null
      })

      const subItemsTotalFromList = subscriptionItems.reduce(
        (s, it) => s + (Number(it.lineSmallestAmount) || 0),
        0,
      )
      const recurringAmountSmallest =
        orderType === 'subscription' || subscriptionItems.length > 0
          ? subItemsTotalFromList > 0
            ? subItemsTotalFromList
            : Math.max(0, amountInSmallestUnit - deliverySmallest - taxSmallest)
          : 0

      const summaryOrders: SplitOrderSummary[] = order
        ? [
            {
              orderId: order.id,
              orderRef: order.reference,
              orderType,
              amount: amountInSmallestUnit,
              items: buildOrderSummaryItems(rawItems, prodMap, currUpper),
              ...(deliverySmallest > 0 ? { deliveryCost: deliverySmallest } : {}),
              ...(taxSmallest > 0 ? { taxAmount: taxSmallest } : {}),
            },
          ]
        : []

      return {
        transaction,
        isNewTransaction,
        order,
        regularOrder: orderType === 'product' ? order : null,
        subscriptionOrder: orderType === 'subscription' ? order : null,
        orders: summaryOrders,
        recurringAmountSmallest,
        subscriptionItems: orderType === 'subscription' ? (subscriptionItems.length > 0 ? subscriptionItems : rawItems) : [],
        regularItems: orderType === 'subscription' ? [] : regularItems,
      }
    }

    // ── Mixed Checkout Path: 1 Transaction -> 2 Orders (Regular + Subscription) ──
    const subSubtotalRaw = subscriptionItems.reduce(
      (sum, it) => sum + (Number(it.lineSmallestAmount) || 0),
      0,
    )
    const subItemsTotalSmallest =
      subSubtotalRaw > 0
        ? subSubtotalRaw
        : Math.max(0, Math.round(parseFloat(String(metadata.subscriptionSubtotalSmallest || 0)) || 0))

    const regSubtotalRaw = regularItems.reduce(
      (sum, it) => sum + (Number(it.lineSmallestAmount) || 0),
      0,
    )
    const regItemsTotalSmallest =
      regSubtotalRaw > 0
        ? regSubtotalRaw
        : Math.max(0, amountInSmallestUnit - subItemsTotalSmallest - deliverySmallest - taxSmallest)

    const regNeedsShipping = regularItems.some((it) => it.requiresShipping !== false)
    const subNeedsShipping = subscriptionItems.some((it) => it.requiresShipping !== false)
    const deliveryGoesToRegular = regNeedsShipping || !subNeedsShipping

    const totalItemsSubtotal = regItemsTotalSmallest + subItemsTotalSmallest
    const subTaxSmallest =
      taxSmallest > 0 && totalItemsSubtotal > 0
        ? Math.round((taxSmallest * subItemsTotalSmallest) / totalItemsSubtotal)
        : 0
    const regTaxSmallest = Math.max(0, taxSmallest - subTaxSmallest)

    const rawSubOrderSmallest =
      subItemsTotalSmallest +
      subTaxSmallest +
      (!deliveryGoesToRegular ? deliverySmallest : 0)

    const subOrderSmallest = Math.min(
      amountInSmallestUnit,
      Math.max(0, Math.round(rawSubOrderSmallest)),
    )
    const regOrderSmallest = Math.max(0, amountInSmallestUnit - subOrderSmallest)

    // Re-query immediately before creating each split order so an interleaved worker
    // creating one leg while the other leg awaits hooks/emails is always observed.
    const existingBeforeProduct = await findExistingOrdersForTransaction(payload, txId)
    const existingProductOrderDoc = existingBeforeProduct.find(
      (d: any) => d.orderType !== 'subscription',
    )

    let regularOrder: CreateOrderRecordResult | null = null
    if (existingProductOrderDoc) {
      regularOrder = {
        id: String(existingProductOrderDoc.id),
        reference: resolveOrderReference(existingProductOrderDoc),
        doc: existingProductOrderDoc,
        created: false,
      }
    } else {
      regularOrder = await createOrderRecord({
        payload,
        userId: userId || null,
        customerEmail,
        amount: regOrderSmallest,
        amountUnit: 'smallest',
        currency: currUpper,
        transactionId: txId,
        orderType: 'product',
        items: regularItems,
        shippingAddress: deliveryGoesToRegular ? undefined : null,
        deliveryMethod: deliveryGoesToRegular ? undefined : null,
        taxAmount: regTaxSmallest,
        metadata,
        skipTransactionLookup: true,
      }).catch(() => null)
    }

    const existingBeforeSub = await findExistingOrdersForTransaction(payload, txId)
    const existingSubOrderDoc = existingBeforeSub.find(
      (d: any) => d.orderType === 'subscription',
    )

    let subscriptionOrder: CreateOrderRecordResult | null = null
    if (existingSubOrderDoc) {
      await backfillSubscriptionLinks({
        payload,
        orderDoc: existingSubOrderDoc,
        subscriptionId,
      })
      subscriptionOrder = {
        id: String(existingSubOrderDoc.id),
        reference: resolveOrderReference(existingSubOrderDoc),
        doc: existingSubOrderDoc,
        created: false,
      }
    } else {
      subscriptionOrder = await createOrderRecord({
        payload,
        userId: userId || null,
        customerEmail,
        amount: subOrderSmallest,
        amountUnit: 'smallest',
        currency: currUpper,
        transactionId: txId,
        subscriptionId: subscriptionId || undefined,
        orderType: 'subscription',
        items: subscriptionItems,
        shippingAddress: !deliveryGoesToRegular && subNeedsShipping ? undefined : null,
        deliveryMethod: !deliveryGoesToRegular && subNeedsShipping ? undefined : null,
        taxAmount: subTaxSmallest,
        // Coupon discount is recorded once on the primary regular order in mixed checkouts
        couponCode: null,
        discountAmount: 0,
        metadata,
        skipTransactionLookup: true,
      }).catch(() => null)
    }

    const summaryOrders: SplitOrderSummary[] = []
    if (regularOrder) {
      summaryOrders.push({
        orderId: regularOrder.id,
        orderRef: regularOrder.reference,
        orderType: 'product',
        amount: regOrderSmallest,
        items: buildOrderSummaryItems(regularItems, prodMap, currUpper),
        ...(deliveryGoesToRegular && deliverySmallest > 0 ? { deliveryCost: deliverySmallest } : {}),
        ...(regTaxSmallest > 0 ? { taxAmount: regTaxSmallest } : {}),
      })
    }
    if (subscriptionOrder) {
      summaryOrders.push({
        orderId: subscriptionOrder.id,
        orderRef: subscriptionOrder.reference,
        orderType: 'subscription',
        amount: subOrderSmallest,
        items: buildOrderSummaryItems(subscriptionItems, prodMap, currUpper),
        ...(!deliveryGoesToRegular && deliverySmallest > 0 ? { deliveryCost: deliverySmallest } : {}),
        ...(subTaxSmallest > 0 ? { taxAmount: subTaxSmallest } : {}),
        subscriptionInterval: metadata.subscriptionInterval || 'month',
      })
    }

    return {
      transaction,
      isNewTransaction,
      order: regularOrder ?? subscriptionOrder,
      regularOrder,
      subscriptionOrder,
      orders: summaryOrders,
      recurringAmountSmallest: subItemsTotalSmallest,
      subscriptionItems,
      regularItems,
    }
  })()

  pendingStripeSettlements.set(piId, work)
  try {
    return await work
  } finally {
    pendingStripeSettlements.delete(piId)
  }
}

/**
 * Links an active Subscription document to its matching Subscription Order (found via its
 * Transaction or `stripePaymentIntentId`) without ever creating a duplicate Order record.
 * When multiple split Orders share the same Transaction (mixed checkout), selects the
 * `orderType: 'subscription'` Order.
 */
export async function linkSubscriptionToOrder(params: {
  payload: Payload
  subscriptionId: string
  paymentIntentId?: string | null
  transactionId?: string | null
}): Promise<string | null> {
  const { payload, subscriptionId, paymentIntentId, transactionId } = params

  try {
    let resolvedTxId = transactionId ? String(transactionId) : null

    if (!resolvedTxId && paymentIntentId) {
      const txRes = await payload.find({
        collection: ASAAS_SLUGS.transactions as any,
        where: { stripePaymentIntentId: { equals: paymentIntentId.trim() } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      if (txRes.docs.length > 0) {
        resolvedTxId = String(txRes.docs[0].id)
      }
    }

    if (!resolvedTxId) return null

    const orderRes = await payload.find({
      collection: 'orders' as any,
      where: { transactions: { contains: resolvedTxId } },
      limit: 10,
      depth: 0,
      overrideAccess: true,
    })

    if (orderRes.docs.length === 0) return null

    const preferredSubOrder = orderRes.docs.find((d: any) => d.orderType === 'subscription')
    // Only convert an un-typed single order if there isn't a separate regular product order
    const targetOrderDoc: any = preferredSubOrder ?? (orderRes.docs.length === 1 ? orderRes.docs[0] : null)
    if (!targetOrderDoc) return null

    await backfillSubscriptionLinks({
      payload,
      orderDoc: targetOrderDoc,
      subscriptionId,
      forceOrderTypeSubscription: true,
    })
    return String(targetOrderDoc.id)
  } catch (err: any) {
    payload.logger?.warn?.(
      `[linkSubscriptionToOrder] Could not link subscription ${subscriptionId}: ${err?.message}`,
    )
    return null
  }
}
