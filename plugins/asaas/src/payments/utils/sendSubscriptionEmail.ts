import type { Payload } from 'payload'
import { signPortalToken } from './portalToken'
import { renderEmailTemplate } from '../../export/notifications'
import { resolveActiveServerUrl } from '../../core/utils/getURL'

export interface SendSubscriptionEmailParams {
  payload: Payload
  subscription: any
}

function escapeHtmlSafe(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatDateFriendly(iso?: string | null): string | null {
  if (!iso) return null
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return null
  }
}

/**
 * Sends a rich welcome and activation email to a subscriber (registered user or guest)
 * using the unified Asaas Foundation `renderEmailTemplate` design system.
 *
 * Includes:
 * 1. Product / Plan title, recurring billing rate & cycle, and ACTIVE status badge.
 * 2. Subscription ID, linked Order ID, billing period / renewal date, and customer email.
 * 3. Unique 32-character access / license key (`subscriptionKey`).
 * 4. Direct HMAC-signed link to the Stripe Customer Portal for self-service card updates & cancellation.
 */
export async function sendSubscriptionActivationEmail({
  payload,
  subscription,
}: SendSubscriptionEmailParams): Promise<void> {
  try {
    const sub = subscription
    let targetEmail: string | null = sub.guestEmail ? String(sub.guestEmail).trim().toLowerCase() : null
    let customerName = 'Customer'

    if (typeof sub.user === 'object' && sub.user !== null) {
      if (!targetEmail && sub.user.email) {
        targetEmail = String(sub.user.email).trim().toLowerCase()
      }
      if (sub.user.name) {
        customerName = String(sub.user.name)
      }
    } else if (sub.user) {
      const userId = String(sub.user)
      try {
        const userDoc: any = await payload.findByID({
          collection: 'users' as any,
          id: userId,
          depth: 0,
          overrideAccess: true,
        })
        if (userDoc) {
          if (!targetEmail && userDoc.email) {
            targetEmail = String(userDoc.email).trim().toLowerCase()
          }
          if (userDoc.name) {
            customerName = String(userDoc.name)
          }
        }
      } catch {
        // user lookup error
      }
    }

    if (!targetEmail && sub.metadata) {
      const metaEmail =
        sub.metadata.guestEmail || sub.metadata.customerEmail || sub.metadata.email
      if (metaEmail) targetEmail = String(metaEmail).trim().toLowerCase()
    }
    if (customerName === 'Customer' && sub.metadata?.recipientName) {
      customerName = String(sub.metadata.recipientName)
    }

    if (!targetEmail) {
      payload.logger.warn(
        `[sendSubscriptionActivationEmail] No email found for subscription ${sub.id}. Skipping email.`,
      )
      return
    }

    const baseUrl = await resolveActiveServerUrl().catch(
      () =>
        process.env.NEXT_PUBLIC_SERVER_URL ||
        process.env.PAYLOAD_PUBLIC_SERVER_URL ||
        'http://localhost:3000',
    )

    const token = signPortalToken({
      email: targetEmail,
      subscriptionId: String(sub.id),
      // Long-lived signed token so guest customers can always manage/cancel via their email link
      expiresInHours: 24 * 365 * 5,
    })

    const portalUrl = `${baseUrl}/api/stripe/portal?token=${encodeURIComponent(token)}`

    // Resolve product(s) & quantities (supports multi-product & qty > 1 subscription orders)
    const subscriptionItemsList: Array<{
      title: string
      variantTitle?: string | null
      quantity: number
      amountMajor?: number
    }> = Array.isArray(sub.metadata?.subscriptionItems)
      ? sub.metadata.subscriptionItems
          .filter((it: any) => it && typeof it === 'object' && it.title)
          .map((it: any) => ({
            title: String(it.title).replace(/\s+[x×]\d+$/i, '').trim(),
            variantTitle: it.variantTitle || null,
            quantity: Math.max(1, Number(it.quantity || 1)),
            amountMajor: typeof it.amountMajor === 'number' ? it.amountMajor : undefined,
          }))
      : []

    let productTitle = 'Subscription'
    if (subscriptionItemsList.length > 0) {
      productTitle = subscriptionItemsList
        .map((it) => {
          const base = it.variantTitle ? `${it.title} (${it.variantTitle})` : it.title
          return it.quantity > 1 ? `${base} ×${it.quantity}` : base
        })
        .join(', ')
    } else if (sub.product) {
      if (typeof sub.product === 'object' && sub.product?.title) {
        productTitle = sub.product.title
      } else {
        try {
          const prod: any = await payload.findByID({
            collection: 'products' as any,
            id: String(sub.product),
            depth: 0,
            overrideAccess: true,
          })
          if (prod?.title) productTitle = prod.title
        } catch {
          // ignore
        }
      }
    } else if (sub.metadata?.productTitle || sub.metadata?.label) {
      productTitle = String(sub.metadata.productTitle || sub.metadata.label)
        .replace(/\s+[x×]\d+$/i, '')
        .trim()
    }

    const currencyCode = String(sub.currency || 'USD').toUpperCase()
    const amountFormatted = `${currencyCode} ${(Number(sub.amount) || 0).toFixed(2)}`
    const intervalRaw = String(sub.interval || 'month').toLowerCase()
    const intervalDisplay =
      intervalRaw === 'year'
        ? 'Yearly (Auto-renewing)'
        : intervalRaw === 'week'
          ? 'Weekly (Auto-renewing)'
          : intervalRaw === 'day'
            ? 'Daily (Auto-renewing)'
            : 'Monthly (Auto-renewing)'

    const linkedOrderId = typeof sub.order === 'object' ? sub.order?.id : sub.order
    const periodStart = formatDateFriendly(sub.currentPeriodStart)
    const periodEnd = formatDateFriendly(sub.currentPeriodEnd)

    const multiPlanRowsHtml =
      subscriptionItemsList.length > 1
        ? `
          <tr>
            <td colspan="2" style="padding: 10px 0 6px;">
              <div style="font-size: 12px; color: #718096; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 6px;">
                Included Subscription Plans (${subscriptionItemsList.length})
              </div>
              <table style="width: 100%; border-collapse: collapse; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;">
                ${subscriptionItemsList
                  .map(
                    (it) => `
                  <tr style="border-bottom: 1px solid #edf2f7;">
                    <td style="padding: 8px 10px; color: #1a202c; font-weight: 600;">
                      ${escapeHtmlSafe(it.variantTitle ? `${it.title} (${it.variantTitle})` : it.title)}
                    </td>
                    <td style="padding: 8px 10px; color: #4a5568; text-align: center; font-family: monospace;">
                      ×${it.quantity}
                    </td>
                    ${
                      typeof it.amountMajor === 'number'
                        ? `<td style="padding: 8px 10px; color: #1a202c; text-align: right; font-weight: 700;">${escapeHtmlSafe(currencyCode)} ${it.amountMajor.toFixed(2)}</td>`
                        : ''
                    }
                  </tr>`,
                  )
                  .join('')}
              </table>
            </td>
          </tr>`
        : ''

    const keyBlock = sub.subscriptionKey
      ? `
        <div style="background-color: #ffffff; border: 1px dashed #90cdf4; border-radius: 12px; padding: 16px; margin-top: 18px; text-align: center;">
          <div style="font-size: 11px; color: #2b6cb0; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 8px;">
            Your Unique 32-Character Subscription Key
          </div>
          <div style="font-family: monospace; font-size: 16px; font-weight: 800; color: #1a202c; word-break: break-all; letter-spacing: 1px; background-color: #f7fafc; padding: 10px 12px; border-radius: 8px; border: 1px solid #e2e8f0;">
            ${escapeHtmlSafe(sub.subscriptionKey)}
          </div>
          <div style="font-size: 12px; color: #718096; margin-top: 8px; line-height: 1.5;">
            Keep this key secure to activate external software or access associated services.
          </div>
        </div>
      `
      : ''

    const customerEmailBody = `
      <p style="font-size: 16px; color: #2d3748; margin-bottom: 14px;">
        Hi <strong>${escapeHtmlSafe(customerName)}</strong>,
      </p>
      <p style="font-size: 15px; color: #4a5568; line-height: 1.6; margin-bottom: 22px;">
        Thank you for subscribing to <strong>${escapeHtmlSafe(productTitle)}</strong>! Your subscription is now active and ready to use.
      </p>
      <div style="background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; margin-bottom: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0;">
          <div>
            <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold; display: block; margin-bottom: 4px;">Recurring Rate</span>
            <div style="font-size: 22px; font-weight: 900; color: #2b6cb0;">${escapeHtmlSafe(amountFormatted)} <span style="font-size: 13px; font-weight: 600; color: #4a5568;">/ ${escapeHtmlSafe(intervalRaw)}</span></div>
          </div>
          <div style="text-align: right;">
            <span style="font-size: 11px; text-transform: uppercase; color: #718096; font-weight: bold; display: block; margin-bottom: 4px;">Status</span>
            <span style="display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 800; text-transform: uppercase; background-color: #def7ec; color: #03543f;">ACTIVE</span>
          </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          ${
            subscriptionItemsList.length > 1
              ? multiPlanRowsHtml
              : `<tr>
                  <td style="padding: 6px 0; color: #718096; font-weight: 600; width: 38%;">Product / Plan:</td>
                  <td style="padding: 6px 0; color: #1a202c; font-weight: 700;">${escapeHtmlSafe(productTitle)}</td>
                </tr>`
          }
          <tr>
            <td style="padding: 6px 0; color: #718096; font-weight: 600;">Billing Plan:</td>
            <td style="padding: 6px 0; color: #1a202c; font-weight: 600;">${escapeHtmlSafe(intervalDisplay)}</td>
          </tr>
          ${
            linkedOrderId
              ? `<tr>
                  <td style="padding: 6px 0; color: #718096; font-weight: 600;">Order Reference:</td>
                  <td style="padding: 6px 0; color: #1a202c; font-family: monospace; font-weight: 700;">#${escapeHtmlSafe(linkedOrderId)}</td>
                </tr>`
              : ''
          }
          <tr>
            <td style="padding: 6px 0; color: #718096; font-weight: 600;">Subscription ID:</td>
            <td style="padding: 6px 0; color: #4a5568; font-family: monospace;">${escapeHtmlSafe(sub.id)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #718096; font-weight: 600;">Subscriber Email:</td>
            <td style="padding: 6px 0; color: #1a202c;">${escapeHtmlSafe(targetEmail)}</td>
          </tr>
          ${
            periodStart
              ? `<tr>
                  <td style="padding: 6px 0; color: #718096; font-weight: 600;">Activated On:</td>
                  <td style="padding: 6px 0; color: #2d3748;">${escapeHtmlSafe(periodStart)}</td>
                </tr>`
              : ''
          }
          ${
            periodEnd
              ? `<tr>
                  <td style="padding: 6px 0; color: #718096; font-weight: 600;">Next Renewal:</td>
                  <td style="padding: 6px 0; color: #2d3748; font-weight: 600;">${escapeHtmlSafe(periodEnd)}</td>
                </tr>`
              : ''
          }
        </table>
        ${keyBlock}
      </div>
      <p style="font-size: 13px; color: #718096; line-height: 1.5; margin-bottom: 0;">
        You can update your payment method, download invoices, or cancel your subscription at any time using the button below.
      </p>
    `

    const html = await renderEmailTemplate(
      {
        headline: `Subscription Activated: ${productTitle}`,
        content: customerEmailBody,
        cta: {
          url: portalUrl,
          buttonLabel: 'Manage or Cancel Subscription',
        },
      },
      { payload },
    )

    await payload.sendEmail({
      to: targetEmail,
      subject: `Subscription Confirmed: ${productTitle}`,
      html,
    })

    payload.logger.info(
      `[sendSubscriptionActivationEmail] Sent activation email to ${targetEmail} for subscription ${sub.id}`,
    )
  } catch (err: any) {
    payload.logger.error(`[sendSubscriptionActivationEmail] Failed to send email: ${err?.message}`)
  }
}
