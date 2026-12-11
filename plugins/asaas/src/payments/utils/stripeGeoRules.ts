import { getCountryByCode } from '../../core/static/Countries'

/**
 * ISO 3166-1 alpha-2 country codes under comprehensive Stripe/OFAC/international
 * sanctions or prohibited from Stripe transactions and Connect onboarding.
 */
export const STRIPE_SANCTIONED_COUNTRIES: ReadonlySet<string> = new Set([
  'CU', // Cuba
  'IR', // Iran
  'KP', // North Korea
  'SY', // Syria
  'RU', // Russia
  'BY', // Belarus
])

/**
 * ISO 3166-2 subdivision codes for occupied Ukrainian regions where Stripe
 * prohibits transactions and Connect onboarding (other Ukrainian regions remain allowed).
 */
export const STRIPE_SANCTIONED_UA_REGION_CODES: ReadonlySet<string> = new Set([
  '43',
  'UA-43',
  'UA43',
  '40',
  'UA-40',
  'UA40',
  '14',
  'UA-14',
  'UA14',
  '09',
  'UA-09',
  'UA09',
])

const STRIPE_SANCTIONED_UA_REGION_TERMS: readonly string[] = [
  'crimea',
  'sevastopol',
  'donetsk',
  'luhansk',
  'lugansk',
  'krym',
  'крым',
  'севастополь',
  'донецк',
  'луганск',
]

export type StripeGeoBlockReason = 'sanctioned_country' | 'sanctioned_region'

export interface StripeGeoStatus {
  allowed: boolean
  blocked: boolean
  countryCode: string | null
  region: string | null
  reason: StripeGeoBlockReason | null
}

/**
 * Normalizes a raw country identifier (ISO-2 code, country slug, or English name)
 * into an uppercase ISO 3166-1 alpha-2 code, or `null` when unknown.
 */
export function normalizeStripeGeoCountry(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null

  const upper = trimmed.toUpperCase()
  if (upper === 'ZZ' || upper === 'XX' || upper === 'UNKNOWN') return null

  if (/^[A-Z]{2}$/.test(upper)) {
    return upper
  }

  const matched = getCountryByCode(trimmed)
  if (matched?.flagCode && /^[a-z]{2}$/i.test(matched.flagCode)) {
    return matched.flagCode.toUpperCase()
  }

  return null
}

function isSanctionedUkrainianRegion(rawRegion?: string | null): boolean {
  if (!rawRegion || typeof rawRegion !== 'string') return false
  const trimmed = rawRegion.trim()
  if (!trimmed) return false

  const upperCode = trimmed.toUpperCase()
  if (STRIPE_SANCTIONED_UA_REGION_CODES.has(upperCode)) {
    return true
  }

  const lower = trimmed.toLowerCase()
  return STRIPE_SANCTIONED_UA_REGION_TERMS.some((term) => lower.includes(term))
}

/**
 * Evaluates whether a country (and optional subdivision/region) is prohibited
 * from Stripe onboarding and payment processing.
 */
export function isStripeLocationSanctioned(
  country?: string | null,
  region?: string | null,
): StripeGeoStatus {
  const countryCode = normalizeStripeGeoCountry(country)
  const cleanRegion = region?.trim() || null

  if (countryCode && STRIPE_SANCTIONED_COUNTRIES.has(countryCode)) {
    return {
      allowed: false,
      blocked: true,
      countryCode,
      region: cleanRegion,
      reason: 'sanctioned_country',
    }
  }

  if (countryCode === 'UA' && isSanctionedUkrainianRegion(cleanRegion)) {
    return {
      allowed: false,
      blocked: true,
      countryCode,
      region: cleanRegion,
      reason: 'sanctioned_region',
    }
  }

  return {
    allowed: true,
    blocked: false,
    countryCode,
    region: cleanRegion,
    reason: null,
  }
}

/**
 * Checks multiple candidate location pairs (e.g. billing country + shipping country)
 * and returns the first blocked status if any location is sanctioned.
 */
export function findSanctionedStripeLocation(
  locations: Array<{ country?: string | null; region?: string | null }>,
): StripeGeoStatus {
  for (const loc of locations) {
    const status = isStripeLocationSanctioned(loc.country, loc.region)
    if (!status.allowed) {
      return status
    }
  }

  return {
    allowed: true,
    blocked: false,
    countryCode: null,
    region: null,
    reason: null,
  }
}
