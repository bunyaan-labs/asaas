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
  buildStripeExpressSectionUpdate,
  callExpressBroker,
  type ExpressConnectionRecord,
  type ExpressPaymentProvider,
  type ExpressStripeEnvironment,
  getExpressBrokerBaseUrl,
  getExpressConnectPageUrl,
  inferStripeEnvironmentFromPublishableKey,
  isExpressSlotConnected,
  isLocalhostUrl,
  readExpressConnection,
  readStripeExpressConnections,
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
  mode?: ExpressStripeEnvironment
  userId: string
  issuedAt: number
}

function parseStripeModeParam(value?: string | null): ExpressStripeEnvironment | null {
  if (!value) return null
  const normalized = value.trim().toLowerCase()
  if (normalized === 'test' || normalized === 'live') return normalized
  return null
}

async function readOptionalJsonBody(req: PayloadRequest): Promise<Record<string, any>> {
  try {
    if (typeof (req as any).json === 'function') {
      const parsed = await (req as any).json().catch(() => null)
      if (parsed && typeof parsed === 'object') return parsed
    } else if (typeof req.text === 'function') {
      const text = await req.text().catch(() => '')
      if (text?.trim()) {
        const parsed = JSON.parse(text)
        if (parsed && typeof parsed === 'object') return parsed
      }
    } else if ((req as any).data && typeof (req as any).data === 'object') {
      return (req as any).data
    }
  } catch {
    // Ignore empty or malformed optional bodies
  }
  return {}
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
  const match = urlStr.match(/\/payments\/express\/(stripe|mollie)\/(?:start|callback|disconnect|mode)\b/)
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

    const searchParams = getSearchParams(req, origin)
    // Stripe Express always defaults to Test Mode on first connect (even on production)
    // unless the admin explicitly initiates Live Mode onboarding (`?mode=live`).
    const requestedMode: ExpressStripeEnvironment | undefined =
      provider === 'stripe'
        ? (parseStripeModeParam(searchParams.get('mode') || searchParams.get('env')) ?? 'test')
        : undefined

    if (provider === 'stripe' && requestedMode === 'live' && isLocalhostUrl(origin)) {
      return paymentSettingsRedirect(origin, {
        expressError:
          'Live Stripe Express requires a deployed HTTPS site URL. Localhost connections always run in Test Mode.',
      })
    }

    const existing = await readExpressConnection(req.payload, provider, requestedMode)
    const nonce = crypto.randomBytes(24).toString('hex')
    const statePayload: OAuthStateCookiePayload = {
      nonce,
      provider,
      ...(requestedMode ? { mode: requestedMode } : {}),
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
    if (requestedMode) {
      params.set('mode', requestedMode)
    }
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
  mode?: 'test' | 'live'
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

    const requestedMode: ExpressStripeEnvironment | undefined =
      provider === 'stripe' ? (cookieData!.mode ?? 'test') : undefined

    const existing = await readExpressConnection(req.payload, provider, requestedMode)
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
          ...(requestedMode ? { mode: requestedMode } : {}),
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

    if (provider === 'stripe') {
      const brokerMode = parseStripeModeParam(exchanged.mode)
      const keyMode = inferStripeEnvironmentFromPublishableKey(exchanged.publishableKey)

      if (brokerMode && keyMode && brokerMode !== keyMode) {
        return paymentSettingsRedirect(
          origin,
          {
            expressError:
              'Stripe Broker returned a publishable key that does not match the requested mode. Please try again.',
          },
          clearCookieHeader,
        )
      }

      if (requestedMode === 'live' && (brokerMode === 'test' || keyMode === 'test')) {
        return paymentSettingsRedirect(
          origin,
          {
            expressError:
              'Received a Stripe Test account while connecting Live Mode. Please complete Live onboarding from a production HTTPS URL.',
          },
          clearCookieHeader,
        )
      }

      // Guardrail: never silently store a pk_live_ key inside the test slot.
      // If a legacy broker ignored `mode=test` and returned a live key without `mode`,
      // classify it accurately as `'live'` so rolling upgrades never corrupt slot identity.
      const resolvedMode: ExpressStripeEnvironment =
        brokerMode ?? keyMode ?? requestedMode ?? 'test'

      const nextSlot: ExpressConnectionRecord = {
        provider: 'stripe',
        enabled: true,
        environment: resolvedMode,
        siteId: exchanged.siteId,
        gatewaySecret: exchanged.gatewaySecret,
        accountId: exchanged.accountId,
        accountName: exchanged.accountName ?? '',
        accountEmail: exchanged.accountEmail ?? '',
        publishableKey: exchanged.publishableKey ?? '',
        chargesEnabled: Boolean(exchanged.chargesEnabled ?? true),
        payoutsEnabled: Boolean(exchanged.payoutsEnabled ?? true),
        paymentsEnabled: false,
        status: nextStatus,
      }

      const updatedSection = buildStripeExpressSectionUpdate(currentSettings?.stripe, {
        activeEnvironment: resolvedMode,
        ...(resolvedMode === 'live' ? { liveSlot: nextSlot } : { testSlot: nextSlot }),
        enabled: true,
      })

      await req.payload.updateGlobal({
        slug: ASAAS_SLUGS.paymentSettings as any,
        data: {
          stripe: updatedSection,
        } as any,
        overrideAccess: true,
      })

      return paymentSettingsRedirect(
        origin,
        { expressSuccess: provider, expressMode: resolvedMode },
        clearCookieHeader,
      )
    }

    const updatedSection = {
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
        mollie: updatedSection,
      } as any,
      overrideAccess: true,
    })

    return paymentSettingsRedirect(origin, { expressSuccess: provider }, clearCookieHeader)
  },
}

/**
 * POST /api/payments/express/:provider/mode
 *
 * Switches the active Stripe Express environment (`'test'` <-> `'live'`) instantly
 * when both environments have already been connected. If the target environment has
 * not been onboarded yet, responds with HTTP 409 and `requiresOnboarding: true` plus
 * `startUrl` so the Admin Panel can launch the one-time Stripe onboarding wizard.
 */
export const expressConnectSwitchModeEndpoint: Endpoint = {
  path: '/payments/express/:provider/mode',
  method: 'post',
  handler: async (req: PayloadRequest): Promise<Response> => {
    const provider = extractProvider(req)
    if (!provider) {
      return Response.json({ error: 'Unsupported payment provider' }, { status: 404 })
    }

    const auth = requireAdminUser(req)
    if (!auth.ok) return auth.response

    if (provider !== 'stripe') {
      return Response.json(
        { error: 'Test/Live mode switching is currently supported for Stripe Express only.' },
        { status: 400 },
      )
    }

    if (!isExpressModeActive('stripe')) {
      return Response.json(
        { error: 'Stripe is configured via .env keys; remove them to switch Stripe Express mode.' },
        { status: 400 },
      )
    }

    const body = await readOptionalJsonBody(req)
    const targetMode = parseStripeModeParam(body.mode ?? body.environment)
    if (!targetMode) {
      return Response.json(
        { error: 'Invalid mode. Expected "test" or "live".' },
        { status: 400 },
      )
    }

    const origin = resolveStoreOrigin(req)
    if (targetMode === 'live' && isLocalhostUrl(origin)) {
      return Response.json(
        {
          error:
            'Live Stripe Express requires a deployed HTTPS site URL and cannot be activated on localhost.',
        },
        { status: 400 },
      )
    }

    if (targetMode === 'live') {
      const geo = await resolveStripeGeoCompliance(req.headers)
      if (!geo.allowed) {
        return Response.json({ error: STRIPE_CONNECT_GEO_BLOCKED_MESSAGE }, { status: 403 })
      }
    }

    const dual = await readStripeExpressConnections(req.payload)
    const targetSlot = targetMode === 'live' ? dual.live : dual.test

    if (!isExpressSlotConnected(targetSlot) || !targetSlot?.siteId || !targetSlot?.gatewaySecret) {
      return Response.json(
        {
          ok: false,
          requiresOnboarding: true,
          mode: targetMode,
          startUrl: `/api/payments/express/stripe/start?mode=${targetMode}`,
          error:
            targetMode === 'live'
              ? 'No Live Stripe Express account is connected yet. Complete Live onboarding to switch to Live Mode.'
              : 'No Test Stripe Express account is connected yet. Complete Test onboarding to switch to Test Mode.',
        },
        { status: 409 },
      )
    }

    const currentSettings: any = await req.payload.findGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      depth: 0,
      overrideAccess: true,
    })

    const updatedSection = buildStripeExpressSectionUpdate(currentSettings?.stripe, {
      activeEnvironment: targetMode,
      enabled: currentSettings?.stripe?.enabled !== false,
    })

    await req.payload.updateGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      data: {
        stripe: updatedSection,
      } as any,
      overrideAccess: true,
    })

    return Response.json({
      ok: true,
      provider: 'stripe',
      mode: targetMode,
      connection: {
        connected: targetSlot.status === 'connected',
        status: targetSlot.status,
        environment: targetMode,
        accountId: targetSlot.accountId || null,
        accountName: targetSlot.accountName,
        accountEmail: targetSlot.accountEmail,
        chargesEnabled: targetSlot.chargesEnabled,
        payoutsEnabled: targetSlot.payoutsEnabled,
        paymentsEnabled: false,
      },
    })
  },
}

/**
 * POST /api/payments/express/:provider/disconnect
 *
 * Revokes the local Express gateway credentials for Stripe or Mollie and notifies
 * Bunyaan Connect Broker when possible.
 *
 * For Stripe Express, accepts an optional JSON body `{ mode?: 'test' | 'live' | 'all' }`
 * (defaults to the currently active mode) so disconnecting Test does not wipe Live
 * and vice versa.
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

    if (provider === 'stripe') {
      const body = await readOptionalJsonBody(req)
      const dual = await readStripeExpressConnections(req.payload)
      const rawMode = typeof body.mode === 'string' ? body.mode.trim().toLowerCase() : ''
      const targetMode: 'test' | 'live' | 'all' =
        rawMode === 'test' || rawMode === 'live' || rawMode === 'all'
          ? rawMode
          : dual.activeEnvironment

      const slotsToDisconnect: ExpressConnectionRecord[] = []
      if ((targetMode === 'test' || targetMode === 'all') && dual.test) {
        slotsToDisconnect.push(dual.test)
      }
      if ((targetMode === 'live' || targetMode === 'all') && dual.live) {
        slotsToDisconnect.push(dual.live)
      }

      for (const slot of slotsToDisconnect) {
        if (slot.siteId && slot.gatewaySecret && slot.accountId) {
          await callExpressBroker({
            provider: 'stripe',
            action: 'disconnect',
            body: { reason: 'admin_disconnected' },
            connection: slot,
            timeoutMs: 8000,
          }).catch(() => null)
        }
      }

      const currentSettings: any = await req.payload.findGlobal({
        slug: ASAAS_SLUGS.paymentSettings as any,
        depth: 0,
        overrideAccess: true,
      })

      const disconnectedSlot = (env: ExpressStripeEnvironment): ExpressConnectionRecord => ({
        provider: 'stripe',
        enabled: false,
        environment: env,
        siteId: '',
        gatewaySecret: '',
        accountId: '',
        accountName: '',
        accountEmail: '',
        publishableKey: '',
        chargesEnabled: false,
        payoutsEnabled: false,
        paymentsEnabled: false,
        status: 'disconnected',
      })

      const disconnectingActive =
        targetMode === 'all' || targetMode === dual.activeEnvironment

      const updatedSection = buildStripeExpressSectionUpdate(currentSettings?.stripe, {
        activeEnvironment: dual.activeEnvironment,
        ...(targetMode === 'test' || targetMode === 'all'
          ? { testSlot: disconnectedSlot('test') }
          : {}),
        ...(targetMode === 'live' || targetMode === 'all'
          ? { liveSlot: disconnectedSlot('live') }
          : {}),
        enabled: disconnectingActive ? false : Boolean(currentSettings?.stripe?.enabled),
      })

      await req.payload.updateGlobal({
        slug: ASAAS_SLUGS.paymentSettings as any,
        data: {
          stripe: updatedSection,
        } as any,
        overrideAccess: true,
      })

      return Response.json({
        ok: true,
        provider: 'stripe',
        mode: targetMode,
        status: 'disconnected',
      })
    }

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

    const clearedSection = {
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
        mollie: clearedSection,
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
