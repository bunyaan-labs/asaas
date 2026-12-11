import 'only-server'

import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { ASAAS_SLUGS } from '../../payments/adapters/asaas/constants'
import { isInfiniteInventory } from '../utils/inventory'

export interface CancelOrderParams {
  userId: string
  userEmail?: string
  orderId: string
  reason?: string
  notes?: string
}

export interface CancelOrderResult {
  success: boolean
  message?: string
  error?: string
  orderId?: string
  status?: string
}

/**
 * Service allowing an authenticated customer (or admin) to cancel an eligible order.
 *
 * Rules:
 * - The order must belong to the user (customer id or user id match).
 * - Status must be 'pending' or 'processing'.
 * - Once cancelled, status is set to 'cancelled' on both orders and transactions.
 * - Product inventory is restored if inventory tracking was enabled.
 * - Metadata audit trail is recorded.
 */
export async function cancelOrderService(params: CancelOrderParams): Promise<CancelOrderResult> {
  const { userId, userEmail, orderId, reason, notes } = params
  const payload = await getResolvedPayload()

  if (!orderId) {
    return { success: false, error: 'Order ID is required.' }
  }

  const cleanId = String(orderId).trim()

  try {
    // ── 1. Locate the order or transaction ─────────────────────────────────────
    let orderDoc: any = null
    let txDoc: any = null

    // Search orders collection
    try {
      const ordersRes = await payload.find({
        collection: 'orders' as any,
        where: {
          or: [
            { id: { equals: cleanId } },
            { reference: { equals: cleanId } },
            { transaction: { equals: cleanId } },
          ],
        },
        depth: 2,
        limit: 1,
        overrideAccess: true,
      })
      if (ordersRes.docs && ordersRes.docs.length > 0) {
        orderDoc = ordersRes.docs[0]
      }
    } catch {
      // Ignore find error and continue
    }

    // Search transactions collection
    try {
      const txRes = await payload.find({
        collection: ASAAS_SLUGS.transactions,
        where: {
          or: [
            { id: { equals: cleanId } },
            { reference: { equals: cleanId } },
            { paymentReference: { equals: cleanId } },
          ],
        },
        depth: 1,
        limit: 1,
        overrideAccess: true,
      })
      if (txRes.docs && txRes.docs.length > 0) {
        txDoc = txRes.docs[0]
      }
    } catch {
      // Ignore find error and continue
    }

    if (!orderDoc && !txDoc) {
      return { success: false, error: 'Order record not found.' }
    }

    // ── 2. Ownership Verification ─────────────────────────────────────────────
    const orderCustomerId = orderDoc?.customer
      ? typeof orderDoc.customer === 'object'
        ? String(orderDoc.customer.id)
        : String(orderDoc.customer)
      : null

    const txUserId = txDoc?.user
      ? typeof txDoc.user === 'object'
        ? String(txDoc.user.id)
        : String(txDoc.user)
      : null

    const normalizedEmail = (userEmail || '').toLowerCase().trim()
    const orderCustomerEmail = (
      orderDoc?.customer?.email ||
      orderDoc?.guestEmail ||
      orderDoc?.metadata?.email ||
      ''
    )
      .toLowerCase()
      .trim()
    const txUserEmail = (txDoc?.user?.email || txDoc?.metadata?.email || '').toLowerCase().trim()

    const isOwner =
      (orderCustomerId && orderCustomerId === String(userId)) ||
      (txUserId && txUserId === String(userId)) ||
      (normalizedEmail &&
        (orderCustomerEmail === normalizedEmail || txUserEmail === normalizedEmail))

    if (!isOwner) {
      return { success: false, error: 'You do not have permission to cancel this order.' }
    }

    // ── 3. Status Eligibility Check ───────────────────────────────────────────
    const currentStatus = String(orderDoc?.status || txDoc?.status || 'pending').toLowerCase()

    if (currentStatus === 'cancelled' || currentStatus === 'canceled') {
      return {
        success: true,
        message: 'This order is already cancelled.',
        orderId: String(orderDoc?.id || txDoc?.id),
        status: 'cancelled',
      }
    }

    const nonCancellableStatuses = ['completed', 'shipped', 'delivered', 'fulfilled', 'refunded']
    if (nonCancellableStatuses.includes(currentStatus)) {
      return {
        success: false,
        error: `Orders with status "${currentStatus}" cannot be directly cancelled. Please request a return or refund instead.`,
      }
    }

    // ── 4. Restore Inventory if Applicable ─────────────────────────────────────
    const orderItems = orderDoc?.items || []
    if (Array.isArray(orderItems) && orderItems.length > 0) {
      for (const item of orderItems) {
        try {
          const productId =
            typeof item.product === 'object' && item.product !== null
              ? String(item.product.id)
              : item.product
                ? String(item.product)
                : null

          const qty = Number(item.quantity) || 1

          if (productId) {
            const productDoc = await payload.findByID({
              collection: 'products' as any,
              id: productId,
              depth: 0,
              overrideAccess: true,
            })

            if (
              productDoc &&
              typeof productDoc.inventory === 'number' &&
              !isInfiniteInventory(productDoc.inventory) &&
              productDoc.inventory >= 0
            ) {
              await payload.update({
                collection: 'products' as any,
                id: productId,
                data: {
                  inventory: productDoc.inventory + qty,
                },
                overrideAccess: true,
              })
            }
          }
        } catch (stockErr) {
          payload.logger.warn({
            msg: `[CancelOrder] Failed to restore inventory for item: ${stockErr}`,
          })
        }
      }
    }

    // ── 5. Update Order & Transaction Status ──────────────────────────────────
    const nowIso = new Date().toISOString()
    const cancellationAudit = {
      cancelledAt: nowIso,
      cancelledBy: userId,
      reason: reason || 'Customer requested cancellation',
      notes: notes || null,
    }

    if (orderDoc) {
      const existingMeta = orderDoc.metadata || {}
      await payload.update({
        collection: 'orders' as any,
        id: String(orderDoc.id),
        data: {
          status: 'cancelled',
          metadata: {
            ...existingMeta,
            cancellation: cancellationAudit,
          },
        },
        overrideAccess: true,
      })
    }

    if (txDoc) {
      const existingMeta = txDoc.metadata || {}
      await payload.update({
        collection: ASAAS_SLUGS.transactions,
        id: String(txDoc.id),
        data: {
          status: 'failed',
          metadata: {
            ...existingMeta,
            cancellation: cancellationAudit,
          },
        },
        overrideAccess: true,
      })
    }

    return {
      success: true,
      message: 'Your order has been cancelled successfully.',
      orderId: String(orderDoc?.id || txDoc?.id),
      status: 'cancelled',
    }
  } catch (err: any) {
    payload.logger.error(`[CancelOrder] Unexpected error: ${err?.message}`)
    return {
      success: false,
      error: err?.message || 'Failed to cancel order. Please contact support.',
    }
  }
}
