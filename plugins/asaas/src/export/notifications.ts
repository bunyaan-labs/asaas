/**
 * Notifications & Realtime Subsystem Exports
 *
 * Provides complete omnichannel notification dispatching (Email, SMS, WebSockets/Pusher),
 * templating, realtime event hooks, and live presence tracking — all re-exported from
 * `@bunyaan/payload-realtime` so downstream apps never need to import it directly.
 *
 * @example
 * ```ts
 * import {
 *   notify,
 *   notifyOrderPlaced,
 *   sendEmailForAdmins,
 *   createAfterChangeHook,
 *   getNotificationsConfig,
 * } from '@bunyaan/asaas/notifications'
 * ```
 */

// ── Plugin Factory ────────────────────────────────────────────────────────────
export { realtimePlugin } from '@bunyaan/payload-realtime'

// ── Core Dispatchers ──────────────────────────────────────────────────────────
export { notify, dispatchViaSaasGateway } from '@bunyaan/payload-realtime'
export { dispatchEvent, resolveTargets } from '@bunyaan/payload-realtime'

// ── Omnichannel Channel Dispatchers ───────────────────────────────────────────
export { dispatchEmail } from '@bunyaan/payload-realtime'
export { dispatchSMS } from '@bunyaan/payload-realtime'
export { dispatchRealtime } from '@bunyaan/payload-realtime'
export { dispatchDatabase } from '@bunyaan/payload-realtime'
export {
  dispatchPush,
  generateVapidKeys,
  buildVapidAuthHeader,
  encryptWebPushPayload,
} from '@bunyaan/payload-realtime'
export {
  dispatchApprise,
  dispatchWhatsApp,
  dispatchTelegram,
} from '@bunyaan/payload-realtime'
export {
  resolveAllowedChannels,
  isWithinQuietHours,
  dispatchOutboundWebhook,
  getPushServiceWorkerScript,
} from '@bunyaan/payload-realtime'
export {
  dispatchAlert,
  createAlert,
  addAlert,
  dispatchAdminAlert,
  createAdminAlerts,
  resolveAlerts,
  dismissAlert,
  markAlertsAsSeen,
  markAlertAsSeen,
  getUserAlerts,
  getUserAlertsPaginated,
  getUnseenAlertsCount,
} from '@bunyaan/payload-realtime'
export {
  dismissAlertAction,
  markAlertsAsSeenAction,
  markAlertAsSeenAction,
  getDropdownAlertsAction,
  getUnseenAlertsCountAction,
  getNotificationClientConfigAction,
  type NotificationClientConfig,
} from '@bunyaan/payload-realtime'

// ── Frontend Realtime React Hooks & Provider ──────────────────────────────────
export {
  NotificationProvider,
  useNotificationContext,
  useConnectionStatus,
  useNotifications,
  usePresence,
  useTypingIndicator,
  usePushSubscription,
  LiveIndicator,
} from '@bunyaan/payload-realtime/react'
export {
  NotificationDashboard,
  AdminLiveToast,
  RealtimeToastListener,
  LiveToastBanner,
  playNotificationChime,
  PushNotificationToggle,
  NotificationPreferencesForm,
  NotificationBell,
  ConnectTelegramButton,
  useTelegramConnection,
  type RealtimeToastListenerProps,
  type LiveToastBannerProps,
  type PushNotificationToggleProps,
  type NotificationPreferencesFormProps,
  type NotificationBellProps,
  type NotificationBellAlert,
  type ConnectTelegramButtonProps,
  type UseTelegramConnectionOptions,
  type UseTelegramConnectionResult,
} from '@bunyaan/payload-realtime/client'
export type {
  ConnectionStatus,
  NotificationMessage,
  UseNotificationsOptions,
  UsePushSubscriptionOptions,
  UsePushSubscriptionResult,
} from '@bunyaan/payload-realtime/react'

// ── Collection Hook Factories ─────────────────────────────────────────────────
export { createAfterChangeHook } from '@bunyaan/payload-realtime'
export { createAfterDeleteHook } from '@bunyaan/payload-realtime'

// ── Email & Multi-Channel Template Engine ─────────────────────────────────────
export {
  renderEmailTemplate,
  readEmailTemplate,
  resolveBrandIdentity,
  registerDefaultEmailLayout,
  registerSiteInfoResolver,
  createTelegramStartToken,
  parseTelegramStartToken,
  findOrUpsertTelegramPreference,
  getTelegramLinkStatus,
  createTelegramConnectLink,
  handleTelegramInboundWebhook,
  type TelegramLinkState,
} from '@bunyaan/payload-realtime'
export { getAsaasEmailTemplate } from '../notifications/emails/readEmailTemplate'
export {
  getEmailContent,
  defaultEmailTranslations,
  type EmailContentItem,
  type EmailContentMap,
} from '../notifications/emails/emailContent'
export {
  registerNotificationContent,
  registerNotificationTemplates,
  clearNotificationTemplates,
  getRegisteredNotificationTemplates,
  resolveEventChannelTemplate,
} from '@bunyaan/payload-realtime'
export {
  asaasDefaultNotificationTemplates,
  asaasAdminNotificationsConfig,
  asaasEventsList,
  asaasSiteInfoResolver,
  overrideAsaasNotificationTemplates,
  ensureAsaasNotificationDefaultsRegistered,
} from '../notifications/templates/defaultTemplates'
export {
  generateForgotPasswordEmail,
  type ForgotPasswordEmailArgs,
} from '../notifications/emails/generateForgotPasswordEmail'

// ── Event Registry ────────────────────────────────────────────────────────────
export {
  eventRegistry,
  registerNotificationEvent,
  EventRegistry,
} from '@bunyaan/payload-realtime'
export { adminNotificationsConfig } from '@bunyaan/payload-realtime'

// ── Collection & Global Factories (preferred) + Legacy Direct Exports ─────────
export {
  createNotificationPreferencesCollection,
  NotificationPreferences,
} from '@bunyaan/payload-realtime'
export { createRealtimeLogsCollection, RealtimeLogs } from '@bunyaan/payload-realtime'
export {
  createNotificationSettingsGlobal,
  NotificationSettings,
} from '@bunyaan/payload-realtime'

// ── Request-Safe Config Helpers ───────────────────────────────────────────────
export {
  getNotificationsConfig,
  getUsersCollectionFromPayload,
  getSettingsGlobalFromPayload,
  getEventRegistryFromPayload,
  getAdminGroupFromPayload,
  buildNotificationsConfig,
} from '@bunyaan/payload-realtime'

// ── Asaas Domain Presets (transactional notifications) ────────────────────────
export {
  notifyContactSubmitted,
  notifyOrderPlaced,
  notifyBookingCreated,
  notifyRefundRaised,
  notifyRefundIssued,
  notifyBookingRescheduled,
  notifyBookingCancelled,
  notifyPasswordChanged,
} from '../notifications/presets'

// ── Generic Dispatch Helpers ──────────────────────────────────────────────────
export {
  escapeHtml,
  sendEmailForAdmins,
  sendAlertForAdmins,
  sendAlertNotification,
  sendNotification,
  sendEmailNotification,
  sendSMSNotification,
} from '@bunyaan/payload-realtime'

// ── Types ─────────────────────────────────────────────────────────────────────

// Plugin options & config
export type {
  PluginOptions,
  PluginOptions as RealtimePluginOptions,
  NotificationsPluginConfig,
  CollectionHookConfig,
  CollectionHookEntry,
  DataTransformArgs,
  DispatchTarget,
  EventNameArgs,
  HookConditionArgs,
  HookFactoryOptions,
  NotificationEvent,
  NotificationMode,
  NotificationSettingsData,
  NotificationChannel,
  NotificationCategory,
  BrandIdentity,
  SiteInfoResolution,
  ChannelTemplateOutput,
  TemplateContext,
  TemplateResolver,
  EventTemplateDefinition,
  NotificationTemplatesMap,
  PushSubscriptionData,
  UsageData,
  PricingTier,
  NotifyRecipient,
  NotifyOptions,
  NotifyResult,
  EmailType,
  RenderEmailTemplateOptions,
  AdminNotificationConfig,
  EventDefinition,
  SendNotificationEventOptions,
  QuietHoursConfig,
  CategoryPreferenceEntry,
} from '@bunyaan/payload-realtime'

// Collection & global factory option types
export type {
  NotificationPreferencesOptions,
  RealtimeLogsOptions,
  NotificationSettingsOptions,
} from '@bunyaan/payload-realtime'

// Channel-specific arg/result types
export type {
  DispatchEmailArgs,
  DispatchEmailResult,
  DispatchSmsArgs,
  DispatchSmsResult,
  DispatchRealtimeArgs,
  DispatchRealtimeResult,
  DispatchDatabaseArgs,
} from '@bunyaan/payload-realtime'

// Preset arg types
export type {
  ContactSubmittedNotificationArgs,
  OrderPlacedNotificationArgs,
  OrderPlacedNotificationItem,
  OrderPlacedShippingAddress,
  OrderPlacedDeliveryMethod,
  BookingCreatedNotificationArgs,
  RefundRaisedNotificationArgs,
  RefundIssuedNotificationArgs,
  BookingRescheduledNotificationArgs,
  BookingCancelledNotificationArgs,
  PasswordChangedNotificationArgs,
} from '../notifications/presets'

// Recipient info
export type { RecipientInfo } from '@bunyaan/payload-realtime'

// Alert & in-app notification types
export type {
  CreateAlertInput,
  DispatchAlertArgs,
  DispatchAdminAlertArgs,
  ResolveAlertsArgs,
  AlertClassification,
  AlertPriority,
  AlertStatus,
  AlertsCollectionOptions,
} from '@bunyaan/payload-realtime'
