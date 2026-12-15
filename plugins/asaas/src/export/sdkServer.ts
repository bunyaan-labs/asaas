import 'only-server'

/**
 * Asaas Server SDK (`@bunyaan/asaas/sdk/server`)
 *
 * Server-only data layer for React Server Component blocks, custom `Header.tsx`,
 * and custom `Footer.tsx`. Strictly excluded from client bundles (`only-server`).
 */

export {
  asaasServer,
  createAsaasServer,
  type AsaasServer,
  type ServerFindOptions,
  type ServerByIdOptions,
} from '../sdk/server/asaasServer'

// ── Direct Re-Exports for Custom Headers, Footers & Server Blocks ───────────
export {
  getHeaderData,
  type AsaasHeaderData,
  type GetHeaderDataOptions,
} from '../content/helpers/getHeaderData'
export {
  getFooterData,
  type AsaasFooterData,
  type GetFooterDataOptions,
} from '../content/helpers/getFooterData'
export {
  getPageUrls,
  getPageUrl,
  type PageUrls,
} from '../core/services/pageUrls.service'
export {
  appSettingsCache,
  getAppSettings,
  getActiveCurrency,
  getActiveCurrencyCache,
  type PublicAppSettings,
} from '../essentials/actions/getAppSettings'
export {
  authSettingsCache,
  getAuthSettings,
  type PublicAuthSettings,
} from '../auth/getAuthSettings'
export { getRequestLocale } from '../core/utils/getRequestLocale'
export { getRequestCurrency } from '../core/utils/getRequestCurrency'
export {
  getItemPrice,
  type GetItemPriceServerOptions,
} from '../payments/currency/getItemPrice.service'
export {
  getThemeData,
  type GetThemeDataOptions,
} from '../theme/getThemeData'
export { getCachedGlobal, getCachedDocument } from './payload'
export { getDocument } from '../core/utils/getDocument'
export type {
  CollectionQueryOptions,
  ExtendedPageUrls,
  PaginatedListResponse,
} from '../sdk/types'
