/**
 * @bunyaan/asaas — Feature Disabling System
 *
 * Provides granular control over admin features, dashboard widgets,
 * analytics, and other platform capabilities. Allows developers to
 * easily hide or disable any unwanted features.
 *
 * @packageDocumentation
 */

// ============================================================================
// Admin Dashboard Widget Options
// ============================================================================

/**
 * Control which dashboard widgets are visible in the admin panel.
 *
 * All widgets are enabled by default. Set to `false` to hide.
 *
 * @example
 * ```ts
 * adminFeatures: {
 *   dashboard: {
 *     widgets: {
 *       welcome: true,
 *       quickStats: false,       // Hide quick stats
 *       liveVisitors: false,     // Hide live visitors map
 *       revenueStats: false,     // Hide revenue widget
 *     },
 *   },
 * }
 * ```
 */
export interface DashboardWidgetOptions {
  /** Welcome message widget */
  welcome?: boolean
  /** Quick statistics overview (users, orders, revenue) */
  quickStats?: boolean
  /** Recent system alerts widget */
  alerts?: boolean
  /** Quick action buttons (add page, add product, etc.) */
  quickActions?: boolean
  /** Revenue statistics chart (ecommerce) */
  revenueStats?: boolean
  /** User registration statistics */
  usersRegistration?: boolean
  /** Page views analytics chart */
  homePageViews?: boolean
  /** Page views by country map */
  homePageViewsByCountry?: boolean
  /** Page views by device type chart */
  homePageViewsByDevice?: boolean
  /** Page views by browser chart */
  homePageViewsByBrowser?: boolean
  /** Live visitors world map */
  liveVisitors?: boolean
  /** Collections overview grid */
  collectionsOverview?: boolean
  /** Booking/reservation widget (from payload-reserve) */
  reservations?: boolean
  /** Multisites Network Hub overview widget (from @bunyaan/payload-multisites) */
  multisitesNetworkOverview?: boolean
}

/**
 * Control admin navigation and header features.
 */
export interface AdminNavigationOptions {
  /** Search box in navigation sidebar */
  navSearch?: boolean
  /** Notification bell in header */
  notificationBell?: boolean
  /** Home button in header */
  homeAction?: boolean
  /** Logout button in header */
  logoutAction?: boolean
  /** Custom admin logo */
  customLogo?: boolean
  /** Scroll position restoration */
  scrollRestoration?: boolean
}

/**
 * Control admin utility features.
 */
export interface AdminUtilityOptions {
  /** Database seeding button */
  seedDatabase?: boolean
  /** Sitemap generation button */
  generateSitemap?: boolean
  /** Favicon uploader field */
  faviconUploader?: boolean
  /** Document header back button */
  docHeaderBackButton?: boolean
  /** Frontend admin bar (for live editing) */
  adminBar?: boolean
}

/**
 * Complete admin features configuration.
 *
 * Controls dashboard widgets, navigation elements, and utility features.
 *
 * @example
 * ```ts
 * asaasPlugin({
 *   adminFeatures: {
 *     dashboard: {
 *       widgets: {
 *         liveVisitors: false,      // Disable live visitors map
 *         homePageViewsByCountry: false,  // Disable geo analytics
 *       },
 *     },
 *     navigation: {
 *       navSearch: true,
 *     },
 *     utilities: {
 *       seedDatabase: false,  // Hide seed button in production
 *     },
 *   },
 * })
 * ```
 */
export interface AdminFeaturesOptions {
  /**
   * Disable all admin customizations.
   * When true, uses Payload's default admin UI.
   * @default false
   */
  disabled?: boolean

  /**
   * Dashboard configuration.
   */
  dashboard?: {
    /**
     * Disable the custom dashboard entirely.
     * When true, uses Payload's default dashboard.
     * @default false
     */
    disabled?: boolean

    /**
     * Control individual dashboard widgets.
     */
    widgets?: DashboardWidgetOptions

    /**
     * Custom default layout for the dashboard.
     * Array of widget slugs in display order.
     * If not provided, uses the default layout with enabled widgets.
     */
    defaultLayout?: string[]
  }

  /**
   * Navigation and header options.
   */
  navigation?: AdminNavigationOptions

  /**
   * Utility features (buttons, uploaders, etc.).
   */
  utilities?: AdminUtilityOptions

  /**
   * Custom login page.
   * Set to false to use Payload's default login.
   * @default true
   */
  customLogin?: boolean

  /**
   * Admin theme provider (CSS variables, dark mode, etc.).
   * Set to false to disable.
   * @default true
   */
  themeProvider?: boolean
}

// ============================================================================
// Analytics Module Options
// ============================================================================

/**
 * Granular analytics feature controls.
 *
 * @example
 * ```ts
 * modules: {
 *   analytics: {
 *     features: {
 *       pageViews: true,
 *       liveVisitors: false,     // Disable live tracking
 *       geoTracking: false,      // Disable country tracking
 *       deviceTracking: true,
 *       browserTracking: false,
 *     },
 *     collections: {
 *       pageViews: true,
 *       liveVisitors: false,
 *     },
 *   },
 * }
 * ```
 */
export interface AnalyticsModuleOptions {
  /**
   * Disable the entire Analytics module.
   * @default false
   */
  disabled?: boolean

  /**
   * Enable/disable specific analytics features.
   */
  features?: {
    /** Track page views */
    pageViews?: boolean
    /** Track visitors by country (geo IP lookup) */
    geoTracking?: boolean
    /** Track device types (mobile, tablet, desktop) */
    deviceTracking?: boolean
    /** Track browser types (Chrome, Firefox, Safari, etc.) */
    browserTracking?: boolean
    /** Real-time live visitor tracking with SSE */
    liveVisitors?: boolean
    /** Track referrer sources */
    referrerTracking?: boolean
  }

  /**
   * Enable/disable analytics collections.
   */
  collections?: {
    /** Page views collection */
    pageViews?: boolean
    /** Live visitors collection */
    liveVisitors?: boolean
  }

  /**
   * Enable/disable analytics API endpoints.
   */
  endpoints?: {
    /** Page views stats endpoint */
    pageViewsStats?: boolean
    /** Views by country endpoint */
    viewsByCountry?: boolean
    /** Views by device endpoint */
    viewsByDevice?: boolean
    /** Views by browser endpoint */
    viewsByBrowser?: boolean
    /** Live visitors SSE endpoint */
    liveVisitorsStream?: boolean
    /** Heartbeat endpoint for live tracking */
    heartbeat?: boolean
  }
}

// ============================================================================
// Ecommerce Module Options
// ============================================================================

/**
 * Granular ecommerce feature controls.
 *
 * @example
 * ```ts
 * modules: {
 *   ecommerce: {
 *     features: {
 *       products: true,
 *       orders: true,
 *       cart: true,
 *       checkout: true,
 *       reviews: false,        // Disable product reviews
 *       wishlist: false,       // Disable wishlist feature
 *       bulkEditor: false,     // Disable bulk product editor
 *       productImport: false,  // Disable CSV import
 *     },
 *   },
 * }
 * ```
 */
export interface EcommerceModuleOptions {
  /**
   * Disable the entire eCommerce module.
   * @default false
   */
  disabled?: boolean

  /**
   * Custom ordering for eCommerce collections in the admin sidebar navigation and dashboard.
   * Defaults to: `['products', 'orders', 'carts', 'variant-types', 'shipping-zones']`.
   */
  collectionOrder?: string[]

  /**
   * Enable/disable specific ecommerce features.
   */
  features?: {
    /** Products catalog */
    products?: boolean
    /** Product variants/options (size, color, etc.) */
    variants?: boolean
    /** Product categories */
    productCategories?: boolean
    /** Orders management */
    orders?: boolean
    /** Shopping cart */
    cart?: boolean
    /** Checkout process */
    checkout?: boolean
    /** Product reviews and ratings */
    reviews?: boolean
    /** Wishlist/favorites */
    wishlist?: boolean
    /** Coupons and discounts */
    coupons?: boolean
    /** Shipping methods */
    shipping?: boolean
    /** Tax calculations */
    taxes?: boolean
    /** Inventory tracking */
    inventory?: boolean
  }

  /**
   * Enable/disable ecommerce collections.
   */
  collections?: {
    products?: boolean
    productMedia?: boolean
    orders?: boolean
    orderItems?: boolean
    carts?: boolean
    reviews?: boolean
    wishlists?: boolean
    coupons?: boolean
    shippingMethods?: boolean
    taxRates?: boolean
  }

  /**
   * Enable/disable ecommerce admin features.
   */
  admin?: {
    /** Bulk product editor */
    bulkEditor?: boolean
    /** CSV/Excel product import */
    productImport?: boolean
    /** Revenue statistics widget */
    revenueStats?: boolean
    /** Product variants management UI */
    variantsManager?: boolean
    /** Refund processing UI */
    refundActions?: boolean
  }
}

// ============================================================================
// Reservations Module Options
// ============================================================================

/**
 * Granular reservations/booking feature controls.
 *
 * @example
 * ```ts
 * modules: {
 *   reservations: {
 *     features: {
 *       services: true,
 *       providers: true,
 *       bookings: true,
 *       calendar: true,
 *       reminders: false,    // Disable email/SMS reminders
 *       deposits: false,     // Disable deposit collection
 *     },
 *   },
 * }
 * ```
 */
export interface ReservationsModuleOptions {
  /**
   * Disable the entire Reservations module.
   * @default false
   */
  disabled?: boolean

  /**
   * Enable/disable specific reservation features.
   */
  features?: {
    /** Services catalog */
    services?: boolean
    /** Service providers/staff */
    providers?: boolean
    /** Booking management */
    bookings?: boolean
    /** Availability calendar */
    calendar?: boolean
    /** Blackout dates */
    blackoutDates?: boolean
    /** Booking reminders (email/SMS) */
    reminders?: boolean
    /** Deposit collection */
    deposits?: boolean
    /** Recurring appointments */
    recurring?: boolean
  }

  /**
   * Enable/disable reservation collections.
   */
  collections?: {
    services?: boolean
    providers?: boolean
    bookings?: boolean
    schedules?: boolean
    blackoutDates?: boolean
  }

  /**
   * Enable/disable admin features.
   */
  admin?: {
    /** Booking calendar widget */
    calendarWidget?: boolean
    /** Provider schedule manager */
    scheduleManager?: boolean
  }
}

// ============================================================================
// Accounts Module Options
// ============================================================================

/**
 * Granular accounts/authentication feature controls.
 *
 * @example
 * ```ts
 * modules: {
 *   accounts: {
 *     features: {
 *       registration: true,
 *       socialLogin: false,   // Disable OAuth providers
 *       passkeys: false,      // Disable biometric login
 *       twoFactor: true,
 *     },
 *   },
 * }
 * ```
 */
export interface AccountsModuleOptions {
  /**
   * Disable custom accounts features (uses Payload defaults).
   * @default false
   */
  disabled?: boolean

  /**
   * Enable/disable specific account features.
   */
  features?: {
    /** User registration */
    registration?: boolean
    /** Social login (OAuth providers) */
    socialLogin?: boolean
    /** Passkey/biometric authentication */
    passkeys?: boolean
    /** Two-factor authentication */
    twoFactor?: boolean
    /** Email verification */
    emailVerification?: boolean
    /** Password reset flow */
    passwordReset?: boolean
    /** User profiles */
    profiles?: boolean
    /** Account deletion */
    accountDeletion?: boolean
  }

  /**
   * Enable/disable admin features.
   */
  admin?: {
    /** User registration statistics widget */
    registrationStats?: boolean
    /** Custom login page */
    customLogin?: boolean
  }
}

// ============================================================================
// Default Options
// ============================================================================

/**
 * Default dashboard widget options (all enabled).
 */
export const defaultDashboardWidgets: Required<DashboardWidgetOptions> = {
  welcome: true,
  quickStats: true,
  alerts: true,
  quickActions: true,
  revenueStats: true,
  usersRegistration: true,
  homePageViews: true,
  homePageViewsByCountry: true,
  homePageViewsByDevice: true,
  homePageViewsByBrowser: true,
  liveVisitors: true,
  collectionsOverview: true,
  reservations: true,
  multisitesNetworkOverview: true,
}

/**
 * Default admin navigation options (all enabled).
 */
export const defaultAdminNavigation: Required<AdminNavigationOptions> = {
  navSearch: true,
  notificationBell: true,
  homeAction: true,
  logoutAction: true,
  customLogo: true,
  scrollRestoration: true,
}

/**
 * Default admin utility options (all enabled).
 */
export const defaultAdminUtilities: Required<AdminUtilityOptions> = {
  seedDatabase: true,
  generateSitemap: true,
  faviconUploader: true,
  docHeaderBackButton: true,
  adminBar: true,
}

/**
 * Default analytics features (all enabled).
 */
export const defaultAnalyticsFeatures: Required<NonNullable<AnalyticsModuleOptions['features']>> = {
  pageViews: true,
  geoTracking: true,
  deviceTracking: true,
  browserTracking: true,
  liveVisitors: true,
  referrerTracking: true,
}

/**
 * Default ecommerce features (all enabled).
 */
export const defaultEcommerceFeatures: Required<NonNullable<EcommerceModuleOptions['features']>> = {
  products: true,
  variants: true,
  productCategories: true,
  orders: true,
  cart: true,
  checkout: true,
  reviews: true,
  wishlist: true,
  coupons: true,
  shipping: true,
  taxes: true,
  inventory: true,
}

/**
 * Default ecommerce admin features (all enabled).
 */
export const defaultEcommerceAdmin: Required<NonNullable<EcommerceModuleOptions['admin']>> = {
  bulkEditor: true,
  productImport: true,
  revenueStats: true,
  variantsManager: true,
  refundActions: true,
}

// ============================================================================
// Resolution Functions
// ============================================================================

/**
 * Resolve admin features options with defaults.
 */
export function resolveAdminFeaturesOptions(
  options: AdminFeaturesOptions | undefined,
): AdminFeaturesOptions & { enabled: boolean } {
  if (options?.disabled === true) {
    return {
      disabled: true,
      enabled: false,
      dashboard: { disabled: true, widgets: {} },
      navigation: {},
      utilities: {},
      customLogin: false,
      themeProvider: false,
    }
  }

  return {
    disabled: false,
    enabled: true,
    dashboard: {
      disabled: options?.dashboard?.disabled ?? false,
      widgets: {
        ...defaultDashboardWidgets,
        ...options?.dashboard?.widgets,
      },
      defaultLayout: options?.dashboard?.defaultLayout,
    },
    navigation: {
      ...defaultAdminNavigation,
      ...options?.navigation,
    },
    utilities: {
      ...defaultAdminUtilities,
      ...options?.utilities,
    },
    customLogin: options?.customLogin ?? true,
    themeProvider: options?.themeProvider ?? true,
  }
}

/**
 * Resolve analytics module options with defaults.
 */
export function resolveAnalyticsModuleOptions(
  options: boolean | AnalyticsModuleOptions | undefined,
): AnalyticsModuleOptions & { enabled: boolean } {
  if (options === false || (typeof options === 'object' && options.disabled)) {
    return {
      disabled: true,
      enabled: false,
      features: {},
      collections: {},
      endpoints: {},
    }
  }

  const opts = typeof options === 'object' ? options : {}

  return {
    disabled: false,
    enabled: true,
    features: {
      ...defaultAnalyticsFeatures,
      ...opts.features,
    },
    collections: {
      pageViews: opts.collections?.pageViews ?? true,
      liveVisitors: opts.collections?.liveVisitors ?? true,
    },
    endpoints: {
      pageViewsStats: opts.endpoints?.pageViewsStats ?? true,
      viewsByCountry: opts.endpoints?.viewsByCountry ?? true,
      viewsByDevice: opts.endpoints?.viewsByDevice ?? true,
      viewsByBrowser: opts.endpoints?.viewsByBrowser ?? true,
      liveVisitorsStream: opts.endpoints?.liveVisitorsStream ?? true,
      heartbeat: opts.endpoints?.heartbeat ?? true,
    },
  }
}

/**
 * Resolve ecommerce module options with defaults.
 */
export function resolveEcommerceModuleOptions(
  options: boolean | EcommerceModuleOptions | undefined,
): EcommerceModuleOptions & { enabled: boolean } {
  if (options === false || (typeof options === 'object' && options.disabled)) {
    return {
      disabled: true,
      enabled: false,
      features: {},
      collections: {},
      admin: {},
    }
  }

  const opts = typeof options === 'object' ? options : {}

  return {
    disabled: false,
    enabled: true,
    features: {
      ...defaultEcommerceFeatures,
      ...opts.features,
    },
    collections: {
      products: opts.collections?.products ?? true,
      productMedia: opts.collections?.productMedia ?? true,
      orders: opts.collections?.orders ?? true,
      orderItems: opts.collections?.orderItems ?? true,
      carts: opts.collections?.carts ?? true,
      reviews: opts.collections?.reviews ?? true,
      wishlists: opts.collections?.wishlists ?? true,
      coupons: opts.collections?.coupons ?? true,
      shippingMethods: opts.collections?.shippingMethods ?? true,
      taxRates: opts.collections?.taxRates ?? true,
    },
    admin: {
      ...defaultEcommerceAdmin,
      ...opts.admin,
    },
    collectionOrder: opts.collectionOrder,
  }
}

/**
 * Resolve reservations module options with defaults.
 */
export function resolveReservationsModuleOptions(
  options: boolean | ReservationsModuleOptions | undefined,
): ReservationsModuleOptions & { enabled: boolean } {
  if (options === false || (typeof options === 'object' && options.disabled)) {
    return {
      disabled: true,
      enabled: false,
      features: {},
      collections: {},
      admin: {},
    }
  }

  const opts = typeof options === 'object' ? options : {}

  return {
    disabled: false,
    enabled: true,
    features: {
      services: opts.features?.services ?? true,
      providers: opts.features?.providers ?? true,
      bookings: opts.features?.bookings ?? true,
      calendar: opts.features?.calendar ?? true,
      blackoutDates: opts.features?.blackoutDates ?? true,
      reminders: opts.features?.reminders ?? true,
      deposits: opts.features?.deposits ?? true,
      recurring: opts.features?.recurring ?? true,
    },
    collections: {
      services: opts.collections?.services ?? true,
      providers: opts.collections?.providers ?? true,
      bookings: opts.collections?.bookings ?? true,
      schedules: opts.collections?.schedules ?? true,
      blackoutDates: opts.collections?.blackoutDates ?? true,
    },
    admin: {
      calendarWidget: opts.admin?.calendarWidget ?? true,
      scheduleManager: opts.admin?.scheduleManager ?? true,
    },
  }
}

/**
 * Resolve accounts module options with defaults.
 */
export function resolveAccountsModuleOptions(
  options: boolean | AccountsModuleOptions | undefined,
): AccountsModuleOptions & { enabled: boolean } {
  if (options === false || (typeof options === 'object' && options.disabled)) {
    return {
      disabled: true,
      enabled: false,
      features: {},
      admin: {},
    }
  }

  const opts = typeof options === 'object' ? options : {}

  return {
    disabled: false,
    enabled: true,
    features: {
      registration: opts.features?.registration ?? true,
      socialLogin: opts.features?.socialLogin ?? true,
      passkeys: opts.features?.passkeys ?? true,
      twoFactor: opts.features?.twoFactor ?? true,
      emailVerification: opts.features?.emailVerification ?? true,
      passwordReset: opts.features?.passwordReset ?? true,
      profiles: opts.features?.profiles ?? true,
      accountDeletion: opts.features?.accountDeletion ?? true,
    },
    admin: {
      registrationStats: opts.admin?.registrationStats ?? true,
      customLogin: opts.admin?.customLogin ?? true,
    },
  }
}

// ============================================================================
// Hidden Items Extraction
// ============================================================================

/**
 * Widget slug mapping for dashboard.
 */
const widgetSlugMap: Record<keyof DashboardWidgetOptions, string> = {
  welcome: 'welcome',
  quickStats: 'quick-stats',
  alerts: 'alerts',
  quickActions: 'quick-actions',
  revenueStats: 'revenue-stats',
  usersRegistration: 'users-registration',
  homePageViews: 'home-page-views',
  homePageViewsByCountry: 'home-page-views-by-country',
  homePageViewsByDevice: 'home-page-views-by-device',
  homePageViewsByBrowser: 'home-page-views-by-browser',
  liveVisitors: 'live-visitors',
  collectionsOverview: 'collections-overview',
  reservations: 'reservations',
  multisitesNetworkOverview: 'multisites-network-overview',
}

/**
 * Get disabled dashboard widget slugs.
 */
export function getDisabledWidgetSlugs(
  options: AdminFeaturesOptions & { enabled: boolean },
): string[] {
  if (!options.enabled || options.dashboard?.disabled) {
    return Object.values(widgetSlugMap)
  }

  const disabled: string[] = []
  const widgets = options.dashboard?.widgets ?? {}

  for (const [key, slug] of Object.entries(widgetSlugMap)) {
    if (widgets[key as keyof DashboardWidgetOptions] === false) {
      disabled.push(slug)
    }
  }

  return disabled
}

/**
 * Get enabled dashboard widget slugs in order.
 */
export function getEnabledWidgetSlugs(
  options: AdminFeaturesOptions & { enabled: boolean },
): string[] {
  if (!options.enabled || options.dashboard?.disabled) {
    return []
  }

  // If custom layout provided, filter by enabled widgets
  if (options.dashboard?.defaultLayout) {
    const disabled = new Set(getDisabledWidgetSlugs(options))
    return options.dashboard.defaultLayout.filter((slug) => !disabled.has(slug))
  }

  // Default layout order
  const defaultOrder = [
    'welcome',
    'quick-stats',
    'quick-actions',
    'revenue-stats',
    'home-page-views',
    'users-registration',
    'home-page-views-by-country',
    'home-page-views-by-device',
    'home-page-views-by-browser',
    'live-visitors',
    'collections-overview',
  ]

  const disabled = new Set(getDisabledWidgetSlugs(options))
  return defaultOrder.filter((slug) => !disabled.has(slug))
}

/**
 * Get hidden collections based on analytics options.
 */
export function getAnalyticsHiddenCollections(
  options: AnalyticsModuleOptions & { enabled: boolean },
): string[] {
  if (!options.enabled) {
    return ['page-views', 'pageViews', 'live-visitors', 'liveVisitors']
  }

  const hidden: string[] = []

  if (options.collections?.pageViews === false) {
    hidden.push('page-views', 'pageViews')
  }
  if (options.collections?.liveVisitors === false) {
    hidden.push('live-visitors', 'liveVisitors')
  }

  return hidden
}

/**
 * Get hidden collections based on ecommerce options.
 */
export function getEcommerceHiddenCollections(
  options: EcommerceModuleOptions & { enabled: boolean },
): string[] {
  if (!options.enabled) {
    return [
      'products',
      'product-media',
      'productMedia',
      'orders',
      'order-items',
      'orderItems',
      'carts',
      'reviews',
      'wishlists',
      'coupons',
      'shipping-methods',
      'shippingMethods',
      'tax-rates',
      'taxRates',
    ]
  }

  const hidden: string[] = []
  const { collections } = options

  if (collections?.products === false) hidden.push('products')
  if (collections?.productMedia === false) hidden.push('product-media', 'productMedia')
  if (collections?.orders === false) hidden.push('orders')
  if (collections?.orderItems === false) hidden.push('order-items', 'orderItems')
  if (collections?.carts === false) hidden.push('carts')
  if (collections?.reviews === false) hidden.push('reviews')
  if (collections?.wishlists === false) hidden.push('wishlists')
  if (collections?.coupons === false) hidden.push('coupons')
  if (collections?.shippingMethods === false) hidden.push('shipping-methods', 'shippingMethods')
  if (collections?.taxRates === false) hidden.push('tax-rates', 'taxRates')

  return hidden
}

/**
 * Get hidden collections based on reservations options.
 */
export function getReservationsHiddenCollections(
  options: ReservationsModuleOptions & { enabled: boolean },
): string[] {
  if (!options.enabled) {
    return ['services', 'providers', 'bookings', 'schedules', 'blackout-dates', 'blackoutDates']
  }

  const hidden: string[] = []
  const { collections } = options

  if (collections?.services === false) hidden.push('services')
  if (collections?.providers === false) hidden.push('providers')
  if (collections?.bookings === false) hidden.push('bookings')
  if (collections?.schedules === false) hidden.push('schedules')
  if (collections?.blackoutDates === false) hidden.push('blackout-dates', 'blackoutDates')

  return hidden
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Check if analytics options is a detailed config object.
 */
export function isAnalyticsModuleOptions(
  value: boolean | AnalyticsModuleOptions | undefined,
): value is AnalyticsModuleOptions {
  return typeof value === 'object' && value !== null
}

/**
 * Check if ecommerce options is a detailed config object.
 */
export function isEcommerceModuleOptions(
  value: boolean | EcommerceModuleOptions | undefined,
): value is EcommerceModuleOptions {
  return typeof value === 'object' && value !== null
}

/**
 * Check if reservations options is a detailed config object.
 */
export function isReservationsModuleOptions(
  value: boolean | ReservationsModuleOptions | undefined,
): value is ReservationsModuleOptions {
  return typeof value === 'object' && value !== null
}

/**
 * Check if accounts options is a detailed config object.
 */
export function isAccountsModuleOptions(
  value: boolean | AccountsModuleOptions | undefined,
): value is AccountsModuleOptions {
  return typeof value === 'object' && value !== null
}
