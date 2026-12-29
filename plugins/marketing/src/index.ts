import type { Config, Plugin } from 'payload'
import { CookieConsentGlobal } from './features/cookie-consent/collections/CookieConsent'
import { Announcements, createAnnouncementsCollection } from './collections/announcements'
import { ContactMedia, createContactMediaCollection } from './collections/contactMedia'
import { Coupons, createCouponsCollection } from './collections/coupons'
import { Vouchers, createVouchersCollection } from './collections/vouchers'
import { Newsletters, createNewslettersCollection } from './collections/newsletters'
import { Subscribers, createSubscribersCollection } from './collections/subscribers'
import { MarketingSettings } from './globals/MarketingSettings'
import { AdsenseBlock as AdsenseBlockConfig } from './blocks/adsense-block/config'
import { SubscriptionBlock as SubscriptionBlockConfig } from './blocks/subscription-block/config'
import type { MarketingPluginOptions } from './types'
import { configureRoleChecks } from './auth/roleChecks'
import { configureIntegrations } from './utils/integrations'
import { buildMarketingConfig } from './utils/config'
import { marketingAITools } from './ai/tools'

export const asaasMarketingPlugin =
  (options: MarketingPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled) return incomingConfig

    // Build the full plugin configuration with resolved defaults
    const marketingConfig = buildMarketingConfig({
      ...options,
      usersCollection: options.usersCollection,
      contactsCollection: options.contactsCollection,
    })

    // Legacy: also configure module-level state for backward compatibility
    // These are deprecated but kept for existing code that uses getRoleChecks()
    configureRoleChecks({
      isAdmin: options.isAdmin,
      isEditor: options.isEditor,
    })

    // Legacy: configure integrations at module level for backward compatibility
    configureIntegrations({
      notifications: options.notifications,
      readEmailTemplate: options.readEmailTemplate,
    })

    const config = { ...incomingConfig }

    // Store the full resolved config in config.custom.marketingPlugin
    // This is the primary way to access plugin configuration at runtime
    config.custom = {
      ...(config.custom || {}),
      // Primary config location - use getMarketingConfig(payload) to access
      marketingPlugin: marketingConfig,
      // Legacy keys for backward compatibility
      marketingOptions: options,
      marketingPluginOptions: options,
    }

    if (!config.collections) config.collections = []

    // Auto-detect categories collection when enableCategories is not explicitly set
    // so standalone Payload installs without @bunyaan/payload-categorization never fail startup.
    const existingCollectionSlugs = new Set(config.collections.map((c) => c.slug))
    const enableCategories =
      options.enableCategories !== undefined
        ? options.enableCategories
        : existingCollectionSlugs.has('categories')

    // Inject Collections using factory functions for configurable options
    if (options.collections?.announcements !== false) {
      const linkRelationTo =
        options.announcement?.linkRelationTo !== undefined
          ? options.announcement.linkRelationTo
          : ['pages', 'posts'].filter((slug) => existingCollectionSlugs.has(slug))
      const announcementsConfig = createAnnouncementsCollection({
        enableCategories,
        linkRelationTo,
      })
      if (!config.collections.some((c) => c.slug === announcementsConfig.slug)) {
        config.collections.push(announcementsConfig)
      }
    }
    if (options.collections?.contactMedia !== false) {
      const contactMediaConfig = createContactMediaCollection({
        usersCollection: options.usersCollection ?? 'users',
        staticDir: options.mediaStaticDir,
      })
      if (!config.collections.some((c) => c.slug === contactMediaConfig.slug)) {
        config.collections.push(contactMediaConfig)
      }
    }
    if (options.collections?.newsletters !== false) {
      const newslettersConfig = createNewslettersCollection({ enableCategories })
      if (!config.collections.some((c) => c.slug === newslettersConfig.slug)) {
        config.collections.push(newslettersConfig)
      }
    }
    if (options.collections?.subscribers !== false) {
      const subscribersConfig = createSubscribersCollection({ enableCategories })
      if (!config.collections.some((c) => c.slug === subscribersConfig.slug)) {
        config.collections.push(subscribersConfig)
      }
    }
    if (options.collections?.coupons !== false) {
      const couponsConfig = createCouponsCollection()
      if (!config.collections.some((c) => c.slug === couponsConfig.slug)) {
        config.collections.push(couponsConfig)
      }
    }

    // Vouchers / Gift Cards collection
    if (options.collections?.vouchers !== false) {
      const vouchersConfig = createVouchersCollection({
        usersCollection: options.usersCollection ?? 'users',
      })
      if (!config.collections.some((c) => c.slug === vouchersConfig.slug)) {
        config.collections.push(vouchersConfig)
      }
    }

    // Marketing Settings global (always enabled)
    if (!config.globals) config.globals = []
    if (!config.globals.some((g) => g.slug === 'marketing-settings')) {
      config.globals.push(MarketingSettings)
    }

    if ((options as any)?.ai !== false) {
      config.custom = {
        ...config.custom,
        aiTools: [...((config.custom as any)?.aiTools ?? []), ...marketingAITools],
      }
    }

    if (options.cookieConsent?.enabled) {
      config.globals = [...(config.globals || []), CookieConsentGlobal]
    }

    return config
  }

export const marketingPlugin = asaasMarketingPlugin
export default asaasMarketingPlugin

// ── Re-exports (Server-safe) ────────────────────────────────────────────────
export {
  Announcements,
  createAnnouncementsCollection,
  createAnnouncementsFields,
  announcementsBaseFields,
  type AnnouncementsOptions,
} from './collections/announcements'
export {
  ContactMedia,
  createContactMediaCollection,
  createContactMediaFields,
  type ContactMediaOptions,
} from './collections/contactMedia'
export {
  Newsletters,
  createNewslettersCollection,
  createNewslettersFields,
  newslettersBaseFields,
  type NewslettersOptions,
} from './collections/newsletters'
export { default as NewslettersCollection } from './collections/newsletters'
export {
  Subscribers,
  createSubscribersCollection,
  createSubscribersFields,
  subscribersBaseFields,
  type SubscribersOptions,
} from './collections/subscribers'
export { default as SubscribersCollection } from './collections/subscribers'
export {
  Coupons,
  createCouponsCollection,
  createCouponsFields,
  createCouponsRelationshipFields,
  couponsBaseFields,
  type CouponsOptions,
} from './collections/coupons'
export {
  COUPONS_COLLECTION_SLUG,
  normalizeCouponCode,
  calculateCouponDiscount,
  validateCoupon,
  incrementCouponUsage,
  type ValidateCouponServerArgs,
  type IncrementCouponUsageArgs,
} from './services/coupons'

// ── Vouchers / Gift Cards ────────────────────────────────────────────────────
export {
  Vouchers,
  createVouchersCollection,
  createVouchersFields,
  vouchersBaseFields,
  type VouchersOptions,
} from './collections/vouchers'
export {
  voucherCurrenciesArrayField,
  getVoucherCurrencyBalance,
  hasPositiveBalance,
  isVoucherExhausted,
  getAvailableCurrencies,
  createBalancesSnapshot,
  VOUCHER_CURRENCIES,
  // Deprecated exports for backward compatibility
  voucherCurrencyValueFields,
  getVoucherValueFieldName,
  type VoucherCurrency,
  type VoucherCurrenciesArrayFieldOptions,
  type VoucherCurrencyFieldsOptions,
} from './collections/vouchers.currencyFields'
export {
  VOUCHERS_COLLECTION_SLUG,
  generateVoucherCode,
  normalizeVoucherCode,
  formatVoucherCodeForDisplay,
  isValidVoucherCodeFormat,
  validateVoucher,
  redeemVoucher,
  getUserVouchers,
  type Voucher,
  type ValidateVoucherServerArgs,
  type ValidateVoucherResult,
  type RedeemVoucherArgs,
  type RedeemVoucherResult,
  type GetUserVouchersArgs,
  type ExchangeRatesResolver,
} from './services/vouchers'
export {
  // Runtime configuration
  configureVoucherCurrency,
  getVoucherCurrencyConfig,
  resetVoucherCurrencyConfig,
  // Helper functions
  getVoucherCurrencyBalance as getVoucherCurrencyBalanceFromService,
  calculateProportionalUpdates,
  createUnavailableResult,
  createDirectResult,
  // Deprecated helpers
  getVoucherCurrencyFieldName as getVoucherCurrencyFieldNameDeprecated,
  extractVoucherCurrencyValues,
  createBaseIdentityResult,
  // Types
  type ResolvedVoucherValue,
  type ResolveVoucherCurrencyArgs,
  type VoucherCurrencyResolver,
  type GetExchangeRatesArgs,
  type ExchangeRatesResult,
  type ExchangeRatesProvider,
  type VoucherCurrencyConfig,
  // Deprecated types
  type ConvertToBaseCurrencyArgs,
  type ConvertToBaseCurrencyResult,
  type VoucherBaseCurrencyConverter,
} from './services/voucherCurrency'

// ── Marketing Settings Global ────────────────────────────────────────────────
export {
  MarketingSettings,
  MARKETING_SETTINGS_SLUG,
  DEFAULT_VOUCHER_CODE_LENGTH,
  DEFAULT_ANNOUNCEMENT_INTERVAL,
  getMarketingSettings,
  clearMarketingSettingsCache,
  type DiscountRedemptionMode,
  type MarketingSettingsData,
} from './globals/MarketingSettings'

export { AdsenseBlock as AdsenseBlockConfig } from './blocks/adsense-block/config'
export {
  SubscriptionBlock as SubscriptionBlockConfig,
  createSubscriptionBlock,
  type SubscriptionBlockOptions,
} from './blocks/subscription-block/config'

export { default as AsaasUnsubscribePage } from './views/unsubscribe/page'

export {
  addContact,
  updateContactAfterReply,
  sendNewsletterToSubscribers,
  sendTestNewsletter,
  subscribeToNewsletter,
  updateNewsletter,
  getNewsletterCategories,
  unsubscribeFromNewsletter,
  type SubscribeResult,
  type SubscribeToNewsletterInput,
  type SendNewsletterResult,
  type UnsubscribeFromNewsletterInput,
  type UnsubscribeActionResult,
} from './actions'

export * from './types'
export * from './options'
export { marketingI18n, i18n } from './i18n'

// ── Auth / role types ────────────────────────────────────────────────────────
export type { AsaasRoleCheck, AsaasRoleUser, ResolvedRoleChecks } from './auth/roleChecks'
export { getRoleChecks, configureRoleChecks } from './auth/roleChecks'

// ── Request-safe config access (preferred) ───────────────────────────────────
export type { MarketingPluginConfig } from './utils/config'
export {
  getMarketingConfig,
  getRoleChecksFromPayload,
  getNotificationsFromPayload,
  getReadEmailTemplateFromPayload,
  getUsersCollectionFromPayload,
  getContactsCollectionFromPayload,
} from './utils/config'

// ── Integration helpers (deprecated - use config helpers instead) ────────────
export { getNotifications, getReadEmailTemplate, configureIntegrations } from './utils/integrations'
