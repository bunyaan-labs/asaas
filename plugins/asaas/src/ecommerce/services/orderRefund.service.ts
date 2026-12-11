import 'only-server'
import { randomBytes } from 'node:crypto'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { notifyRefundRaised } from '../../export/notifications'

/**
 * Generate a cryptographically secure 5-char alphanumeric suffix.
 */
function secureAlphanumeric(length: number): string {
  return randomBytes(Math.ceil(length / 2))
    .toString('hex')
    .slice(0, length)
    .toUpperCase()
}

export interface ReturnedProductItem {
  id: string
  title: string
  price: number
  quantity: number
  returnQuantity: number
  reason?: string
}

export interface CustomerRefundRequestParams {
  userId: string
  userEmail?: string
  transactionId: string
  refundType: 'full' | 'partial'
  returnItems: ReturnedProductItem[]
  requestedAmount: number
  reason: string
  customerNotes?: string
}

export interface CustomerRefundResult {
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

/**
 * Submits a return / refund request on behalf of the authenticated customer.
 */
export async function submitCustomerRefundRequest(
  params: CustomerRefundRequestParams,
): Promise<{ success: boolean; message?: string; refund?: CustomerRefundResult }> {
  const payload = await getResolvedPayload()

  // 1. Fetch original transaction (supporting both direct Transaction IDs and Order IDs)
  let resolvedTransactionId = params.transactionId
  let transaction: any = await payload
    .findByID({
      collection: 'transactions' as any,
      id: resolvedTransactionId,
      depth: 1,
      overrideAccess: true,
    })
    .catch(() => null)

  if (!transaction) {
    const orderDoc: any = await payload
      .findByID({
        collection: 'orders' as any,
        id: resolvedTransactionId,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)

    const orderCustomerId =
      typeof orderDoc?.customer === 'object' && orderDoc?.customer !== null
        ? String(orderDoc.customer.id)
        : orderDoc?.customer
          ? String(orderDoc.customer)
          : null

    if (orderDoc && orderCustomerId === String(params.userId)) {
      const linkedTx =
        (Array.isArray(orderDoc.transactions) && orderDoc.transactions[0]) || orderDoc.transaction
      const txId =
        typeof linkedTx === 'object' && linkedTx !== null
          ? String(linkedTx.id)
          : linkedTx
            ? String(linkedTx)
            : ''
      if (txId) {
        resolvedTransactionId = txId
        transaction = await payload
          .findByID({
            collection: 'transactions' as any,
            id: txId,
            depth: 1,
            overrideAccess: true,
          })
          .catch(() => null)
      }
    }
  }

  if (!transaction) {
    throw new Error('Transaction record not found.')
  }

  // 2. Ownership verification
  const txUserId =
    typeof transaction.user === 'object' && transaction.user !== null
      ? String((transaction.user as any).id)
      : transaction.user
        ? String(transaction.user)
        : null

  const isOwner = txUserId && txUserId === String(params.userId)

  if (!isOwner) {
    throw new Error('You do not have permission to manage this order.')
  }

  // 3. Check for existing pending refund requests
  const existingRefunds = await payload.find({
    collection: 'refunds' as any,
    where: {
      and: [{ transaction: { equals: resolvedTransactionId } }, { status: { equals: 'pending' } }],
    },
    limit: 1,
    overrideAccess: true,
  })

  if (existingRefunds.totalDocs > 0) {
    throw new Error(
      'A refund or return request is already under review for this order. Our support team will process it shortly.',
    )
  }

  // 4. Validate amount
  const maxRefundable = Number(transaction.amount) || 0
  const refundAmount = Number(params.requestedAmount)

  if (isNaN(refundAmount) || refundAmount <= 0) {
    throw new Error('Please specify a valid refund amount greater than 0.')
  }

  if (refundAmount > maxRefundable) {
    throw new Error(
      `Requested refund amount ($${refundAmount.toFixed(2)}) cannot exceed the original total charge ($${maxRefundable.toFixed(2)}).`,
    )
  }

  // 5. Construct detailed return breakdown notes
  const lines: string[] = [
    `=== CUSTOMER RETURN & REFUND REQUEST ===`,
    `Submitted by User ID: ${params.userId} (${params.userEmail || 'No email'}) on ${new Date().toLocaleString()}`,
    `Refund Type: ${params.refundType.toUpperCase()}`,
    `Requested Amount: ${(transaction.currency || 'USD').toUpperCase()} ${refundAmount.toFixed(2)} of ${maxRefundable.toFixed(2)}`,
    `Primary Reason: ${params.reason}`,
    params.customerNotes ? `Customer Explanation: ${params.customerNotes}` : '',
    ``,
    `Returned Products Breakdown:`,
  ]

  if (params.returnItems && params.returnItems.length > 0) {
    params.returnItems.forEach((item, index) => {
      lines.push(
        `  ${index + 1}. ${item.title || 'Product #' + item.id} — Returning ${item.returnQuantity} of ${item.quantity} (Unit: $${item.price.toFixed(2)})` +
          (item.reason ? ` [Reason: ${item.reason}]` : ''),
      )
    })
  } else {
    lines.push(`  Entire order (${transaction.metadata?.label || 'Full purchase'})`)
  }

  const notesText = lines.filter(Boolean).join('\n')

  // 6. Generate unique refund reference
  const now = new Date()
  const year = now.getFullYear()
  const randomSuffix = secureAlphanumeric(5)
  const refundReference = `REF-${year}-${randomSuffix}`

  const txnCurrency = (transaction.currency || 'USD').toUpperCase()

  // 7. Create Refund document in Payload
  const refundDoc = await payload.create({
    collection: 'refunds' as any,
    data: {
      transaction: resolvedTransactionId,
      user: params.userId,
      type: params.refundType,
      amount: refundAmount,
      currency: txnCurrency,
      status: 'pending',
      reason: 'requested_by_customer',
      notes: notesText,
      reference: refundReference,
      processedAt: new Date().toISOString(),
    },
    overrideAccess: true,
  })

  // 8. Update Transaction metadata to mark refund status
  const existingMeta = (transaction.metadata as Record<string, any>) || {}
  await payload.update({
    collection: 'transactions' as any,
    id: resolvedTransactionId,
    data: {
      metadata: {
        ...existingMeta,
        refundRequested: 'true',
        refundRequestId: String(refundDoc.id),
        refundRequestReference: refundReference,
        refundRequestStatus: 'pending',
        refundRequestedAmount: String(refundAmount),
      },
    },
    overrideAccess: true,
  })

  // 9. Dispatch Asaas Email Notifications to Customer & In-App Alerts to Admins
  const customerEmail = params.userEmail || (transaction as any).user?.email
  try {
    await notifyRefundRaised({
      payload,
      refundId: String(refundDoc.id),
      reference: refundReference,
      orderReference: (transaction as any).reference || resolvedTransactionId.slice(-8),
      userId: params.userId,
      customerName: (transaction as any).user?.name || 'Customer',
      customerEmail: customerEmail || '',
      refundType: params.refundType,
      amount: refundAmount,
      currency: txnCurrency,
      reason: params.reason,
      customerNotes: params.customerNotes,
      returnItems: params.returnItems,
    }).catch((err) => payload.logger.error({ msg: 'Refund raised email notification failed', err }))
  } catch (notifyErr) {
    payload.logger.warn({ msg: 'Refund notification skipped', err: notifyErr })
  }

  return {
    success: true,
    message:
      'Your return and refund request has been submitted successfully! Our support team will review your request and process your refund shortly.',
    refund: {
      id: String(refundDoc.id),
      reference: refundDoc.reference || refundReference,
      amount: refundDoc.amount,
      currency: (refundDoc.currency || txnCurrency).toUpperCase(),
      status: (refundDoc.status as any) || 'pending',
      type: (refundDoc.type as any) || params.refundType,
      reason: refundDoc.reason || 'requested_by_customer',
      notes: refundDoc.notes || null,
      createdAt: refundDoc.createdAt || new Date().toISOString(),
    },
  }
}
