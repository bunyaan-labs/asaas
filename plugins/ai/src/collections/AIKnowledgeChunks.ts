import type { CollectionConfig } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'

export function AIKnowledgeChunks(options: ResolvedAIOptions): CollectionConfig {
  return {
    slug: 'ai-knowledge-chunks',
    admin: {
      group: options.admin.group,
      hidden: true, // Placeholder for Phase 3 RAG — not yet fully implemented
    },
    access: {
      create: () => false,
    },
    fields: [],
  }
}
