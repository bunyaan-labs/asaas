'use client'

/**
 * Client-side components for @bunyaan/payload-realtime.
 *
 * Import from '@bunyaan/payload-realtime/client' in your Next.js app.
 *
 * @example
 * ```ts
 * import { AdminLiveToast, NotificationDashboard } from '@bunyaan/payload-realtime/client'
 * ```
 */

export { NotificationDashboard } from '../components/NotificationDashboard/index'
export { AdminLiveToast } from '../components/AdminLiveToast'
export {
  RealtimeToastListener,
  LiveToastBanner,
  playNotificationChime,
  type RealtimeToastListenerProps,
  type LiveToastBannerProps,
  type DropdownAlertItem,
} from '../components/RealtimeToastListener'

// ─── Alerts UI & Admin Components ─────────────────────────────────────────────
export { AlertCard } from '../admin/AlertCard'
export type { AlertCardData, AlertCardProps } from '../admin/AlertCard'

export { AlertsWidget, AdminAlertsWidget } from '../admin/AlertsWidget'
export type { AlertsWidgetProps } from '../admin/AlertsWidget'

export { AlertsPageView, AdminAlertsPage } from '../admin/AlertsPageView'
export type { AlertsPageViewProps } from '../admin/AlertsPageView'

// ─── Omnichannel UI Components & Hooks ────────────────────────────────────────
export {
  PushNotificationToggle,
  type PushNotificationToggleProps,
} from '../components/PushNotificationToggle'
export {
  NotificationPreferencesForm,
  type NotificationPreferencesFormProps,
  type CategoryPreferenceRow,
  type QuietHoursState,
} from '../components/NotificationPreferencesForm'
export {
  NotificationBell,
  type NotificationBellProps,
  type NotificationBellAlert,
} from '../components/NotificationBell'
export {
  ConnectTelegramButton,
  useTelegramConnection,
  type ConnectTelegramButtonProps,
  type UseTelegramConnectionOptions,
  type UseTelegramConnectionResult,
} from '../components/ConnectTelegramButton'
export {
  usePushSubscription,
  type UsePushSubscriptionOptions,
  type UsePushSubscriptionResult,
} from '../realtime/usePushSubscription'

export { UsageAnalyticsPageView } from '../admin/UsageAnalyticsPageView'
export type { UsageAnalyticsPageViewProps } from '../admin/UsageAnalyticsPageView'
