/**
 * Bunyaan Express Payment Connect Endpoints (Stripe Express & Mollie)
 *
 * Enables any open-source Asaas store admin to connect a Stripe Express or
 * Mollie merchant account directly from Admin -> Payment Settings without
 * placing platform Connect client IDs or secret keys in `.env` or plugin code.
 *
 * Security model:
 * - Admin-only authentication enforced via `getRoleChecks().isAdmin(req.user)`.
 * - OAuth CSRF state stored in HttpOnly `SameSite=Lax` cookie and verified
 *   with `crypto.timingSafeEqual`.
 * - Short-lived one-time authorization `code` is exchanged server-to-server
 *   over HTTPS with Bunyaan Billing Broker (`https://billing.bunyaan.io`,
 *   onboarding UI at `https://billing.bunyaan.io/connect`) so
 *   `expressGatewaySecret` never touches the browser URL or client JS.
 */

import crypto from 'node:crypto'
import type { Endpoint, PayloadRequest } from 'payload'
import { getRoleChecks } from '@/auth/roleChecks'
import { ASAAS_SLUGS } from '../adapters/asaas/constants'
import {
  callExpressBroker,
  type ExpressPaymentProvider,
  getExpressBrokerBaseUrl,
  getExpressConnectPageUrl,
  readExpressConnection,
  resolveMollieOperatingMode,
  resolveStripeOperatingMode,
} from '../utils/expressGateway'
import {
  resolveStripeGeoCompliance,
  STRIPE_CONNECT_GEO_BLOCKED_MESSAGE,
} from '../utils/stripeGeoCompliance'

export const EXPRESS_OAUTH_STATE_COOKIE = 'asaas_express_oauth_state'
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000 // 10 minutes

interface OAuthStateCookiePayload {
  nonce: string
  provider: ExpressPaymentProvider
  userId: string
  issuedAt: number
}

function getHeader(req: PayloadRequest, name: string): string | null {
  const headers: any = req.headers
  if (!headers) return null
  if (typeof headers.get === 'function') {
    return headers.get(name)
  }
  const lower = name.toLowerCase()
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower && typeof v === 'string') {
      return v
    }
  }
  return null
}

function extractProvider(req: PayloadRequest): ExpressPaymentProvider | null {
  const fromParams = (req as any).routeParams?.provider
  if (fromParams === 'stripe' || fromParams === 'mollie') {
    return fromParams
  }

  const urlStr = req.url || ''
  const match = urlStr.match(/\/payments\/express\/(stripe|mollie)\/(?:start|callback|disconnect)\b/)
  if (match && (match[1] === 'stripe' || match[1] === 'mollie')) {
    return match[1]
  }

  return null
}

function resolveStoreOrigin(req: PayloadRequest): string {
  const configured =
    process.env.NEXT_PUBLIC_SERVER_URL?.trim() || process.env.PAYLOAD_PUBLIC_SERVER_URL?.trim()
  if (configured) {
    return configured.replace(/\/+$/, '')
  }

  const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host')
  const protoHeader = getHeader(req, 'x-forwarded-proto')
  if (host) {
    const proto = protoHeader?.split(',')[0]?.trim() || (host.startsWith('localhost') ? 'http' : 'https')
    return `${proto}://${host}`.replace(/\/+$/, '')
  }

  if (req.url && /^https?:\/\//i.test(req.url)) {
    try {
      return new URL(req.url).origin
    } catch {
      // fall through
    }
  }

  return 'http://localhost:3000'
}

function getSearchParams(req: PayloadRequest, origin: string): URLSearchParams {
  if (!req.url) return new URLSearchParams()
  try {
    const parsed = /^https?:\/\//i.test(req.url) ? new URL(req.url) : new URL(req.url, origin)
    return parsed.searchParams
  } catch {
    return new URLSearchParams()
  }
}

function parseCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null
  const parts = cookieHeader.split(';')
  for (const part of parts) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim())
    }
  }
  return null
}

function buildCookieHeader(args: {
  name: string
  value: string
  maxAgeSeconds: number
  secure: boolean
}): string {
  const segments = [
    `${args.name}=${encodeURIComponent(args.value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${args.maxAgeSeconds}`,
  ]
  if (args.secure) {
    segments.push('Secure')
  }
  return segments.join('; ')
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function isExpressModeActive(provider: ExpressPaymentProvider): boolean {
  return provider === 'stripe'
    ? resolveStripeOperatingMode() === 'express'
    : resolveMollieOperatingMode() === 'express'
}

function paymentSettingsRedirect(
  origin: string,
  query: Record<string, string>,
  setCookieHeader?: string,
): Response {
  const params = new URLSearchParams(query)
  const location = `${origin}/admin/globals/payment-settings?${params.toString()}`
  const headers = new Headers({ Location: location })
  if (setCookieHeader) {
    headers.append('Set-Cookie', setCookieHeader)
  }
  return new Response(null, { status: 302, headers })
}

function requireAdminUser(req: PayloadRequest): { ok: true; userId: string } | { ok: false; response: Response } {
  const user = req.user
  if (!user) {
    return {
      ok: false,
      response: Response.json({ error: 'Authentication required' }, { status: 401 }),
    }
  }

  const { isAdmin } = getRoleChecks()
  if (!isAdmin(user as any)) {
    return {
      ok: false,
      response: Response.json({ error: 'Admin privileges required' }, { status: 403 }),
    }
  }

  return { ok: true, userId: String((user as any).id ?? '') }
}

/**
 * GET /api/payments/express/:provider/start
 *
 * Initiates Express onboarding with the hosted Bunyaan Connect Broker.
 */
export const expressConnectStartEndpoint: Endpoint = {
  path: '/payments/express/:provider/start',
  method: 'get',
  handler: async (req: PayloadRequest): Promise<Response> => {
    const provider = extractProvider(req)
    if (!provider) {
      return Response.json({ error: 'Unsupported payment provider' }, { status: 404 })
    }

    const auth = requireAdminUser(req)
    if (!auth.ok) return auth.response

    const origin = resolveStoreOrigin(req)
    if (provider === 'stripe') {
      const geo = await resolveStripeGeoCompliance(req.headers)
      if (!geo.allowed) {
        return paymentSettingsRedirect(origin, {
          expressError: STRIPE_CONNECT_GEO_BLOCKED_MESSAGE,
        })
      }
    }

    if (!isExpressModeActive(provider)) {
      return paymentSettingsRedirect(origin, {
        expressError: `${provider} is configured via .env keys; remove them to use ${provider} Express.`,
      })
    }

    const existing = await readExpressConnection(req.payload, provider)
    const nonce = crypto.randomBytes(24).toString('hex')
    const statePayload: OAuthStateCookiePayload = {
      nonce,
      provider,
      userId: auth.userId,
      issuedAt: Date.now(),
    }

    const cookieHeader = buildCookieHeader({
      name: EXPRESS_OAUTH_STATE_COOKIE,
      value: Buffer.from(JSON.stringify(statePayload), 'utf8').toString('base64url'),
      maxAgeSeconds: Math.floor(OAUTH_STATE_TTL_MS / 1000),
      secure: origin.startsWith('https://'),
    })

    const connectPageUrl = getExpressConnectPageUrl()
    const callbackUrl = `${origin}/api/payments/express/${provider}/callback`
    const params = new URLSearchParams({
      provider,
      callbackUrl,
      siteUrl: origin,
      state: nonce,
    })
    if (existing?.siteId) {
      params.set('siteId', existing.siteId)
    }

    const separator = connectPageUrl.includes('?') ? '&' : '?'

    return new Response(null, {
      status: 302,
      headers: {
        Location: `${connectPageUrl}${separator}${params.toString()}`,
        'Set-Cookie': cookieHeader,
      },
    })
  },
}

interface BrokerExchangePayload {
  siteId?: string
  gatewaySecret?: string
  accountId?: string
  accountName?: string | null
  accountEmail?: string | null
  publishableKey?: string | null
  chargesEnabled?: boolean
  payoutsEnabled?: boolean
  paymentsEnabled?: boolean
  status?: 'connected' | 'restricted' | 'unconnected' | 'disconnected'
}

/**
 * GET /api/payments/express/:provider/callback
 *
 * Receives the one-time authorization `code` from Bunyaan Connect Broker,
 * validates the CSRF state cookie, exchanges `code` server-to-server for the
 * store's `gatewaySecret` & connected account metadata, and persists it in
 * `payment-settings`.
 */
export const expressConnectCallbackEndpoint: Endpoint = {
  path: '/payments/express/:provider/callback',
  method: 'get',
  handler: async (req: PayloadRequest): Promise<Response> => {
    const provider = extractProvider(req)
    if (!provider) {
      return Response.json({ error: 'Unsupported payment provider' }, { status: 404 })
    }

    const auth = requireAdminUser(req)
    if (!auth.ok) return auth.response

    const origin = resolveStoreOrigin(req)
    const clearCookieHeader = buildCookieHeader({
      name: EXPRESS_OAUTH_STATE_COOKIE,
      value: '',
      maxAgeSeconds: 0,
      secure: origin.startsWith('https://'),
    })

    if (!isExpressModeActive(provider)) {
      return paymentSettingsRedirect(
        origin,
        { expressError: `${provider} Express is not active because .env keys override it.` },
        clearCookieHeader,
      )
    }

    if (provider === 'stripe') {
      const geo = await resolveStripeGeoCompliance(req.headers)
      if (!geo.allowed) {
        return paymentSettingsRedirect(
          origin,
          { expressError: STRIPE_CONNECT_GEO_BLOCKED_MESSAGE },
          clearCookieHeader,
        )
      }
    }

    const searchParams = getSearchParams(req, origin)
    const oauthError = searchParams.get('error_description') || searchParams.get('error')
    if (oauthError) {
      return paymentSettingsRedirect(origin, { expressError: oauthError }, clearCookieHeader)
    }

    const code = searchParams.get('code')?.trim()
    const state = searchParams.get('state')?.trim()
    const rawCookie = parseCookie(getHeader(req, 'cookie'), EXPRESS_OAUTH_STATE_COOKIE)

    if (!code || !state || !rawCookie) {
      return paymentSettingsRedirect(
        origin,
        { expressError: 'Missing or expired Express authorization state. Please try again.' },
        clearCookieHeader,
      )
    }

    let cookieData: OAuthStateCookiePayload | null = null
    try {
      const decoded = Buffer.from(rawCookie, 'base64url').toString('utf8')
      cookieData = JSON.parse(decoded) as OAuthStateCookiePayload
    } catch {
      cookieData = null
    }

    const isStateValid =
      Boolean(cookieData) &&
      cookieData!.provider === provider &&
      cookieData!.userId === auth.userId &&
      Date.now() - cookieData!.issuedAt <= OAUTH_STATE_TTL_MS &&
      safeEqualStrings(cookieData!.nonce, state)

    if (!isStateValid) {
      return paymentSettingsRedirect(
        origin,
        { expressError: 'Invalid OAuth security state. Please retry connecting from Admin.' },
        clearCookieHeader,
      )
    }

    const existing = await readExpressConnection(req.payload, provider)
    const brokerBase = getExpressBrokerBaseUrl()

    let exchanged: BrokerExchangePayload | null = null
    try {
      const res = await fetch(`${brokerBase}/api/v1/express/${provider}/exchange`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          siteUrl: origin,
          callbackUrl: `${origin}/api/payments/express/${provider}/callback`,
          existingSiteId: existing?.siteId || undefined,
        }),
        signal: AbortSignal.timeout(15000),
      })

      const json = (await res.json().catch(() => ({}))) as any
      if (!res.ok) {
        return paymentSettingsRedirect(
          origin,
          { expressError: json?.error || json?.message || `Broker exchange failed (HTTP ${res.status})` },
          clearCookieHeader,
        )
      }

      exchanged = (json?.data ?? json) as BrokerExchangePayload
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Bunyaan Connect Broker'
      return paymentSettingsRedirect(origin, { expressError: msg }, clearCookieHeader)
    }

    if (!exchanged?.siteId || !exchanged?.gatewaySecret || !exchanged?.accountId) {
      return paymentSettingsRedirect(
        origin,
        { expressError: 'Incomplete Express credentials returned from Bunyaan Broker.' },
        clearCookieHeader,
      )
    }

    const currentSettings: any = await req.payload.findGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      depth: 0,
      overrideAccess: true,
    })

    const nextStatus =
      exchanged.status === 'restricted'
        ? 'restricted'
        : exchanged.status === 'disconnected'
          ? 'disconnected'
          : 'connected'

    const updatedSection =
      provider === 'stripe'
        ? {
            ...(currentSettings?.stripe || {}),
            enabled: true,
            expressSiteId: exchanged.siteId,
            expressGatewaySecret: exchanged.gatewaySecret,
            expressAccountId: exchanged.accountId,
            expressAccountName: exchanged.accountName ?? '',
            expressAccountEmail: exchanged.accountEmail ?? '',
            expressPublishableKey: exchanged.publishableKey ?? '',
            expressChargesEnabled: Boolean(exchanged.chargesEnabled ?? true),
            expressPayoutsEnabled: Boolean(exchanged.payoutsEnabled ?? true),
            expressStatus: nextStatus,
          }
        : {
            ...(currentSettings?.mollie || {}),
            enabled: true,
            expressSiteId: exchanged.siteId,
            expressGatewaySecret: exchanged.gatewaySecret,
            expressAccountId: exchanged.accountId,
            expressAccountName: exchanged.accountName ?? '',
            expressAccountEmail: exchanged.accountEmail ?? '',
            expressPaymentsEnabled: Boolean(exchanged.paymentsEnabled ?? true),
            expressStatus: nextStatus,
          }

    await req.payload.updateGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      data: {
        [provider]: updatedSection,
      } as any,
      overrideAccess: true,
    })

    return paymentSettingsRedirect(origin, { expressSuccess: provider }, clearCookieHeader)
  },
}

/**
 * POST /api/payments/express/:provider/disconnect
 *
 * Revokes the local Express gateway credentials for Stripe or Mollie and notifies
 * Bunyaan Connect Broker when possible.
 */
export const expressConnectDisconnectEndpoint: Endpoint = {
  path: '/payments/express/:provider/disconnect',
  method: 'post',
  handler: async (req: PayloadRequest): Promise<Response> => {
    const provider = extractProvider(req)
    if (!provider) {
      return Response.json({ error: 'Unsupported payment provider' }, { status: 404 })
    }

    const auth = requireAdminUser(req)
    if (!auth.ok) return auth.response

    const existing = await readExpressConnection(req.payload, provider)
    if (existing?.siteId && existing?.gatewaySecret && existing?.accountId) {
      // Best-effort broker revocation; local disconnection proceeds even if broker is unreachable
      await callExpressBroker({
        provider,
        action: 'disconnect',
        body: { reason: 'admin_disconnected' },
        connection: existing,
        timeoutMs: 8000,
      }).catch(() => null)
    }

    const currentSettings: any = await req.payload.findGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      depth: 0,
      overrideAccess: true,
    })

    const clearedSection =
      provider === 'stripe'
        ? {
            ...(currentSettings?.stripe || {}),
            enabled: false,
            expressSiteId: '',
            expressGatewaySecret: '',
            expressAccountId: '',
            expressAccountName: '',
            expressAccountEmail: '',
            expressPublishableKey: '',
            expressChargesEnabled: false,
            expressPayoutsEnabled: false,
            expressStatus: 'disconnected',
          }
        : {
            ...(currentSettings?.mollie || {}),
            enabled: false,
            expressSiteId: '',
            expressGatewaySecret: '',
            expressAccountId: '',
            expressAccountName: '',
            expressAccountEmail: '',
            expressPaymentsEnabled: false,
            expressStatus: 'disconnected',
          }

    await req.payload.updateGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      data: {
        [provider]: clearedSection,
      } as any,
      overrideAccess: true,
    })

    return Response.json({
      ok: true,
      provider,
      status: 'disconnected',
    })
  },
}
