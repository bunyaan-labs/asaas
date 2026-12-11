import 'only-server'

import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { ASAAS_SLUGS } from '../../payments/adapters/asaas/constants'

export interface ClaimOrderResult {
  success: boolean
  message?: string
  error?: string
  orderId?: string
  alreadyLinked?: boolean
}

/**
 * Service to link/claim a previous guest order and its transaction to a logged-in user account.
 * Validates that the order number exists, is not already assigned to another user,
 * and that the email address recorded during guest checkout matches the user's account email.
 */
export async function claimGuestOrderService(params: {
  userId: string
  userEmail: string
  orderNumber: string
}): Promise<ClaimOrderResult> {
  const { userId, userEmail, orderNumber } = params
  const payload = await getResolvedPayload()

  if (!userId || !userEmail) {
    return {
      success: false,
      error: 'You must be signed in to link orders to your account.',
    }
  }

  const cleanQuery = (orderNumber || '').trim()
  if (!cleanQuery) {
    return {
      success: false,
      error: 'Please enter a valid order number or reference.',
    }
  }

  const normalizedUserEmail = userEmail.toLowerCase().trim()

  try {
    // ── 1. Search for matching orders ─────────────────────────────────────────
    let matchedOrder: any = null
    try {
      const ordersRes = await payload.find({
        collection: 'orders' as any,
        where: {
          or: [
            { id: { equals: cleanQuery } },
            { reference: { equals: cleanQuery } },
            { transaction: { equals: cleanQuery } },
          ],
        },
        depth: 1,
        limit: 5,
        overrideAccess: true,
      })

      if (ordersRes.docs && ordersRes.docs.length > 0) {
        matchedOrder = ordersRes.docs[0]
      }
    } catch {
      // Orders collection query fallback
    }

    // ── 2. Search for matching transactions ───────────────────────────────────
    let matchedTransaction: any = null
    try {
      const txRes = await payload.find({
        collection: ASAAS_SLUGS.transactions,
        where: {
          or: [
            { id: { equals: cleanQuery } },
            { reference: { equals: cleanQuery } },
            { paymentReference: { equals: cleanQuery } },
            { stripePaymentIntentId: { equals: cleanQuery } },
            { paypalOrderId: { equals: cleanQuery } },
          ],
        },
        depth: 1,
        limit: 5,
        overrideAccess: true,
      })

      if (txRes.docs && txRes.docs.length > 0) {
        matchedTransaction = txRes.docs[0]
      }
    } catch {
      // Transactions query fallback
    }

    const GENERIC_CLAIM_ERROR =
      'Order not found or cannot be linked to this account. Please verify your order number and ensure your account email matches the one used during checkout.'

    // If neither was found by direct query, try searching by numeric id or metadata
    if (!matchedOrder && !matchedTransaction) {
      return {
        success: false,
        error: GENERIC_CLAIM_ERROR,
      }
    }

    // ── 3. Validate existing ownership & email match ──────────────────────────
    // Check if order already has an assigned owner
    const existingOrderCustomerId = matchedOrder?.customer
      ? typeof matchedOrder.customer === 'object'
        ? String(matchedOrder.customer.id)
        : String(matchedOrder.customer)
      : null

    const existingTxUserId = matchedTransaction?.user
      ? typeof matchedTransaction.user === 'object'
        ? String(matchedTransaction.user.id)
        : String(matchedTransaction.user)
      : null

    // Already linked to THIS user
    if (
      (existingOrderCustomerId && existingOrderCustomerId === String(userId)) ||
      (existingTxUserId && existingTxUserId === String(userId))
    ) {
      return {
        success: true,
        alreadyLinked: true,
        message: 'This order is already linked to your account.',
        orderId: String(matchedOrder?.id || matchedTransaction?.id),
      }
    }

    // Already linked to a DIFFERENT user
    if (
      (existingOrderCustomerId && existingOrderCustomerId !== String(userId)) ||
      (existingTxUserId && existingTxUserId !== String(userId))
    ) {
      return {
        success: false,
        error: GENERIC_CLAIM_ERROR,
      }
    }

    // Check email match
    const orderEmail = (
      matchedOrder?.customerEmail ||
      matchedOrder?.shippingAddress?.email ||
      matchedTransaction?.metadata?.customerEmail ||
      matchedTransaction?.metadata?.email ||
      ''
    )
      .toLowerCase()
      .trim()

    if (!orderEmail || orderEmail !== normalizedUserEmail) {
      return {
        success: false,
        error: GENERIC_CLAIM_ERROR,
      }
    }

    // ── 4. Attach order and transaction to the user ───────────────────────────
    if (matchedOrder?.id) {
      await payload.update({
        collection: 'orders' as any,
        id: matchedOrder.id,
        data: {
          customer: userId,
        },
        overrideAccess: true,
      })
    }

    if (matchedTransaction?.id) {
      await payload.update({
        collection: ASAAS_SLUGS.transactions,
        id: matchedTransaction.id,
        data: {
          user: userId,
        },
        overrideAccess: true,
      })
    }

    // If order is linked to transaction or vice versa, update linked partner too
    if (matchedOrder?.transaction && !matchedTransaction) {
      const linkedTxId =
        typeof matchedOrder.transaction === 'object'
          ? matchedOrder.transaction.id
          : matchedOrder.transaction
      if (linkedTxId) {
        await payload
          .update({
            collection: ASAAS_SLUGS.transactions,
            id: linkedTxId,
            data: { user: userId },
            overrideAccess: true,
          })
          .catch(() => {})
      }
    }

    payload.logger.info(
      `[ClaimOrder] Successfully linked order ${cleanQuery} to user ${userId} (${normalizedUserEmail})`,
    )

    return {
      success: true,
      message: 'Order successfully linked to your account!',
      orderId: String(matchedOrder?.id || matchedTransaction?.id),
    }
  } catch (err: any) {
    payload.logger.error(`[ClaimOrder] Error linking order: ${err?.message}`)
    return {
      success: false,
      error: err?.message || 'Failed to claim order. Please try again.',
    }
  }
}
