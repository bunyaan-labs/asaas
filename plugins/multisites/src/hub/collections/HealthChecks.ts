import type { CollectionConfig } from 'payload'
import { isHubSuperAdmin, type NormalizedMultisitesOptions } from '../../utils/config'

export function createHealthChecksCollection(
  options: NormalizedMultisitesOptions,
): CollectionConfig {
  const adminGroup = options.hub.adminGroup ?? { en: 'Network', ar: 'شبكة المواقع' }

  return {
    slug: 'multisites-health-checks',
    labels: {
      singular: { en: 'Health Check', ar: 'فحص صحة' },
      plural: { en: 'Health History', ar: 'سجل الفحص الصحي' },
    },
    admin: {
      group: adminGroup as any,
      defaultColumns: ['site', 'source', 'status', 'latencyMs', 'dbOk', 'checkedAt'],
    },
    access: {
      read: ({ req }) => isHubSuperAdmin(req),
      create: () => false,
      update: () => false,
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
        name: 'checkedAt',
        type: 'date',
        required: true,
        index: true,
      },
      {
        name: 'source',
        type: 'select',
        required: true,
        defaultValue: 'poll',
        options: [
          { label: 'Active Poll', value: 'poll' },
          { label: 'Heartbeat Push', value: 'heartbeat' },
          { label: 'Cloud Probe', value: 'cloud_probe' },
        ],
      },
      {
        name: 'region',
        type: 'text',
      },
      {
        name: 'status',
        type: 'select',
        required: true,
        options: [
          { label: 'Online', value: 'online' },
          { label: 'Degraded', value: 'degraded' },
          { label: 'Offline', value: 'offline' },
          { label: 'Maintenance', value: 'maintenance' },
          { label: 'Paused', value: 'paused' },
          { label: 'Pending', value: 'pending' },
        ],
      },
      { name: 'httpStatus', type: 'number' },
      { name: 'latencyMs', type: 'number' },
      { name: 'dbOk', type: 'checkbox', defaultValue: true },
      { name: 'storageOk', type: 'checkbox', defaultValue: true },
      { name: 'memoryRssMb', type: 'number' },
      { name: 'uptimeSeconds', type: 'number' },
      { name: 'sslDaysRemaining', type: 'number' },
      { name: 'errorMessage', type: 'text' },
    ],
  }
}
