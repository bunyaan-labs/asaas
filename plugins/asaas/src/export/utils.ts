/**
 * Core Utility Functions for Frontend & Backend
 *
 * Provided by @bunyaan/asaas/utils
 */

// Styling & Merging
export { cn } from '@/core/utils/cn'
export { deepMerge, isObject } from '@/core/utils/deepMerge'
export { normalizeHex, pickForeground, relativeLuminance } from '@/core/utils/colors'

// Routing & URLs
export {
  getServerSideURL,
  getClientSideURL,
  getRequestOrigin,
  resolveActiveServerUrl,
} from '@/core/utils/getURL'
export { resolveUrl } from '@/core/utils/resolveUrl'
export { resolveLink } from '@/core/utils/resolveLink'
export { generatePreviewPath } from '@/core/utils/generatePreviewPath'

// Localization
export { getRequestLocale } from '@/core/utils/getRequestLocale'
export { getRequestCurrency } from '@/core/utils/getRequestCurrency'
export {
  registerLocales,
  getSupportedLocales,
  getLocaleConfig,
  getLocaleLabel,
  isRtlLocale,
  getLanguageSelectOptions,
  normalizeLocaleConfig,
  normalizeToLocaleCode,
  switchLocale,
  DEFAULT_LOCALES,
  RTL_LOCALES,
  type LocaleConfig,
} from '@/core/utils/localeRegistry'
export { registerTranslations, getTranslations } from '@/essentials/i18n'

// eCommerce & Pricing
export { formatPrice, formatAmount, getProductPriceInfo } from '@/core/utils/formatPrice'
export { getCurrencyDecimals, toSmallestUnit, fromSmallestUnit } from '@/core/utils/currency'
export { resolveActiveCurrency } from '@/core/utils/resolveActiveCurrency'
export {
  resolveItemPrice,
  type ResolvedItemPrice,
  type ResolveItemPriceOptions,
} from '@/payments/currency/resolveItemPrice'

// Date & Time Formatting
export { formatDateTime } from '@/core/utils/formatDateTime'
export { toYmdUTC, toYmdLocal, toMonthUTC, startOfUTCDay, startOfUTCWeek } from '@/core/utils/dates'

// Media & SEO
export {
  BYTES_PER_MB,
  DEFAULT_MAX_UPLOAD_MB,
  DEFAULT_MAX_UPLOAD_BYTES,
  DEFAULT_MULTIPART_OVERHEAD_BYTES,
  DEFAULT_PAYLOAD_REQUEST_SIZE_LIMIT_BYTES,
  DEFAULT_NEXT_PROXY_MAX_BODY_MB,
  DEFAULT_NEXT_PROXY_MAX_BODY_BYTES,
  parseUploadSizeMbToBytes,
  resolveMaxUploadFileSizeBytes,
  resolvePayloadUploadConfig,
  resolveNextProxyMaxBodySizeBytes,
  applyAsaasUploadDefaults,
  type UploadSizeEnv,
  type PayloadUploadConfig,
  type ResolvePayloadUploadConfigOptions,
  type ResolveNextProxyMaxBodySizeOptions,
} from '../core/utils/uploadLimits.mjs'
export { resolveMediaAlt } from '@/core/utils/resolveMediaAlt'
export { getMediaUrl } from '@/core/utils/getMediaUrl'
export { generateMeta } from '@/core/utils/generateMeta'
export { mergeOpenGraph } from '@/core/utils/mergeOpenGraph'

// Validation & Sanitization
export { validatePassword, validatePasswordStrength } from '@/core/utils/validatePassword'
export { sanitizeInput } from '@/core/utils/sanitizeInputs'
export {
  isForbiddenUsername,
  validateUsername,
  resolveForbiddenUsernames,
  getForbiddenUsernames,
} from '@/accounts/utils/forbiddenUsernames'

// App Settings & Actions
export {
  getAppSettings,
  appSettingsCache,
  settingsCache,
  getActiveCurrency,
  getActiveCurrencyCache,
  getDefaultCurrency,
} from '@/essentials/actions/getAppSettings'
export { getActiveCurrencyFromPayload } from '@/core/utils/getActiveCurrency'

// Cached Payload CMS Queries
export { getCachedGlobal, getCachedDocument, getCachedRedirects, getRedirects } from './payload'

// Header & Footer Data Helpers
export {
  getHeaderData,
  getFooterData,
  type AsaasHeaderData,
  type AsaasFooterData,
  type GetHeaderDataOptions,
  type GetFooterDataOptions,
} from '@/content/helpers'
