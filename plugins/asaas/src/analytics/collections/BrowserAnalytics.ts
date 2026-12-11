import type { CollectionConfig } from 'payload'
import { adminOrEditor } from '@/core'
import { onlyAdmin } from '@/core'

export const BrowserAnalytics: CollectionConfig = {
  slug: 'browser-analytics',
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
      name: 'chrome',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'safari',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'edge',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'firefox',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'opera',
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
