import 'only-server'

import { randomBytes } from 'node:crypto'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { ASAAS_SLUGS } from '../../payments/adapters/asaas/constants'

/**
 * Generate a cryptographically secure 3-digit suffix.
 */
function secureThreeDigits(): string {
  const bytes = randomBytes(2)
  const num = (((bytes[0]! << 8) | bytes[1]!) % 900) + 100 // 100-999
  return String(num)
}

export type OrderIssueCategory =
  | 'damaged_goods'
  | 'missing_items'
  | 'delivery_delay'
  | 'billing_question'
  | 'wrong_item'
  | 'other'

export interface RaiseOrderIssueParams {
  userId: string
  userEmail?: string
  userName?: string
  orderId: string
  category: OrderIssueCategory
  subject: string
  message: string
}

export interface RaiseOrderIssueResult {
  success: boolean
  message?: string
  error?: string
  ticketId?: string
}

/**
 * Service allowing an authenticated customer to report a problem or submit a support ticket
 * directly linked to an order.
 */
export async function raiseOrderIssueService(
  params: RaiseOrderIssueParams,
): Promise<RaiseOrderIssueResult> {
  const { userId, userEmail, userName, orderId, category, subject, message } = params
  const payload = await getResolvedPayload()

  if (!orderId || !subject?.trim() || !message?.trim()) {
    return {
      success: false,
      error: 'Please fill in all required fields (Order, Subject, and Description).',
    }
  }

  const cleanId = String(orderId).trim()

  try {
    // ── 1. Locate Order / Transaction ─────────────────────────────────────────
    let orderDoc: any = null
    let txDoc: any = null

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
        depth: 1,
        limit: 1,
        overrideAccess: true,
      })
      if (ordersRes.docs && ordersRes.docs.length > 0) {
        orderDoc = ordersRes.docs[0]
      }
    } catch {
      // Continue
    }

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
      // Continue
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
      return {
        success: false,
        error: 'You do not have permission to submit an inquiry for this order.',
      }
    }

    // ── 3. Create Ticket Record ───────────────────────────────────────────────
    const nowIso = new Date().toISOString()
    const ticketId = `TKT-${Date.now().toString(36).toUpperCase()}-${secureThreeDigits()}`
    const orderRef = orderDoc?.reference || txDoc?.reference || cleanId

    const newIssue = {
      ticketId,
      category: category || 'other',
      subject: subject.trim(),
      message: message.trim(),
      status: 'open',
      createdAt: nowIso,
      createdBy: userId,
      customerEmail: userEmail || null,
    }

    // Append to Order metadata
    if (orderDoc) {
      const existingMeta = orderDoc.metadata || {}
      const existingIssues = Array.isArray(existingMeta.issues) ? existingMeta.issues : []
      await payload.update({
        collection: 'orders' as any,
        id: String(orderDoc.id),
        data: {
          metadata: {
            ...existingMeta,
            issues: [...existingIssues, newIssue],
          },
        },
        overrideAccess: true,
      })
    }

    // Append to Transaction metadata
    if (txDoc) {
      const existingMeta = txDoc.metadata || {}
      const existingIssues = Array.isArray(existingMeta.issues) ? existingMeta.issues : []
      await payload.update({
        collection: ASAAS_SLUGS.transactions,
        id: String(txDoc.id),
        data: {
          metadata: {
            ...existingMeta,
            issues: [...existingIssues, newIssue],
          },
        },
        overrideAccess: true,
      })
    }

    // ── 4. Create Contact/Support Inquiry in Contacts Collection (if exists) ──
    try {
      await payload.create({
        collection: 'contacts' as any,
        data: {
          name: userName || userEmail?.split('@')[0] || 'Customer',
          email: userEmail || 'support-inquiry@asaas.local',
          subject: `[Ticket ${ticketId} - Order #${orderRef}] ${subject.trim()}`,
          message: `Order ID: ${cleanId}\nReference: ${orderRef}\nIssue Category: ${category}\n\nCustomer Message:\n${message.trim()}`,
        },
        overrideAccess: true,
      })
    } catch (contactErr) {
      // Continue if contacts collection is disabled or optional
      payload.logger.warn({
        msg: `[OrderIssue] Contacts entry creation skipped or not available: ${contactErr}`,
      })
    }

    return {
      success: true,
      message: `Your issue report has been submitted successfully. Reference ticket: ${ticketId}. Our support team will follow up with you.`,
      ticketId,
    }
  } catch (err: any) {
    payload.logger.error(`[OrderIssue] Unexpected error: ${err?.message}`)
    return {
      success: false,
      error: err?.message || 'Failed to submit issue report. Please try again.',
    }
  }
}
