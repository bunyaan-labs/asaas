import type { CollectionConfig } from 'payload'
import { isHubSuperAdmin, type NormalizedMultisitesOptions } from '../../utils/config'

export function createNetworkAuditLogsCollection(
  options: NormalizedMultisitesOptions,
): CollectionConfig {
  const adminGroup = options.hub.adminGroup ?? { en: 'Network', ar: 'شبكة المواقع' }

  return {
    slug: 'multisites-audit-logs',
    labels: {
      singular: { en: 'Network Audit Log', ar: 'سجل تدقيق الشبكة' },
      plural: { en: 'Network Audit Logs', ar: 'سجلات تدقيق الشبكة' },
    },
    admin: {
      group: adminGroup as any,
      defaultColumns: ['action', 'site', 'actorEmail', 'result', 'durationMs', 'executedAt'],
    },
    access: {
      read: ({ req }) => isHubSuperAdmin(req),
      create: () => false,
      update: () => false,
      delete: () => false,
    },
    fields: [
      {
        name: 'site',
        type: 'relationship',
        relationTo: 'multisites-sites' as any,
        index: true,
      },
      {
        name: 'actor',
        type: 'relationship',
        relationTo: 'users' as any,
      },
      { name: 'actorEmail', type: 'text', index: true },
      { name: 'action', type: 'text', required: true, index: true },
      { name: 'params', type: 'json' },
      {
        name: 'result',
        type: 'select',
        required: true,
        options: [
          { label: 'Success', value: 'success' },
          { label: 'Failure', value: 'failure' },
          { label: 'Denied', value: 'denied' },
        ],
      },
      { name: 'durationMs', type: 'number' },
      { name: 'ipAddress', type: 'text' },
      { name: 'errorMessage', type: 'text' },
      { name: 'executedAt', type: 'date', required: true, index: true },
    ],
  }
}
