import type { Payload } from 'payload'
import {
  notifyOrderPlaced,
  notifyRefundIssued,
  sendAlertForAdmins,
  sendEmailForAdmins,
  type OrderPlacedNotificationArgs,
  type RefundIssuedNotificationArgs,
} from '../../export/notifications'

function escapeHtmlSafe(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

async function resolveSubscriptionCustomerInfo(doc: any, payload?: Payload) {
  let customerEmail = doc?.guestEmail ? String(doc.guestEmail).trim() : ''
  const metaName =
    typeof doc?.metadata?.recipientName === 'string' ? doc.metadata.recipientName.trim() : ''
  let customerName = metaName || (customerEmail ? 'Guest Subscriber' : 'Subscriber')

  if (typeof doc?.user === 'object' && doc.user !== null) {
    customerEmail = doc.user.email || customerEmail
    customerName = doc.user.name || customerName
  } else if (doc?.user && payload) {
    try {
      const u: any = await payload.findByID({
        collection: 'users' as any,
        id: String(doc.user),
        depth: 0,
        overrideAccess: true,
      })
      if (u) {
        customerEmail = u.email || customerEmail
        customerName = u.name || customerName
      }
    } catch {}
  }

  if (!customerEmail && doc?.metadata) {
    customerEmail = doc.metadata.guestEmail || doc.metadata.customerEmail || doc.metadata.email || ''
  }

  return { customerEmail, customerName }
}

/**
 * Dispatches admin alerts and email notifications for payments & refund transactions.
 */
export async function sendAdminPaymentNotification(
  eventType: string,
  data?: Record<string, unknown>,
  payload?: Payload,
): Promise<void> {
  try {
    const doc = (data?.doc || data) as any
    const resolvedPayload = payload || (data?.payload as Payload)

    // For TRANSACTION_COMPLETED / REFUND_PROCESSED, dispatch alert & notification
    if (eventType === 'TRANSACTION_COMPLETED' && doc) {
      const amountFormatted =
        doc.amount && doc.currency
          ? `${String(doc.currency).toUpperCase()} ${Number(doc.amount).toFixed(2)}`
          : `${Number(doc.amount || 0).toFixed(2)}`
      const txRef = doc.reference || String(doc.id).slice(-8)
      const paymentGateway = String(doc.paymentGateway || 'online').toUpperCase()
      const paymentMethod = String(doc.paymentMethod || 'card').toUpperCase()
      const description = doc.metadata?.label || doc.metadata?.description || ''

      let customerEmail = doc.metadata?.customerEmail || ''
      let customerName = doc.metadata?.recipientName || 'Customer'

      if (!customerEmail && doc.user && resolvedPayload) {
        try {
          const userDoc: any =
            typeof doc.user === 'object'
              ? doc.user
              : await resolvedPayload
                  .findByID({
                    collection: 'users' as any,
                    id: String(doc.user),
                    depth: 0,
                    overrideAccess: true,
                  })
                  .catch(() => null)
          if (userDoc) {
            customerEmail = userDoc.email || ''
            customerName = userDoc.name || customerName
          }
        } catch {}
      }

      // 1. In-App alert for Admin Dashboard
      await sendAlertForAdmins(
        {
          title: `New Payment: #${txRef}`,
          description: `Payment received (${amountFormatted}) via ${paymentMethod}`,
          classification: 'info',
          priority: '4',
          icon: 'CreditCard',
          url: `/admin/collections/transactions/${doc.id}`,
          alertType: 'transaction_completed',
          reference: {
            relationTo: 'transactions',
            value: String(doc.id),
          },
        },
        resolvedPayload,
      )

      // 2. Rich Admin Email displaying the Transaction Value prominently
      const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
      const adminTransactionEmailBody = `
        <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
          A payment transaction <strong>#${txRef}</strong> has been successfully completed.
        </p>
        <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0;">
            <div>
              <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold; display: block; margin-bottom: 4px;">Transaction Value</span>
              <div style="font-size: 24px; font-weight: 900; color: #2b6cb0;">${amountFormatted}</div>
            </div>
            <div style="text-align: right;">
              <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold; display: block; margin-bottom: 4px;">Status</span>
              <span style="display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 800; text-transform: uppercase; background-color: #def7ec; color: #03543f;">COMPLETED</span>
            </div>
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Transaction Reference:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700; font-family: monospace;">#${txRef}</td></tr>
            <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Customer:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 600;">${customerName} ${customerEmail ? `(&lt;<a href="mailto:${customerEmail}" style="color: #2b6cb0;">${customerEmail}</a>&gt;)` : ''}</td></tr>
            <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Payment Gateway:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${paymentGateway}</td></tr>
            <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Payment Method:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 600;">${paymentMethod}</td></tr>
            ${description ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Description:</td><td style="padding: 6px 0; color: #4a5568;">${description}</td></tr>` : ''}
            <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Processed At:</td><td style="padding: 6px 0; color: #718096;">${new Date().toLocaleString('en-US')}</td></tr>
          </table>
        </div>
      `

      const { notify } = await import('../../export/notifications')
      await notify({
        event: 'TRANSACTION_COMPLETED',
        data: doc,
        recipients: 'admins',
        channels: ['email', 'realtime'],
        payload: resolvedPayload,
        subject: `Transaction Completed: #${txRef} (${amountFormatted})`,
        content: `Payment received of ${amountFormatted} via ${paymentGateway} - ${paymentMethod}`,
        emailContent: adminTransactionEmailBody,
        cta: {
          url: `${serverUrl}/admin/collections/transactions/${doc.id}`,
          buttonLabel: 'View Transaction in Admin Panel',
        },
      }).catch((err) => {
        resolvedPayload?.logger?.error?.({
          msg: '[sendAdminPaymentNotification] Failed to send transaction notification',
          err,
        })
      })

      return
    } else if (eventType === 'REFUND_PROCESSED' && doc) {
      let customerEmail = ''
      let customerName = 'Customer'

      if (typeof doc.user === 'object' && doc.user !== null) {
        customerEmail = doc.user.email || ''
        customerName = doc.user.name || 'Customer'
      } else if (doc.user && resolvedPayload) {
        const userDoc = await resolvedPayload
          .findByID({
            collection: 'users' as any,
            id: String(doc.user),
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null)
        if (userDoc) {
          customerEmail = userDoc.email || ''
          customerName = userDoc.name || 'Customer'
        }
      }

      if ((!customerEmail || customerName === 'Customer') && doc.transaction && resolvedPayload) {
        const txId = typeof doc.transaction === 'object' ? doc.transaction.id : doc.transaction
        const txDoc = await resolvedPayload
          .findByID({
            collection: 'transactions' as any,
            id: String(txId),
            depth: 1,
            overrideAccess: true,
          })
          .catch(() => null)
        if (txDoc) {
          if (typeof txDoc.user === 'object' && txDoc.user !== null) {
            customerEmail = txDoc.user.email || customerEmail
            customerName = txDoc.user.name || customerName
          } else if (txDoc.user) {
            const u = await resolvedPayload
              .findByID({
                collection: 'users' as any,
                id: String(txDoc.user),
                depth: 0,
                overrideAccess: true,
              })
              .catch(() => null)
            if (u) {
              customerEmail = u.email || customerEmail
              customerName = u.name || customerName
            }
          }
          if (!customerEmail) {
            customerEmail =
              txDoc.metadata?.customerEmail ||
              txDoc.metadata?.guestEmail ||
              txDoc.metadata?.email ||
              ''
          }
          if (
            customerName === 'Customer' &&
            typeof txDoc.metadata?.recipientName === 'string' &&
            txDoc.metadata.recipientName.trim()
          ) {
            customerName = txDoc.metadata.recipientName.trim()
          }
        }
      }

      const amount = Number(doc.amount) || 0
      const currency = doc.currency || 'USD'
      const refundRef = doc.reference || String(doc.id).slice(-8)

      await notifyRefundIssued({
        payload: resolvedPayload,
        refundId: String(doc.id),
        reference: refundRef,
        transactionId:
          typeof doc.transaction === 'object'
            ? String(doc.transaction?.id)
            : doc.transaction
              ? String(doc.transaction)
              : null,
        customerName,
        customerEmail,
        amount,
        currency,
        refundType: doc.type,
        reason: doc.reason,
      })
      return
    } else if (
      (eventType === 'SUBSCRIPTION_CREATED' || eventType === 'SUBSCRIPTION_CANCELLED') &&
      doc
    ) {
      const isCancelled = eventType === 'SUBSCRIPTION_CANCELLED'
      const { customerEmail, customerName } = await resolveSubscriptionCustomerInfo(
        doc,
        resolvedPayload,
      )

      const metaSubItems: Array<{ title: string; variantTitle?: string | null; quantity: number }> =
        Array.isArray(doc.metadata?.subscriptionItems)
          ? doc.metadata.subscriptionItems
              .filter((it: any) => it && typeof it === 'object' && it.title)
              .map((it: any) => ({
                title: String(it.title).replace(/\s+[x×]\d+$/i, '').trim(),
                variantTitle: it.variantTitle || null,
                quantity: Math.max(1, Number(it.quantity || 1)),
              }))
          : []

      let productTitle =
        metaSubItems.length > 0
          ? metaSubItems
              .map((it) => {
                const base = it.variantTitle ? `${it.title} (${it.variantTitle})` : it.title
                return it.quantity > 1 ? `${base} ×${it.quantity}` : base
              })
              .join(', ')
          : (typeof doc.product === 'object' ? doc.product?.title : null) ||
            (doc.metadata?.productTitle
              ? String(doc.metadata.productTitle).replace(/\s+[x×]\d+$/i, '').trim()
              : null) ||
            doc.metadata?.label ||
            'Subscription Plan'

      if (productTitle === 'Subscription Plan' && doc.product && resolvedPayload) {
        try {
          const prod: any = await resolvedPayload.findByID({
            collection: 'products' as any,
            id: String(doc.product),
            depth: 0,
            overrideAccess: true,
          })
          if (prod?.title) productTitle = prod.title
        } catch {}
      }

      const currUpper = String(doc.currency || 'USD').toUpperCase()
      const amountFormatted = `${currUpper} ${Number(doc.amount || 0).toFixed(2)}`
      const intervalLabel = String(doc.interval || 'month').toLowerCase()
      const billingCycleFormatted = `${amountFormatted} / ${intervalLabel}`
      const stripeSubId = doc.stripeSubscriptionId || String(doc.id)
      const orderId = typeof doc.order === 'object' ? doc.order?.id : doc.order
      const subKey = doc.subscriptionKey ? String(doc.subscriptionKey) : ''
      const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
      const periodEnd = doc.currentPeriodEnd
        ? new Date(doc.currentPeriodEnd).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          })
        : null

      const badgeBg = isCancelled ? '#fed7d7' : '#def7ec'
      const badgeColor = isCancelled ? '#9b2c2c' : '#03543f'
      const badgeLabel = isCancelled ? 'CANCELED' : 'ACTIVE'

      const adminSubEmailBody = `
        <p style="font-size: 16px; color: #2d3748; margin-bottom: 16px;">
          ${
            isCancelled
              ? `A recurring subscription <strong>#${escapeHtmlSafe(stripeSubId)}</strong> has been canceled.`
              : `A new recurring subscription <strong>${escapeHtmlSafe(productTitle)}</strong> has been activated by <strong>${escapeHtmlSafe(customerName)}</strong>.`
          }
        </p>
        <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 24px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0;">
            <div>
              <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold; display: block; margin-bottom: 4px;">Recurring Plan</span>
              <div style="font-size: 22px; font-weight: 900; color: #2b6cb0;">${escapeHtmlSafe(billingCycleFormatted)}</div>
            </div>
            <div style="text-align: right;">
              <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold; display: block; margin-bottom: 4px;">Status</span>
              <span style="display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 800; text-transform: uppercase; background-color: ${badgeBg}; color: ${badgeColor};">${badgeLabel}</span>
            </div>
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr><td style="padding: 6px 0; color: #718096; font-weight: 600; width: 35%;">Product / Plan:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${escapeHtmlSafe(productTitle)}</td></tr>
            <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Customer:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 600;">${escapeHtmlSafe(customerName)} ${customerEmail ? `(&lt;<a href="mailto:${escapeHtmlSafe(customerEmail)}" style="color: #2b6cb0;">${escapeHtmlSafe(customerEmail)}</a>&gt;)` : ''}</td></tr>
            <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Subscription ID:</td><td style="padding: 6px 0; color: #1a202c; font-family: monospace; font-weight: 700;">${escapeHtmlSafe(doc.id)}</td></tr>
            ${doc.stripeSubscriptionId ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Stripe Sub ID:</td><td style="padding: 6px 0; color: #4a5568; font-family: monospace;">${escapeHtmlSafe(doc.stripeSubscriptionId)}</td></tr>` : ''}
            ${orderId ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Linked Order:</td><td style="padding: 6px 0; color: #1a202c; font-family: monospace;">#${escapeHtmlSafe(orderId)}</td></tr>` : ''}
            ${subKey ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">License Key:</td><td style="padding: 6px 0; color: #1a202c; font-family: monospace;">${escapeHtmlSafe(subKey)}</td></tr>` : ''}
            <tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Gateway:</td><td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${escapeHtmlSafe(String(doc.paymentGateway || 'stripe').toUpperCase())}</td></tr>
            ${periodEnd && !isCancelled ? `<tr><td style="padding: 6px 0; color: #718096; font-weight: 600;">Next Renewal:</td><td style="padding: 6px 0; color: #2d3748;">${escapeHtmlSafe(periodEnd)}</td></tr>` : ''}
          </table>
        </div>
      `

      const { notify } = await import('../../export/notifications')
      await notify({
        event: eventType,
        data: doc,
        recipients: 'admins',
        channels: ['email', 'realtime', 'alert'],
        payload: resolvedPayload,
        subject: isCancelled
          ? `Subscription Canceled: ${productTitle} (${customerEmail || customerName})`
          : `New Subscription: ${productTitle} (${billingCycleFormatted})`,
        content: isCancelled
          ? `Subscription #${stripeSubId} (${productTitle}) was canceled.`
          : `New ${intervalLabel} subscription for ${productTitle} (${amountFormatted}) by ${customerEmail || customerName}.`,
        emailContent: adminSubEmailBody,
        cta: {
          url: `${serverUrl}/admin/collections/subscriptions/${doc.id}`,
          buttonLabel: 'View Subscription in Admin Panel',
        },
        alert: {
          title: isCancelled
            ? `Subscription Canceled: ${productTitle}`
            : `New Subscription: ${productTitle}`,
          description: isCancelled
            ? `Subscription canceled by ${customerName} (${billingCycleFormatted})`
            : `${billingCycleFormatted} activated by ${customerName}${customerEmail ? ` (${customerEmail})` : ''}`,
          classification: isCancelled ? 'warning' : 'info',
          priority: isCancelled ? '3' : '4',
          icon: isCancelled ? 'XCircle' : 'Repeat',
          url: `/admin/collections/subscriptions/${doc.id}`,
          alertType: isCancelled ? 'subscription_canceled' : 'subscription_created',
          reference: {
            relationTo: 'subscriptions',
            value: String(doc.id),
          },
        },
      }).catch((err) => {
        resolvedPayload?.logger?.error?.({
          msg: `[sendAdminPaymentNotification] Failed to send ${eventType} notification`,
          err,
        })
      })
      return
    }

    // Also trigger email for admins if configured
    await sendEmailForAdmins(eventType as any, data, resolvedPayload).catch(() => {})
  } catch (err) {
    // Graceful fallback for standalone use
    console.warn(`[payments:notifications] Failed to send admin payment notification for ${eventType}:`, err)
  }
}

export async function notifyPaymentOrderPlaced(params: OrderPlacedNotificationArgs): Promise<void> {
  try {
    await notifyOrderPlaced(params)
  } catch (err) {
    console.warn('[payments:notifications] Failed to notify order placed:', err)
  }
}

export async function notifyPaymentRefundIssued(params: RefundIssuedNotificationArgs): Promise<void> {
  try {
    await notifyRefundIssued(params)
  } catch (err) {
    console.warn('[payments:notifications] Failed to notify refund issued:', err)
  }
}
