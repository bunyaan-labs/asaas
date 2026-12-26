import type { Endpoint, PayloadRequest } from 'payload'
import Stripe from 'stripe'
import { STRIPE_API_VERSION, ASAAS_SLUGS } from '../index'
import { getRoleChecks } from '@/auth/roleChecks'
import { getPageUrl } from '@/core/services/pageUrls.service'
import {
  resolveStripeGeoCompliance,
  STRIPE_CONNECT_GEO_BLOCKED_MESSAGE,
} from '../utils/stripeGeoCompliance'

/**
 * GET /api/stripe/connect/callback
 *
 * Handles the OAuth redirect from Stripe after the user authorizes the connection.
 */
export const stripeConnectCallbackEndpoint: Endpoint = {
  path: '/stripe/connect/callback',
  method: 'get',
  handler: async (req: PayloadRequest): Promise<Response> => {
    const url = new URL(req.url || '', 'http://localhost')
    const searchParams = url.searchParams
    const code = searchParams.get('code')
    const state = searchParams.get('state')
    const errorParam = searchParams.get('error')
    const errorDescription = searchParams.get('error_description')

    const fallbackUrl = `${await getPageUrl('account').catch(() => '/my-account')}/stripe-connect`

    const redirectWithError = (msg: string, destination = fallbackUrl) => {
      const destUrl = new URL(
        `${destination}?stripeConnectError=${encodeURIComponent(msg)}`,
        url.origin,
      )
      return new Response(null, {
        status: 302,
        headers: { Location: destUrl.toString() },
      })
    }

    if (errorParam) {
      return redirectWithError(errorDescription || errorParam)
    }

    if (!code) return redirectWithError('missing_code')

    // ── Parse state (userId + CSRF token) ────────────────────────────────────
    let userId: string | null = null
    try {
      if (state) {
        const parsed = JSON.parse(Buffer.from(state, 'base64url').toString())
        userId = parsed.userId ?? null
      }
    } catch {
      // Malformed state
    }

    // ── CSRF verification ─────────────────────────────────────────────────────
    const cookieHeader = req.headers?.get('cookie') || ''
    const cookieMatch = cookieHeader.match(/stripe_oauth_state=([^;]+)/)
    const storedState = cookieMatch ? cookieMatch[1] : null

    if (!storedState || storedState !== state) {
      return redirectWithError('invalid_state')
    }

    if (!userId) {
      return redirectWithError('missing_user_id')
    }

    const platformSecretKey = process.env.STRIPE_SECRET_KEY
    if (!platformSecretKey) return redirectWithError('platform_key_missing')

    const geo = await resolveStripeGeoCompliance(req.headers)
    if (!geo.allowed) {
      return redirectWithError(STRIPE_CONNECT_GEO_BLOCKED_MESSAGE)
    }

    let connectedAccountId: string
    let accountName: string | null = null
    let accountEmail: string | null = null
    let chargesEnabled = false
    let payoutsEnabled = false

    try {
      const stripe = new Stripe(platformSecretKey, { apiVersion: STRIPE_API_VERSION as any })

      const tokenResponse = await stripe.oauth.token({
        grant_type: 'authorization_code',
        code,
      })

      connectedAccountId = tokenResponse.stripe_user_id!

      try {
        const account = await stripe.accounts.retrieve(connectedAccountId)
        accountName =
          account.business_profile?.name ||
          account.settings?.dashboard?.display_name ||
          account.email ||
          null
        accountEmail = account.email ?? null
        chargesEnabled = account.charges_enabled ?? false
        payoutsEnabled = account.payouts_enabled ?? false
      } catch {
        // Non-fatal — we still have the account ID
      }
    } catch (err: any) {
      req.payload.logger?.error?.('[stripe-connect/callback] Token exchange failed:', err)
      return redirectWithError(err.message || 'token_exchange_failed')
    }

    // ── Upsert into stripe-connected-accounts collection ─────────────────────
    let redirectDestination = fallbackUrl
    try {
      const userDoc = await req.payload.findByID({
        collection: 'users',
        id: userId,
        depth: 0,
      })

      if (!userDoc) return redirectWithError('user_not_found')

      if (getRoleChecks().isAdmin(userDoc as any)) {
        redirectDestination = '/admin/globals/payment-settings'
      }

      const existing = await req.payload.find({
        collection: ASAAS_SLUGS.stripeConnectedAccounts,
        where: { user: { equals: userId } },
        limit: 1,
        depth: 0,
      })

      const accountData = {
        connectedAccountId,
        connectedAccountStatus: 'connected',
        connectedAccountName: accountName,
        connectedAccountEmail: accountEmail,
        chargesEnabled,
        payoutsEnabled,
        connectedAt: new Date().toISOString(),
      }

      if (existing.docs.length > 0) {
        await req.payload.db.updateOne({
          collection: ASAAS_SLUGS.stripeConnectedAccounts,
          where: { id: { equals: existing.docs[0]!.id } },
          data: accountData,
          req: {} as any,
        })
      } else {
        await req.payload.db.create({
          collection: ASAAS_SLUGS.stripeConnectedAccounts,
          data: {
            user: userId,
            ...accountData,
          },
          req: {} as any,
        })
      }
    } catch (err: any) {
      req.payload.logger?.error?.('[stripe-connect/callback] Failed to save account to DB:', err)
      return redirectWithError('db_write_failed', redirectDestination)
    }

    const clearCookieHeader = 'stripe_oauth_state=; HttpOnly; Max-Age=0; Path=/'
    const successUrl = new URL(`${redirectDestination}?stripeConnectSuccess=1`, url.origin)

    return new Response(null, {
      status: 302,
      headers: {
        Location: successUrl.toString(),
        'Set-Cookie': clearCookieHeader,
      },
    })
  },
}
