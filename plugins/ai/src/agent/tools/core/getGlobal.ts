import { z } from 'zod'
import { defineAITool } from '../defineTool'

/**
 * Reads the current value of a Payload global (e.g. theme, header, footer,
 * site-settings). Returns the full document, excluding any PII/denied fields.
 *
 * Use this when the user asks about site-wide settings, branding, navigation
 * configuration, or anything that lives in a global rather than a collection.
 */
export const getGlobal = defineAITool({
  name: 'core_getGlobal',
  kind: 'read',
  description:
    'Read the current value of a Payload global (site settings, theme, header, footer, etc.). ' +
    'Use core_listResources first if you are not sure which global slug to use.',
  input: z.object({
    slug: z.string().describe('The global slug, e.g. "theme", "header", "footer", "settings"'),
  }),
  execute: async (input, ctx) => {
    const doc = await ctx.read.findGlobal({ slug: input.slug })
    if (!doc) {
      return { error: `Global '${input.slug}' not found or not accessible` }
    }
    return { global: input.slug, data: doc }
  },
})
