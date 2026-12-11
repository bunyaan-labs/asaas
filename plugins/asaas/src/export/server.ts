import 'only-server'

export { getDocument, getCachedDocument } from '../core/utils/getDocument'
export { getCachedGlobal } from '../core/utils/getGlobals'
export { getRedirects, getCachedRedirects } from '../core/utils/getRedirects'
export {
  getActiveCurrencyFromPayload,
  getStoreEnabledCurrenciesFromPayload,
} from '../core/utils/getActiveCurrency'
export {
  getActiveRates,
  syncFxRates,
  clearFxRateCache,
  normalizeProviderRates,
  fetchProviderRates,
  FX_STALENESS_MULTIPLIER,
  DEFAULT_FX_CACHE_TTL_HOURS,
  DEFAULT_FX_SPREAD_PERCENT,
  DEFAULT_FX_ROUNDING_MODE,
  type FxProviderSlug,
  type FetchProviderRatesOptions,
  type SyncFxRatesOptions,
  type FxSyncResult,
  type GetActiveRatesOptions,
  type ActiveRatesResult,
} from '../payments/currency/fxSync.service'
export {
  getItemPrice,
  type GetItemPriceServerOptions,
} from '../payments/currency/getItemPrice.service'
export { populatePricing } from '../ecommerce/hooks/populatePricing'

// ── Asaas Platform API Endpoints ──────────────────────────────────────────────
export { healthEndpoint } from '../essentials/endpoints/healthEndpoint'
export { maintenanceStatusEndpoint } from '../essentials/endpoints/maintenanceStatusEndpoint'
export { searchEndpoint } from '../search/endpoints/searchEndpoint'
export { uploadFaviconEndpoint } from '../admin/endpoints/uploadFaviconEndpoint'
export { authEndpoints, handleAsaasAuthRequest } from '../auth/endpoints/authEndpoint'
export { registrationRoleEndpoints } from '../auth/endpoints/registrationRoleEndpoints'
export {
  confirmAdminRoleAssignmentService,
  getRoleMetadataService,
  resolveRegistrationRoleForBlock,
  resolveRegistrationRoleFromContext,
  resolveRegistrationRoleDetailedFromContext,
  validateRegisterBlockRoleAssignmentsHook,
  RESOLVED_REGISTRATION_ROLE_HEADER,
  type RoleMetadataEntry,
  type RoleMetadataResult,
} from '../auth/services/registrationRole.service'
export { magicResetEndpoint } from '../auth/endpoints/magicResetEndpoint'
export { twoFactorStatusEndpoint } from '../auth/endpoints/twoFactorStatusEndpoint'
export { twoFactorAdminEndpoints } from '../auth/endpoints/twoFactorAdminEndpoint'
export { enforceActionTwoFactorSetup } from '../auth/endpoints/resolveRequestUser'
export { enforceFrontendTwoFactorSetup } from '../auth/enforceFrontendTwoFactorSetup'
export { twoFactorGate, twoFactorAccessGuard } from '../auth/twoFactorGate'
export {
  getAuthSettings,
  authSettingsCache,
  type PublicAuthSettings,
} from '../auth/getAuthSettings'

// ── Sitemap & SEO Route Handlers ─────────────────────────────────────────────
export * from './sitemap'

// ── Preview & Draft Mode Handlers ────────────────────────────────────────────
export {
  previewEndpoint,
  nextPreviewEndpoint,
  exitPreviewEndpoint,
  nextExitPreviewEndpoint,
  previewHandler,
  exitPreviewHandler,
  handlePreviewRequest,
  handleExitPreviewRequest,
} from '../essentials/endpoints/previewEndpoints'

// ── Developer Reusable Server-Only Services ─────────────────────────────────
export {
  registerPayable,
  getPayableRegistry,
  getPayableCollectionConfig,
  hasPayableCollection,
  createDefaultBuiltinPayable,
  mergePayableCollections,
  CUSTOM_PAYABLE_CONFIG_KEY,
  type PayableRegistryMap,
} from '../payments/registry/payableRegistry'
export {
  dispatchPayablePaymentSuccess,
  dispatchPayablePaymentRefunded,
  normalizeCheckoutItemInput,
  parseCheckoutItemReferences,
  type NormalizedCheckoutLineInput,
  type PayableLifecycleDispatchResult,
} from '../payments/services/payableLifecycle.service'
export {
  validateCheckoutPricing,
  type CheckoutItemInput,
  type ValidatedCheckoutLineItem,
  type PriceValidationResult,
  type ValidateCheckoutPricingParams,
} from '../ecommerce/services/validateCheckoutPricing.service'
export { cancelOrderService } from '../ecommerce/services/cancelOrder.service'
export { raiseOrderIssueService } from '../ecommerce/services/orderIssue.service'
export { getUserOrdersService } from '../ecommerce/services/userOrders.service'
export { getUserFavouritesService } from '../ecommerce/services/userFavourites.service'
export { submitCustomerRefundRequest } from '../ecommerce/services/orderRefund.service'
export { claimGuestOrderService } from '../ecommerce/services/claimGuestOrder.service'
export {
  cancelUserBooking,
  rescheduleUserBooking,
  getUserBookingsService,
  getUserBookingByIdService,
} from '../reservations/services/userBooking.service'

// ── Realtime Alerts & Notifications Services ──────────────────────────────────
export {
  addAlert,
  dispatchAlert,
  createAlert,
  dispatchAdminAlert,
  sendAlertForAdmins,
  sendAlertNotification,
  getUserAlerts,
  getUserAlertsPaginated,
  getUnseenAlertsCount,
} from '@bunyaan/payload-realtime'
