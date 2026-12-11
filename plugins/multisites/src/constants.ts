const DEFAULT_BUNYAAN_CLOUD_HUB_URL = 'https://hub.bunyaan.io'

function resolveBunyaanCloudHubUrl(): string {
  const fromEnv =
    typeof process !== 'undefined'
      ? process.env?.NEXT_PUBLIC_BUNYAAN_CLOUD_HUB_URL || process.env?.BUNYAAN_CLOUD_HUB_URL
      : undefined
  const trimmed = (fromEnv || DEFAULT_BUNYAAN_CLOUD_HUB_URL).trim().replace(/\/+$/, '')
  return trimmed || DEFAULT_BUNYAAN_CLOUD_HUB_URL
}

/**
 * Canonical origin URL for Bunyaan Managed Cloud Hub (`https://hub.bunyaan.io`).
 * Spokes connecting to this managed Hub get Bunyaan Realtime Cloud notifications
 * included automatically as part of the subscription.
 */
export const BUNYAAN_CLOUD_HUB_URL = resolveBunyaanCloudHubUrl()

/**
 * Guided onboarding / Quick Pair endpoint on Bunyaan Managed Cloud Hub.
 */
export const BUNYAAN_CLOUD_HUB_CONNECT_URL = `${BUNYAAN_CLOUD_HUB_URL}/connect`

/**
 * Returns true if the supplied Hub URL points to Bunyaan Managed Cloud Hub
 * (`https://hub.bunyaan.io`, `https://*.bunyaan.io`, or any configured override origin).
 */
export function isBunyaanCloudHubUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false
  const trimmed = url.trim()
  if (!trimmed) return false

  try {
    const parsed = new URL(trimmed)
    try {
      const configured = new URL(BUNYAAN_CLOUD_HUB_URL)
      if (parsed.origin === configured.origin) return true
    } catch {
      // ignore invalid env override
    }

    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    return host === 'hub.bunyaan.io' || host.endsWith('.bunyaan.io')
  } catch {
    return false
  }
}

/**
 * Builds the guided Bunyaan Managed Cloud Hub connect URL with optional `siteUrl`
 * and `returnUrl` query parameters so spokes can jump straight into pairing.
 */
export function buildBunyaanCloudConnectUrl(opts?: {
  siteUrl?: string
  returnUrl?: string
}): string {
  try {
    const target = new URL(BUNYAAN_CLOUD_HUB_CONNECT_URL)
    if (opts?.siteUrl && opts.siteUrl.trim()) {
      target.searchParams.set('siteUrl', opts.siteUrl.trim().replace(/\/+$/, ''))
    }
    if (opts?.returnUrl && opts.returnUrl.trim()) {
      target.searchParams.set('returnUrl', opts.returnUrl.trim())
    }
    return target.toString()
  } catch {
    return BUNYAAN_CLOUD_HUB_CONNECT_URL
  }
}
