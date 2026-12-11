'use server'

import { getPayload } from 'payload'
import config from '@payload-config'
import { signPortalToken } from '../../utils/portalToken'
import { ASAAS_SLUGS } from '../asaas/constants'

export interface RequestGuestPortalLinkResult {
  success: boolean
  message: string
}

/**
 * Public action allowing a guest customer to request a fresh magic link
 * to the Stripe Customer Portal for their active subscription.
 *
 * Privacy / Security:
 * - Always returns a success message to prevent email enumeration.
 * - Only sends email if an active or past_due subscription is found.
 * - Token is signed via HMAC-SHA256 and expires in 24 hours.
 */
export async function requestGuestPortalLink(email: string): Promise<RequestGuestPortalLinkResult> {
  const cleanEmail = email?.trim().toLowerCase()
  const genericSuccess = {
    success: true,
    message: 'If an active subscription was found for this email address, a management link has been sent.',
  }

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, message: 'Please provide a valid email address.' }
  }

  try {
    const payload = await getPayload({ config })

    const result = await payload.find({
      collection: ASAAS_SLUGS.subscriptions,
      where: {
        and: [
          { guestEmail: { equals: cleanEmail } },
          {
            or: [
              { status: { equals: 'active' } },
              { status: { equals: 'past_due' } },
              { status: { equals: 'trialing' } },
            ],
          },
        ],
      },
      sort: '-createdAt',
      limit: 1,
      depth: 1,
      overrideAccess: true,
    })

    if (result.totalDocs === 0) {
      payload.logger.info(`[requestGuestPortalLink] No active subscription for ${cleanEmail}`)
      return genericSuccess
    }

    const sub = result.docs[0] as any
    const token = signPortalToken({
      email: cleanEmail,
      subscriptionId: String(sub.id),
      expiresInHours: 24,
    })

    const baseUrl =
      process.env.NEXT_PUBLIC_SERVER_URL ||
      process.env.PAYLOAD_PUBLIC_SERVER_URL ||
      'http://localhost:3000'
    const portalUrl = `${baseUrl}/api/stripe/portal?token=${token}`

    const productName =
      typeof sub.product === 'object' && sub.product?.title
        ? sub.product.title
        : sub.metadata?.productName || 'Your Subscription'

    const keyNotice = sub.subscriptionKey
      ? `<p><strong>Your Access Key:</strong> <code style="background:#f4f4f5;padding:4px 8px;border-radius:4px;">${sub.subscriptionKey}</code></p>`
      : ''

    const emailHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; line-height: 1.6;">
        <h2 style="color: #111827;">Manage Your Subscription</h2>
        <p>Hello,</p>
        <p>You requested a link to manage your subscription for <strong>${productName}</strong>.</p>
        ${keyNotice}
        <p>Click the secure button below to view invoices, update your payment details, or cancel your subscription:</p>
        <div style="margin: 30px 0; text-align: center;">
          <a href="${portalUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
            Open Stripe Customer Portal
          </a>
        </div>
        <p style="color: #6b7280; font-size: 13px;">This secure link is valid for 24 hours. If you did not request this, you can safely ignore this email.</p>
      </div>
    `

    await payload.sendEmail({
      to: cleanEmail,
      subject: `Manage Your Subscription - ${productName}`,
      html: emailHtml,
    })

    payload.logger.info(`[requestGuestPortalLink] Sent portal link email to ${cleanEmail}`)
    return genericSuccess
  } catch (err: any) {
    console.error('[requestGuestPortalLink] Error:', err?.message)
    return genericSuccess
  }
}
