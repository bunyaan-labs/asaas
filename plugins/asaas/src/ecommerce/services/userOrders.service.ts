import 'only-server'

import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { fromSmallestUnit } from '@/core'
import { ASAAS_SLUGS } from '../../payments/adapters/asaas/constants'
import { unpackJsonFromStripeMetadata } from '../../payments/adapters/stripe/stripeMetadata'

export interface OrderProductItem {
  id: string
  title: string
  price: number
  quantity: number
  thumbnail?: any
  slug?: string | null
}

export interface OrderRefundRequest {
  id: string
  reference?: string | null
  amount: number
  currency: string
  status: 'pending' | 'succeeded' | 'failed' | 'canceled'
  type: 'full' | 'partial'
  reason?: string | null
  notes?: string | null
  createdAt?: string | null
}

export interface EcommerceOrder {
  id: string
  transactionId?: string | null
  reference?: string | null
  orderType?: 'product' | 'subscription' | 'booking' | string | null
  amount: number
  currency: string
  status: 'completed' | 'pending' | 'failed' | 'cancelled'
  paymentGateway?: string | null
  paymentMethod?: string | null
  type?: string | null
  metadata?: any
  items?: OrderProductItem[]
  refundRequests?: OrderRefundRequest[]
  createdAt: string
}

export interface GetUserOrdersParams {
  userId: string
  userEmail?: string
}

export interface GetUserOrdersResult {
  success: boolean
  error?: string
  orders: EcommerceOrder[]
}

function normalizeOrderStatus(
  rawStatus: unknown,
  defaultStatus: 'completed' | 'pending' = 'completed',
): 'completed' | 'pending' | 'failed' | 'cancelled' {
  const norm = String(rawStatus || '').toLowerCase()
  if (norm === 'completed') return 'completed'
  if (norm === 'pending') return 'pending'
  if (norm === 'cancelled' || norm === 'canceled') return 'cancelled'
  if (norm === 'failed') return 'failed'
  return defaultStatus
}

function extractLinkedTxIds(orderDoc: any): string[] {
  const linkedTxIds: string[] = []
  if (Array.isArray(orderDoc.transactions)) {
    orderDoc.transactions.forEach((t: any) => {
      const tid = typeof t === 'object' && t !== null ? t.id : t
      if (tid) linkedTxIds.push(String(tid))
    })
  }
  const singleTxId =
    typeof orderDoc.transaction === 'object' ? orderDoc.transaction?.id : orderDoc.transaction
  if (singleTxId) linkedTxIds.push(String(singleTxId))
  return Array.from(new Set(linkedTxIds))
}

function resolveMajorOrderItemPrice(item: any, product: any, variant: any, currencyUpper: string): number {
  if (typeof item.price === 'number' && Number.isFinite(item.price)) {
    return item.price
  }
  if (typeof item.unitAmount === 'number' && Number.isFinite(item.unitAmount)) {
    return fromSmallestUnit(item.unitAmount, currencyUpper)
  }
  const priceKey = `priceIn${currencyUpper}`
  const variantRaw = variant && typeof variant[priceKey] === 'number' ? variant[priceKey] : null
  const prodRaw = product && typeof product[priceKey] === 'number' ? product[priceKey] : null
  const smallest = variantRaw ?? prodRaw
  if (typeof smallest === 'number' && Number.isFinite(smallest)) {
    return fromSmallestUnit(smallest, currencyUpper)
  }
  return 0
}

/**
 * Service to retrieve all eCommerce orders and transactions belonging to a user.
 * Prefers persisted `orders` documents (handling split regular/subscription orders sharing
 * a single transaction cleanly) and includes any standalone transactions without orders.
 */
export async function getUserOrdersService(
  params: GetUserOrdersParams,
): Promise<GetUserOrdersResult> {
  const { userId, userEmail } = params
  const payload = await getResolvedPayload()

  if (!userId) {
    return { success: false, error: 'User ID is required.', orders: [] }
  }

  try {
    // ── 1. Fetch User Refunds (to attach refund requests to transactions/orders) ─
    const refundsByTxId = new Map<string, OrderRefundRequest[]>()
    try {
      const refundsResult = await payload.find({
        collection: 'refunds' as any,
        where: {
          user: { equals: userId },
        },
        depth: 1,
        limit: 100,
        overrideAccess: true,
      })

      ;(refundsResult.docs || []).forEach((ref: any) => {
        const txId =
          typeof ref.transaction === 'object' && ref.transaction !== null
            ? String(ref.transaction.id)
            : String(ref.transaction)

        if (txId) {
          const list = refundsByTxId.get(txId) || []
          list.push({
            id: String(ref.id),
            reference: ref.reference || null,
            amount: ref.amount || 0,
            currency: ref.currency || 'usd',
            status: ref.status || 'pending',
            type: ref.type || 'full',
            reason: ref.reason || null,
            notes: ref.notes || null,
            createdAt: ref.createdAt || null,
          })
          refundsByTxId.set(txId, list)
        }
      })
    } catch {
      // Silently continue if refunds collection is empty or not yet mounted
    }

    // ── 2. Fetch User Transactions & Orders ───────────────────────────────────
    const [transactionsResult, ordersResult] = await Promise.all([
      payload
        .find({
          collection: ASAAS_SLUGS.transactions,
          where: {
            user: { equals: userId },
          },
          depth: 1,
          limit: 100,
          sort: '-createdAt',
          overrideAccess: true,
        })
        .catch(() => ({ docs: [] })),
      payload
        .find({
          collection: 'orders' as any,
          where: {
            customer: { equals: userId },
          },
          depth: 2,
          limit: 100,
          sort: '-createdAt',
          overrideAccess: true,
        })
        .catch(() => ({ docs: [] })),
    ])

    const txDocs = transactionsResult.docs || []
    const orderDocs = ordersResult.docs || []

    const txById = new Map<string, any>()
    for (const tx of txDocs) {
      if (tx?.id) txById.set(String(tx.id), tx)
    }

    const coveredTxIds = new Set<string>()
    const ecommerceOrders: EcommerceOrder[] = []

    // ── 3. First map persisted `orders` (supports 1:N Transaction -> Split Orders) ──
    orderDocs.forEach((orderDoc: any) => {
      const orderId = String(orderDoc.id)
      const linkedTxIds = extractLinkedTxIds(orderDoc)
      linkedTxIds.forEach((tid) => coveredTxIds.add(tid))

      const primaryTxId = linkedTxIds[0] || null
      const linkedTx =
        (primaryTxId ? txById.get(primaryTxId) : null) ||
        (Array.isArray(orderDoc.transactions) && typeof orderDoc.transactions[0] === 'object'
          ? orderDoc.transactions[0]
          : null)

      const orderCurrency = String(orderDoc.currency || linkedTx?.currency || 'USD').toUpperCase()
      const orderMajorAmount =
        typeof orderDoc.total === 'number'
          ? orderDoc.total
          : typeof orderDoc.amount === 'number'
            ? fromSmallestUnit(orderDoc.amount, orderCurrency)
            : typeof linkedTx?.amount === 'number'
              ? linkedTx.amount
              : 0
      const orderRef = orderDoc.reference || orderId

      let orderItems: OrderProductItem[] = []
      if (Array.isArray(orderDoc.items)) {
        orderItems = orderDoc.items.map((item: any, idx: number) => {
          const product = typeof item.product === 'object' ? item.product : null
          const variant = typeof item.variant === 'object' ? item.variant : null
          return {
            id: String(product?.id || item.product || idx),
            title: String(product?.title || item.title || `Product #${idx + 1}`),
            price: resolveMajorOrderItemPrice(item, product, variant, orderCurrency),
            quantity: Number(item.quantity || 1),
            thumbnail: product?.thumbnail || product?.gallery?.[0] || null,
            slug: product?.slug || null,
          }
        })
      }

      if (orderItems.length === 0) {
        orderItems = [
          {
            id: orderId,
            title: `Order #${orderRef}`,
            price: orderMajorAmount,
            quantity: 1,
          },
        ]
      }

      const refundRequests = primaryTxId ? refundsByTxId.get(primaryTxId) || [] : []

      ecommerceOrders.push({
        id: orderId,
        transactionId: primaryTxId,
        reference: orderRef,
        orderType: orderDoc.orderType || 'product',
        amount: orderMajorAmount,
        currency: orderCurrency.toLowerCase(),
        status: normalizeOrderStatus(orderDoc.status, 'pending'),
        paymentGateway: orderDoc.paymentGateway || linkedTx?.paymentGateway || null,
        paymentMethod: orderDoc.paymentMethod || linkedTx?.paymentMethod || null,
        type: 'charge',
        metadata: {
          recipientName: orderDoc.shippingAddress?.firstName
            ? `${orderDoc.shippingAddress.firstName} ${orderDoc.shippingAddress.lastName || ''}`.trim()
            : linkedTx?.metadata?.recipientName,
          phone: orderDoc.shippingAddress?.phone || linkedTx?.metadata?.phone,
          customerEmail: orderDoc.customerEmail || userEmail || linkedTx?.metadata?.customerEmail,
          shippingAddress: orderDoc.shippingAddress?.addressLine1,
          city: orderDoc.shippingAddress?.city,
          country: orderDoc.shippingAddress?.country,
          deliveryMethodTitle: orderDoc.deliveryMethod?.methodTitle,
          orderType: orderDoc.orderType || 'product',
          ...(orderDoc.metadata || {}),
        },
        items: orderItems,
        refundRequests,
        createdAt: orderDoc.createdAt || new Date().toISOString(),
      })
    })

    // ── 4. Append standalone transactions that aren't backed by an Order doc ──
    txDocs.forEach((doc: any) => {
      const txId = String(doc.id)
      if (coveredTxIds.has(txId) || doc.type === 'refund') return

      const metadata = doc.metadata || {}
      let parsedItems: OrderProductItem[] = []
      const txCurr = String(doc.currency || 'USD').toUpperCase()
      const rawItems = unpackJsonFromStripeMetadata<any[]>(metadata, 'items')

      if (Array.isArray(rawItems)) {
        parsedItems = rawItems.map((item: any, idx: number) => {
          if (typeof item === 'object' && item !== null) {
            return {
              id: String(item.id || item.productId || idx),
              title: String(item.title || item.name || `Product #${idx + 1}`),
              price: Number(
                typeof item.price === 'number'
                  ? fromSmallestUnit(item.price, txCurr) / Math.max(1, Number(item.quantity || 1))
                  : item.unitPrice || doc.amount / (rawItems.length || 1),
              ),
              quantity: Number(item.quantity || 1),
              thumbnail: item.thumbnail || item.image || null,
              slug: item.slug || null,
            }
          }
          return {
            id: String(item),
            title: `Product #${item}`,
            price: Number(doc.amount / (rawItems.length || 1)),
            quantity: 1,
          }
        })
      }

      if (parsedItems.length === 0) {
        parsedItems = [
          {
            id: txId,
            title:
              metadata.label || (doc.reference ? `Order #${doc.reference}` : 'Product Purchase'),
            price: Number(doc.amount || 0),
            quantity: 1,
          },
        ]
      }

      ecommerceOrders.push({
        id: txId,
        transactionId: txId,
        reference: doc.reference || doc.paymentReference || null,
        amount: doc.amount || 0,
        currency: doc.currency || 'usd',
        status: normalizeOrderStatus(doc.status, 'completed'),
        paymentGateway: doc.paymentGateway || null,
        paymentMethod: doc.paymentMethod || null,
        type: doc.type || 'charge',
        metadata: doc.metadata || null,
        items: parsedItems,
        refundRequests: refundsByTxId.get(txId) || [],
        createdAt: doc.createdAt || new Date().toISOString(),
      })
    })

    // Sort combined orders descending by createdAt
    ecommerceOrders.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )

    return {
      success: true,
      orders: ecommerceOrders,
    }
  } catch (err: any) {
    payload.logger.error(`[GetUserOrders] Unexpected error: ${err?.message}`)
    return {
      success: false,
      error: err?.message || 'Failed to retrieve orders.',
      orders: [],
    }
  }
}
