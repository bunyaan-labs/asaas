import type { Page, Setting } from '../../../payload-types'
import { resolveStoreEnabledCurrencies } from '../../../core/static/currencies'
import type { RoundingMode } from '../../../core/utils/currency'
import { resolveActiveCurrency } from '../../../core/utils/getActiveCurrency'
import type { PublicAppSettings } from '../../actions/getAppSettings'
import { normalizeSocialLinks } from './normalizeSocialLinks'

/**
 * Produces the client-safe `PublicAppSettings` projection from a raw `Setting` global document.
 *
 * Security invariants (`docs/currency-payable-item-implementation-plan.md` §13.6):
 * - Strips `fxApiConfig.apiKey`, `fxApiConfig.customEndpoint`, `fxApiConfig.lastSyncError`,
 *   and `fxApiConfig.cachedRates`.
 * - Strips `recaptcha.apiKey` and `cloudflareTurnstile.secretKey`.
 */
export function sanitizeAppSettings(raw: Setting): PublicAppSettings {
  const activeDefaultCurrency = resolveActiveCurrency(raw)
  const enabledUpper = resolveStoreEnabledCurrencies(raw, activeDefaultCurrency)
  const rawRecord = raw as Record<string, any>
  const rawFx = rawRecord.fxApiConfig as Record<string, any> | null | undefined

  return {
    // Identity
    logo: raw.logo,
    siteName: raw.siteName,
    faviconUpdatedAt: rawRecord.faviconUpdatedAt ?? null,

    // Open Graph
    ogImage: raw.ogImage,
    ogTitle: raw.ogTitle,
    ogDescription: raw.ogDescription,

    // Site Status
    maintenanceMode: raw.maintenanceMode,
    announcementInterval: raw.announcementInterval,
    maintenancePage: (raw.maintenancePage as Page)?.slug,
    enableAnalyticsDashboard: raw.enableAnalyticsDashboard,
    enableLiveVisitors: rawRecord.enableLiveVisitors,
    enableGamification: rawRecord.enableGamification,
    enableEcommerce: rawRecord.enableEcommerce !== false,
    enableBookings:
      rawRecord.enableEcommerce !== false ? rawRecord.enableBookings !== false : false,

    // Locales & Currencies
    languages: raw.languages as string[] | null,
    defaultCountry: rawRecord.defaultCountry ?? 'united_kingdom',
    timezone: rawRecord.timezone ?? 'Europe/London',
    defaultCurrency: activeDefaultCurrency,
    supportedCurrencies: enabledUpper,
    currencies: enabledUpper.map((c) => c.toLowerCase()),
    currencyConversionMode:
      (rawRecord.currencyConversionMode as PublicAppSettings['currencyConversionMode']) ?? 'manual',
    roundingMode: (rawRecord.roundingMode as RoundingMode | null | undefined) ?? 'roundTo99',
    staticRates: Array.isArray(rawRecord.staticRates) ? rawRecord.staticRates : [],
    rates: (() => {
      const mode = rawRecord.currencyConversionMode
      if (mode !== 'static_rates' && mode !== 'live_api') {
        return {}
      }
      const ratesMap: Record<string, number> = {
        [activeDefaultCurrency]: 1.0,
      }
      if (mode === 'static_rates' && Array.isArray(rawRecord.staticRates)) {
        for (const row of rawRecord.staticRates) {
          if (
            typeof row?.currency === 'string' &&
            typeof row?.rate === 'number' &&
            Number.isFinite(row.rate) &&
            row.rate > 0
          ) {
            ratesMap[row.currency.trim().toUpperCase()] = row.rate
          }
        }
      }
      if (mode === 'live_api' && rawFx?.cachedRates && typeof rawFx.cachedRates === 'object') {
        for (const [k, v] of Object.entries(rawFx.cachedRates)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            ratesMap[k.trim().toUpperCase()] = v
          }
        }
      }
      return ratesMap
    })(),
    fxApiConfig: rawFx
      ? {
          provider: rawFx.provider ?? 'frankfurter',
          fxSpreadPercent: typeof rawFx.fxSpreadPercent === 'number' ? rawFx.fxSpreadPercent : 2.0,
          cacheTtlHours: typeof rawFx.cacheTtlHours === 'number' ? rawFx.cacheTtlHours : 6,
          lastFetchedAt: rawFx.lastFetchedAt ?? null,
          rateCount: typeof rawFx.rateCount === 'number' ? rawFx.rateCount : null,
          // apiKey, customEndpoint, lastSyncError, and cachedRates are intentionally omitted
        }
      : undefined,

    // Contact Info
    phone: raw.phone,
    email: raw.email,
    whatsapp: raw.whatsapp,
    address: raw.address,

    // Social Media
    socialLinks: normalizeSocialLinks(raw.socialLinks) as Setting['socialLinks'],

    // Google Services — public IDs only, no API keys
    googleAnalyticsId: raw.googleAnalyticsId,
    googleTagManagerId: raw.googleTagManagerId,
    adsenseId: raw.adsenseId,
    recaptcha: raw.recaptcha
      ? {
          enabled: (raw.recaptcha as any).enabled,
          siteKey: raw.recaptcha.siteKey,
          projectId: raw.recaptcha.projectId,
          // apiKey intentionally omitted
        }
      : undefined,
    cloudflareTurnstile: rawRecord.cloudflareTurnstile
      ? {
          enabled: rawRecord.cloudflareTurnstile.enabled,
          siteKey: rawRecord.cloudflareTurnstile.siteKey,
          // secretKey intentionally omitted
        }
      : undefined,

    // Page Slugs & Auth
    homeSlug: rawRecord.homeSlug ?? 'home',
    cartSlug: rawRecord.cartSlug ?? 'cart',
    checkoutSlug: rawRecord.checkoutSlug ?? 'checkout',
    loginSlug: rawRecord.loginSlug ?? 'login',
    registerSlug: rawRecord.registerSlug ?? 'register',
    accountSlug: rawRecord.accountSlug ?? 'my-account',
    profileSlug: rawRecord.profileSlug ?? 'my-profile',
    ordersSlug: rawRecord.ordersSlug ?? 'orders',
    orderDetailSlug: rawRecord.orderDetailSlug ?? 'my-order-detail',
    favouritesSlug: rawRecord.favouritesSlug ?? 'favourites',
    bookingSlug: rawRecord.bookingSlug ?? 'booking',
    bookingsSlug: rawRecord.bookingsSlug ?? 'bookings',
    bookingDetailSlug: rawRecord.bookingDetailSlug ?? 'my-booking-detail',
    searchSlug: rawRecord.searchSlug ?? 'search',
    postsSlug: rawRecord.postsSlug ?? 'posts',
    productsSlug: rawRecord.productsSlug ?? 'products',
    servicesSlug: rawRecord.servicesSlug ?? 'services',
    forgotPasswordSlug: rawRecord.forgotPasswordSlug ?? 'forgot-password',
    passwordResetSlug: rawRecord.passwordResetSlug ?? 'password-reset',
    twoFactorSlug: rawRecord.twoFactorSlug ?? 'two-factor',
    twoFactorSetupSlug: rawRecord.twoFactorSetupSlug ?? 'two-factor/setup',
    orderConfirmationSlug: rawRecord.orderConfirmationSlug ?? 'order-confirmation',
    contactSlug: rawRecord.contactSlug ?? 'contact',
    faqSlug: rawRecord.faqSlug ?? 'faq',
    termsSlug: rawRecord.termsSlug ?? 'terms',
    privacySlug: rawRecord.privacySlug ?? 'privacy',
    submitTestimonialSlug: rawRecord.submitTestimonialSlug ?? 'submit-testimonial',
    addressesSlug: rawRecord.addressesSlug ?? 'addresses',
    notificationsSlug: rawRecord.notificationsSlug ?? 'notifications',
    securitySlug: rawRecord.securitySlug ?? 'security',
    reviewsSlug: rawRecord.reviewsSlug ?? 'reviews',
    giftCardsSlug: rawRecord.giftCardsSlug ?? 'gift-cards',
    newsletterUnsubscribeSlug: rawRecord.newsletterUnsubscribeSlug ?? 'newsletter/unsubscribe',
    publicProfileSlug: rawRecord.publicProfileSlug ?? 'u',
    notFoundSlug: rawRecord.notFoundSlug ?? '404',
    offlineSlug: rawRecord.offlineSlug ?? 'offline',
  }
}
