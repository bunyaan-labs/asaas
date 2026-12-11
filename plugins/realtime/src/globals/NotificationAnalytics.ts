import type { GlobalConfig } from 'payload'
import { createDefaultIsAdmin, isRequestAdmin, type IsAdminCheck } from '../utils/roles'

/**
 * Options for creating the Usage & Analytics global view in the Payload Admin sidebar.
 */
export interface NotificationAnalyticsOptions {
  /**
   * The global slug used for sidebar routing (`/admin/globals/notification-analytics`).
   * @default 'notification-analytics'
   */
  slug?: string

  /**
   * Custom predicate returning `true` when the user holds admin privileges.
   * Defaults to checking the `'admin'` role.
   */
  isAdmin?: IsAdminCheck

  /**
   * Admin sidebar group label. Matches the Notifications group by default.
   * @default { en: 'Notifications', ar: 'الإشعارات' }
   */
  adminGroup?: { en: string; ar: string } | string

  /**
   * Override the client component path rendered for this global view.
   * @default '@bunyaan/payload-realtime/admin/UsageAnalyticsPageView#UsageAnalyticsPageView'
   */
  viewComponent?: string
}

/**
 * Creates a Payload Global entry with `fields: []` and a custom full-page root view,
 * surfacing "Usage & Analytics" cleanly inside the Notifications sidebar navigation group.
 */
export function createNotificationAnalyticsGlobal(
  options: NotificationAnalyticsOptions = {},
): GlobalConfig {
  const {
    slug = 'notification-analytics',
    isAdmin,
    adminGroup = { en: 'Notifications', ar: 'الإشعارات' },
    viewComponent = '@bunyaan/payload-realtime/admin/UsageAnalyticsPageView#UsageAnalyticsPageView',
  } = options

  const fallbackAdminCheck = isAdmin ?? createDefaultIsAdmin()

  return {
    slug,
    label: {
      en: 'Usage & Analytics',
      ar: 'الاستخدام والتحليلات',
    },
    access: {
      read: ({ req }) => isRequestAdmin(req, fallbackAdminCheck),
      update: ({ req }) => isRequestAdmin(req, fallbackAdminCheck),
    },
    admin: {
      group: adminGroup,
      components: {
        views: {
          edit: {
            root: {
              Component: viewComponent,
            },
          },
        },
      },
    },
    fields: [],
  }
}

export default createNotificationAnalyticsGlobal
