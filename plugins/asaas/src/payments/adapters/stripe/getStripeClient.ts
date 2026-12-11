/**
 * Unified Stripe context factory — supports two operating modes.
 *
 * ┌─────────────────────────────────────────────────────────────────────────┐
 * │  DIRECT MODE                  │  CONNECT MODE                          │
 * │  ─────────────────────────────│────────────────────────────────────────│
 * │  Use your own Stripe account  │  User connects via Stripe OAuth        │
 * │  Keys come from env vars      │  Platform key in env, account in DB   │
 * │  No platform fee              │  Platform takes application_fee        │
 * │  Simple checkout flow         │  Revenue-share model                   │
 * └─────────────────────────────────────────────────────────────────────────┘
 *
 * Mode is now resolved PER USER via the `stripe-connected-accounts` collection.
 * Each user who connects their Stripe Express account gets their own document.
 *
 * getStripeContext(userId?)
 *   - If userId provided → looks up that user's connected account → Connect mode
 *   - If no userId       → falls back to Direct mode (platform account)
 *
 * Multi-tenant compatibility:
 *   When the Payload multi-tenant plugin is activated:
 *   1. Pass `tenantId` as a second parameter: getStripeContext(userId, tenantId)
 *   2. Add `tenant: { equals: tenantId }` to the findOne query below
 *   3. No other changes needed — the rest of the logic is identical
 */

import Stripe from 'stripe'
import { getPayload } from 'payload'
import { STRIPE_API_VERSION } from './constants'
import { ASAAS_SLUGS } from '../asaas/constants'
import {
  type ExpressConnectionRecord,
  isExpressConnectionActive,
  readExpressConnection,
  resolveStripeOperatingMode,
} from '../../utils/expressGateway'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type StripeMode = 'express' | 'direct' | 'connect'

export interface StripeContext {
  /** Configured Stripe SDK instance using platform secret key (`null` in Express mode) */
  stripe: Stripe | null
  /**
   * Operating mode:
   *   'express' — default zero-env mode; Admin connects Stripe Express via Bunyaan Broker
   *   'direct'  — `.env` STRIPE_SECRET_KEY present without Connect client ID (0% fee)
   *   'connect' — Self-hosted marketplace Connect (`.env` key + client ID)
   */
  mode: StripeMode
  /** Express / Connect account ID (acct_…) */
  connectedAccountId: string | null
  /** The Payload user ID whose connected account is being used (Connect mode only) */
  userId: string | null
  /** Platform fee percentage (0–100). Applied in Connect mode; managed by Broker in Express. */
  platformFeePercent: number
  /** Whether Stripe is enabled in the admin panel (and connected in Express mode) */
  enabled: boolean
  /** Populated when `mode === 'express'` so server callers can invoke Bunyaan Broker */
  expressConnection?: ExpressConnectionRecord | null

  /**
   * Returns Stripe request options scoped to the connected account.
   * Express / Direct mode: undefined
   * Connect mode: { stripeAccount: 'acct_...' }
   */
  stripeAccountOptions(): Stripe.RequestOptions | undefined

  /**
   * Returns application fee params for a payment intent.
   * Express / Direct mode: {} (handled by broker in Express, 0% in Direct)
   * Connect mode: { application_fee_amount: N }
   */
  applicationFeeParams(totalAmountInSmallestUnit: number): Partial<Stripe.PaymentIntentCreateParams>
}

// ---------------------------------------------------------------------------
// Internal DB readers
// ---------------------------------------------------------------------------

interface RawPlatformConfig {
  enabled: boolean
  platformFeePercent: number
}

/**
 * Reads the platform-level Stripe configuration from the DB.
 */
async function readPlatformConfig(): Promise<RawPlatformConfig> {
  try {
    const payload = await getResolvedPayload()
    const settings: any = await payload.findGlobal({ slug: ASAAS_SLUGS.paymentSettings, depth: 0 })
    return {
      enabled: settings?.stripe?.enabled ?? false,
      platformFeePercent: settings?.stripe?.platformFeePercent ?? 0,
    }
  } catch {
    return { enabled: false, platformFeePercent: 0 }
  }
}

interface RawConnectedAccount {
  id: string
  connectedAccountId: string
  connectedAccountStatus: string
  chargesEnabled: boolean
  platformFeeOverride: number | null
}

/**
 * Reads a user's connected account from the `stripe-connected-accounts` collection.
 *
 * Multi-tenant note: add `tenant: { equals: tenantId }` to the `where` clause
 * when the multi-tenant plugin is activated.
 */
async function readUserConnectedAccount(userId: string): Promise<RawConnectedAccount | null> {
  try {
    const payload = await getResolvedPayload()
    const result = await payload.find({
      collection: ASAAS_SLUGS.stripeConnectedAccounts,
      where: {
        user: { equals: userId },
        connectedAccountStatus: { equals: 'connected' },
        chargesEnabled: { equals: true },
      },
      limit: 1,
      depth: 0,
    })
    const doc = result.docs[0] as any
    if (!doc) return null
    return {
      id: doc.id,
      connectedAccountId: doc.connectedAccountId,
      connectedAccountStatus: doc.connectedAccountStatus,
      chargesEnabled: doc.chargesEnabled ?? false,
      platformFeeOverride: doc.platformFeeOverride ?? null,
    }
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Main factory
// ---------------------------------------------------------------------------

/**
 * Returns a Stripe context for a specific user (Connect mode) or the
 * platform account (Direct mode).
 *
 * @param userId   - Payload user ID. If provided, looks up their connected account.
 *                   If omitted, falls back to Direct mode.
 *
 * Returns `null` if:
 *  - Express mode: Stripe Express is not enabled/connected in Admin → Payment Settings
 *  - Direct/Platform mode: Stripe is not enabled in Admin → Payment Settings
 */
export async function getStripeContext(userId?: string | null): Promise<StripeContext | null> {
  const operatingMode = resolveStripeOperatingMode()

  // ── Express mode (default when no STRIPE_SECRET_KEY in .env) ──────────────
  if (operatingMode === 'express') {
    try {
      const payload = await getResolvedPayload()
      const expressConn = await readExpressConnection(payload, 'stripe')
      if (!isExpressConnectionActive(expressConn)) {
        return null
      }

      return {
        stripe: null,
        mode: 'express',
        connectedAccountId: expressConn!.accountId,
        userId: null,
        platformFeePercent: 0,
        enabled: true,
        expressConnection: expressConn,
        stripeAccountOptions: () => undefined,
        applicationFeeParams: () => ({}),
      }
    } catch {
      return null
    }
  }

  const platformSecretKey = process.env.STRIPE_SECRET_KEY
  if (!platformSecretKey) {
    return null
  }

  const platformConfig = await readPlatformConfig()
  if (!platformConfig.enabled) return null

  const stripe = new Stripe(platformSecretKey, { apiVersion: STRIPE_API_VERSION })

  // ── Self-hosted marketplace Connect mode (STRIPE_SECRET_KEY + STRIPE_CONNECT_CLIENT_ID) ──
  if (operatingMode === 'platform' && userId) {
    const account = await readUserConnectedAccount(userId)
    if (account) {
      const { connectedAccountId } = account
      // Per-account fee override wins; falls back to platform-level fee
      const platformFeePercent =
        account.platformFeeOverride !== null
          ? account.platformFeeOverride
          : platformConfig.platformFeePercent

      return {
        stripe,
        mode: 'connect',
        connectedAccountId,
        userId,
        platformFeePercent,
        enabled: true,
        expressConnection: null,
        stripeAccountOptions: () =>
          connectedAccountId ? { stripeAccount: connectedAccountId } : undefined,
        applicationFeeParams: (total) => ({
          application_fee_amount: calculateApplicationFee(total, platformFeePercent),
        }),
      }
    }
  }

  // ── Direct mode (.env STRIPE_SECRET_KEY only, or platform fallback without seller) ──
  return {
    stripe,
    mode: 'direct',
    connectedAccountId: null,
    userId: null,
    platformFeePercent: 0,
    enabled: true,
    expressConnection: null,
    stripeAccountOptions: () => undefined,
    applicationFeeParams: () => ({}),
  }
}

/**
 * Throws if Stripe is not configured.
 * Use in server actions / API routes where Stripe is mandatory.
 */
export async function requireStripeContext(userId?: string | null): Promise<StripeContext> {
  const ctx = await getStripeContext(userId)
  if (!ctx) {
    throw new Error(
      'Stripe is not configured. Connect Stripe Express in Admin → Payment Settings or set STRIPE_SECRET_KEY in your environment.',
    )
  }
  return ctx
}

/**
 * Resolves the Stripe context for STORE CHECKOUT.
 *
 * ── Security contract ────────────────────────────────────────────────────────
 *
 * ALL inputs to this function MUST come from trusted server-side sources.
 * NEVER pass values that originate from client input (URL params, request body,
 * form data, or any argument passed through a server action from the client).
 *
 * A buyer who can influence which seller ID is used could redirect their own
 * payment to themselves or any other user — bypassing the seller entirely.
 *
 * ── Trusted sources for the seller ID ────────────────────────────────────────
 *
 *  ✅ payment-settings.stripe.merchantUserId (DB — admin-controlled)
 *  ✅ cart.items[0].product.seller.id (DB — resolved from authenticated session)
 *  ✅ tenant.admin.id (from middleware tenant context — not user input)
 *
 *  ❌ req.query.sellerId / searchParams.sellerId  — user-controlled URL param
 *  ❌ any value passed from a client component / server action argument
 *
 * ── How checkout context is determined ──────────────────────────────────────
 *
 * 1. EXPRESS MODE (Default when no `.env` Stripe keys are configured):
 *    Works identically whether Multi-Tenant plugin is active or not.
 *    Uses the Admin's connected Stripe Express account in Payment Settings.
 *
 * 2. DIRECT MODE (`.env` `STRIPE_SECRET_KEY` without `STRIPE_CONNECT_CLIENT_ID`):
 *    Uses `.env` secret key directly with 0% platform fee.
 *
 * 3. SELF-HOSTED PLATFORM CONNECT (`.env` `STRIPE_SECRET_KEY` + `STRIPE_CONNECT_CLIENT_ID`):
 *    Resolves `tenantAdminUserId` / `sellerUserId` / `payment-settings.stripe.merchantUserId`.
 */
export async function getMerchantStripeContext(options?: {
  /** Resolved from trusted server/tenant context (Platform Connect mode only). */
  tenantAdminUserId?: string | null
  /** Resolved from cart/product DB record (Platform Connect mode only). */
  sellerUserId?: string | null
}): Promise<StripeContext | null> {
  const operatingMode = resolveStripeOperatingMode()
  if (operatingMode === 'express') {
    return getStripeContext(null)
  }
  if (operatingMode === 'direct') {
    return getStripeContext(null)
  }

  try {
    const { tenantAdminUserId, sellerUserId } = options ?? {}

    if (tenantAdminUserId) {
      return getStripeContext(tenantAdminUserId)
    }

    if (sellerUserId) {
      return getStripeContext(sellerUserId)
    }

    const payload = await getResolvedPayload()
    const settings: any = await payload.findGlobal({ slug: ASAAS_SLUGS.paymentSettings, depth: 1 })
    const merchantUser = settings?.stripe?.merchantUserId
    const fallbackUserId =
      merchantUser && typeof merchantUser === 'object' ? merchantUser.id : (merchantUser ?? null)

    return getStripeContext(fallbackUserId)
  } catch {
    return getStripeContext(null)
  }
}

/**
 * Throws if the Stripe context is not available.
 * Use in checkout-critical paths where Stripe failure should abort the request.
 *
 * Inherits the same security contract as getMerchantStripeContext() —
 * options inputs must come from trusted server-side sources only.
 */
export async function requireMerchantStripeContext(
  options?: Parameters<typeof getMerchantStripeContext>[0],
): Promise<StripeContext> {
  const ctx = await getMerchantStripeContext(options)
  if (!ctx) {
    throw new Error(
      'Stripe is not configured. Connect Stripe Express in Admin → Payment Settings or set STRIPE_SECRET_KEY in .env.',
    )
  }
  return ctx
}

/**
 * Looks up which user (and optionally tenant) owns a given connected account ID.
 * Used by the webhook route to resolve `event.account → userId`.
 *
 * Multi-tenant note: add `tenant` to the returned object and filter by it
 * in your webhook handler when the multi-tenant plugin is activated.
 */
export async function resolveConnectedAccount(
  connectedAccountId: string,
): Promise<{ userId: string; docId: string } | null> {
  try {
    const payload = await getResolvedPayload()
    const result = await payload.find({
      collection: ASAAS_SLUGS.stripeConnectedAccounts,
      where: { connectedAccountId: { equals: connectedAccountId } },
      limit: 1,
      depth: 0,
    })
    const doc = result.docs[0] as any
    if (!doc) return null
    return {
      userId: typeof doc.user === 'object' ? doc.user.id : doc.user,
      docId: doc.id,
    }
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Computes the platform application fee in the smallest currency unit.
 * Returns 0 if feePercent is 0 or not set.
 */
export function calculateApplicationFee(totalAmount: number, feePercent: number): number {
  if (!feePercent || feePercent <= 0) return 0
  return Math.round(totalAmount * (feePercent / 100))
}

// ---------------------------------------------------------------------------
// Backwards-compatible aliases
// ---------------------------------------------------------------------------

/** @deprecated Use getStripeContext() */
export const getStripeConnectContext = getStripeContext

/** @deprecated Use requireStripeContext() */
export const requireStripeConnect = requireStripeContext

/** @deprecated Use requireStripeContext() and access .stripe */
export async function requireStripeClient(userId?: string | null) {
  const ctx = await requireStripeContext(userId)
  return ctx.stripe
}

/** @deprecated Use getStripeContext() and access .stripe */
export async function getStripeClient(userId?: string | null) {
  const ctx = await getStripeContext(userId)
  return ctx?.stripe ?? null
}

/** @deprecated Use getStripeContext() */
export const getStripeRuntimeKeys = getStripeContext
