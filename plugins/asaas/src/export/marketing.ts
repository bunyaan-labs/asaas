/**
 * Marketing Subsystem Exports
 *
 * Provides complete marketing, announcement, newsletter, and engagement
 * capabilities directly from `@bunyaan/asaas/marketing` without requiring
 * manual `@bunyaan/payload-marketing` installations.
 */

// Plugin Factory
export { marketingPlugin, asaasMarketingPlugin } from '@bunyaan/payload-marketing'

// Collections & Block Configs
export {
  // Announcements
  Announcements,
  createAnnouncementsCollection,
  createAnnouncementsFields,
  announcementsBaseFields,
  // ContactMedia
  ContactMedia,
  createContactMediaCollection,
  createContactMediaFields,
  // Newsletters
  Newsletters,
  NewslettersCollection,
  createNewslettersCollection,
  createNewslettersFields,
  newslettersBaseFields,
  // Subscribers
  Subscribers,
  SubscribersCollection,
  createSubscribersCollection,
  createSubscribersFields,
  subscribersBaseFields,
  // Coupons
  Coupons,
  createCouponsCollection,
  createCouponsFields,
  createCouponsRelationshipFields,
  couponsBaseFields,
  COUPONS_COLLECTION_SLUG,
  normalizeCouponCode,
  calculateCouponDiscount,
  validateCoupon,
  incrementCouponUsage,
  // Blocks
  AdsenseBlockConfig,
  SubscriptionBlockConfig,
  createSubscriptionBlock,
  // Views
  AsaasUnsubscribePage,
} from '@bunyaan/payload-marketing'

// Server Actions
export {
  addContact,
  updateContactAfterReply,
  sendNewsletterToSubscribers,
  sendTestNewsletter,
  subscribeToNewsletter,
  updateNewsletter,
  getNewsletterCategories,
  unsubscribeFromNewsletter,
} from '@bunyaan/payload-marketing'

// Request-safe Config Access (preferred over deprecated module-level state)
export {
  getMarketingConfig,
  getRoleChecksFromPayload,
  getNotificationsFromPayload,
  getReadEmailTemplateFromPayload,
  getUsersCollectionFromPayload,
  getContactsCollectionFromPayload,
} from '@bunyaan/payload-marketing'

// Auth / Role helpers
export { getRoleChecks, configureRoleChecks } from '@bunyaan/payload-marketing'

// Integration helpers (deprecated - use config helpers instead)
export {
  getNotifications,
  getReadEmailTemplate,
  configureIntegrations,
} from '@bunyaan/payload-marketing'

// Client Components & Controls
export {
  AnnouncementBar,
  CountdownTimer,
  SubscriptionBlock,
  SubscriptionForm,
  AdsenseBlock,
  NewsletterSender,
  UnsubscribeView,
  type AnnouncementBarProps,
  type CountdownTimerProps,
  type SubscriptionFormProps,
  type UnsubscribeViewProps,
  type UnsubscribeStatus,
} from '@bunyaan/payload-marketing/client'

// Types
export type {
  // Plugin options
  MarketingPluginOptions,
  MarketingPluginConfig,
  MarketingAnnouncementOptions,
  MarketingComponentOverrides,
  // Collection options
  AnnouncementsOptions,
  ContactMediaOptions,
  NewslettersOptions,
  SubscribersOptions,
  SubscriptionBlockOptions,
  CouponsOptions,
  // Data types
  Announcement,
  Subscriber,
  Newsletter,
  Coupon,
  CouponType,
  ValidateCouponInput,
  ValidateCouponResult,
  ValidateCouponServerArgs,
  IncrementCouponUsageArgs,
  NewsletterCategoryOption,
  SubscribeToNewsletterInput,
  SubscribeResult,
  SendNewsletterResult,
  UnsubscribeFromNewsletterInput,
  UnsubscribeActionResult,
  // Block props
  SubscriptionBlockProps,
  AdsenseBlockProps,
  // Auth types
  AsaasRoleCheck,
  AsaasRoleUser,
  ResolvedRoleChecks,
  // Integration types
  MarketingNotifications,
  ReadEmailTemplate,
} from '@bunyaan/payload-marketing'

// i18n
export { marketingI18n, i18n } from '@bunyaan/payload-marketing'

// ── Vouchers / Gift Cards ────────────────────────────────────────────────────
export {
  // Collection
  Vouchers,
  createVouchersCollection,
  createVouchersFields,
  vouchersBaseFields,
  // New currency array field
  voucherCurrenciesArrayField,
  getVoucherCurrencyBalance,
  hasPositiveBalance,
  isVoucherExhausted,
  getAvailableCurrencies,
  createBalancesSnapshot,
  VOUCHER_CURRENCIES,
  // Deprecated currency fields (backward compatibility)
  voucherCurrencyValueFields,
  getVoucherValueFieldName,
  // Service functions
  VOUCHERS_COLLECTION_SLUG,
  generateVoucherCode,
  normalizeVoucherCode,
  formatVoucherCodeForDisplay,
  isValidVoucherCodeFormat,
  validateVoucher,
  redeemVoucher,
  getUserVouchers,
  // Currency config helpers
  configureVoucherCurrency,
  getVoucherCurrencyConfig,
  resetVoucherCurrencyConfig,
  calculateProportionalUpdates,
  createUnavailableResult,
  createDirectResult,
  // Deprecated helpers (backward compatibility)
  extractVoucherCurrencyValues,
  createBaseIdentityResult,
} from '@bunyaan/payload-marketing'

export type {
  // Voucher types
  VouchersOptions,
  VoucherCurrency,
  VoucherCurrenciesArrayFieldOptions,
  VoucherCurrencyFieldsOptions,
  Voucher,
  VoucherCurrencyBalance,
  VoucherBalancesSnapshot,
  ValidateVoucherServerArgs,
  ValidateVoucherResult,
  RedeemVoucherArgs,
  RedeemVoucherResult,
  GetUserVouchersArgs,
  ExchangeRatesResolver,
  // Currency types
  ResolvedVoucherValue,
  ResolveVoucherCurrencyArgs,
  VoucherCurrencyResolver,
  GetExchangeRatesArgs,
  ExchangeRatesResult,
  ExchangeRatesProvider,
  VoucherCurrencyConfig,
  // Deprecated types (backward compatibility)
  ConvertToBaseCurrencyArgs,
  ConvertToBaseCurrencyResult,
  VoucherBaseCurrencyConverter,
} from '@bunyaan/payload-marketing'

// ── Asaas Voucher Currency Adapter ───────────────────────────────────────────
// Provides implementations of Marketing plugin's voucher currency interfaces
// using Asaas's multi-currency infrastructure
export {
  createAsaasVoucherCurrencyResolver,
  createAsaasExchangeRatesProvider,
  createAsaasVoucherCurrencyConfig,
  getAsaasCurrencySettings,
  // Deprecated (backward compatibility)
  createAsaasBaseCurrencyConverter,
} from '../marketing/voucherCurrencyAdapter'

export type {
  AsaasCurrencyConversionMode,
  AsaasExchangeRate,
  AsaasCurrencySettings,
} from '../marketing/voucherCurrencyAdapter'
