import { getGeoDetailsFromHeadersAsync } from '../../core/utils/geo'
import { unpackJsonFromStripeMetadata } from '../adapters/stripe/stripeMetadata'
import {
  findSanctionedStripeLocation,
  isStripeLocationSanctioned,
  type StripeGeoStatus,
} from './stripeGeoRules'

export type { StripeGeoBlockReason, StripeGeoStatus } from './stripeGeoRules'
export {
  STRIPE_SANCTIONED_COUNTRIES,
  STRIPE_SANCTIONED_UA_REGION_CODES,
  findSanctionedStripeLocation,
  isStripeLocationSanctioned,
  normalizeStripeGeoCountry,
} from './stripeGeoRules'

export const STRIPE_GEO_BLOCKED_ERROR_CODE = 'STRIPE_UNAVAILABLE_IN_REGION'
export const STRIPE_GEO_BLOCKED_MESSAGE =
  'Stripe payments are not supported in your country or region.'
export const STRIPE_CONNECT_GEO_BLOCKED_MESSAGE =
  'Stripe Connect is not supported in your country or region.'

type HeaderInput = Headers | Record<string, string | string[] | undefined> | null | undefined

/**
 * Resolves Stripe geo-compliance eligibility strictly from the incoming browser
 * request headers (CDN geo headers or Browser IP via `getGeoDetailsFromHeadersAsync`).
 *
 * Designed to fail open when headers are unavailable or resolve to a private/local IP
 * (e.g. local dev or build-time static rendering), while strictly blocking sanctioned
 * countries and occupied Ukrainian regions for public Browser IPs.
 */
export async function resolveStripeGeoCompliance(
  headers?: HeaderInput,
): Promise<StripeGeoStatus> {
  if (!headers) {
    return {
      allowed: true,
      blocked: false,
      countryCode: null,
      region: null,
      reason: null,
    }
  }

  try {
    const details = await getGeoDetailsFromHeadersAsync(headers)
    return isStripeLocationSanctioned(details.countryCode, details.region)
  } catch {
    return {
      allowed: true,
      blocked: false,
      countryCode: null,
      region: null,
      reason: null,
    }
  }
}

/**
 * Evaluates both the request's Browser IP and any billing/shipping country or region
 * carried in payment metadata before allowing a Stripe PaymentIntent or Subscription.
 */
export async function resolveStripePaymentRequestGeo(
  headers?: HeaderInput,
  metadata?: Record<string, unknown> | null,
): Promise<StripeGeoStatus> {
  const ipGeo = await resolveStripeGeoCompliance(headers)
  if (!ipGeo.allowed) {
    return ipGeo
  }

  if (!metadata || typeof metadata !== 'object') {
    return ipGeo
  }

  const billingAddr = unpackJsonFromStripeMetadata<{ country?: string; state?: string }>(
    metadata,
    'billingAddressJson',
  )
  const shippingAddr = unpackJsonFromStripeMetadata<{ country?: string; state?: string }>(
    metadata,
    'shippingAddressJson',
  )

  const addressGeo = findSanctionedStripeLocation([
    {
      country: typeof metadata.country === 'string' ? metadata.country : undefined,
      region: typeof metadata.state === 'string' ? metadata.state : undefined,
    },
    {
      country: typeof metadata.billingCountry === 'string' ? metadata.billingCountry : undefined,
      region: typeof metadata.billingState === 'string' ? metadata.billingState : undefined,
    },
    {
      country: typeof metadata.shippingCountry === 'string' ? metadata.shippingCountry : undefined,
      region: typeof metadata.shippingState === 'string' ? metadata.shippingState : undefined,
    },
    {
      country: billingAddr?.country,
      region: billingAddr?.state,
    },
    {
      country: shippingAddr?.country,
      region: shippingAddr?.state,
    },
  ])

  return addressGeo.allowed ? ipGeo : addressGeo
}
