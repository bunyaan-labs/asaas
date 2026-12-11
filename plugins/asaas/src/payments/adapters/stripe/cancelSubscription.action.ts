'use server'

import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getMerchantStripeContext } from './getStripeClient'
import { callExpressBroker } from '../../utils/expressGateway'
import { getRoleChecks } from '@/core'
import { enforceActionTwoFactorSetup } from '@/auth/endpoints/resolveRequestUser'

export interface CancelSubscriptionInput {
  subscriptionId: string
  /** Required for Case 1 (Multi-tenant) if the subscription is on a tenant's connected account */
  tenantAdminUserId?: string | null
  /** Required for Case 2 (Connect Mode) if the subscription is on a specific seller's connected account */
  sellerUserId?: string | null
}

export async function cancelSubscription(input: CancelSubscriptionInput) {
  const { subscriptionId, tenantAdminUserId, sellerUserId } = input

  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) {
    return {
      success: false,
      error: 'Unauthorized: You must be logged in to cancel a subscription.',
    }
  }

  const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, headers)
  if (twoFactorGateCheck.blocked) {
    return {
      success: false,
      error: twoFactorGateCheck.error,
    }
  }

  if (!subscriptionId) {
    return { success: false, error: 'Invalid input: subscriptionId is required.' }
  }

  try {
    // Resolve the Stripe context identically to how checkout routes payments
    const ctx = await getMerchantStripeContext({ tenantAdminUserId, sellerUserId })

    if (!ctx) {
      return { success: false, error: 'Configuration Error: Stripe context not found.' }
    }

    const isAdmin = getRoleChecks().isAdmin(user)

    if (ctx.mode === 'express') {
      const subRes = await callExpressBroker<{
        id?: string
        status?: string
        metadata?: Record<string, string>
        canceled_at?: number | null
      }>({
        provider: 'stripe',
        action: 'subscriptions.retrieve',
        body: { subscriptionId },
        connection: ctx.expressConnection!,
      })

      if (!subRes.ok || !subRes.data) {
        return {
          success: false,
          error: subRes.error || 'Stripe Express subscription retrieval failed.',
        }
      }

      const ownerId = subRes.data.metadata?.userId
      if (ownerId !== user.id && !isAdmin) {
        payload.logger.warn(
          `[cancelSubscription] User ${user.id} attempted to cancel subscription ${subscriptionId} belonging to ${ownerId || 'unknown'}`,
        )
        return {
          success: false,
          error: 'Forbidden: You do not have permission to cancel this subscription.',
        }
      }

      if (subRes.data.status === 'canceled') {
        return {
          success: true,
          message: 'Subscription is already canceled.',
          status: subRes.data.status,
        }
      }

      const cancelRes = await callExpressBroker<{ status?: string; canceled_at?: number | null }>({
        provider: 'stripe',
        action: 'subscriptions.cancel',
        body: { subscriptionId },
        connection: ctx.expressConnection!,
      })

      if (!cancelRes.ok || !cancelRes.data) {
        return {
          success: false,
          error: cancelRes.error || 'Failed to cancel Express subscription.',
        }
      }

      payload.logger.info(
        `[cancelSubscription] User ${user.id} successfully canceled Express subscription ${subscriptionId}`,
      )

      return {
        success: true,
        status: cancelRes.data.status,
        canceledAt: cancelRes.data.canceled_at,
      }
    }

    if (!ctx.stripe) {
      return { success: false, error: 'Configuration Error: Stripe SDK client not initialized.' }
    }

    // Retrieve the subscription from the resolved Stripe account
    const subscription = await ctx.stripe.subscriptions.retrieve(
      subscriptionId,
      ctx.stripeAccountOptions(),
    )

    // Verify ownership
    // The user must either own the subscription (userId in metadata) or be an admin
    const ownerId = subscription.metadata?.userId

    if (ownerId !== user.id && !isAdmin) {
      payload.logger.warn(
        `[cancelSubscription] User ${user.id} attempted to cancel subscription ${subscriptionId} belonging to ${ownerId || 'unknown'}`,
      )
      return {
        success: false,
        error: 'Forbidden: You do not have permission to cancel this subscription.',
      }
    }

    if (subscription.status === 'canceled') {
      return {
        success: true,
        message: 'Subscription is already canceled.',
        status: subscription.status,
      }
    }

    // Cancel the subscription
    const canceledSub = await ctx.stripe.subscriptions.cancel(
      subscriptionId,
      ctx.stripeAccountOptions(),
    )

    payload.logger.info(
      `[cancelSubscription] User ${user.id} successfully canceled subscription ${subscriptionId}`,
    )

    return {
      success: true,
      status: canceledSub.status,
      canceledAt: canceledSub.canceled_at,
    }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    payload.logger.error(
      `[cancelSubscription] Failed to cancel subscription ${subscriptionId}: ${errorMessage}`,
    )
    return { success: false, error: `Stripe Error: ${errorMessage}` }
  }
}
