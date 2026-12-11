import type { CollectionConfig } from 'payload'
import { isHubSuperAdmin, type NormalizedMultisitesOptions } from '../../utils/config'

export function createSecurityIncidentsCollection(
  options: NormalizedMultisitesOptions,
): CollectionConfig {
  const adminGroup = options.hub.adminGroup ?? { en: 'Network', ar: 'شبكة المواقع' }

  return {
    slug: 'multisites-security-incidents',
    labels: {
      singular: { en: 'Security Issue', ar: 'حادث أمني' },
      plural: { en: 'Security Issues & Incidents', ar: 'مشكلات وحوادث الأمان' },
    },
    admin: {
      group: adminGroup as any,
      useAsTitle: 'title',
      defaultColumns: ['title', 'site', 'kind', 'severity', 'status', 'occurrenceCount', 'lastSeenAt'],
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
        name: 'kind',
        type: 'select',
        required: true,
        index: true,
        options: [
          { label: 'Posture Audit Finding', value: 'posture' },
          { label: 'Live Incident', value: 'incident' },
        ],
      },
      { name: 'code', type: 'text', required: true, index: true },
      { name: 'fingerprint', type: 'text', required: true, index: true },
      {
        name: 'severity',
        type: 'select',
        required: true,
        index: true,
        options: [
          { label: 'Critical', value: 'critical' },
          { label: 'High', value: 'high' },
          { label: 'Medium', value: 'medium' },
          { label: 'Low', value: 'low' },
        ],
      },
      {
        name: 'status',
        type: 'select',
        required: true,
        defaultValue: 'open',
        index: true,
        options: [
          { label: 'Open', value: 'open' },
          { label: 'Investigating', value: 'investigating' },
          { label: 'Resolved', value: 'resolved' },
          { label: 'Muted', value: 'muted' },
        ],
      },
      { name: 'title', type: 'text', required: true },
      { name: 'description', type: 'textarea', required: true },
      { name: 'recommendation', type: 'textarea' },
      { name: 'evidence', type: 'json' },
      { name: 'occurrenceCount', type: 'number', defaultValue: 1 },
      { name: 'firstSeenAt', type: 'date', required: true },
      { name: 'lastSeenAt', type: 'date', required: true, index: true },
      { name: 'assignedTo', type: 'relationship', relationTo: 'users' as any },
      { name: 'resolvedBy', type: 'relationship', relationTo: 'users' as any },
      { name: 'resolvedAt', type: 'date' },
      { name: 'mutedUntil', type: 'date' },
      { name: 'resolutionNote', type: 'textarea' },
    ],
  }
}
