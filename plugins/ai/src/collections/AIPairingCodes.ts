import type { CollectionConfig } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'

export function AIPairingCodes(options: ResolvedAIOptions): CollectionConfig {
  return {
    slug: 'ai-pairing-codes',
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
