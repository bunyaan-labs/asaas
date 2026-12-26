/**
 * Bunyaan Express Payment Broker Gateway & Mode Resolution
 *
 * Centralizes operating-mode detection (zero env multi-tenant flags),
 * HMAC-SHA256 request signing / webhook verification, and signed server-to-server
 * calls to the Bunyaan Billing & Connect Broker (`https://billing.bunyaan.io`,
 * onboarding page at `https://billing.bunyaan.io/connect`).
 *
 * Mode Precedence (identical whether multi-tenant plugin is active or not):
 *  1. `'platform'` — `.env` has BOTH platform secret key AND Connect client ID
 *                    (self-hosted marketplace where frontend sellers connect)
 *  2. `'direct'`   — `.env` has secret/API key WITHOUT Connect client ID
 *                    (0% fee; calls Stripe/Mollie directly using `.env` keys)
 *  3. `'express'`  — Default when `.env` has no payment keys.
 *                    Admin connects Stripe Express / Mollie directly from Admin UI.
 */

import crypto from 'node:crypto'
import type { Payload } from 'payload'
import { ASAAS_SLUGS } from '../adapters/asaas/constants'
import { resolveStripeGeoCompliance, type StripeGeoStatus } from './stripeGeoCompliance'

export type PaymentGatewayOperatingMode = 'express' | 'direct' | 'platform'
export type ExpressPaymentProvider = 'stripe' | 'mollie'
export type ExpressStripeEnvironment = 'test' | 'live'

export const DEFAULT_BUNYAAN_CONNECT_BROKER_URL = 'https://billing.bunyaan.io'
export const DEFAULT_BUNYAAN_CONNECT_PAGE_URL = `${DEFAULT_BUNYAAN_CONNECT_BROKER_URL}/connect`
export const EXPRESS_REQUEST_MAX_SKEW_SECONDS = 300

export interface ExpressConnectionRecord {
  provider: ExpressPaymentProvider
  enabled: boolean
  /** Active Stripe Express environment (`'test'` | `'live'`); omitted for Mollie. */
  environment?: ExpressStripeEnvironment
  siteId: string
  gatewaySecret: string
  accountId: string
  accountName: string | null
  accountEmail: string | null
  publishableKey: string | null
  chargesEnabled: boolean
  payoutsEnabled: boolean
  paymentsEnabled: boolean
  status: 'unconnected' | 'connected' | 'restricted' | 'disconnected'
}

export interface StripeExpressDualConnections {
  enabled: boolean
  activeEnvironment: ExpressStripeEnvironment
  test: ExpressConnectionRecord | null
  live: ExpressConnectionRecord | null
}

/**
 * Infers `'test'` or `'live'` from a Stripe publishable key prefix (`pk_test_` / `pk_live_`).
 */
export function inferStripeEnvironmentFromPublishableKey(
  publishableKey?: string | null,
): ExpressStripeEnvironment | null {
  if (!publishableKey || typeof publishableKey !== 'string') return null
  const trimmed = publishableKey.trim()
  if (trimmed.startsWith('pk_test_')) return 'test'
  if (trimmed.startsWith('pk_live_')) return 'live'
  return null
}

/**
 * Returns `true` if a URL or host string points to a local development host
 * (`localhost`, `127.0.0.1`, `::1`, `0.0.0.0`, `*.localhost`, `*.local`).
 */
export function isLocalhostUrl(urlOrHost?: string | null): boolean {
  if (!urlOrHost || typeof urlOrHost !== 'string') return false
  const raw = urlOrHost.trim()
  if (!raw) return false

  let hostname = ''
  try {
    const parsed = /^https?:\/\//i.test(raw) ? new URL(raw) : new URL(`http://${raw}`)
    hostname = parsed.hostname.toLowerCase()
  } catch {
    hostname = raw.split(':')[0]?.toLowerCase() || ''
  }

  // Strip IPv6 brackets if present
  hostname = hostname.replace(/^\[|\]$/g, '')

  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '0.0.0.0' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local')
  )
}

function readHeaderValue(
  reqHeaders: Headers | Record<string, string | string[] | undefined> | null | undefined,
  name: string,
): string | null {
  if (!reqHeaders) return null
  if (typeof (reqHeaders as Headers).get === 'function') {
    return (reqHeaders as Headers).get(name)
  }
  const lower = name.toLowerCase()
  for (const [k, v] of Object.entries(reqHeaders)) {
    if (k.toLowerCase() === lower) {
      if (typeof v === 'string') return v
      if (Array.isArray(v) && typeof v[0] === 'string') return v[0]
    }
  }
  return null
}

const ENV_NEXT_PUBLIC_SERVER_URL = ['NEXT_PUBLIC', 'SERVER_URL'].join('_')
const ENV_PAYLOAD_PUBLIC_SERVER_URL = ['PAYLOAD_PUBLIC', 'SERVER_URL'].join('_')

/**
 * Reads `NEXT_PUBLIC_SERVER_URL` / `PAYLOAD_PUBLIC_SERVER_URL` dynamically at runtime
 * so Next.js (`transpilePackages`) cannot statically inline a Docker build-time placeholder
 * such as `http://localhost:3030` into server bundles.
 */
export function readRuntimeServerUrl(): string | null {
  const raw =
    process.env[ENV_NEXT_PUBLIC_SERVER_URL]?.trim() ||
    process.env[ENV_PAYLOAD_PUBLIC_SERVER_URL]?.trim() ||
    ''
  return raw ? raw.replace(/\/+$/, '') : null
}

function extractRequestOrigin(
  reqHeaders?: Headers | Record<string, string | string[] | undefined> | null,
  reqUrl?: string | null,
): string | null {
  const forwardedHost = readHeaderValue(reqHeaders, 'x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || readHeaderValue(reqHeaders, 'host')?.trim()
  if (host) {
    const rawProto = readHeaderValue(reqHeaders, 'x-forwarded-proto')?.split(',')[0]?.trim()
    const proto = (rawProto || (isLocalhostUrl(host) ? 'http' : 'https')).replace(/:+$/, '')
    return `${proto}://${host}`.replace(/\/+$/, '')
  }

  if (reqUrl && /^https?:\/\//i.test(reqUrl)) {
    try {
      return new URL(reqUrl).origin.replace(/\/+$/, '')
    } catch {
      // fall through
    }
  }

  return null
}

/**
 * Resolves the authoritative store origin for payment redirects & OAuth callbacks.
 *
 * Precedence:
 * 1. Incoming non-localhost `X-Forwarded-Host` / `Host` / `req.url` origin (always wins
 *    over a build-time baked `http://localhost:3030`).
 * 2. Runtime `NEXT_PUBLIC_SERVER_URL` / `PAYLOAD_PUBLIC_SERVER_URL` if non-localhost and
 *    either no request origin exists or `NODE_ENV === 'production'` (covers proxies that
 *    rewrite `Host` to an internal bind address like `0.0.0.0:3030` or `localhost:3030`).
 * 3. Incoming localhost request origin (preserves local dev port, e.g. `http://localhost:3030`).
 * 4. Runtime env URL (if any).
 * 5. `'http://localhost:3000'`.
 */
export function resolveRequestStoreOrigin(
  reqHeaders?: Headers | Record<string, string | string[] | undefined> | null,
  reqUrl?: string | null,
): string {
  const requestOrigin = extractRequestOrigin(reqHeaders, reqUrl)
  const envOrigin = readRuntimeServerUrl()

  if (requestOrigin && !isLocalhostUrl(requestOrigin)) {
    return requestOrigin
  }

  if (
    envOrigin &&
    !isLocalhostUrl(envOrigin) &&
    (!requestOrigin || process.env.NODE_ENV === 'production')
  ) {
    return envOrigin
  }

  if (requestOrigin) {
    return requestOrigin
  }

  if (envOrigin) {
    return envOrigin
  }

  return 'http://localhost:3000'
}

/**
 * Determines whether the current request/runtime is running on localhost.
 * Prefers the incoming host header when available, then runtime server URLs.
 */
export function isLocalhostEnvironment(
  reqHeaders?: Headers | Record<string, string | string[] | undefined> | null,
  originOverride?: string | null,
): boolean {
  if (originOverride?.trim()) {
    return isLocalhostUrl(originOverride)
  }

  const forwardedHost = readHeaderValue(reqHeaders, 'x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || readHeaderValue(reqHeaders, 'host')?.trim()
  const configured = readRuntimeServerUrl()

  if (host) {
    if (!isLocalhostUrl(host)) return false
    if (configured && !isLocalhostUrl(configured) && process.env.NODE_ENV === 'production') {
      return false
    }
    return true
  }

  if (configured) {
    return isLocalhostUrl(configured)
  }

  return process.env.NODE_ENV !== 'production'
}

/**
 * Returns `true` when the store is running on a deployed non-localhost domain
 * (used to surface production Test Mode warnings to admins).
 */
export function isProductionRuntime(
  reqHeaders?: Headers | Record<string, string | string[] | undefined> | null,
  originOverride?: string | null,
): boolean {
  if (originOverride?.trim()) {
    return !isLocalhostUrl(originOverride)
  }

  const forwardedHost = readHeaderValue(reqHeaders, 'x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || readHeaderValue(reqHeaders, 'host')?.trim()
  const configured = readRuntimeServerUrl()

  if (host) {
    if (!isLocalhostUrl(host)) return true
    if (configured && !isLocalhostUrl(configured) && process.env.NODE_ENV === 'production') {
      return true
    }
    return false
  }

  if (configured) {
    return !isLocalhostUrl(configured)
  }

  return process.env.NODE_ENV === 'production'
}

export function getExpressBrokerBaseUrl(): string {
  const raw =
    process.env.BUNYAAN_CONNECT_BROKER_URL ||
    process.env.BUNYAAN_PAYMENT_BROKER_URL ||
    DEFAULT_BUNYAAN_CONNECT_BROKER_URL
  return raw.replace(/\/+$/, '')
}

/**
 * Shared Connect onboarding page (`https://billing.bunyaan.io/connect` by default)
 * that handles both Stripe Express and Mollie based on the admin's `?provider=` choice.
 */
export function getExpressConnectPageUrl(): string {
  const override = process.env.BUNYAAN_CONNECT_PAGE_URL?.trim()
  if (override) return override.replace(/\/+$/, '')
  return `${getExpressBrokerBaseUrl()}/connect`
}

export function resolveStripeOperatingMode(): PaymentGatewayOperatingMode {
  const hasSecretKey = Boolean(process.env.STRIPE_SECRET_KEY?.trim())
  const hasConnectClientId = Boolean(process.env.STRIPE_CONNECT_CLIENT_ID?.trim())

  if (hasSecretKey && hasConnectClientId) return 'platform'
  if (hasSecretKey) return 'direct'
  return 'express'
}

export function resolveMollieOperatingMode(): PaymentGatewayOperatingMode {
  const hasApiKey = Boolean(process.env.MOLLIE_API_KEY?.trim())
  const hasConnectClientId = Boolean(
    (process.env.MOLLIE_CLIENT_ID || process.env.MOLLIE_CONNECT_CLIENT_ID)?.trim(),
  )

  if (hasApiKey && hasConnectClientId) return 'platform'
  if (hasApiKey) return 'direct'
  return 'express'
}

/**
 * Produces HMAC-SHA256 headers (`X-Bunyaan-Signature`, `X-Bunyaan-Timestamp`)
 * signed over `${timestamp}.${body}` using a store's Express gateway secret.
 */
export function signExpressBrokerRequest(
  bodyString: string,
  gatewaySecret: string,
  timestampSeconds = Math.floor(Date.now() / 1000),
): { signature: string; timestamp: string } {
  const timestamp = String(timestampSeconds)
  const payload = `${timestamp}.${bodyString}`
  const hex = crypto.createHmac('sha256', gatewaySecret).update(payload).digest('hex')
  return {
    signature: `sha256=${hex}`,
    timestamp,
  }
}

/**
 * Verifies an incoming webhook or broker callback signature with constant-time
 * comparison and replay-window enforcement.
 */
export function verifyExpressBrokerSignature(
  rawBody: string,
  signatureHeader: string | null,
  timestampHeader: string | null,
  gatewaySecret: string,
  maxSkewSeconds = EXPRESS_REQUEST_MAX_SKEW_SECONDS,
): boolean {
  if (!signatureHeader || !timestampHeader || !gatewaySecret) return false

  const tsNum = Number(timestampHeader)
  if (!Number.isFinite(tsNum) || tsNum <= 0) return false

  const nowSec = Math.floor(Date.now() / 1000)
  if (Math.abs(nowSec - tsNum) > maxSkewSeconds) return false

  const normalizedSig = signatureHeader.trim().replace(/^sha256=/i, '').toLowerCase()
  if (!/^[0-9a-f]{64}$/.test(normalizedSig)) return false

  const expectedHex = crypto
    .createHmac('sha256', gatewaySecret)
    .update(`${timestampHeader}.${rawBody}`)
    .digest('hex')

  const expectedBuf = Buffer.from(expectedHex, 'hex')
  const actualBuf = Buffer.from(normalizedSig, 'hex')
  if (expectedBuf.length !== actualBuf.length) return false

  return crypto.timingSafeEqual(expectedBuf, actualBuf)
}

function hasPopulatedSlot(slot: any): boolean {
  if (!slot || typeof slot !== 'object') return false
  return Boolean(
    slot.accountId ||
      slot.siteId ||
      (slot.status && slot.status !== 'unconnected'),
  )
}

function slotToConnectionRecord(
  slot: any,
  enabled: boolean,
  environment: ExpressStripeEnvironment,
): ExpressConnectionRecord {
  return {
    provider: 'stripe',
    enabled,
    environment,
    siteId: String(slot?.siteId || ''),
    gatewaySecret: String(slot?.gatewaySecret || ''),
    accountId: String(slot?.accountId || ''),
    accountName: slot?.accountName ? String(slot.accountName) : null,
    accountEmail: slot?.accountEmail ? String(slot.accountEmail) : null,
    publishableKey: slot?.publishableKey ? String(slot.publishableKey) : null,
    chargesEnabled: Boolean(slot?.chargesEnabled),
    payoutsEnabled: Boolean(slot?.payoutsEnabled),
    paymentsEnabled: false,
    status: (slot?.status || 'unconnected') as ExpressConnectionRecord['status'],
  }
}

function resolveLegacyFlatStripeEnvironment(stripeSection: any): ExpressStripeEnvironment {
  const fromKey = inferStripeEnvironmentFromPublishableKey(stripeSection?.expressPublishableKey)
  if (fromKey) return fromKey
  if (stripeSection?.expressEnvironment === 'test' || stripeSection?.expressEnvironment === 'live') {
    return stripeSection.expressEnvironment
  }
  // Pre-dual-mode production stores with an existing accountId without a pk_test_ prefix stay live.
  return stripeSection?.expressAccountId ? 'live' : 'test'
}

/**
 * Resolves a specific Stripe Express environment slot (`'test'` or `'live'`) from
 * the `payment-settings.stripe` section, transparently falling back to legacy flat
 * `express*` fields when a store connected prior to dual-mode support.
 */
export function resolveStripeExpressSlot(
  stripeSection: any,
  environment: ExpressStripeEnvironment,
): ExpressConnectionRecord | null {
  if (!stripeSection || typeof stripeSection !== 'object') return null

  const enabled = Boolean(stripeSection.enabled)
  const slotKey = environment === 'live' ? 'expressLive' : 'expressTest'
  const slot = stripeSection[slotKey]

  if (hasPopulatedSlot(slot)) {
    return slotToConnectionRecord(slot, enabled, environment)
  }

  // Legacy fallback: only if neither dual slot has an account yet, map legacy flat fields
  // into the environment inferred from their publishable key.
  const hasAnyDualAccount = Boolean(
    stripeSection.expressTest?.accountId || stripeSection.expressLive?.accountId,
  )
  if (!hasAnyDualAccount && (stripeSection.expressAccountId || stripeSection.expressStatus !== 'unconnected')) {
    const legacyEnv = resolveLegacyFlatStripeEnvironment(stripeSection)
    if (legacyEnv === environment && (stripeSection.expressAccountId || stripeSection.expressStatus)) {
      return {
        provider: 'stripe',
        enabled,
        environment,
        siteId: String(stripeSection.expressSiteId || ''),
        gatewaySecret: String(stripeSection.expressGatewaySecret || ''),
        accountId: String(stripeSection.expressAccountId || ''),
        accountName: stripeSection.expressAccountName ? String(stripeSection.expressAccountName) : null,
        accountEmail: stripeSection.expressAccountEmail ? String(stripeSection.expressAccountEmail) : null,
        publishableKey: stripeSection.expressPublishableKey ? String(stripeSection.expressPublishableKey) : null,
        chargesEnabled: Boolean(stripeSection.expressChargesEnabled),
        payoutsEnabled: Boolean(stripeSection.expressPayoutsEnabled),
        paymentsEnabled: false,
        status: (stripeSection.expressStatus || 'unconnected') as ExpressConnectionRecord['status'],
      }
    }
  }

  return null
}

/**
 * Resolves the active Stripe Express environment (`'test'` | `'live'`).
 * - Defaults to `'test'` for unconnected stores.
 * - Preserves `'live'` for existing pre-dual-mode production stores (`pk_live_*`).
 */
export function resolveActiveStripeExpressEnvironment(
  stripeSection: any,
): ExpressStripeEnvironment {
  if (!stripeSection || typeof stripeSection !== 'object') return 'test'

  const hasDualSlots =
    hasPopulatedSlot(stripeSection.expressTest) || hasPopulatedSlot(stripeSection.expressLive)

  if (stripeSection.expressEnvironment === 'live' || stripeSection.expressEnvironment === 'test') {
    if (hasDualSlots) {
      return stripeSection.expressEnvironment
    }
    // If legacy flat account exists without dual slots, trust publishableKey prefix if present
    if (stripeSection.expressAccountId) {
      return (
        inferStripeEnvironmentFromPublishableKey(stripeSection.expressPublishableKey) ??
        stripeSection.expressEnvironment
      )
    }
    return stripeSection.expressEnvironment
  }

  if (hasDualSlots) {
    const liveActive =
      stripeSection.expressLive?.status === 'connected' ||
      stripeSection.expressLive?.status === 'restricted'
    const testActive =
      stripeSection.expressTest?.status === 'connected' ||
      stripeSection.expressTest?.status === 'restricted'
    if (liveActive && !testActive) return 'live'
    return 'test'
  }

  if (stripeSection.expressAccountId) {
    return resolveLegacyFlatStripeEnvironment(stripeSection)
  }

  return 'test'
}

export function isExpressSlotConnected(record: ExpressConnectionRecord | null): boolean {
  if (!record || !record.accountId) return false
  return record.status === 'connected' || record.status === 'restricted'
}

function recordToSlotData(record: ExpressConnectionRecord | null): Record<string, unknown> {
  if (!record) {
    return {
      siteId: '',
      gatewaySecret: '',
      accountId: '',
      accountName: '',
      accountEmail: '',
      publishableKey: '',
      chargesEnabled: false,
      payoutsEnabled: false,
      status: 'unconnected',
    }
  }
  return {
    siteId: record.siteId || '',
    gatewaySecret: record.gatewaySecret || '',
    accountId: record.accountId || '',
    accountName: record.accountName ?? '',
    accountEmail: record.accountEmail ?? '',
    publishableKey: record.publishableKey ?? '',
    chargesEnabled: Boolean(record.chargesEnabled),
    payoutsEnabled: Boolean(record.payoutsEnabled),
    status: record.status || 'unconnected',
  }
}

/**
 * Pure helper that updates the `payment-settings.stripe` global section for dual-slot
 * Stripe Express while mirroring the active slot into legacy flat `express*` fields
 * so all existing callers and REST queries stay 100% backward compatible.
 */
export function buildStripeExpressSectionUpdate(
  currentStripeSection: any,
  updates: {
    activeEnvironment: ExpressStripeEnvironment
    testSlot?: ExpressConnectionRecord | null
    liveSlot?: ExpressConnectionRecord | null
    enabled?: boolean
  },
): Record<string, unknown> {
  const existingTest =
    updates.testSlot !== undefined
      ? updates.testSlot
      : resolveStripeExpressSlot(currentStripeSection, 'test')
  const existingLive =
    updates.liveSlot !== undefined
      ? updates.liveSlot
      : resolveStripeExpressSlot(currentStripeSection, 'live')

  const activeSlot = updates.activeEnvironment === 'live' ? existingLive : existingTest
  const nextEnabled =
    updates.enabled !== undefined ? updates.enabled : Boolean(currentStripeSection?.enabled)

  return {
    ...(currentStripeSection || {}),
    enabled: nextEnabled,
    expressEnvironment: updates.activeEnvironment,
    expressTest: recordToSlotData(existingTest),
    expressLive: recordToSlotData(existingLive),
    // Mirror active environment into legacy flat fields for backward compatibility
    expressSiteId: activeSlot?.siteId || '',
    expressGatewaySecret: activeSlot?.gatewaySecret || '',
    expressAccountId: activeSlot?.accountId || '',
    expressAccountName: activeSlot?.accountName ?? '',
    expressAccountEmail: activeSlot?.accountEmail ?? '',
    expressPublishableKey: activeSlot?.publishableKey ?? '',
    expressChargesEnabled: Boolean(activeSlot?.chargesEnabled),
    expressPayoutsEnabled: Boolean(activeSlot?.payoutsEnabled),
    expressStatus: activeSlot?.status || 'unconnected',
  }
}

/**
 * Reads both Stripe Express environment slots (`test` and `live`) plus the active
 * environment from `payment-settings` using `overrideAccess: true`.
 */
export async function readStripeExpressConnections(
  payload: Payload,
): Promise<StripeExpressDualConnections> {
  try {
    const raw: any = await payload.findGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      depth: 0,
      overrideAccess: true,
    })

    const section = raw?.stripe
    if (!section) {
      return { enabled: false, activeEnvironment: 'test', test: null, live: null }
    }

    const activeEnvironment = resolveActiveStripeExpressEnvironment(section)
    const test = resolveStripeExpressSlot(section, 'test')
    const live = resolveStripeExpressSlot(section, 'live')

    return {
      enabled: Boolean(section.enabled),
      activeEnvironment,
      test,
      live,
    }
  } catch {
    return { enabled: false, activeEnvironment: 'test', test: null, live: null }
  }
}

/**
 * Reads Express connection settings for a provider from `payment-settings`
 * using `overrideAccess: true` so server-only `expressGatewaySecret` is available
 * internally without ever exposing it to REST or browser responses.
 *
 * For `'stripe'`, returns the active environment slot (or `targetEnvironment` if
 * explicitly requested), with transparent fallback to legacy flat fields.
 */
export async function readExpressConnection(
  payload: Payload,
  provider: ExpressPaymentProvider,
  targetEnvironment?: ExpressStripeEnvironment,
): Promise<ExpressConnectionRecord | null> {
  try {
    const raw: any = await payload.findGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      depth: 0,
      overrideAccess: true,
    })

    const section = raw?.[provider]
    if (!section) return null

    if (provider === 'stripe') {
      const env = targetEnvironment ?? resolveActiveStripeExpressEnvironment(section)
      const slot = resolveStripeExpressSlot(section, env)
      if (slot) return slot
      return {
        provider: 'stripe',
        enabled: Boolean(section.enabled),
        environment: env,
        siteId: '',
        gatewaySecret: '',
        accountId: '',
        accountName: null,
        accountEmail: null,
        publishableKey: null,
        chargesEnabled: false,
        payoutsEnabled: false,
        paymentsEnabled: false,
        status: 'unconnected',
      }
    }

    return {
      provider,
      enabled: Boolean(section.enabled),
      siteId: String(section.expressSiteId || ''),
      gatewaySecret: String(section.expressGatewaySecret || ''),
      accountId: String(section.expressAccountId || ''),
      accountName: section.expressAccountName ? String(section.expressAccountName) : null,
      accountEmail: section.expressAccountEmail ? String(section.expressAccountEmail) : null,
      publishableKey: section.expressPublishableKey ? String(section.expressPublishableKey) : null,
      chargesEnabled: Boolean(section.expressChargesEnabled),
      payoutsEnabled: Boolean(section.expressPayoutsEnabled),
      paymentsEnabled: Boolean(section.expressPaymentsEnabled),
      status: (section.expressStatus || 'unconnected') as ExpressConnectionRecord['status'],
    }
  } catch {
    return null
  }
}

export function isExpressConnectionActive(record: ExpressConnectionRecord | null): boolean {
  if (!record || !record.enabled) return false
  if (!record.siteId || !record.gatewaySecret || !record.accountId) return false
  return record.status === 'connected' || record.status === 'restricted'
}

export interface ExpressPanelConnectionProps {
  connected: boolean
  status: 'unconnected' | 'connected' | 'restricted' | 'disconnected'
  environment?: ExpressStripeEnvironment
  accountId: string | null
  accountName: string | null
  accountEmail: string | null
  chargesEnabled: boolean
  payoutsEnabled: boolean
  paymentsEnabled: boolean
}

export interface ExpressConnectPanelProps {
  provider: ExpressPaymentProvider
  mode: PaymentGatewayOperatingMode
  connection: ExpressPanelConnectionProps | null
  directConfigStatus: {
    hasPublishableKey?: boolean
    hasWebhookSecret: boolean
  }
  brokerUrl: string
  geoStatus?: StripeGeoStatus | null
  /** Stripe Express dual-mode state (`'test'` | `'live'`). */
  activeEnvironment?: ExpressStripeEnvironment
  /** Whether Stripe is enabled in `payment-settings`. */
  stripeEnabled?: boolean
  /** True on deployed non-localhost domains (triggers Test Mode production warnings). */
  isProduction?: boolean
  /** True on localhost / 127.0.0.1 (locks Stripe Express to Test Mode). */
  isLocalhost?: boolean
  /** Both Stripe Express slots so admins can toggle Test <-> Live seamlessly. */
  environments?: {
    test: ExpressPanelConnectionProps | null
    live: ExpressPanelConnectionProps | null
  }
}

function toPanelConnectionProps(
  record: ExpressConnectionRecord | null,
): ExpressPanelConnectionProps | null {
  if (!record) return null
  return {
    connected: record.status === 'connected',
    status: record.status,
    ...(record.environment ? { environment: record.environment } : {}),
    accountId: record.accountId || null,
    accountName: record.accountName,
    accountEmail: record.accountEmail,
    chargesEnabled: record.chargesEnabled,
    payoutsEnabled: record.payoutsEnabled,
    paymentsEnabled: record.paymentsEnabled,
  }
}

/**
 * Resolves safe, secret-free props for Admin Panel Connect Server Components
 * (`StripeConnectFieldServer` and `MollieConnectFieldServer`).
 */
export async function buildAdminConnectFieldProps(
  payload: Payload,
  provider: ExpressPaymentProvider,
  reqHeaders?: Headers | Record<string, string | string[] | undefined> | null,
): Promise<ExpressConnectPanelProps> {
  const mode =
    provider === 'stripe' ? resolveStripeOperatingMode() : resolveMollieOperatingMode()

  const directConfigStatus =
    provider === 'stripe'
      ? {
          hasPublishableKey: Boolean(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim()),
          hasWebhookSecret: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
        }
      : {
          hasWebhookSecret: Boolean(process.env.MOLLIE_WEBHOOK_SECRET?.trim()),
        }

  const isLocalhost = isLocalhostEnvironment(reqHeaders)
  const isProduction = isProductionRuntime(reqHeaders)

  let connection: ExpressPanelConnectionProps | null = null
  let activeEnvironment: ExpressStripeEnvironment | undefined
  let stripeEnabled: boolean | undefined
  let environments: ExpressConnectPanelProps['environments']

  if (mode === 'express') {
    if (provider === 'stripe') {
      const dual = await readStripeExpressConnections(payload)
      activeEnvironment = dual.activeEnvironment
      stripeEnabled = dual.enabled
      const testPanel = toPanelConnectionProps(dual.test)
      const livePanel = toPanelConnectionProps(dual.live)
      environments = { test: testPanel, live: livePanel }
      connection = activeEnvironment === 'live' ? livePanel : testPanel
    } else {
      const record = await readExpressConnection(payload, provider)
      connection = toPanelConnectionProps(record)
    }
  }

  const geoStatus =
    provider === 'stripe' ? await resolveStripeGeoCompliance(reqHeaders) : null

  return {
    provider,
    mode,
    connection,
    directConfigStatus,
    brokerUrl: getExpressBrokerBaseUrl(),
    ...(geoStatus ? { geoStatus } : {}),
    ...(provider === 'stripe'
      ? {
          activeEnvironment: activeEnvironment ?? 'test',
          stripeEnabled: stripeEnabled ?? false,
          isProduction,
          isLocalhost,
          ...(environments ? { environments } : {}),
        }
      : {}),
  }
}

export interface ExpressBrokerCallResult<T = any> {
  ok: boolean
  status: number
  data?: T
  error?: string
}

/**
 * Sends a signed server-to-server request to the Bunyaan Payment Broker.
 * Authoritative amounts/prices remain verified locally on the store before calling this.
 */
export async function callExpressBroker<T = any>(args: {
  provider: ExpressPaymentProvider
  action: string
  body: Record<string, unknown>
  connection: ExpressConnectionRecord
  timeoutMs?: number
}): Promise<ExpressBrokerCallResult<T>> {
  const { provider, action, body, connection, timeoutMs = 15000 } = args

  if (!connection.siteId || !connection.gatewaySecret) {
    return {
      ok: false,
      status: 401,
      error: `${provider} Express is not connected. Connect your account in Admin → Payment Settings.`,
    }
  }

  const brokerBase = getExpressBrokerBaseUrl()
  const cleanAction = action.replace(/^\/+/, '')
  const url = `${brokerBase}/api/v1/express/${provider}/${cleanAction}`
  const bodyStr = JSON.stringify({
    siteId: connection.siteId,
    accountId: connection.accountId,
    ...(connection.environment ? { mode: connection.environment } : {}),
    ...body,
  })
  const signed = signExpressBrokerRequest(bodyStr, connection.gatewaySecret)

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Bunyaan-Site-ID': connection.siteId,
        'X-Bunyaan-Signature': signed.signature,
        'X-Bunyaan-Timestamp': signed.timestamp,
        ...(connection.environment ? { 'X-Bunyaan-Environment': connection.environment } : {}),
      },
      body: bodyStr,
      signal: AbortSignal.timeout(timeoutMs),
    })

    const json = (await res.json().catch(() => ({}))) as any
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.error || json?.message || `Bunyaan Express broker HTTP ${res.status}`,
      }
    }

    return {
      ok: true,
      status: res.status,
      data: (json?.data ?? json) as T,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to reach Bunyaan Express broker'
    return {
      ok: false,
      status: 503,
      error: msg,
    }
  }
}
