import type { CollectionConfig, CollectionSlug } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'

export function AIMessages(_options: ResolvedAIOptions): CollectionConfig {
  const isAdmin = _options.isAdmin
  return {
    slug: 'ai-messages',
    admin: {
      group: _options.admin.group,
    },
    access: {
      create: () => false,
      read: ({ req }) => Boolean(req.user),
      update: () => false,
      delete: ({ req }) => Boolean(req.user && isAdmin(req.user)),
    },
    fields: [
      {
        name: 'conversation',
        type: 'relationship',
        relationTo: 'ai-conversations' as CollectionSlug,
        required: true,
        index: true,
      },
      {
        name: 'role',
        type: 'select',
        options: [
          { label: 'User', value: 'user' },
          { label: 'Assistant', value: 'assistant' },
        ],
        required: true,
      },
      {
        name: 'parts',
        type: 'json',
        required: true,
      },
      {
        name: 'metadata',
        type: 'json',
      },
      {
        name: 'pageContext',
        type: 'json',
        admin: {
          description: 'Validated PageContextV2 snapshot for audit trail and replays',
        },
      },
    ],
  }
}
