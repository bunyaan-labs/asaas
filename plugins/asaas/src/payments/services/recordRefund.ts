import type { Payload } from 'payload'
import { fromSmallestUnit, toSmallestUnit } from '@/core'
import { ASAAS_SLUGS } from '../adapters/asaas/constants'
import { unpackJsonFromStripeMetadata } from '../adapters/stripe/stripeMetadata'
import { dispatchPayablePaymentRefunded } from './payableLifecycle.service'

const VALID_REFUND_REASONS = new Set([
  'duplicate',
  'fraudulent',
  'requested_by_customer',
  'other',
])

function normalizeRefundReason(
  reason?: string | null,
): 'duplicate' | 'fraudulent' | 'requested_by_customer' | 'other' {
  if (reason && VALID_REFUND_REASONS.has(reason)) {
    return reason as 'duplicate' | 'fraudulent' | 'requested_by_customer' | 'other'
  }
  return 'other'
}

export interface RecordRefundSettlementParams {
  payload: Payload
  originalTransaction: any
  refundAmountSmallest: number
  currency?: string
  isFullRefund: boolean
  reason?: string | null
  externalRefundId?: string | null
  notes?: string
}

export interface RecordRefundSettlementResult {
  refundDoc: any
  refundTransaction: any | null
  created: boolean
  updatedOrderIds: string[]
  effectiveFullRefund: boolean
}

/**
 * Shared, idempotent refund ledger settlement for both Stripe (`charge.refunded` webhook)
 * and PayPal/Mollie/Offline Admin refunds:
 * 1. Creates or reuses the `refunds` document (`overrideAccess: true`).
 * 2. Records a matching positive `amount` ledger entry with `type: 'refund'` in `transactions`
 *    (conforming to `Transactions.amount` `min: 0` / `validateNonNegativeNumber`, while
 *    revenue analytics identify outflows via `type === 'refund'`).
 * 3. When cumulative succeeded refunds cover the full original charge, updates linked
 *    `orders` status to `'refunded'` and unpacks chunked `items` metadata (or order items)
 *    to run `dispatchPayablePaymentRefunded` (restoring product/variant inventory & cancelling holds).
 */
export async function recordRefundSettlement(
  params: RecordRefundSettlementParams,
): Promise<RecordRefundSettlementResult> {
  const {
    payload,
    originalTransaction,
    refundAmountSmallest,
    isFullRefund,
    reason,
    externalRefundId,
    notes,
  } = params

  const originalTxnId = String(originalTransaction.id)
  const currUpper = (params.currency || originalTransaction.currency || 'USD')
    .trim()
    .toUpperCase()
  const positiveRefundMajor = Math.abs(fromSmallestUnit(Math.max(0, refundAmountSmallest), currUpper))
  const userId =
    typeof originalTransaction.user === 'object' && originalTransaction.user !== null
      ? String(originalTransaction.user.id)
      : originalTransaction.user
        ? String(originalTransaction.user)
        : undefined

  // 1. Inspect existing refunds & refund transactions for idempotency / self-healing
  const [existingRefundsRes, existingRefundTxRes] = await Promise.all([
    payload
      .find({
        collection: ASAAS_SLUGS.refunds as any,
        where: { transaction: { equals: originalTxnId } },
        limit: 100,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => ({ docs: [] as any[] })),
    payload
      .find({
        collection: ASAAS_SLUGS.transactions as any,
        where: {
          and: [
            { type: { equals: 'refund' } },
            ...(originalTransaction.stripePaymentIntentId
              ? [{ stripePaymentIntentId: { equals: originalTransaction.stripePaymentIntentId } }]
              : []),
          ],
        },
        limit: 100,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => ({ docs: [] as any[] })),
  ])

  const existingRefundTxs = (existingRefundTxRes.docs || []).filter(
    (t: any) =>
      String(t?.metadata?.originalTransactionId || '') === originalTxnId ||
      (externalRefundId && String(t?.metadata?.externalRefundId || '') === String(externalRefundId)),
  )

  if (externalRefundId) {
    const matchedTx = existingRefundTxs.find(
      (t: any) => String(t?.metadata?.externalRefundId || '') === String(externalRefundId),
    )
    if (matchedTx) {
      const matchedRefundId = matchedTx?.metadata?.refundId
        ? String(matchedTx.metadata.refundId)
        : null
      const matchedRefundDoc =
        (matchedRefundId
          ? existingRefundsRes.docs.find((r: any) => String(r.id) === matchedRefundId)
          : null) ||
        existingRefundsRes.docs.find((r: any) => r.status === 'succeeded') ||
        null
      return {
        refundDoc: matchedRefundDoc,
        refundTransaction: matchedTx,
        created: false,
        updatedOrderIds: [],
        effectiveFullRefund: Boolean(isFullRefund),
      }
    }
  }

  const succeededRefunds = (existingRefundsRes.docs || []).filter(
    (r: any) => r.status === 'succeeded',
  )
  const existingFullRefundDoc = succeededRefunds.find((r: any) => r.type === 'full') || null

  if (isFullRefund && existingFullRefundDoc && existingRefundTxs.length > 0) {
    return {
      refundDoc: existingFullRefundDoc,
      refundTransaction: existingRefundTxs[0],
      created: false,
      updatedOrderIds: [],
      effectiveFullRefund: true,
    }
  }

  // Determine cumulative refund coverage
  const originalChargeSmallest = toSmallestUnit(Number(originalTransaction.amount) || 0, currUpper)
  const priorRefundedSmallest = succeededRefunds.reduce(
    (sum: number, r: any) => sum + toSmallestUnit(Number(r.amount) || 0, currUpper),
    0,
  )

  let refundDoc = isFullRefund && existingFullRefundDoc ? existingFullRefundDoc : null
  let createdNewRefundDoc = false

  if (!refundDoc) {
    const projectedTotalSmallest = priorRefundedSmallest + Math.round(refundAmountSmallest)
    const docIsFull =
      Boolean(isFullRefund) ||
      (originalChargeSmallest > 0 && projectedTotalSmallest >= originalChargeSmallest - 1)

    refundDoc = await payload.create({
      collection: ASAAS_SLUGS.refunds as any,
      data: {
        transaction: originalTxnId,
        ...(userId ? { user: userId } : {}),
        type: docIsFull ? 'full' : 'partial',
        amount: positiveRefundMajor,
        currency: currUpper as any,
        status: 'succeeded',
        reason: normalizeRefundReason(reason),
        ...(notes ? { notes } : {}),
        processedAt: new Date().toISOString(),
      } as any,
      overrideAccess: true,
    })
    createdNewRefundDoc = true
  }

  const cumulativeRefundedSmallest = createdNewRefundDoc
    ? priorRefundedSmallest + Math.round(refundAmountSmallest)
    : priorRefundedSmallest
  const effectiveFullRefund =
    Boolean(isFullRefund) ||
    (originalChargeSmallest > 0 && cumulativeRefundedSmallest >= originalChargeSmallest - 1)

  // 2. Record matching non-negative `type: 'refund'` ledger entry in `transactions`
  let refundTransaction: any = null
  const alreadyHasRefundTxForDoc = existingRefundTxs.some(
    (t: any) => String(t?.metadata?.refundId || '') === String(refundDoc.id),
  )

  if (!alreadyHasRefundTxForDoc) {
    const origMeta =
      originalTransaction.metadata && typeof originalTransaction.metadata === 'object'
        ? (originalTransaction.metadata as Record<string, any>)
        : {}

    refundTransaction = await payload.create({
      collection: ASAAS_SLUGS.transactions as any,
      data: {
        ...(userId ? { user: userId } : {}),
        type: 'refund',
        amount: positiveRefundMajor,
        currency: currUpper as any,
        status: 'completed',
        paymentGateway: originalTransaction.paymentGateway,
        paymentMethod: originalTransaction.paymentMethod,
        ...(originalTransaction.stripePaymentIntentId
          ? { stripePaymentIntentId: originalTransaction.stripePaymentIntentId }
          : {}),
        acceptTerms: true,
        metadata: {
          ...(origMeta.recipientName ? { recipientName: origMeta.recipientName } : {}),
          ...(origMeta.customerEmail ? { customerEmail: origMeta.customerEmail } : {}),
          ...(origMeta.guestEmail ? { guestEmail: origMeta.guestEmail } : {}),
          ...(origMeta.connectedAccountId
            ? { connectedAccountId: origMeta.connectedAccountId }
            : {}),
          originalTransactionId: originalTxnId,
          refundId: String(refundDoc.id),
          ...(externalRefundId ? { externalRefundId: String(externalRefundId) } : {}),
          ...(reason ? { reason } : {}),
        },
        processedAt: new Date().toISOString(),
      } as any,
      overrideAccess: true,
    })
  } else {
    refundTransaction = existingRefundTxs[0] || null
  }

  // 3. Find linked orders, transition status to `'refunded'` on full refund, and resolve items
  const linkedOrdersRes = await payload
    .find({
      collection: 'orders' as any,
      where: { transactions: { contains: originalTxnId } },
      limit: 25,
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => ({ docs: [] as any[] }))

  const linkedOrders = Array.isArray(linkedOrdersRes?.docs) ? linkedOrdersRes.docs : []
  const updatedOrderIds: string[] = []

  if (effectiveFullRefund && linkedOrders.length > 0) {
    for (const orderDoc of linkedOrders) {
      if (!orderDoc?.id || orderDoc.status === 'refunded') continue
      await payload
        .update({
          collection: 'orders' as any,
          id: String(orderDoc.id),
          data: { status: 'refunded' } as any,
          overrideAccess: true,
        })
        .then(() => {
          updatedOrderIds.push(String(orderDoc.id))
        })
        .catch(() => null)
    }
  }

  // 4. Unpack chunked Stripe metadata items (or fall back to linked orders' product items)
  //    and invoke payable lifecycle refund hooks (inventory restoration / hold cancellation).
  let unpackedItems =
    unpackJsonFromStripeMetadata<any[]>(
      originalTransaction.metadata as Record<string, any> | undefined,
      'items',
    ) ?? null

  if ((!Array.isArray(unpackedItems) || unpackedItems.length === 0) && linkedOrders.length > 0) {
    const seenOrderTypes = new Set<string>()
    const orderItemsFallback: any[] = []
    for (const ord of linkedOrders) {
      // Avoid double-restoring if a legacy duplicate split order existed for the same orderType
      const typeKey = String(ord?.orderType || 'product')
      if (seenOrderTypes.has(typeKey) && linkedOrders.filter((o) => o?.orderType === ord?.orderType).length > 1) {
        continue
      }
      seenOrderTypes.add(typeKey)
      if (Array.isArray(ord?.items)) {
        for (const it of ord.items) {
          if (it && (it.product || it.id)) {
            orderItemsFallback.push({
              collection: 'products',
              product: it.product || it.id,
              variant: it.variant,
              quantity: Math.max(1, Number(it.quantity || 1)),
            })
          }
        }
      }
    }
    if (orderItemsFallback.length > 0) {
      unpackedItems = orderItemsFallback
    }
  }

  if (unpackedItems) {
    await dispatchPayablePaymentRefunded({
      payload,
      refundId: String(refundDoc.id),
      transactionId: originalTxnId,
      orderId: linkedOrders[0]?.id ? String(linkedOrders[0].id) : undefined,
      isFullRefund: effectiveFullRefund,
      refundAmountInSmallestUnit: Math.round(refundAmountSmallest || 0),
      currency: currUpper,
      rawItems: unpackedItems,
      user: userId || null,
    }).catch((err) =>
      payload.logger?.error?.(
        `[recordRefundSettlement] Payable refund hook error for transaction ${originalTxnId}: ${err}`,
      ),
    )
  }

  return {
    refundDoc,
    refundTransaction,
    created: createdNewRefundDoc || Boolean(refundTransaction),
    updatedOrderIds,
    effectiveFullRefund,
  }
}
