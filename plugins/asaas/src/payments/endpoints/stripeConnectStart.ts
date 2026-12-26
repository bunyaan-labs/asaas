import type { Endpoint, PayloadRequest } from 'payload'
import { resolveRequestStoreOrigin } from '../utils/expressGateway'
import {
  resolveStripeGeoCompliance,
  STRIPE_CONNECT_GEO_BLOCKED_MESSAGE,
  STRIPE_GEO_BLOCKED_ERROR_CODE,
} from '../utils/stripeGeoCompliance'

/**
 * GET /api/stripe/connect/start
 *
 * Initiates the Stripe Connect Express OAuth flow for any authenticated user.
 */
export const stripeConnectStartEndpoint: Endpoint = {
  path: '/stripe/connect/start',
  method: 'get',
  handler: async (req: PayloadRequest): Promise<Response> => {
    const user = req.user

    if (!user) {
      return Response.json({ error: 'Unauthorized — please log in first' }, { status: 401 })
    }

    const geo = await resolveStripeGeoCompliance(req.headers)
    if (!geo.allowed) {
      return Response.json(
        { error: `${STRIPE_GEO_BLOCKED_ERROR_CODE}: ${STRIPE_CONNECT_GEO_BLOCKED_MESSAGE}` },
        { status: 403 },
      )
    }

    const clientId = process.env.STRIPE_CONNECT_CLIENT_ID
    if (!clientId) {
      return Response.json(
        { error: 'STRIPE_CONNECT_CLIENT_ID is not configured on this platform.' },
        { status: 500 },
      )
    }

    const baseUrl = resolveRequestStoreOrigin(req.headers, req.url)
    const redirectUri = `${baseUrl}/api/stripe/connect/callback`

    const statePayload = {
      csrf: crypto.randomUUID(),
      userId: user.id,
    }
    const state = Buffer.from(JSON.stringify(statePayload)).toString('base64url')

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      scope: 'read_write',
      redirect_uri: redirectUri,
      state,
      'stripe_user[email]': (user as any).email ?? '',
    })

    const stripeOAuthUrl = `https://connect.stripe.com/oauth/authorize?${params.toString()}`

    const isProd = process.env.NODE_ENV === 'production'
    const cookieHeader = `stripe_oauth_state=${state}; HttpOnly; ${isProd ? 'Secure; ' : ''}SameSite=Lax; Max-Age=600; Path=/`

    return new Response(null, {
      status: 302,
      headers: {
        Location: stripeOAuthUrl,
        'Set-Cookie': cookieHeader,
      },
    })
  },
}
