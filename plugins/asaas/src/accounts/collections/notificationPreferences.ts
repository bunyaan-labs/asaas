import type { CollectionConfig } from 'payload'
import { onlyAdmin } from '@/core'
import { getRoleChecks } from '@/auth/roleChecks'
import { notificationPreferencesLocales } from './notificationPreferences.locales'
import { adminNotificationsConfig } from '@/notifications/adminNotificationsConfig'

export const NotificationPreferences: CollectionConfig = {
  slug: 'notification-preferences',
  labels: {
    singular: notificationPreferencesLocales.singular,
    plural: notificationPreferencesLocales.plural,
  },
  admin: {
    useAsTitle: 'user',
    group: notificationPreferencesLocales.group,
  },
  access: {
    create: ({ req }) => Boolean(req.user),
    read: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user)) return true
      return { user: { equals: req.user.id } }
    },
    update: ({ req }) => {
      if (!req.user) return false
      if (getRoleChecks().isAdmin(req.user)) return true
      return { user: { equals: req.user.id } }
    },
    delete: onlyAdmin,
  },
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        if (!data) return data
        // Ensure non-admin users can only create/update preferences for themselves
        if (req.user && !getRoleChecks().isAdmin(req.user)) {
          data.user = req.user.id
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      unique: true,
      index: true,
      label: notificationPreferencesLocales.labelUser,
    },
    {
      name: 'preferences',
      type: 'group',
      label: notificationPreferencesLocales.labelPreferences,
      fields: adminNotificationsConfig.map((config) => ({
        name: config.prefKey,
        type: 'checkbox',
        defaultValue: config.defaultValue ?? true,
        label: config.label,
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
