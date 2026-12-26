import type { Endpoint, PayloadRequest } from 'payload'
import { getMerchantStripeContext } from '../adapters/stripe/getStripeClient'
import { resolveSameIntervalPortalConfiguration } from '../adapters/stripe/stripePortalCatalog'
import { callExpressBroker } from '../utils/expressGateway'
import { verifyPortalToken } from '../utils/portalToken'
import { getRoleChecks } from '@/auth/roleChecks'
import { ASAAS_SLUGS } from '../adapters/asaas/constants'

/**
 * GET /api/stripe/portal
 *
 * Universal Stripe Customer Portal entrypoint for both registered users and guests.
 *
 * Enforces the store rule that customers can update cards, view invoices, cancel
 * anytime, and upgrade/downgrade strictly within the SAME billing interval (never
 * switching e.g. Monthly <-> Yearly without canceling and re-subscribing) via
 * dynamic Stripe Billing Portal configuration.
 */
export const stripeCustomerPortalEndpoint: Endpoint = {
  path: '/stripe/portal',
  method: 'get',
  handler: async (req: PayloadRequest): Promise<Response> => {
    const baseUrl =
      process.env.NEXT_PUBLIC_SERVER_URL ||
      process.env.PAYLOAD_PUBLIC_SERVER_URL ||
      'http://localhost:3000'

    const url = new URL(req.url || '', 'http://localhost')
    const token = url.searchParams.get('token')
    const subId = url.searchParams.get('subId')
    const requestedFlow = url.searchParams.get('flow')
    const defaultReturnPath = token || !req.user ? `${baseUrl}/` : `${baseUrl}/my-account/orders`
    const returnPath = url.searchParams.get('returnUrl') || defaultReturnPath

    let targetSubId: string | null = null
    let authenticatedEmail: string | null = null

    // ── Scenario A: Guest Token (Magic Link) ──────────────────────────────────
    if (token) {
      const parsed = verifyPortalToken(token)
      if (!parsed) {
        req.payload.logger.warn('[StripePortal] Invalid or expired magic token provided.')
        return new Response(null, {
          status: 302,
          headers: { Location: `${baseUrl}/login?portalError=invalid_or_expired_token` },
        })
      }
      targetSubId = parsed.subscriptionId
      authenticatedEmail = parsed.email
    }
    // ── Scenario B: Authenticated User Session ────────────────────────────────
    else if (req.user && subId) {
      targetSubId = subId
      authenticatedEmail = (req.user as any).email || null
    } else if (!req.user) {
      return new Response(null, {
        status: 302,
        headers: { Location: `${baseUrl}/login?portalError=authentication_required` },
      })
    } else {
      return Response.json(
        { error: 'Missing required subId or magic token parameter.' },
        { status: 400 },
      )
    }

    try {
      // 1. Fetch Subscription from DB
      const sub: any = await req.payload.findByID({
        collection: ASAAS_SLUGS.subscriptions,
        id: targetSubId,
        depth: 1,
        overrideAccess: true,
      })

      if (!sub) {
        return new Response(null, {
          status: 302,
          headers: { Location: `${defaultReturnPath}?portalError=subscription_not_found` },
        })
      }

      // 2. Ownership Verification
      const subUserId = typeof sub.user === 'object' ? sub.user?.id : sub.user
      const subUserEmail = typeof sub.user === 'object' ? sub.user?.email : null
      const subGuestEmail = sub.guestEmail ? String(sub.guestEmail).trim().toLowerCase() : null

      const isAdmin = req.user ? getRoleChecks().isAdmin(req.user) : false
      const isOwnerUser = req.user && subUserId && String(subUserId) === String(req.user.id)
      const isOwnerEmail =
        authenticatedEmail &&
        ((subGuestEmail && subGuestEmail === authenticatedEmail.toLowerCase()) ||
          (subUserEmail && subUserEmail.toLowerCase() === authenticatedEmail.toLowerCase()))

      if (!isAdmin && !isOwnerUser && !isOwnerEmail) {
        req.payload.logger.warn(
          `[StripePortal] Unauthorized portal access attempt for subscription ${sub.id}`,
        )
        return new Response(null, {
          status: 302,
          headers: { Location: `${defaultReturnPath}?portalError=unauthorized` },
        })
      }

      // 3. Resolve Multi-Mode Stripe Context
      const tenantAdminUserId = (sub.metadata as any)?.tenantAdminUserId
      const sellerUserId = (sub.metadata as any)?.sellerUserId
      const stripeCtx = await getMerchantStripeContext({ tenantAdminUserId, sellerUserId })

      if (!stripeCtx) {
        req.payload.logger.error('[StripePortal] Stripe configuration or credentials not found.')
        return new Response(null, {
          status: 302,
          headers: { Location: `${defaultReturnPath}?portalError=gateway_not_configured` },
        })
      }

      // 4. Resolve or Self-Heal stripeCustomerId & live Stripe Subscription
      let customerId: string | null = sub.stripeCustomerId ?? null
      let liveStripeSub: any = null

      if (stripeCtx.mode === 'express') {
        if (!customerId && sub.stripeSubscriptionId) {
          const subRes = await callExpressBroker<any>({
            provider: 'stripe',
            action: 'subscriptions.retrieve',
            body: { subscriptionId: sub.stripeSubscriptionId },
            connection: stripeCtx.expressConnection!,
          }).catch(() => null)
          if (subRes?.ok && subRes.data) {
            liveStripeSub = subRes.data
            const resolvedCustomer =
              typeof liveStripeSub.customer === 'string'
                ? liveStripeSub.customer
                : (liveStripeSub.customer?.id ?? null)
            if (resolvedCustomer) {
              customerId = resolvedCustomer
              await req.payload.update({
                collection: ASAAS_SLUGS.subscriptions,
                id: sub.id,
                data: { stripeCustomerId: resolvedCustomer },
                overrideAccess: true,
              })
            }
          }
        }

        if (!customerId) {
          return new Response(null, {
            status: 302,
            headers: { Location: `${defaultReturnPath}?portalError=customer_not_found` },
          })
        }

        const returnUrl = returnPath.startsWith('http') ? returnPath : `${baseUrl}${returnPath}`
        const portalRes = await callExpressBroker<{ url?: string }>({
          provider: 'stripe',
          action: 'billing-portal.sessions.create',
          body: {
            customerId,
            returnUrl,
            subscriptionId: sub.stripeSubscriptionId,
            flow: requestedFlow,
          },
          connection: stripeCtx.expressConnection!,
        })

        if (!portalRes.ok || !portalRes.data?.url) {
          req.payload.logger.error(
            `[StripePortal] Express portal creation failed: ${portalRes.error}`,
          )
          return new Response(null, {
            status: 302,
            headers: { Location: `${defaultReturnPath}?portalError=internal_error` },
          })
        }

        return new Response(null, {
          status: 302,
          headers: { Location: portalRes.data.url },
        })
      }

      if (!stripeCtx.stripe) {
        return new Response(null, {
          status: 302,
          headers: { Location: `${defaultReturnPath}?portalError=gateway_not_configured` },
        })
      }

      if (sub.stripeSubscriptionId && typeof stripeCtx.stripe?.subscriptions?.retrieve === 'function') {
        try {
          liveStripeSub = await stripeCtx.stripe.subscriptions.retrieve(
            sub.stripeSubscriptionId,
            stripeCtx.stripeAccountOptions(),
          )
          if (!customerId && liveStripeSub) {
            const resolvedCustomer =
              typeof liveStripeSub.customer === 'string'
                ? liveStripeSub.customer
                : (liveStripeSub.customer as any)?.id ?? null

            if (resolvedCustomer) {
              customerId = resolvedCustomer
              await req.payload.update({
                collection: ASAAS_SLUGS.subscriptions,
                id: sub.id,
                data: { stripeCustomerId: resolvedCustomer },
                overrideAccess: true,
              })
              req.payload.logger.info(
                `[StripePortal] Self-healed missing stripeCustomerId (${resolvedCustomer}) for subscription ${sub.id}`,
              )
            }
          }
        } catch (healErr: any) {
          req.payload.logger.error(
            `[StripePortal] Failed to retrieve Stripe subscription details: ${healErr?.message}`,
          )
        }
      }

      if (!customerId) {
        return new Response(null, {
          status: 302,
          headers: { Location: `${defaultReturnPath}?portalError=customer_not_found` },
        })
      }

      // 5. Dynamically scope portal plan-switching strictly to the subscription's current interval
      const configurationId = await resolveSameIntervalPortalConfiguration({
        stripe: stripeCtx.stripe,
        stripeAccountOptions: stripeCtx.stripeAccountOptions(),
        payload: req.payload,
        subscriptionDoc: sub,
        stripeSubscription: liveStripeSub,
      })

      // 6. Construct Optional Flow Data (Deep-link directly to cancel or update card)
      let flowData: any = undefined
      if (requestedFlow === 'cancel' && sub.stripeSubscriptionId) {
        flowData = {
          type: 'subscription_cancel',
          subscription_cancel: { subscription: sub.stripeSubscriptionId },
          after_completion: {
            type: 'redirect',
            redirect: { return_url: `${returnPath}?subscriptionCanceled=true` },
          },
        }
      } else if (requestedFlow === 'update_payment') {
        flowData = {
          type: 'payment_method_update',
          after_completion: { type: 'portal_homepage' },
        }
      }

      // 7. Create Stripe Billing Portal Session
      const session = await stripeCtx.stripe.billingPortal.sessions.create(
        {
          customer: customerId,
          return_url: returnPath,
          ...(configurationId ? { configuration: configurationId } : {}),
          ...(flowData ? { flow_data: flowData } : {}),
        },
        stripeCtx.stripeAccountOptions(),
      )

      req.payload.logger.info(
        `[StripePortal] Successfully created portal session for subscription ${sub.id} (customer: ${customerId})`,
      )

      return new Response(null, {
        status: 302,
        headers: { Location: session.url },
      })
    } catch (err: any) {
      req.payload.logger.error(`[StripePortal] Failed to create portal session: ${err?.message}`)
      return new Response(null, {
        status: 302,
        headers: { Location: `${defaultReturnPath}?portalError=internal_error` },
      })
    }
  },
}
