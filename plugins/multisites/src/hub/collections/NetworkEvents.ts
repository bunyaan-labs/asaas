import type { CollectionConfig } from 'payload'
import { isHubSuperAdmin, type NormalizedMultisitesOptions } from '../../utils/config'

export function createNetworkEventsCollection(
  options: NormalizedMultisitesOptions,
): CollectionConfig {
  const adminGroup = options.hub.adminGroup ?? { en: 'Network', ar: 'شبكة المواقع' }

  return {
    slug: 'multisites-events',
    labels: {
      singular: { en: 'Network Event', ar: 'حدث شبكة' },
      plural: { en: 'Network Events', ar: 'أحداث الشبكة' },
    },
    admin: {
      group: adminGroup as any,
      useAsTitle: 'title',
      defaultColumns: ['title', 'site', 'category', 'severity', 'occurredAt', 'acknowledged'],
    },
    access: {
      read: ({ req }) => isHubSuperAdmin(req),
      create: () => false,
      update: ({ req }) => isHubSuperAdmin(req),
      delete: ({ req }) => isHubSuperAdmin(req),
    },
    fields: [
      {
        name: 'site',
        type: 'relationship',
        relationTo: 'multisites-sites' as any,
        required: true,
        index: true,
      },
      {
        name: 'category',
        type: 'select',
        required: true,
        index: true,
        options: [
          { label: 'Commerce', value: 'commerce' },
          { label: 'Booking', value: 'booking' },
          { label: 'Content', value: 'content' },
          { label: 'Auth', value: 'auth' },
          { label: 'System', value: 'system' },
          { label: 'Security', value: 'security' },
          { label: 'Custom', value: 'custom' },
        ],
      },
      { name: 'eventType', type: 'text', required: true, index: true },
      {
        name: 'severity',
        type: 'select',
        required: true,
        defaultValue: 'info',
        options: [
          { label: 'Info', value: 'info' },
          { label: 'Notice', value: 'notice' },
          { label: 'Warning', value: 'warning' },
          { label: 'Error', value: 'error' },
        ],
      },
      { name: 'title', type: 'text', required: true },
      { name: 'summary', type: 'textarea' },
      { name: 'actor', type: 'text' },
      { name: 'entityCollection', type: 'text' },
      { name: 'entityId', type: 'text' },
      { name: 'deepLinkPath', type: 'text' },
      { name: 'metricsDelta', type: 'json' },
      { name: 'metadata', type: 'json' },
      { name: 'occurredAt', type: 'date', required: true, index: true },
      { name: 'acknowledged', type: 'checkbox', defaultValue: false, index: true },
      { name: 'acknowledgedBy', type: 'relationship', relationTo: 'users' as any },
    ],
  }
}
