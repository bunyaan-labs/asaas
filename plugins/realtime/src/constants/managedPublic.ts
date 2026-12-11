import type { PricingTier } from '../types'

export const MANAGED_BILLING_PORTAL_URL = 'https://bunyaan.io'
export const DEFAULT_SAAS_GATEWAY_URL = 'https://bunyaan.io/api/v1'
export const DEFAULT_SAAS_CONNECT_URL = 'https://bunyaan.io/connect'

/**
 * Landing page URL for Managed Cloud Early Access email waitlist registrations
 * (interest signup only — no payment collection).
 * Override directly here or via `NEXT_PUBLIC_BUNYAAN_EARLY_ACCESS_URL`.
 */
export const MANAGED_EARLY_ACCESS_URL = 'https://bunyaan.io/early-access'

export interface ManagedTierEntitlement {
  id: 'free' | 'starter' | 'growth' | 'pro'
  name: string
  price: string
  recommended?: boolean
  websocketLimit: number
  pushLimit: number
  telegramLimit: number
  whatsappLimit: number
  /** Reserved for Phase 2 managed email reselling (0 at launch; BYO SMTP/Resend unlimited). */
  emailLimit: number
  /** Reserved for Phase 2 managed SMS reselling (0 at launch; BYO Twilio/Telnyx unlimited). */
  smsLimit: number
  rateLimitPerMinute: number
  features: string[]
}

export const MANAGED_TIER_CATALOG: Record<
  'free' | 'starter' | 'growth' | 'pro',
  ManagedTierEntitlement
> = {
  free: {
    id: 'free',
    name: 'Free',
    price: '$0/mo',
    websocketLimit: 100_000,
    pushLimit: 5_000,
    telegramLimit: 500,
    whatsappLimit: 0,
    emailLimit: 0,
    smsLimit: 0,
    rateLimitPerMinute: 60,
    features: [
      '100,000 WebSocket events / mo (Managed Soketi)',
      '5,000 Web Push notifications / mo',
      '500 Telegram notifications / mo (Zero Bot setup)',
      'In-App persistent Alerts & live bell UI',
      'Bring-Your-Own Email (SMTP / Resend) & SMS (Twilio / Telnyx)',
    ],
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    price: '$15/mo',
    recommended: true,
    websocketLimit: 10_000_000,
    pushLimit: 100_000,
    telegramLimit: 25_000,
    whatsappLimit: 1_000,
    emailLimit: 0,
    smsLimit: 0,
    rateLimitPerMinute: 600,
    features: [
      '10,000,000 WebSocket events / mo (600 req/min)',
      '100,000 Web Push notifications / mo',
      '25,000 Telegram + 1,000 WhatsApp messages / mo',
      'Automatic Subscriber Brand Identity (Name, Domain, Logo)',
      'BYO Email & SMS included • Managed Email/SMS Coming Soon',
    ],
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    price: '$49/mo',
    websocketLimit: 50_000_000,
    pushLimit: 1_000_000,
    telegramLimit: 100_000,
    whatsappLimit: 5_000,
    emailLimit: 0,
    smsLimit: 0,
    rateLimitPerMinute: 3_000,
    features: [
      '50,000,000 WebSocket events / mo (3,000 req/min)',
      '1,000,000 Web Push notifications / mo',
      '100,000 Telegram + 5,000 WhatsApp messages / mo',
      'Priority Dokploy cluster routing & usage analytics',
      'BYO Email & SMS included • Managed Email/SMS Coming Soon',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    price: '$129/mo',
    websocketLimit: 250_000_000,
    pushLimit: 5_000_000,
    telegramLimit: 500_000,
    whatsappLimit: 25_000,
    emailLimit: 0,
    smsLimit: 0,
    rateLimitPerMinute: 10_000,
    features: [
      '250,000,000 WebSocket events / mo (10,000 req/min)',
      '5,000,000 Web Push notifications / mo',
      '500,000 Telegram + 25,000 WhatsApp messages / mo',
      'Dedicated SLA, webhook retries & high-throughput quotas',
      'BYO Email & SMS included • Managed Email/SMS Coming Soon',
    ],
  },
}

export const MANAGED_PRICING_TIERS: PricingTier[] = Object.values(MANAGED_TIER_CATALOG).map(
  ({ name, price, features, recommended }) => ({
    name,
    price,
    features,
    recommended,
  }),
)

/**
 * Normalizes any tier name string (e.g. "Starter", "starter Tier") to a catalog entry.
 */
export function resolveManagedTierEntitlement(planName?: string | null): ManagedTierEntitlement {
  const normalized = String(planName || 'free')
    .trim()
    .toLowerCase()
    .replace(/\s*tier$/i, '')

  if (normalized === 'starter') return MANAGED_TIER_CATALOG.starter
  if (normalized === 'growth') return MANAGED_TIER_CATALOG.growth
  if (normalized === 'pro' || normalized === 'enterprise') return MANAGED_TIER_CATALOG.pro
  return MANAGED_TIER_CATALOG.free
}
