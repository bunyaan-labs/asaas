import type { CollectionConfig } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'

export function AIChannelLinks(options: ResolvedAIOptions): CollectionConfig {
  return {
    slug: 'ai-channel-links',
    admin: {
      group: options.admin.group,
      hidden: true, // Placeholder for Phase 7: Channels — not yet implemented
    },
    access: {
      create: () => false,
    },
    fields: [],
  }
}
