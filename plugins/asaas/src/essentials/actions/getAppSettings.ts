'use server'

import { cache } from 'react'
import { getPayload } from 'payload'
import type { Page, Setting } from '../../payload-types'
import type { RoundingMode } from '../../core/utils/currency'
import { resolveActiveCurrency } from '../../core/utils/getActiveCurrency'
import { sanitizeAppSettings } from '../globals/settings/sanitizeAppSettings'
import { withPublishedWhereIfDrafts } from '../../content/utils/drafts'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

/**
 * Client-safe shape of the `settings` global.
 *
 * Fields deliberately omitted:
 *   - `fxApiConfig.apiKey`            — server-side FX provider secret key
 *   - `fxApiConfig.customEndpoint`    — server-side upstream FX endpoint URL
 *   - `fxApiConfig.lastSyncError`     — internal FX sync error diagnostic
 *   - `fxApiConfig.cachedRates`       — internal persisted FX table (consume via `getActiveRates`)
 *   - `recaptcha.apiKey`              — server-side reCAPTCHA Enterprise API key
 *   - `cloudflareTurnstile.secretKey` — server-side Cloudflare Turnstile secret key
 */
export interface PublicAppSettings {
  // ── Identity ──────────────────────────────────────────────────────────────
  logo?: Setting['logo']
  siteName?: string | null
  faviconUpdatedAt?: number | null

  // ── Open Graph (used server-side for metadata, harmless to expose) ────────
  ogImage?: Setting['ogImage']
  ogTitle?: string | null
  ogDescription?: string | null

  // ── Site Status ───────────────────────────────────────────────────────────
  maintenanceMode?: boolean | null
  announcementInterval?: Setting['announcementInterval']
  maintenancePage?: Page['slug'] | null
  enableAnalyticsDashboard?: boolean | null
  enableLiveVisitors?: boolean | null
  enableGamification?: boolean | null
  enableBookings?: boolean | null
  enableEcommerce?: boolean | null

  // ── Locales & Currencies ──────────────────────────────────────────────────
  languages?: string[] | null
  /** Store default country code/value (e.g. `'united_kingdom'`). */
  defaultCountry?: string | null
  /** Website timezone (e.g. `'Europe/London'`). */
  timezone?: string | null
  /** Canonical store base currency (uppercase ISO 4217, e.g. `'USD'`, `'GBP'`, `'SAR'`). */
  defaultCurrency?: string | null
  /** Canonical customer-facing supported currencies (uppercase ISO 4217). */
  supportedCurrencies?: string[] | null
  /** Legacy lowercase currency codes mirror — kept synchronized with `supportedCurrencies`. */
  currencies?: string[] | null
  /** Active multi-currency pricing resolution mode. */
  currencyConversionMode?: 'manual' | 'static_rates' | 'live_api' | null
  /** Active psychological/precision rounding mode for FX-converted prices. */
  roundingMode?: RoundingMode | null
  /** Pre-configured static rates table from settings */
  staticRates?: Array<{ currency: string; rate: number; id?: string | null }> | null
  /** Combined exchange rates map where rates[CUR] = units of CUR per 1 unit of defaultCurrency */
  rates?: Record<string, number> | null
  /** Public-safe FX metadata (`apiKey` and internal fields intentionally omitted). */
  fxApiConfig?: {
    provider?: 'frankfurter' | 'open_exchange_rates' | 'exchange_rate_api' | 'custom' | null
    fxSpreadPercent?: number | null
    cacheTtlHours?: number | null
    lastFetchedAt?: string | null
    rateCount?: number | null
  }

  // ── Contact Info (intentionally public) ───────────────────────────────────
  phone?: Setting['phone']
  email?: string | null
  whatsapp?: Setting['whatsapp']
  address?: string | null

  // ── Social Media ──────────────────────────────────────────────────────────
  socialLinks?: Setting['socialLinks']

  // ── Google Services ───────────────────────────────────────────────────────
  googleAnalyticsId?: string | null
  googleTagManagerId?: string | null
  /** Public AdSense publisher ID — intentionally exposed (appears in browser HTML) */
  adsenseId?: string | null
  recaptcha?: {
    /** Whether Google reCAPTCHA is enabled by the admin */
    enabled?: boolean | null
    /** Public site key — goes into the browser script URL */
    siteKey?: string | null
    /** GCP project ID — required by the Enterprise JS API in the browser */
    projectId?: string | null
    // apiKey is intentionally excluded — it is a server-side secret
  }

  // ── Cloudflare Turnstile ──────────────────────────────────────────────────
  cloudflareTurnstile?: {
    /** Whether Cloudflare Turnstile is enabled by the admin */
    enabled?: boolean | null
    /** Public site key — rendered in the Turnstile widget */
    siteKey?: string | null
    // secretKey is intentionally excluded — it is a server-side secret
  }

  // ── Page Slugs & Auth ─────────────────────────────────────────────────────
  homeSlug?: string | null
  cartSlug?: string | null
  checkoutSlug?: string | null
  loginSlug?: string | null
  registerSlug?: string | null
  accountSlug?: string | null
  profileSlug?: string | null
  ordersSlug?: string | null
  orderDetailSlug?: string | null
  favouritesSlug?: string | null
  bookingSlug?: string | null
  bookingsSlug?: string | null
  bookingDetailSlug?: string | null
  searchSlug?: string | null
  postsSlug?: string | null
  productsSlug?: string | null
  servicesSlug?: string | null
  forgotPasswordSlug?: string | null
  passwordResetSlug?: string | null
  twoFactorSlug?: string | null
  twoFactorSetupSlug?: string | null
  orderConfirmationSlug?: string | null
  contactSlug?: string | null
  faqSlug?: string | null
  termsSlug?: string | null
  privacySlug?: string | null
  submitTestimonialSlug?: string | null
  addressesSlug?: string | null
  notificationsSlug?: string | null
  securitySlug?: string | null
  reviewsSlug?: string | null
  giftCardsSlug?: string | null
  newsletterUnsubscribeSlug?: string | null
  publicProfileSlug?: string | null
  notFoundSlug?: string | null
  offlineSlug?: string | null
  /**
   * Mapping of collectionSlug -> slugField (e.g. { products: 'id', posts: 'slug' }) from default page-templates
   */
  templateSlugFields?: Record<string, string> | null
}

export async function getAppSettings(): Promise<PublicAppSettings | null> {
  const payload = await getResolvedPayload()
  const raw = await payload.findGlobal({ slug: 'settings' })
  if (!raw) return null
  const sanitized = sanitizeAppSettings(raw as Setting) as PublicAppSettings

  try {
    const templatesRes = await payload.find({
      collection: 'page-templates' as any,
      where: withPublishedWhereIfDrafts(
        payload,
        'page-templates',
        {
          isDefault: { equals: true },
        },
        false,
      ),
      limit: 100,
      overrideAccess: true,
    })

    const templateSlugFields: Record<string, string> = {}
    for (const tpl of templatesRes.docs) {
      if (tpl.collectionSlug) {
        const col = String(tpl.collectionSlug).trim().toLowerCase()
        templateSlugFields[col] =
          tpl.onSlug && String(tpl.onSlug).trim() ? String(tpl.onSlug).trim() : 'id'
      }
    }
    sanitized.templateSlugFields = templateSlugFields
  } catch {
    // page-templates collection might not exist yet
  }

  return sanitized
}

/** React-cached — runs once per request */
export const appSettingsCache = cache(getAppSettings)

/**
 * @deprecated Use `appSettingsCache` instead.
 * Kept for backwards-compatibility during migration.
 */
export const settingsCache = appSettingsCache

// ---------------------------------------------------------------------------
// Active Currency — resolves currencies[0] from the settings global
// ---------------------------------------------------------------------------

/**
 * Returns the platform's active default currency code as set by the admin in
 * Website Settings → Languages & Currencies → Active Currencies.
 *
 * The default currency is resolved through the shared precedence chain
 * (`docs/money-contract.md` §8): `settings.defaultCurrency` → `settings.currencies[0]`
 * → `ASAAS_DEFAULT_CURRENCY` → `DEFAULT_CURRENCY` → `'USD'`. All pricing, formatting
 * and payment gateway calls should use this value instead of a hardcoded code.
 *
 * @returns Uppercase ISO 4217 currency code, e.g. `'SAR'` or `'USD'`.
 *
 * @example
 * ```ts
 * // In a Next.js Server Component or Server Action:
 * import { getActiveCurrency } from '@bunyaan/asaas/utils'
 *
 * const currency = await getActiveCurrency()
 * const formatted = formatAmount(amountInCents, currency)
 * ```
 */
export async function getActiveCurrency(): Promise<string> {
  // Single source of truth for the precedence chain (docs/money-contract.md §8):
  // settings.defaultCurrency → settings.currencies[0] → ASAAS_DEFAULT_CURRENCY
  // → DEFAULT_CURRENCY → 'USD'
  return resolveActiveCurrency(await appSettingsCache())
}

/**
 * React-cached variant — runs once per request.
 * Use this in Server Components and layouts for best performance.
 */
export const getActiveCurrencyCache = cache(getActiveCurrency)

/**
 * Convenience alias for `getActiveCurrency`.
 * @alias getActiveCurrency
 */
export const getDefaultCurrency = getActiveCurrencyCache
