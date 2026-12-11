import type { ConsentRegion } from '../types'

/** IANA timezone identifiers for Canadian provinces that fall under PIPEDA. */
const CANADIAN_TIMEZONES = new Set([
  'America/Toronto',
  'America/Vancouver',
  'America/Edmonton',
  'America/Winnipeg',
  'America/Halifax',
  'America/St_Johns',
  'America/Regina',
  'America/Whitehorse',
  'America/Yellowknife',
  'America/Dawson_Creek',
  'America/Creston',
  'America/Glace_Bay',
  'America/Moncton',
  'America/Goose_Bay',
  'America/Blanc-Sablon',
  'America/Iqaluit',
  'America/Rankin_Inlet',
  'America/Resolute',
  'America/Cambridge_Bay',
])

export async function detectRegion(): Promise<ConsentRegion> {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

    if (timeZone.startsWith('Europe/')) {
      return 'gdpr'
    }
    if (timeZone === 'America/Sao_Paulo' || timeZone.includes('Brazil')) {
      return 'lgpd'
    }
    // Map all known Canadian IANA timezones plus the deprecated Canada/ prefix to PIPEDA.
    if (CANADIAN_TIMEZONES.has(timeZone) || timeZone.startsWith('Canada/')) {
      return 'pipeda'
    }
    if (timeZone.startsWith('America/')) {
      return 'ccpa'
    }

    return 'other'
  } catch {
    return 'other'
  }
}

/**
 * Returns the consent requirements for a given privacy regulation region.
 *
 * @remarks
 * This is a future-facing API intended for region-aware consent UI rendering.
 * It is not yet wired into the banner/modal components — callers that need
 * region-specific behavior can import this alongside {@link detectRegion} and
 * apply the returned flags themselves.
 */
export function getRegionRequirements(region: ConsentRegion): {
  requireExplicitConsent: boolean
  mustShowRejectAll: boolean
  defaultOptIn: boolean
} {
  switch (region) {
    case 'gdpr':
      return { requireExplicitConsent: true, mustShowRejectAll: true, defaultOptIn: false }
    case 'ccpa':
      return { requireExplicitConsent: false, mustShowRejectAll: true, defaultOptIn: true }
    case 'lgpd':
      return { requireExplicitConsent: true, mustShowRejectAll: true, defaultOptIn: false }
    case 'pipeda':
      // PIPEDA (Canada) requires opt-in consent: visitors must actively agree
      // before non-essential cookies are set.
      return { requireExplicitConsent: true, mustShowRejectAll: true, defaultOptIn: false }
    case 'other':
    default:
      return { requireExplicitConsent: false, mustShowRejectAll: false, defaultOptIn: true }
  }
}
