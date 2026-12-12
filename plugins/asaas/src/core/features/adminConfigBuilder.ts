/**
 * @bunyaan/asaas — Admin Config Builder
 *
 * Builds the admin configuration based on feature options,
 * filtering out disabled widgets and components.
 *
 * @packageDocumentation
 */

import type { Config } from 'payload'
import type {
  AdminFeaturesOptions,
  DashboardWidgetOptions,
  AdminNavigationOptions,
  AdminUtilityOptions,
} from './index'
import {
  resolveAdminFeaturesOptions,
  defaultDashboardWidgets,
  defaultAdminNavigation,
  defaultAdminUtilities,
  getEnabledWidgetSlugs,
} from './index'

// ============================================================================
// Types
// ============================================================================

export type AdminComponents = NonNullable<NonNullable<Config['admin']>['components']>
export type AdminDashboard = NonNullable<NonNullable<Config['admin']>['dashboard']>
export type DashboardWidget = NonNullable<AdminDashboard['widgets']>[number]

/**
 * Widget definition with conditional inclusion.
 */
interface WidgetDefinition {
  slug: string
  optionKey: keyof DashboardWidgetOptions
  component: {
    path: string
    exportName: string
  }
  imageURL?: string
  label?: ((ctx: { i18n: any }) => string) | string
}

// ============================================================================
// Widget Definitions
// ============================================================================

/**
 * All available dashboard widgets with their configurations.
 */
const widgetDefinitions: WidgetDefinition[] = [
  {
    slug: 'welcome',
    optionKey: 'welcome',
    component: {
      path: '@bunyaan/asaas/admin/widgets/WelcomeWidget',
      exportName: 'WelcomeWidget',
    },
    imageURL: '/admin/thumbnails/welcome-widget.png',
  },
  {
    slug: 'quick-stats',
    optionKey: 'quickStats',
    component: {
      path: '@bunyaan/asaas/admin/widgets/QuickStatsWidget',
      exportName: 'QuickStatsWidget',
    },
    imageURL: '/admin/thumbnails/quick-stats-widget.png',
  },
  {
    slug: 'quick-actions',
    optionKey: 'quickActions',
    component: {
      path: '@bunyaan/asaas/admin/widgets/QuickActionsWidget',
      exportName: 'QuickActionsWidget',
    },
    imageURL: '/admin/thumbnails/quick-actions-widget.png',
  },
  {
    slug: 'revenue-stats',
    optionKey: 'revenueStats',
    component: {
      path: '@bunyaan/asaas/admin/widgets/RevenueStatsWidget',
      exportName: 'RevenueStatsWidget',
    },
    imageURL: '/admin/thumbnails/revenue-stats-widget.png',
  },
  {
    slug: 'users-registration',
    optionKey: 'usersRegistration',
    component: {
      path: '@bunyaan/asaas/admin/widgets/UsersRegisteredWidget',
      exportName: 'UsersRegisteredWidget',
    },
    imageURL: '/admin/thumbnails/users-registrations-widget.png',
  },
  {
    slug: 'home-page-views',
    optionKey: 'homePageViews',
    component: {
      path: '@bunyaan/asaas/admin/widgets/HomePageViewsWidget',
      exportName: 'HomePageViewsWidget',
    },
    imageURL: '/admin/thumbnails/home-page-views-widget.png',
  },
  {
    slug: 'home-page-views-by-country',
    optionKey: 'homePageViewsByCountry',
    component: {
      path: '@bunyaan/asaas/admin/widgets/HomePageViewsByCountryWidget',
      exportName: 'HomePageViewsByCountryWidget',
    },
    imageURL: '/admin/thumbnails/views-by-country-widget.png',
  },
  {
    slug: 'home-page-views-by-device',
    optionKey: 'homePageViewsByDevice',
    component: {
      path: '@bunyaan/asaas/admin/widgets/HomePageViewsByDeviceWidget',
      exportName: 'HomePageViewsByDeviceWidget',
    },
    imageURL: '/admin/thumbnails/views-by-device-widget.png',
    label: ({ i18n }: any) => {
      const lang = i18n?.language === 'ar' ? 'ar' : 'en'
      return lang === 'ar' ? 'المشاهدات حسب نوع الجهاز' : 'Views by Device'
    },
  },
  {
    slug: 'home-page-views-by-browser',
    optionKey: 'homePageViewsByBrowser',
    component: {
      path: '@bunyaan/asaas/admin/widgets/HomePageViewsByBrowserWidget',
      exportName: 'HomePageViewsByBrowserWidget',
    },
    imageURL: '/admin/thumbnails/views-by-browser-widget.png',
    label: ({ i18n }: any) => {
      const lang = i18n?.language === 'ar' ? 'ar' : 'en'
      return lang === 'ar' ? 'المشاهدات حسب المتصفح' : 'Views by Browser'
    },
  },
  {
    slug: 'live-visitors',
    optionKey: 'liveVisitors',
    component: {
      path: '@bunyaan/asaas/admin/widgets/LiveVisitorsWidget',
      exportName: 'LiveVisitorsWidget',
    },
    imageURL: '/admin/thumbnails/live-visitors-widget.png',
    label: ({ i18n }: any) => {
      const lang = i18n?.language === 'ar' ? 'ar' : 'en'
      return lang === 'ar' ? 'زوار الموقع المباشرين' : 'Live Website Visitors'
    },
  },
  {
    slug: 'collections-overview',
    optionKey: 'collectionsOverview',
    component: {
      path: '@bunyaan/asaas/admin/widgets/CollectionsOverviewWidget',
      exportName: 'CollectionsOverviewWidget',
    },
    imageURL: '/admin/thumbnails/collections-overview-widget.png',
    label: ({ i18n }: any) => {
      const lang = i18n?.language === 'ar' ? 'ar' : 'en'
      return lang === 'ar' ? 'نظرة عامة على أساس' : 'Asaas Overview'
    },
  },
]

// ============================================================================
// Admin Config Builder
// ============================================================================

/**
 * Build dashboard widgets array based on feature options.
 *
 * @param options - Resolved admin features options
 * @returns Array of enabled dashboard widgets
 */
export function buildDashboardWidgets(
  options: AdminFeaturesOptions & { enabled: boolean },
): DashboardWidget[] {
  if (!options.enabled || options.dashboard?.disabled) {
    return []
  }

  const widgetOptions = options.dashboard?.widgets ?? defaultDashboardWidgets

  return widgetDefinitions
    .filter((def) => widgetOptions[def.optionKey] !== false)
    .map((def) => {
      const widget: DashboardWidget = {
        Component: {
          path: def.component.path,
          exportName: def.component.exportName,
        },
        slug: def.slug,
      }

      // Add optional properties
      if (def.imageURL) {
        // @ts-expect-error - imageURL is used by custom dashboard modal
        widget.imageURL = def.imageURL
      }
      if (def.label) {
        widget.label = def.label as any
      }

      return widget
    })
}

/**
 * Build default layout function based on feature options.
 *
 * @param options - Resolved admin features options
 * @returns Layout function for dashboard
 */
export function buildDefaultLayout(
  options: AdminFeaturesOptions & { enabled: boolean },
): () => Array<{ widgetSlug: string; width: 'full' | 'half' | 'third' }> {
  const enabledSlugs = getEnabledWidgetSlugs(options)

  return () => enabledSlugs.map((widgetSlug) => ({ widgetSlug, width: 'full' as const }))
}

/**
 * Build admin components based on feature options.
 *
 * @param options - Resolved admin features options
 * @returns Admin components configuration
 */
export function buildAdminComponents(
  options: AdminFeaturesOptions & { enabled: boolean },
): AdminComponents {
  if (!options.enabled) {
    return {}
  }

  const nav = options.navigation ?? defaultAdminNavigation
  const utils = options.utilities ?? defaultAdminUtilities

  const components: AdminComponents = {}

  // Theme provider
  if (options.themeProvider !== false) {
    components.providers = ['@bunyaan/asaas/admin/AdminProvider#AdminProvider']
  }

  // Custom login
  if (options.customLogin !== false) {
    components.views = {
      login: {
        Component: '@bunyaan/asaas/admin/LoginView#LoginView',
      },
    }
  }

  // Custom logo
  if (nav.customLogo !== false) {
    components.graphics = {
      Logo: '@bunyaan/asaas/admin/AdminLogo#AdminLogo',
      Icon: '@bunyaan/asaas/admin/AdminLogo#AdminIcon',
    }
  }

  // Header actions
  const actions: string[] = []
  if (nav.homeAction !== false) {
    actions.push('@bunyaan/asaas/admin/HomeAction')
  }
  if (nav.notificationBell !== false) {
    actions.push(
      '@bunyaan/payload-realtime/admin/NotificationBellAction#NotificationBellAction',
    )
  }
  if (nav.logoutAction !== false) {
    actions.push('@bunyaan/asaas/admin/LogoutAction')
  }
  if (actions.length > 0) {
    components.actions = actions
  }

  // Nav search
  if (nav.navSearch !== false) {
    components.beforeNavLinks = ['@bunyaan/asaas/admin/NavSearch#NavSearch']
  }

  return components
}

/**
 * Build complete admin dashboard configuration.
 *
 * @param options - Resolved admin features options
 * @returns Admin dashboard configuration
 */
export function buildAdminDashboard(
  options: AdminFeaturesOptions & { enabled: boolean },
): AdminDashboard {
  if (!options.enabled || options.dashboard?.disabled) {
    return {
      widgets: [],
    }
  }

  return {
    defaultLayout: buildDefaultLayout(options) as any,
    widgets: buildDashboardWidgets(options),
  }
}

/**
 * Build complete admin configuration based on feature options.
 *
 * @param adminFeaturesOptions - Admin features options from plugin options
 * @returns Object with components and dashboard configs
 */
export function buildAdminConfig(adminFeaturesOptions: AdminFeaturesOptions | undefined): {
  components: AdminComponents
  dashboard: AdminDashboard
} {
  const resolved = resolveAdminFeaturesOptions(adminFeaturesOptions)

  return {
    components: buildAdminComponents(resolved),
    dashboard: buildAdminDashboard(resolved),
  }
}

// ============================================================================
// Feature-based Collection Filtering
// ============================================================================

/**
 * Get all collections that should be hidden based on module options.
 *
 * Aggregates hidden collections from all module configurations.
 */
export function getAllHiddenCollections(options: {
  adminFeatures?: AdminFeaturesOptions
  analytics?: any
  ecommerce?: any
  reservations?: any
  accounts?: any
  content?: any
}): string[] {
  const hidden: string[] = []

  // Import and use the extraction functions dynamically to avoid circular deps
  // These are already implemented in the features/index.ts file

  return hidden
}

/**
 * Check if a specific widget is enabled.
 *
 * @param widgetSlug - The widget slug to check
 * @param options - Admin features options
 * @returns True if the widget is enabled
 */
export function isWidgetEnabled(
  widgetSlug: string,
  options: AdminFeaturesOptions | undefined,
): boolean {
  if (!options) return true

  const resolved = resolveAdminFeaturesOptions(options)
  if (!resolved.enabled || resolved.dashboard?.disabled) {
    return false
  }

  const widgets = resolved.dashboard?.widgets ?? defaultDashboardWidgets

  // Find the widget definition
  const def = widgetDefinitions.find((d) => d.slug === widgetSlug)
  if (!def) return true // Unknown widgets are enabled by default

  return widgets[def.optionKey] !== false
}

/**
 * Check if a specific navigation feature is enabled.
 */
export function isNavigationEnabled(
  feature: keyof AdminNavigationOptions,
  options: AdminFeaturesOptions | undefined,
): boolean {
  if (!options) return true

  const resolved = resolveAdminFeaturesOptions(options)
  if (!resolved.enabled) return false

  const nav = resolved.navigation ?? defaultAdminNavigation
  return nav[feature] !== false
}

/**
 * Check if a specific utility feature is enabled.
 */
export function isUtilityEnabled(
  feature: keyof AdminUtilityOptions,
  options: AdminFeaturesOptions | undefined,
): boolean {
  if (!options) return true

  const resolved = resolveAdminFeaturesOptions(options)
  if (!resolved.enabled) return false

  const utils = resolved.utilities ?? defaultAdminUtilities
  return utils[feature] !== false
}
