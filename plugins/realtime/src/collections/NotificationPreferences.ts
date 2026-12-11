import type { CollectionConfig } from 'payload'
import { adminNotificationsConfig, type AdminNotificationConfig } from '../registry/adminEvents'
import { createDefaultIsAdmin, isRequestAdmin, type IsAdminCheck } from '../utils/roles'

/**
 * Options for creating the NotificationPreferences collection.
 */
export interface NotificationPreferencesOptions {
  /**
   * Slug of the users collection for the relationship field.
   * @default 'users'
   */
  usersCollection?: string

  /**
   * Custom predicate returning `true` when the user holds admin privileges.
   * Defaults to checking the `'admin'` role.
   */
  isAdmin?: IsAdminCheck

  /**
   * Admin group label for this collection.
   * @default { en: 'Notifications', ar: 'الإشعارات' }
   */
  adminGroup?: { en: string; ar: string } | string
}

/**
 * Creates the NotificationPreferences collection config with configurable options.
 *
 * @example
 * ```ts
 * // Default — relates to 'users' collection
 * const prefs = createNotificationPreferencesCollection()
 *
 * // Custom users collection slug
 * const prefs = createNotificationPreferencesCollection({ usersCollection: 'members' })
 * ```
 */
export function createNotificationPreferencesCollection(
  options: NotificationPreferencesOptions = {},
): CollectionConfig {
  const {
    usersCollection = 'users',
    isAdmin,
    adminGroup = { en: 'Notifications', ar: 'الإشعارات' },
  } = options

  const fallbackAdminCheck = isAdmin ?? createDefaultIsAdmin()

  return {
    slug: 'notification-preferences',
    labels: {
      singular: { en: 'Notification Preference', ar: 'تفضيلات الإشعارات' },
      plural: { en: 'Notification Preferences', ar: 'تفضيلات الإشعارات' },
    },
    admin: {
      useAsTitle: 'user',
      group: adminGroup,
    },
    access: {
      create: ({ req }) => Boolean(req.user),
      read: ({ req }) => {
        if (!req.user) return false
        if (isRequestAdmin(req, fallbackAdminCheck)) return true
        return { user: { equals: req.user.id } }
      },
      update: ({ req }) => {
        if (!req.user) return false
        if (isRequestAdmin(req, fallbackAdminCheck)) return true
        return { user: { equals: req.user.id } }
      },
      delete: ({ req }) => isRequestAdmin(req, fallbackAdminCheck),
    },
    fields: [
      {
        name: 'user',
        type: 'relationship',
        relationTo: usersCollection as any,
        required: true,
        unique: true,
        index: true,
        label: { en: 'User', ar: 'المستخدم' },
      },
      {
        type: 'row',
        fields: [
          {
            name: 'telegramChatId',
            type: 'text',
            label: { en: 'Telegram Chat ID', ar: 'معرف محادثة تيليجرام' },
            admin: {
              width: '33%',
              description:
                'Populated automatically when the user connects via <ConnectTelegramButton />.',
            },
          },
          {
            name: 'telegramUsername',
            type: 'text',
            label: { en: 'Telegram Username', ar: 'اسم مستخدم تيليجرام' },
            admin: {
              width: '33%',
            },
          },
          {
            name: 'whatsappNumber',
            type: 'text',
            label: { en: 'WhatsApp Number (E.164)', ar: 'رقم واتساب' },
            admin: {
              width: '34%',
              description: 'Optional WhatsApp number override (falls back to user phone number).',
            },
          },
        ],
      },
      {
        name: 'preferences',
        type: 'group',
        label: { en: 'Event Preferences', ar: 'تفضيلات الأحداث' },
        fields: adminNotificationsConfig.map((cfg: AdminNotificationConfig) => ({
          name: cfg.prefKey,
          type: 'checkbox' as const,
          defaultValue: cfg.defaultValue ?? true,
          label: cfg.label,
        })),
      },
      {
        name: 'categories',
        type: 'array',
        label: { en: 'Channel Preferences by Category', ar: 'تفضيلات القنوات حسب الفئة' },
        fields: [
          {
            name: 'category',
            type: 'select',
            required: true,
            options: [
              { label: 'Orders', value: 'orders' },
              { label: 'Bookings', value: 'bookings' },
              { label: 'Security', value: 'security' },
              { label: 'Marketing', value: 'marketing' },
              { label: 'Social', value: 'social' },
              { label: 'Gamification', value: 'gamification' },
              { label: 'System', value: 'system' },
            ],
          },
          { name: 'inApp', type: 'checkbox', defaultValue: true, label: 'In-App / Realtime' },
          { name: 'email', type: 'checkbox', defaultValue: true, label: 'Email' },
          { name: 'push', type: 'checkbox', defaultValue: true, label: 'Browser Push' },
          { name: 'sms', type: 'checkbox', defaultValue: false, label: 'SMS' },
          { name: 'whatsapp', type: 'checkbox', defaultValue: false, label: 'WhatsApp' },
          { name: 'telegram', type: 'checkbox', defaultValue: false, label: 'Telegram' },
        ],
      },
      {
        name: 'quietHours',
        type: 'group',
        label: { en: 'Quiet Hours (Do Not Disturb)', ar: 'ساعات الهدوء' },
        fields: [
          { name: 'enabled', type: 'checkbox', defaultValue: false, label: 'Enable Quiet Hours' },
          {
            name: 'startHour',
            type: 'number',
            min: 0,
            max: 23,
            defaultValue: 22,
            label: 'Start Hour (0-23)',
          },
          {
            name: 'endHour',
            type: 'number',
            min: 0,
            max: 23,
            defaultValue: 7,
            label: 'End Hour (0-23)',
          },
          {
            name: 'timezoneOffsetMinutes',
            type: 'number',
            defaultValue: 0,
            label: 'Timezone UTC Offset (minutes)',
          },
        ],
      },
    ],
    timestamps: true,
  }
}

// ── Legacy export for backward compatibility ─────────────────────────────────

/**
 * Default NotificationPreferences collection (relates to 'users').
 * @deprecated Use `createNotificationPreferencesCollection(options)` instead
 *   to configure the users collection slug and admin group.
 */
export const NotificationPreferences: CollectionConfig = createNotificationPreferencesCollection()
