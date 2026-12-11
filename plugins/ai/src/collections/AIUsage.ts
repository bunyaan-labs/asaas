import type { CollectionConfig } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'

export function AIUsage(options: ResolvedAIOptions): CollectionConfig {
  return {
    slug: 'ai-usage',
    admin: {
      group: options.admin.group,
      hidden: true, // Placeholder for Phase 8: Hardening — not yet implemented
    },
    access: {
      create: () => false,
    },
    fields: [],
  }
}
