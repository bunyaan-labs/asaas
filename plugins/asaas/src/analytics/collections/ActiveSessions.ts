import type { CollectionConfig } from 'payload'
import { adminOrEditor } from '@/core'
import { onlyAdmin } from '@/core'

export const ActiveSessions: CollectionConfig = {
  slug: 'active-sessions',
  admin: {
    hidden: true,
    group: 'System',
    useAsTitle: 'sessionId',
  },
  access: {
    read: adminOrEditor,
    create: () => false,
    update: () => false,
    delete: onlyAdmin,
  },
  timestamps: false,
  fields: [
    {
      name: 'sessionId',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'countryCode',
      type: 'text',
      index: true,
    },
    {
      name: 'countryName',
      type: 'text',
    },
    {
      name: 'city',
      type: 'text',
    },
    {
      name: 'region',
      type: 'text',
      index: true,
    },
    {
      name: 'currentPath',
      type: 'text',
      index: true,
    },
    {
      name: 'lastSeenAt',
      type: 'date',
      required: true,
      index: true,
    },
    {
      name: 'deviceType',
      type: 'select',
      options: [
        { label: 'Desktop', value: 'desktop' },
        { label: 'Mobile', value: 'mobile' },
        { label: 'Tablet', value: 'tablet' },
        { label: 'Other', value: 'other' },
      ],
      defaultValue: 'desktop',
    },
    {
      name: 'browser',
      type: 'text',
    },
  ],
}
