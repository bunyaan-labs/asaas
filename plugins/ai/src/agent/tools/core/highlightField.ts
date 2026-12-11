import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const highlightField = defineAITool({
  name: 'core_highlightField',
  kind: 'ui',
  description:
    'Highlights a specific field in the admin UI by scrolling it into view and pulsing an outline. ' +
    'Use this to visually direct the user to a field you are discussing, especially when explaining ' +
    'validation errors or suggesting where to make changes. Only works on the current page — ' +
    'if the field is on a different page, use core_navigateTo first. ' +
    'The highlight will switch to the correct tab if the field is in a tabbed section.',
  input: z.object({
    path: z.string().describe('Dot-separated field path to highlight (e.g., "meta.description", "priceInUSD")'),
    duration: z.number().optional().describe('How long to show the highlight in milliseconds (default: 2000)'),
  }),
  isAvailable: (ctx) => ctx.channel === 'admin',
  execute: async ({ path, duration }) => {
    // This tool returns a UI action that the client will execute
    // The FieldHighlighter component in the client handles the actual highlighting
    return {
      action: 'highlightField' as const,
      path,
      duration: duration ?? 2000,
      message: `Highlighting field "${path}" in the form. The field will be scrolled into view and outlined.`,
    }
  },
})
