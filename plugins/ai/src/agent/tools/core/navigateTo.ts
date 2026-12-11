import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const navigateTo = defineAITool({
  name: 'core_navigateTo',
  kind: 'ui',
  description:
    'Offer to navigate the admin UI to a specific path. ' +
    'Use this when the user asks to go somewhere or when directing the user to a location would be helpful. ' +
    'The tool returns a navigation request that the UI renders as a confirmation card — ' +
    'the user must click "Yes, Navigate Me" before the browser redirects. ' +
    'Always call this when you want the user to go to a collection, global, or admin page.',
  input: z.object({
    href: z.string().describe('The admin path to navigate to, e.g. "/admin/collections/products"'),
    description: z
      .string()
      .describe('Human-readable description of the destination, e.g. "Products collection"'),
  }),
  execute: async (input) => ({
    action: 'navigate' as const,
    href: input.href,
    description: input.description,
  }),
})
