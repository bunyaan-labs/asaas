// ── 1. Universal Utilities ──────────────────────────────────────────────────
export { cn } from '../core/utils/cn'
export {
  normalizeHex,
  hexToRgb,
  relativeLuminance,
  pickForeground,
  mixHex,
  contrastRatio,
  hexSaturation,
  pickBestForeground,
  deriveHeaderFooterPalette,
  type DeriveHeaderFooterInput,
  type DerivedHeaderFooterColors,
} from '../core/utils/colors'
export { formatPrice, formatAmount, getProductPriceInfo } from '../core/utils/formatPrice'
export {
  toSmallestUnit,
  fromSmallestUnit,
  getCurrencyDecimals,
  applyRounding,
  type RoundingMode,
} from '../core/utils/currency'
export { resolveActiveCurrency } from '../core/utils/resolveActiveCurrency'
export {
  resolvePrice,
  type CurrencyConversionMode,
  type PriceUnavailableReason,
  type ResolvePriceInput,
  type ResolvePriceResult,
} from '../payments/currency/resolvePrice'
export {
  resolveItemPrice,
  type ResolvedItemPrice,
  type ResolveItemPriceOptions,
} from '../payments/currency/resolveItemPrice'
export { formatDateTime } from '../core/utils/formatDateTime'
export {
  getClientSideURL,
  getServerSideURL,
  getRequestOrigin,
  resolveActiveServerUrl,
} from '../core/utils/getURL'
export { getRequestLocale } from '../core/utils/getRequestLocale'
export { getRequestCurrency } from '../core/utils/getRequestCurrency'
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
  resolveLocale,
  registerLocaleAliases,
  DEFAULT_LOCALES,
  RTL_LOCALES,
  type LocaleConfig,
} from '../core/utils/localeRegistry'
export { registerTranslations, getTranslations } from '../essentials/i18n'
export { canUseDOM } from '../core/utils/canUseDOM'
export { deepMerge } from '../core/utils/deepMerge'
export { fetcher } from '../core/utils/fetcher'
export { generateMeta } from '../core/utils/generateMeta'
export { generatePreviewPath } from '../core/utils/generatePreviewPath'
export { getMediaUrl } from '../core/utils/getMediaUrl'
export { mergeOpenGraph } from '../core/utils/mergeOpenGraph'
export { resolveLink, sanitizeUrl, normalizeLocalizedField } from '../core/utils/resolveLink'
export {
  resolveButtonFieldProps,
  type ButtonFieldVariant,
  type ButtonFieldSize,
  type ButtonFieldValue,
  type ButtonFieldDefaults,
  type ResolvedButtonFieldProps,
} from '../core/utils/resolveButtonProps'
export { resolveMediaAlt } from '../core/utils/resolveMediaAlt'
export {
  resolveUrl,
  resolveMediaUrl,
  sanitizeMediaUrl,
  type MediaValue,
} from '../core/utils/resolveUrl'
export { sanitizeInput } from '../core/utils/sanitizeInputs'
export { formatAuthors } from '../core/utils/formatAuthors'
export { getMeUser } from '../core/utils/getMeUser'
export { resolveAuthErrorMessage } from '../core/utils/authErrors'
export { clampArray, normalizeArray, normalizePoint } from '../core/utils/arrays'
export {
  validateNonNegativeNumber,
  validatePositiveNumber,
  validateNumberBounds,
  validateTextLength,
  validateEmail,
  validateUrl,
  validateDate,
} from '../core/utils/validations'
export {
  PASSWORD_REGEX,
  validatePassword,
  validatePasswordStrength,
  type PasswordValidationResult,
} from '../core/utils/validatePassword'

// ── 2. Date Utilities ────────────────────────────────────────────────────────
export {
  startOfUTCDay,
  startOfUTCHour,
  startOfUTCWeek,
  toYmdUTC,
  toMonthUTC,
  toYmdLocal,
  toWeekLocal,
  subtractDays,
  getPeriodStartDate,
  formatRelativePeriod,
} from '../core/utils/dates'

// ── 3. Analytics Utilities ───────────────────────────────────────────────────
export {
  incCountry,
  aggregateCountries,
  ensureDayBuckets,
  ensureWeekBuckets,
  ensureMonthBuckets,
  ensureYearBuckets,
  type PeriodDay,
  type PeriodWeek,
  type PeriodMonth,
  type PeriodYear,
} from '../core/utils/analytics'

// ── 4. Geo & Location Utilities ──────────────────────────────────────────────
export {
  codeToFlagEmoji,
  normalizeCountryCode,
  getCountryNameFromCode,
  normalizeCountries,
  getCountryCodeFromHeadersAsync,
  getGeoDetailsFromHeadersAsync,
} from '../core/utils/geo'

export {
  ALPHA2_TO_NUMERIC,
  NUMERIC_TO_ALPHA2,
  resolveAlpha2Code,
  US_STATE_FIPS_TO_CODE,
  US_STATE_CODE_TO_NAME,
  getCountryCenterAndZoom,
} from '../core/utils/countryIsoMapping'

// ── 4. Text Utilities ────────────────────────────────────────────────────────
export { countWords } from '../core/utils/text/countWords'
export { extractTextFromLexical } from '../core/utils/text/extractTextFromLexical'
export { formatReadingTime } from '../core/utils/text/formatReadingTime'
export { toKebabCase } from '../core/utils/text/toKebabCase'

// ── 5. Static Datasets & Countries ───────────────────────────────────────────
export {
  getCountriesList,
  getCountryCurrency,
  getCountryByCode,
  countriesData,
  type CountryData,
  type CountryType,
} from '../core/static/Countries'
export {
  asaasEcommerceCurrencies,
  CURRENCY_MAP,
  CURRENCY_OPTIONS,
  currencySelectOptions,
  CURRENCY_SYMBOLS,
  CURRENCY_DECIMALS,
  getCurrencyMeta,
  getCurrencyLabel,
  getCurrencyStaticLabel,
  resolveStoreEnabledCurrencies,
  type AsaasCurrency,
  type CurrencyPlacement,
} from '../core/static/currencies'

// ── 6. Access Controls & Types ──────────────────────────────────────────────
export {
  Roles,
  type AppLocale,
  type ApiResponse,
  type AddressModel,
  type CartItemModel,
} from '../core/types/index'

export { onlyAdmin } from '../core/access/onlyAdmin'
export { adminOrEditor } from '../core/access/adminOrEditor'
export { canAccessAdmin } from '../core/access/canAccessAdmin'
export { onlyMember } from '../core/access/onlyMember'
export { authenticated } from '../core/access/authenticated'
export { authenticatedOrPublished } from '../core/access/authenticatedOrPublished'
export { anyone } from '../core/access/anyone'
export { ownerOrAdmin } from '../core/access/ownerOrAdmin'
export * from '../auth'
export { canAccessAdmin as checkCanAccessAdmin } from '../auth/roleChecks'

// ── 7. Field Builders & Locales ──────────────────────────────────────────────
export { buttonField } from '../core/fields/button.field'
export { colourPickerField } from '../core/fields/colourPicker.field'
export {
  countryField,
  CountryField,
  countryFieldOptions,
  type CountryFieldOptions,
} from '../core/fields/country.field'
export {
  getTimezoneSelectOptions,
  timezoneOptions,
  DEFAULT_TIMEZONE,
} from '../core/static/timezones'
export { currencyField, type CurrencyFieldOptions } from '../core/fields/currency.field'
export { iconField } from '../core/fields/icon.field'
export {
  pasteTextField,
  PASTE_TEXT_FIELD_COMPONENT,
  type PasteTextFieldOptions,
} from '../core/fields/pasteText.field'
export { link } from '../core/fields/link.field'
export { linkGroup } from '../core/fields/linkGroup'
export {
  phoneField,
  telephoneField,
  TelephoneField,
  type PhoneFieldOptions,
  type PhoneFieldConfig,
} from '../core/fields/phone.field'
export {
  validatePhoneNumber,
  formatPhoneNumber,
  getPhoneInfo,
  isPhoneTypeMatching,
  type PhoneTypeFilter,
  type PhoneInfo,
  type ValidatePhoneOptions,
  type ValidatePhoneCustomErrors,
} from '../core/fields/phoneValidation'
export {
  fieldLabels,
  buttonFieldLocales,
  buttonfieldLocales,
  currencyFieldLocales,
  currencyfieldLocales,
  editableImageFieldLocales,
  editableImagefieldLocales,
  iconFieldLocales,
  iconfieldLocales,
  pasteTextFieldLocales,
  linkFieldLocales,
  linkfieldLocales,
  colourPickerFieldLocales,
  countryFieldLocales,
  phoneFieldLocales,
  phonefieldLocales,
} from '../core/fields/fields.locales'

// ── 8. Payload Collection Hooks ──────────────────────────────────────────────
export { formatMediaUrl } from '../core/hooks/formatMediaUrl'
export { populatePublishedAt } from '../core/hooks/populatePublishedAt'
export { generateSlugBeforeValidate } from '../core/hooks/generateSlugBeforeValidate'
export { revalidateRedirects } from '../core/hooks/revalidateRedirects'
export {
  ensureUniqueUploadFilenameBeforeOperation,
  ensureUniqueUploadFilenameBeforeValidate,
  withUniqueUploadFilename,
  getUniqueFilenameForCollection,
  filenameExistsInCollection,
  splitFilename,
  formatSuffixFilename,
} from '../core/hooks/ensureUniqueUploadFilename'

// ── 9. Media & Upload Generators ────────────────────────────────────────────
export {
  createAsaasUploadCollection,
  type CreateAsaasUploadCollectionOptions,
} from '../core/media/createAsaasUploadCollection'
export {
  normalizeMediaRootFolder,
  getMediaRootFolder,
  applyMediaRootToPrefix,
  resolveDefaultS3Prefix,
  applyMediaRootToStaticDir,
  withMediaRootStaticDir,
} from '../core/media/mediaRootFolder'
export {
  withMediaPreview,
  createMediaPreviewField,
  createMediaFilenameField,
  getMediaType,
  getOfficeSubtype,
  OfficeDocumentViewer,
  TextCodeViewer,
  resolvePreviewMediaUrl,
  formatFileSize,
  type MediaItemDoc,
  type MediaType,
  type OfficeSubtype,
  type OfficeDocumentViewerProps,
  type TextCodeViewerProps,
} from '../admin/components/media-preview'

// ── 10. Admin Visibility & Module Hiding ─────────────────────────────────────
export {
  MODULE_VISIBILITY_MAPPINGS,
  createHideChecker,
  filterBlocksInFields,
  applyAdminVisibilityToCollections,
  applyAdminVisibilityToGlobals,
  applyAdminVisibilityToDashboard,
  resolveUser,
  normalizeRoleName,
  isRoleMatch,
  normalizeRoleVisibilityConfig,
  extractRoleVisibilityConfig,
  createRoleVisibilityEvaluator,
  type HidePredicate,
  type ModuleVisibilityMapping,
  type RoleAdminVisibilityOptions,
  type RoleVisibilityMap,
  type AdminRoleVisibilityConfig,
  type NormalizedRoleVisibility,
  type RoleVisibilityEvaluator,
} from './adminVisibility'

// ── 11. Middleware (Rate Limiting, Security) ─────────────────────────────────
export {
  // Core Rate Limiting
  checkRateLimit,
  consumeRateLimit,
  resetRateLimit,
  configureRateLimiter,
  setRateLimitStore,
  // Rate Limiter Factory
  createRateLimiter,
  RateLimiters,
  // Action & Handler Wrappers
  rateLimitAction,
  rateLimitedHandler,
  withRateLimit,
  // Utilities
  getClientIp,
  defaultKeyGenerator,
  getRateLimitHeaders,
  // Store Implementations
  InMemoryRateLimitStore,
  // Types
  type RateLimitResult,
  type RateLimitOptions,
  type RateLimitStore,
  type RateLimiterConfig,
} from '../core/middleware/rateLimiter'

// ── 12. Error Classes & Validation ───────────────────────────────────────────
export {
  // Error Classes
  AsaasError,
  AsaasConfigurationError,
  AsaasAuthorizationError,
  AsaasValidationError,
  AsaasPaymentError,
  AsaasLicenseError,
  AsaasRateLimitError,
  AsaasErrorCodes,
  // Error Utilities
  getErrorMessage,
  withAsaasErrorHandling,
  isAsaasErrorOfType,
  // Error Types
  type AsaasErrorCode,
  type AsaasErrorContext,
} from '../core/errors'

export {
  // Validation Functions
  validateAsaasOptions,
  assertValidAsaasOptions,
  formatZodErrors,
  createLazyValidator,
  validateOption,
  // Schema & Types
  AsaasPluginOptionsSchema,
  type OptionsValidationResult,
  type AsaasPluginOptionsInput,
  type AsaasPluginOptionsOutput,
} from '../core/validation/optionsSchema'

// ── 13. Collection & Global Overrides ────────────────────────────────────────
export {
  // Override Application Functions
  applyCollectionOverrides,
  applyGlobalOverrides,
  applyFieldOverrides,
  // Utility Functions
  getOverridableCollections,
  getOverridableGlobals,
  getOverridableFields,
  logAppliedOverrides,
  // Types
  type CollectionOverride,
  type GlobalOverride,
  type FieldOverride,
  type CollectionOverridesMap,
  type GlobalOverridesMap,
  type FieldOverridesMap,
} from '../core/overrides'

// ── 14. Module Options ───────────────────────────────────────────────────────
export {
  // Content Module
  resolveContentModuleOptions,
  getContentHiddenCollections,
  getContentHiddenBlocks,
  isContentModuleOptions,
  defaultContentModuleOptions,
  // Theme Module
  resolveThemeModuleOptions,
  getThemeHiddenGlobals,
  isThemeModuleOptions,
  defaultThemeModuleOptions,
  // Types
  type ContentModuleOptions,
  type ThemeModuleOptions,
} from '../core/modules'

// ── 15. Admin Slot Injection ─────────────────────────────────────────────────
export {
  // Configuration
  configureAdminSlots,
  getAdminSlots,
  clearAdminSlots,
  // Individual Registrations
  registerDashboardWidget,
  registerCollectionAction,
  registerDocumentSidebar,
  registerGlobalSlot,
  // Retrieval Helpers
  getDashboardWidgets,
  getDashboardSidebar,
  getCollectionActions,
  getDocumentSidebar,
  getGlobalSlots,
  getNavigationTop,
  getNavigationBottom,
  getHeaderSlots,
  getFooterSlots,
  // Utilities
  filterSlotItems,
  prepareSlotItems,
  // Types
  type AdminSlotInjection,
  type SlotItem,
  type SlotComponent,
  type DashboardWidgetProps,
  type CollectionActionProps,
  type DocumentSidebarProps,
  type GlobalSlotProps,
  type NavigationSlotProps,
} from '../core/admin/slotRegistry'

// ============================================================================
// Feature Disabling System
// ============================================================================

/**
 * Admin features options for granular control over dashboard widgets,
 * navigation, and utility features.
 */
export {
  // Types
  type AdminFeaturesOptions,
  type DashboardWidgetOptions,
  type AdminNavigationOptions,
  type AdminUtilityOptions,
  type AnalyticsModuleOptions,
  type EcommerceModuleOptions,
  type ReservationsModuleOptions,
  type AccountsModuleOptions,

  // Defaults
  defaultDashboardWidgets,
  defaultAdminNavigation,
  defaultAdminUtilities,
  defaultAnalyticsFeatures,
  defaultEcommerceFeatures,
  defaultEcommerceAdmin,

  // Resolution functions
  resolveAdminFeaturesOptions,
  resolveAnalyticsModuleOptions,
  resolveEcommerceModuleOptions,
  resolveReservationsModuleOptions,
  resolveAccountsModuleOptions,

  // Hidden items extraction
  getDisabledWidgetSlugs,
  getEnabledWidgetSlugs,
  getAnalyticsHiddenCollections,
  getEcommerceHiddenCollections,
  getReservationsHiddenCollections,

  // Type guards
  isAnalyticsModuleOptions,
  isEcommerceModuleOptions,
  isReservationsModuleOptions,
  isAccountsModuleOptions,
} from '../core/features'

/**
 * Admin config builder functions for creating feature-aware admin configurations.
 */
export {
  buildAdminConfig,
  buildAdminComponents,
  buildAdminDashboard,
  buildDashboardWidgets,
  buildDefaultLayout,
  isWidgetEnabled,
  isNavigationEnabled,
  isUtilityEnabled,
} from '../core/features/adminConfigBuilder'

// ── URL Resolution ─────────────────────────────────────────────────────────────
export {
  getPageUrls,
  getPageUrl,
  invalidatePageUrlsCache,
  type PageUrls,
} from '../core/services/pageUrls.service'
export {
  usePageUrls,
  useOptionalPageUrls,
  usePageUrl,
  PageUrlsContext,
} from '../core/hooks/usePageUrls'
export { PageUrlsProvider } from '../core/providers/PageUrlsProvider'

// ── Block Registry ──────────────────────────────────────────────────────────
export {
  registerBlock,
  hideBlock,
  showBlock,
  isBlockHidden,
  getHiddenBlockSlugs,
  getBlock,
  getAllBlocks,
  getVisibleBlocks,
  getBlocksByCategory,
  type BlockRegistryEntry,
  type BlockCategory,
} from '../blocks/registry'

// ── Plugin Extension API ────────────────────────────────────────────────────
export {
  extendAsaasPlugin,
  getComponentOverride,
  type AsaasPluginExtension,
} from '../core/extensibility'

// ── Admin Date Display Utilities ────────────────────────────────────────────
export {
  ADMIN_DATE_DISPLAY_PREFERENCE_KEY,
  ADMIN_DATE_DISPLAY_COOKIE,
  ADMIN_DATE_DISPLAY_EVENT,
  ADMIN_DATE_LOCALE_OPTIONS,
  ADMIN_DATE_FORMAT_OPTIONS,
  normalizeAdminDateDisplayPref,
  parseAdminDateDisplayCookie,
  serializeAdminDateDisplayCookie,
  resolveEffectiveDateLocale,
  resolveEffectiveDateFnsPattern,
  mapLocaleToPayloadDateFNSKey,
  formatAdminDate,
  type AdminDateDisplayPreference,
  type AdminDateDisplayOptionConfig,
  type AdminDateFormatMode,
  type AdminDateSelectOption,
} from '../core/utils/adminDateDisplay'
