import { z } from 'zod'
import { defineAITool } from '../defineTool'

/**
 * Lists every collection and global the current user's AI session can access,
 * together with its access level, field names, and admin URL.
 *
 * Use this when:
 * - The user asks "what can you see?", "what data do you have access to?"
 * - You need to find where a specific setting, field, or feature lives.
 * - You don't know which collection or global contains a given concept.
 */
export const listResources = defineAITool({
  name: 'core_listResources',
  kind: 'read',
  description:
    'List all accessible collections and globals with their fields and admin paths. ' +
    'Use this to discover where settings, content types, or features are located.',
  input: z.object({}),
  execute: async (_input, ctx) => {
    const slugs = await ctx.schema.list()

    const entries = await Promise.all(
      slugs.map(async (slug) => {
        let schema = ''
        try {
          schema = await ctx.schema.describe(slug)
        } catch {
          schema = slug
        }

        const isGlobal = schema.startsWith('Global:')
        const adminPath = isGlobal ? `/admin/globals/${slug}` : `/admin/collections/${slug}`

        return { slug, adminPath, schema }
      }),
    )

    return { resources: entries }
  },
})
