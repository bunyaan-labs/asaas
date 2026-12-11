// Frontend real-time client exports.
// Import from '@bunyaan/payload-realtime/react' in your app.
//
// This export path has ZERO dependency on Payload CMS.
// It only requires React and pusher-js (peer dependency).

export { NotificationProvider, useNotificationContext } from '../realtime/NotificationProvider'
export { useConnectionStatus } from '../realtime/useConnectionStatus'
export { useNotifications } from '../realtime/useNotifications'
export { usePresence } from '../realtime/usePresence'
export { useTypingIndicator } from '../realtime/useTypingIndicator'
export {
  usePushSubscription,
  type UsePushSubscriptionOptions,
  type UsePushSubscriptionResult,
} from '../realtime/usePushSubscription'
export { LiveIndicator } from '../realtime/LiveIndicator'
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

export type {
  ConnectionStatus,
  NotificationClientConfig,
  NotificationMessage,
  UseNotificationsOptions,
} from '../realtime/types'
