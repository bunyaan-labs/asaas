'use server'
import { getResolvedPayload } from '../../../core/utils/getResolvedPayload'

import { headers as getHeaders } from 'next/headers'
import { getMerchantStripeContext } from './getStripeClient'
import { callExpressBroker } from '../../utils/expressGateway'
import { resolveSameIntervalPortalConfiguration } from './stripePortalCatalog'
import { getRoleChecks } from '@/auth/roleChecks'
import { enforceActionTwoFactorSetup } from '@/auth/endpoints/resolveRequestUser'
import { ASAAS_SLUGS } from '../asaas/constants'
import { getPageUrl } from '@/core/services/pageUrls.service'

export type PortalFlowType = 'cancel' | 'update_payment'

export interface CreatePortalSessionInput {
  /** Payload DB document ID of the subscription */
  subscriptionDbId: string
  /** Redirect path after user finishes in Stripe Customer Portal. Defaults to '/account/subscriptions' */
  returnPath?: string
  /** Optional deep-link direct flow */
  flow?: PortalFlowType
}

export interface CreatePortalSessionResult {
  success: boolean
  url?: string
  error?: string
}

/**
 * Creates a Stripe Customer Portal session URL for an authenticated user.
 *
 * Security:
 * - User must be logged in.
 * - Ownership is verified against DB record (user ID matches or admin).
 * - stripeCustomerId is resolved server-side from DB or self-healed from Stripe.
 * - Supports Multi-tenant, Connect, and Direct modes via getMerchantStripeContext.
 */
export async function createStripePortalSession(
  input: CreatePortalSessionInput,
): Promise<CreatePortalSessionResult> {
  const { subscriptionDbId, returnPath, flow } = input

  if (!subscriptionDbId) {
    return { success: false, error: 'Subscription ID is required.' }
  }

  try {
    const payload = await getResolvedPayload()
    const headers = await getHeaders()
    const { user } = await payload.auth({ headers })

    if (!user) {
      return { success: false, error: 'Unauthorized: Please log in first.' }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, headers)
    if (twoFactorGateCheck.blocked) {
      return { success: false, error: twoFactorGateCheck.error }
    }

    // Resolve return path: use provided prop or fall back to account orders URL from settings
    const resolvedReturnPath =
      returnPath ?? (await getPageUrl('accountOrders').catch(() => '/my-account/orders'))

    const sub: any = await payload.findByID({
      collection: ASAAS_SLUGS.subscriptions,
      id: subscriptionDbId,
      depth: 0,
      overrideAccess: true,
    })

    if (!sub) {
      return { success: false, error: 'Subscription not found.' }
    }

    const subUserId = typeof sub.user === 'object' ? sub.user?.id : sub.user
    const isAdmin = getRoleChecks().isAdmin(user)

    if (String(subUserId) !== String(user.id) && !isAdmin) {
      return { success: false, error: 'Forbidden: You do not own this subscription.' }
    }

    const tenantAdminUserId = (sub.metadata as any)?.tenantAdminUserId
    const sellerUserId = (sub.metadata as any)?.sellerUserId
    const stripeCtx = await getMerchantStripeContext({ tenantAdminUserId, sellerUserId })

    if (!stripeCtx) {
      return { success: false, error: 'Payment gateway configuration is missing.' }
    }

    const baseUrl =
      process.env.NEXT_PUBLIC_SERVER_URL ||
      process.env.PAYLOAD_PUBLIC_SERVER_URL ||
      'http://localhost:3000'
    const fullReturnUrl = resolvedReturnPath.startsWith('http')
      ? resolvedReturnPath
      : `${baseUrl}${resolvedReturnPath}`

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
          const resolved =
            typeof liveStripeSub.customer === 'string'
              ? liveStripeSub.customer
              : (liveStripeSub.customer?.id ?? null)
          if (resolved) {
            customerId = resolved
            await payload.update({
              collection: ASAAS_SLUGS.subscriptions,
              id: sub.id,
              data: { stripeCustomerId: resolved },
              overrideAccess: true,
            })
          }
        }
      }

      if (!customerId) {
        return {
          success: false,
          error: 'No Stripe customer associated with this subscription. Please contact support.',
        }
      }

      const portalRes = await callExpressBroker<{ url?: string }>({
        provider: 'stripe',
        action: 'billing-portal.sessions.create',
        body: {
          customerId,
          returnUrl: fullReturnUrl,
          subscriptionId: sub.stripeSubscriptionId,
          flow,
        },
        connection: stripeCtx.expressConnection!,
      })

      if (!portalRes.ok || !portalRes.data?.url) {
        return {
          success: false,
          error: portalRes.error || 'Failed to create Express portal session.',
        }
      }

      return { success: true, url: portalRes.data.url }
    }

    if (!stripeCtx.stripe) {
      return { success: false, error: 'Stripe SDK client is not initialized.' }
    }

    // Self-healing customer ID & retrieve live Stripe Subscription for Portal config
    if (
      sub.stripeSubscriptionId &&
      typeof stripeCtx.stripe?.subscriptions?.retrieve === 'function'
    ) {
      try {
        liveStripeSub = await stripeCtx.stripe.subscriptions.retrieve(
          sub.stripeSubscriptionId,
          stripeCtx.stripeAccountOptions(),
        )
        if (!customerId && liveStripeSub) {
          const resolved =
            typeof liveStripeSub.customer === 'string'
              ? liveStripeSub.customer
              : ((liveStripeSub.customer as any)?.id ?? null)

          if (resolved) {
            customerId = resolved
            await payload.update({
              collection: ASAAS_SLUGS.subscriptions,
              id: sub.id,
              data: { stripeCustomerId: resolved },
              overrideAccess: true,
            })
          }
        }
      } catch (err: any) {
        payload.logger.warn(
          `[createStripePortalSession] Failed to retrieve customer: ${err?.message}`,
        )
      }
    }

    if (!customerId) {
      return {
        success: false,
        error: 'No Stripe customer associated with this subscription. Please contact support.',
      }
    }

    const configurationId = await resolveSameIntervalPortalConfiguration({
      stripe: stripeCtx.stripe,
      stripeAccountOptions: stripeCtx.stripeAccountOptions(),
      payload,
      subscriptionDoc: sub,
      stripeSubscription: liveStripeSub,
    })

    let flowData: any = undefined
    if (flow === 'cancel' && sub.stripeSubscriptionId) {
      flowData = {
        type: 'subscription_cancel',
        subscription_cancel: { subscription: sub.stripeSubscriptionId },
        after_completion: {
          type: 'redirect',
          redirect: { return_url: `${fullReturnUrl}?canceled=true` },
        },
      }
    } else if (flow === 'update_payment') {
      flowData = {
        type: 'payment_method_update',
        after_completion: { type: 'portal_homepage' },
      }
    }

    const session = await stripeCtx.stripe.billingPortal.sessions.create(
      {
        customer: customerId,
        return_url: fullReturnUrl,
        ...(configurationId ? { configuration: configurationId } : {}),
        ...(flowData ? { flow_data: flowData } : {}),
      },
      stripeCtx.stripeAccountOptions(),
    )

    return { success: true, url: session.url }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to create portal session.' }
  }
}
