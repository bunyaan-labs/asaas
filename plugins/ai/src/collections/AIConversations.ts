import type { CollectionConfig, CollectionSlug } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'

export function AIConversations(options: ResolvedAIOptions): CollectionConfig {
  const isAdmin = options.isAdmin
  return {
    slug: 'ai-conversations',
    admin: {
      group: options.admin.group,
    },
    access: {
      create: () => false,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- access args carry doc at runtime
      read: (rawArgs: any) => {
        const req = rawArgs.req
        const doc = rawArgs.doc
        if (!req.user) return false
        const userId = String(req.user.id)
        const docUser = doc?.user
        const docUserId =
          docUser !== null && typeof docUser === 'object'
            ? String((docUser as { id?: unknown })?.id ?? docUser)
            : String(docUser ?? '')
        return userId === docUserId || isAdmin(req.user)
      },
      delete: ({ req }) => Boolean(req.user && isAdmin(req.user)),
    },
    fields: [
      {
        name: 'user',
        type: 'relationship',
        relationTo: options.usersCollection as CollectionSlug,
        required: true,
        index: true,
      },
      {
        name: 'channel',
        type: 'select',
        options: [
          { label: 'Admin', value: 'admin' },
          { label: 'WhatsApp', value: 'whatsapp' },
          { label: 'Telegram', value: 'telegram' },
          { label: 'MCP', value: 'mcp' },
        ],
        defaultValue: 'admin',
        required: true,
      },
      {
        name: 'locale',
        type: 'text',
        defaultValue: 'en',
      },
      {
        name: 'timezone',
        type: 'text',
        defaultValue: 'UTC',
      },
      {
        name: 'summary',
        type: 'textarea',
      },
      {
        name: 'summaryAt',
        type: 'date',
      },
      {
        name: 'messageCount',
        type: 'number',
        defaultValue: 0,
      },
    ],
  }
}
