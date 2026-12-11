import type { Endpoint, PayloadRequest } from 'payload'
import Stripe from 'stripe'
import { STRIPE_API_VERSION, ASAAS_SLUGS } from '../index'
import { getRoleChecks } from '@/auth/roleChecks'

/**
 * POST /api/stripe/connect/disconnect
 *
 * Deauthorizes a user's connected Stripe Express account.
 */
export const stripeConnectDisconnectEndpoint: Endpoint = {
  path: '/stripe/connect/disconnect',
  method: 'post',
  handler: async (req: PayloadRequest): Promise<Response> => {
    const user = req.user

    if (!user) {
      return Response.json({ error: 'Unauthorized — please log in first' }, { status: 401 })
    }

    let targetUserId: string = user.id as string

    try {
      const body = (await req.json?.()) as { userId?: string }
      if (body?.userId && body.userId !== user.id) {
        if (!getRoleChecks().isAdmin(user as any)) {
          return Response.json(
            { error: 'Forbidden — only admins can disconnect other users' },
            { status: 403 },
          )
        }
        targetUserId = body.userId
      }
    } catch {
      // No body or invalid JSON — disconnect own account
    }

    const existing = await req.payload.find({
      collection: ASAAS_SLUGS.stripeConnectedAccounts,
      where: { user: { equals: targetUserId } },
      limit: 1,
      depth: 0,
    })

    const doc = existing.docs[0] as any
    if (!doc) {
      return Response.json(
        { error: 'No connected Stripe account found for this user' },
        { status: 404 },
      )
    }

    const connectedAccountId: string = doc.connectedAccountId

    const platformSecretKey = process.env.STRIPE_SECRET_KEY
    const clientId = process.env.STRIPE_CONNECT_CLIENT_ID

    if (platformSecretKey && clientId && connectedAccountId) {
      try {
        const stripe = new Stripe(platformSecretKey, { apiVersion: STRIPE_API_VERSION as any })
        await stripe.oauth.deauthorize({
          client_id: clientId,
          stripe_user_id: connectedAccountId,
        })
      } catch (err: any) {
        req.payload.logger?.warn?.(
          '[stripe-connect/disconnect] Stripe deauthorize failed (continuing):',
          err.message,
        )
      }
    }

    await req.payload.db.updateOne({
      collection: ASAAS_SLUGS.stripeConnectedAccounts,
      where: { id: { equals: doc.id } },
      data: {
        connectedAccountStatus: 'disconnected',
        chargesEnabled: false,
        payoutsEnabled: false,
      },
      req: {} as any,
    })

    return Response.json({ success: true })
  },
}
