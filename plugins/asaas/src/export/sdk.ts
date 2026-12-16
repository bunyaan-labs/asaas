'use client'

/**
 * Asaas Client & Headless UI SDK (`@bunyaan/asaas/sdk`)
 *
 * Single runtime-safe entry point providing everything custom blocks, custom
 * headers/footers, and block replacements need to interact with the Asaas platform:
 * - `useAsaas()` unified context hook (locale, theme tokens, currency, settings, URLs, auth, cart, editor, page document)
 * - `asaas` / `asaasClient` / `createAsaasClient()` unified imperative API across all backend domains
 * - Headless controller hooks (`useBookingFlow`, `useCatalog`, `useSocialEngagement`, `useContactForm`, `useNewsletterSubscription`, `useSiteSearch`, `useUserPortal`)
 * - Frontend Visual Inline Editor primitives (`EditableText`, `EditableImage`, `EditableBackground`, `useFrontendEdit`)
 * - Theme tokens, formatting, pricing, and block registration helpers
 */

// ── Unified Platform Hook ───────────────────────────────────────────────────
export {
  useAsaas,
  resolveDetailUrl,
  type UseAsaasReturn,
} from '../sdk/hooks/useAsaas'

// ── Headless Domain Controller Hooks ────────────────────────────────────────
export {
  useBookingFlow,
  filterResourcesForService,
  groupSlotsIntoPeriods,
  buildBookingCheckoutPayload,
  submitBookingFlow,
  type UseBookingFlowOptions,
  type UseBookingFlowReturn,
  type SubmitBookingFlowParams,
  type SubmitBookingFlowResult,
} from '../sdk/hooks/useBookingFlow'
export {
  useCatalog,
  type UseCatalogOptions,
  type CatalogFiltersState,
} from '../sdk/hooks/useCatalog'
export {
  useSocialEngagement,
  type UseSocialEngagementOptions,
} from '../sdk/hooks/useSocialEngagement'
export {
  useContactForm,
  useNewsletterSubscription,
} from '../sdk/hooks/useMarketing'
export {
  useSiteSearch,
  type UseSiteSearchOptions,
} from '../sdk/hooks/useSiteSearch'
export {
  useUserPortal,
  type UseUserPortalOptions,
} from '../sdk/hooks/useUserPortal'
export {
  useCheckoutFlow,
  readPendingBookingSnapshot,
  buildCheckoutGatewayConfig,
  buildCheckoutMetadata,
  type PendingBookingSnapshot,
  type UseCheckoutFlowOptions,
  type UseCheckoutFlowReturn,
} from '../sdk/hooks/useCheckoutFlow'
export {
  useAccountSecurity,
  type AccountSecurityPendingAction,
  type UseAccountSecurityOptions,
  type UseAccountSecurityReturn,
} from '../sdk/hooks/useAccountSecurity'
export {
  useOrderConfirmation,
  sanitizeConfirmationReference,
  type ConfirmedBookingDetails,
  type UseOrderConfirmationOptions,
  type UseOrderConfirmationReturn,
} from '../sdk/hooks/useOrderConfirmation'
export type { ClientTwoFactorPolicyStatus } from '../auth/twoFactorClientHelpers'

// ── Unified Imperative Client API & REST Transport ──────────────────────────
export {
  createAsaasClient,
  asaasClient,
  asaas,
  type AsaasClient,
} from '../sdk/client/createAsaasClient'
export {
  createRestTransport,
  serializeQueryParams,
  AsaasRestError,
  type RestTransport,
  type RestRequestOptions,
} from '../sdk/client/restTransport'

// ── Semantic Theme Tokens & Layout Helpers ──────────────────────────────────
export {
  ASAAS_THEME_TOKENS,
  getSectionBgClass,
  localizeText,
  buildExtendedPageUrls,
} from '../sdk/themeTokens'

// ── Frontend Visual Inline Editor (Client Primitives) ───────────────────────
export {
  EditableText,
  EditableImage,
  EditableBackground,
  FrontendEditToolbar,
  useFrontendEdit,
} from '@bunyaan/payload-frontend-editor/client'

// ── Formatting, Link Resolution, Pricing & Security Helpers ─────────────────
export { cn } from '../core/utils/cn'
export {
  resolveButtonFieldProps,
  type ButtonFieldVariant,
  type ButtonFieldSize,
  type ButtonFieldValue,
  type ButtonFieldDefaults,
  type ResolvedButtonFieldProps,
} from '../core/utils/resolveButtonProps'
export {
  resolveLink,
  normalizeLocalizedField,
  sanitizeUrl,
  type LinkField,
} from '../core/utils/resolveLink'
export { getMediaUrl } from '../core/utils/getMediaUrl'
export { resolveMediaAlt } from '../core/utils/resolveMediaAlt'
export {
  formatPrice,
  formatAmount,
  getProductPriceInfo,
  type ProductPriceInfo,
} from '../core/utils/formatPrice'
export {
  resolveItemPrice,
  type ResolvedItemPrice,
  type ResolveItemPriceOptions,
} from '../payments/currency/resolveItemPrice'
export {
  computeServiceBookingPricing,
  getBookingPaymentStatusLabel,
  normalizeServicePaymentMode,
  resolveEffectiveReservationPaymentStatus,
  type ComputedServiceBookingPricing,
  type ServicePaymentMode,
  type ReservationPaymentStatus,
} from '../reservations/utils/servicePayment'
export { resolveAuthErrorMessage } from '../core/utils/authErrors'
export {
  isSafeInternalRedirectPath,
  extractSafeRedirectFromSearch,
  normalizeToSafeInternalRedirect,
} from '../auth/redirectSafety'
export {
  buildCartCheckoutPayload,
  analyzeCartComposition,
  type CartItem,
} from '../ecommerce/providers/Cart.provider'
export {
  PaymentMethodTabs,
  type PaymentMethodTabsProps,
  registerAdapters,
  type PaymentAdapter,
  type AdapterRegistryConfig,
  type PaymentGateway,
  type PaymentMethod,
} from '../payments/client'
export {
  PENDING_BOOKING_STORAGE_KEY,
  CONFIRMED_BOOKING_STORAGE_KEY,
  releaseHoldByToken,
  releasePendingBookingHold,
} from '../reservations/utils/slotHold'
export { fromSmallestUnit, toSmallestUnit } from '../core/utils/currency'
export {
  getCountriesList,
  getCountryByCode,
  getCountryCurrency,
  type CountryData,
  type CountryType,
} from '../core/static/Countries'
export {
  NotificationPreferencesForm,
  PushNotificationToggle,
  type NotificationPreferencesFormProps,
  type PushNotificationToggleProps,
  type CategoryPreferenceRow,
  type QuietHoursState,
} from '@bunyaan/payload-realtime/client'

// ── Custom Block Registration & Overrides ───────────────────────────────────
export {
  registerBlockComponent,
  registerBlockComponents,
  findBlockComponent,
  customBlockRegistry,
} from './blocksRegistry'
export { extendAsaasPlugin, type AsaasPluginExtension } from '../core/extensibility/index'

// ── Shared SDK Types ────────────────────────────────────────────────────────
export type {
  AsaasClientConfig,
  CollectionQueryOptions,
  PaginatedListResponse,
  ExtendedPageUrls,
  BookingWizardStep,
  BookingCustomerInfo,
  BookingSlotPeriod,
  SocialTargetRef,
  SocialStatusResult,
  AvailableLocaleItem,
  AsaasEditableFieldProps,
  MonthlyAvailabilityMap,
} from '../sdk/types'
export type { PublicSlotItem, GetPublicSlotsParams, GetPublicSlotsResponse } from '../reservations/actions/getPublicSlots.action'
export type { ServiceOption, ResourceOption } from '../reservations/components/BookingWizard.client'
