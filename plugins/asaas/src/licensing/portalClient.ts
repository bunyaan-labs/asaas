import type { LicenseEntitlement, PortalUsageRecord } from './types'

export interface BillingPortalConfig {
  portalUrl?: string
  apiKey?: string
  timeoutMs?: number
}

const DEFAULT_PORTAL_URL = 'https://billing.bunyaan.com'

/**
 * Resolves the active Bunyaan Billing Portal URL from environment or configuration.
 */
export function getBillingPortalUrl(customUrl?: string): string {
  if (customUrl && customUrl.trim()) return customUrl.trim().replace(/\/$/, '')
  if (process.env.BUNYAAN_BILLING_PORTAL_URL) {
    return process.env.BUNYAAN_BILLING_PORTAL_URL.trim().replace(/\/$/, '')
  }
  return DEFAULT_PORTAL_URL
}

/**
 * Returns a direct URL for website admins to manage their subscriptions in the portal.
 */
export function getBillingPortalDashboardUrl(
  apiKey?: string,
  options: { returnUrl?: string; portalUrl?: string } = {},
): string {
  const base = getBillingPortalUrl(options.portalUrl)
  const params = new URLSearchParams()
  if (apiKey) params.set('key', apiKey)
  if (options.returnUrl) params.set('return_url', options.returnUrl)

  const query = params.toString()
  return query ? `${base}/portal?${query}` : `${base}/portal`
}

/**
 * Connects to the Bunyaan Cloud Billing Portal to synchronize license details and quotas.
 * If offline or unreachable, returns null gracefully so offline checks prevail.
 */
export async function syncLicenseWithPortal(
  apiKey: string,
  config: BillingPortalConfig = {},
): Promise<LicenseEntitlement | null> {
  if (!apiKey) return null

  const portalBase = getBillingPortalUrl(config.portalUrl)
  const url = `${portalBase}/api/v1/licenses/sync`

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), config.timeoutMs || 4000)

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        key: apiKey,
        timestamp: Date.now(),
      }),
      signal: controller.signal,
    })

    clearTimeout(timer)

    if (!res.ok) {
      return null
    }

    const data = await res.json()
    return data?.entitlement || null
  } catch {
    // Network failure or portal down - fall back to offline verification
    return null
  }
}

/**
 * Reports a metric usage event to the billing portal (fire-and-forget).
 */
export async function reportPortalUsage(
  apiKey: string,
  record: PortalUsageRecord,
  config: BillingPortalConfig = {},
): Promise<boolean> {
  if (!apiKey) return false

  const portalBase = getBillingPortalUrl(config.portalUrl)
  const url = `${portalBase}/api/v1/usage/record`

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), config.timeoutMs || 3000)

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        metric: record.metric,
        delta: record.delta,
        timestamp: record.timestamp || Date.now(),
      }),
      signal: controller.signal,
    })

    clearTimeout(timer)
    return res.ok
  } catch {
    return false
  }
}
