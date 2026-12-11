'use client'

/**
 * Admin components for @bunyaan/payload-realtime.
 *
 * Import from '@bunyaan/payload-realtime/admin' in your Next.js app or Payload config.
 */

export { AlertsWidget, AdminAlertsWidget } from '../admin/AlertsWidget'
export type { AlertsWidgetProps } from '../admin/AlertsWidget'

export { AlertsPageView, AdminAlertsPage } from '../admin/AlertsPageView'
export type { AlertsPageViewProps } from '../admin/AlertsPageView'

export { AlertCard } from '../admin/AlertCard'
export type { AlertCardData, AlertCardProps } from '../admin/AlertCard'

export { NotificationBellAction } from '../admin/NotificationBellAction'
export type {
  NotificationBellActionProps,
  DropdownAlertItem,
} from '../admin/NotificationBellAction'

export {
  PRIORITY_STYLES,
  PRIORITY_META,
  CLASSIFICATION_ICONS,
  resolveAdminLocale,
} from '../admin/constants'
export type { PriorityStyle } from '../admin/constants'

export { AlertsPagination } from '../admin/AlertsPagination'
export type { AlertsPaginationProps } from '../admin/AlertsPagination'

export { AlertsSkeleton, SkeletonAlertCard } from '../admin/AlertsSkeleton'
export type { AlertsSkeletonProps } from '../admin/AlertsSkeleton'

export { UserPickerField } from '../admin/UserPickerField'
export type { UserPickerFieldProps } from '../admin/UserPickerField'

export { UsageAnalyticsPageView } from '../admin/UsageAnalyticsPageView'
export type { UsageAnalyticsPageViewProps } from '../admin/UsageAnalyticsPageView'
