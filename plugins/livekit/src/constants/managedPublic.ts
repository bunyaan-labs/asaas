export const LIVEKIT_MANAGED_PORTAL_URL = 'https://bunyaan.io'

/**
 * Landing page URL for Bunyaan Managed LiveKit Early Access waitlist registrations
 * (interest signup only — no payment collection while Coming Soon).
 * Override via `NEXT_PUBLIC_BUNYAAN_LIVEKIT_EARLY_ACCESS_URL` or
 * `NEXT_PUBLIC_BUNYAAN_EARLY_ACCESS_URL`.
 */
export const LIVEKIT_MANAGED_EARLY_ACCESS_URL = 'https://bunyaan.io/early-access'

export interface LiveKitManagedPricingTier {
  id: 'free' | 'starter' | 'growth' | 'pro'
  name: string
  price: string
  recommended?: boolean
  features: string[]
}

export const LIVEKIT_MANAGED_TIERS: LiveKitManagedPricingTier[] = [
  {
    id: 'free',
    name: 'Free',
    price: '$0/mo',
    features: [
      '1,000 participant minutes / mo',
      'Up to 10 concurrent participants per room',
      'Managed global SFU & TURN edge routing',
      '1:1 audio/video calls & conference rooms',
      'Zero LiveKit server setup required',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    price: '$19/mo',
    recommended: true,
    features: [
      '15,000 participant minutes / mo',
      'Up to 50 concurrent participants per room',
      '500 HD cloud recording (egress) minutes / mo',
      'RTMP / WHIP multistreaming (YouTube, Twitch)',
      'Automatic webhooks & encrypted credentials',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    price: '$59/mo',
    features: [
      '75,000 participant minutes / mo',
      'Up to 250 concurrent participants per room',
      '2,500 HD cloud recording (egress) minutes / mo',
      'Priority multi-region SFU & TURN routing',
      'LiveKit Agents & AI transcription ready',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$149/mo',
    features: [
      '250,000 participant minutes / mo',
      'Up to 1,000 concurrent participants per room',
      '10,000 HD cloud recording (egress) minutes / mo',
      'Dedicated SLA, custom egress S3 & analytics',
      'Priority support & high-throughput rooms',
    ],
  },
]
