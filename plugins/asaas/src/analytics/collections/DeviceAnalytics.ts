import type { CollectionConfig } from 'payload'
import { adminOrEditor } from '@/core'
import { onlyAdmin } from '@/core'

export const DeviceAnalytics: CollectionConfig = {
  slug: 'device-analytics',
  admin: {
    hidden: true,
    group: 'System',
    useAsTitle: 'date',
  },
  access: {
    read: adminOrEditor,
    create: () => false,
    update: () => false,
    delete: onlyAdmin,
  },
  timestamps: true,
  fields: [
    {
      name: 'date',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'desktop',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'mobile',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'tablet',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'other',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'total',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
  ],
}
