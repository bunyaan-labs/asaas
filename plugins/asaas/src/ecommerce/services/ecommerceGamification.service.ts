import type { Payload } from 'payload'
import { GamificationEngine } from '@bunyaan/payload-gamifications'
import { fromSmallestUnit } from '../../core/utils/currency'

export interface RecordOrderGamificationArgs {
  doc: Record<string, any>
  payload: Payload
}

function resolveRelationId(ref: unknown): string | null {
  if (!ref) return null
  if (typeof ref === 'object' && ref !== null) {
    const id = (ref as any).id
    return id !== undefined && id !== null && String(id).trim() !== '' ? String(id) : null
  }
  const str = String(ref).trim()
  return str || null
}

/**
 * Records gamification events when an eCommerce order is created:
 * - `order_placed` (value: 1) — tracks how many orders a user placed
 * - `total_purchases` (value: rounded major order total) — tracks cumulative purchase spend
 * - `product_purchased` (value: quantity per product) — tracks buying specific products
 */
export async function recordOrderGamification({
  doc,
  payload,
}: RecordOrderGamificationArgs): Promise<void> {
  if (!doc || !payload) return
  if (!payload.collections?.['badges']) return
  if (doc.orderType === 'booking') return
  if (doc.status === 'cancelled' || doc.status === 'refunded') return

  const userId = resolveRelationId(doc.customer ?? doc.user)
  if (!userId) return

  const orderId = doc.id ? String(doc.id) : ''
  if (!orderId) return

  const orderCurrency = typeof doc.currency === 'string' && doc.currency ? doc.currency : 'USD'
  const rawTotalMajor =
    typeof doc.total === 'number' && Number.isFinite(doc.total)
      ? doc.total
      : typeof doc.amount === 'number' && Number.isFinite(doc.amount)
        ? fromSmallestUnit(doc.amount, orderCurrency)
        : 0

  try {
    await GamificationEngine.registerEvent({
      userId,
      activityKey: 'order_placed',
      value: 1,
      metadata: {
        orderId,
        orderType: doc.orderType || 'product',
        currency: orderCurrency,
        total: rawTotalMajor,
      },
      payload,
    })
  } catch (err) {
    payload.logger?.warn?.(`[Gamification] Failed to record order_placed for ${orderId}: ${err}`)
  }

  const roundedTotal = Math.round(rawTotalMajor)
  if (roundedTotal >= 1) {
    try {
      await GamificationEngine.registerEvent({
        userId,
        activityKey: 'total_purchases',
        value: Math.min(10_000_000, roundedTotal),
        metadata: {
          orderId,
          currency: orderCurrency,
          total: rawTotalMajor,
        },
        payload,
      })
    } catch (err) {
      payload.logger?.warn?.(
        `[Gamification] Failed to record total_purchases for ${orderId}: ${err}`,
      )
    }
  }

  const items = Array.isArray(doc.items) ? doc.items : []
  const productQuantities = new Map<string, number>()

  for (const item of items) {
    const productId = resolveRelationId(item?.product)
    if (!productId) continue
    const qty =
      typeof item?.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity > 0
        ? Math.floor(item.quantity)
        : 1
    productQuantities.set(productId, (productQuantities.get(productId) || 0) + qty)
  }

  for (const [productId, quantity] of productQuantities.entries()) {
    try {
      await GamificationEngine.registerEvent({
        userId,
        activityKey: 'product_purchased',
        value: Math.min(10_000_000, Math.max(1, quantity)),
        metadata: {
          orderId,
          productId,
          targetId: productId,
          quantity,
        },
        payload,
      })
    } catch (err) {
      payload.logger?.warn?.(
        `[Gamification] Failed to record product_purchased (${productId}) for ${orderId}: ${err}`,
      )
    }
  }
}
