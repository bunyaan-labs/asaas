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

export const DEFAULT_BUNYAAN_CONNECT_BROKER_URL = 'https://billing.bunyaan.io'
export const DEFAULT_BUNYAAN_CONNECT_PAGE_URL = `${DEFAULT_BUNYAAN_CONNECT_BROKER_URL}/connect`
export const EXPRESS_REQUEST_MAX_SKEW_SECONDS = 300

export interface ExpressConnectionRecord {
  provider: ExpressPaymentProvider
  enabled: boolean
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

/**
 * Reads Express connection settings for a provider from `payment-settings`
 * using `overrideAccess: true` so server-only `expressGatewaySecret` is available
 * internally without ever exposing it to REST or browser responses.
 */
export async function readExpressConnection(
  payload: Payload,
  provider: ExpressPaymentProvider,
): Promise<ExpressConnectionRecord | null> {
  try {
    const raw: any = await payload.findGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      depth: 0,
      overrideAccess: true,
    })

    const section = raw?.[provider]
    if (!section) return null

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

  let connection: ExpressPanelConnectionProps | null = null
  if (mode === 'express') {
    const record = await readExpressConnection(payload, provider)
    if (record) {
      connection = {
        connected: record.status === 'connected',
        status: record.status,
        accountId: record.accountId || null,
        accountName: record.accountName,
        accountEmail: record.accountEmail,
        chargesEnabled: record.chargesEnabled,
        payoutsEnabled: record.payoutsEnabled,
        paymentsEnabled: record.paymentsEnabled,
      }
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
