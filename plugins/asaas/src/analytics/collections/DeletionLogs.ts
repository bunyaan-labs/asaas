import type { CollectionConfig } from 'payload'
import { adminOrEditor } from '@/core'
import { onlyAdmin } from '@/core'

export const DeletionLogs: CollectionConfig = {
  slug: 'deletion-logs',
  labels: {
    singular: 'Deletion Log',
    plural: 'Deletion Logs',
  },
  admin: {
    hidden: true,
  },
  access: {
    read: adminOrEditor,
    create: () => false,
    update: () => false,
    delete: onlyAdmin,
  },
  fields: [
    {
      name: 'collectionSlug',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'documentId',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'documentTitle',
      type: 'text',
    },
    {
      name: 'deletedAt',
      type: 'date',
      required: true,
      index: true,
      defaultValue: () => new Date().toISOString(),
    },
    {
      name: 'deletedBy',
      type: 'relationship',
      relationTo: 'users',
    },
  ],
  timestamps: true,
}
