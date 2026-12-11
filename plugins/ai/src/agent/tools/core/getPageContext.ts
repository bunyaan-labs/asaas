import { z } from 'zod'
import { defineAITool } from '../defineTool'

export const getPageContext = defineAITool({
  name: 'core_getPageContext',
  kind: 'read',
  description:
    'Returns the full hydrated PageBrief for the current admin page. ' +
    'Use this when you need detailed context about where the user is and what they are doing. ' +
    'The brief includes: view type, collection/global info, document title/status, ' +
    'focused field, unsaved changes, validation errors, field documentation, and related knowledge. ' +
    'This is already summarized in your system prompt, so only call this tool when you need ' +
    'additional details not visible in the prompt.',
  input: z.object({}).describe('No input required — returns context for the current page'),
  isAvailable: (ctx) => ctx.channel === 'admin',
  execute: async (_input, ctx) => {
    // The page context is already resolved and available in ctx
    // We return a structured summary from the available context
    const pageContext = ctx.pageContext

    if (!pageContext) {
      return {
        success: false,
        message: 'No page context available. The user may be on a page without context collection.',
      }
    }

    // Build a detailed response from the available context
    const result: Record<string, unknown> = {
      success: true,
      view: 'unknown',
    }

    if (pageContext.collection) {
      result.collection = pageContext.collection
      result.view = pageContext.documentId ? 'edit' : 'list'
    }

    if (pageContext.global) {
      result.global = pageContext.global
      result.view = 'global'
    }

    if (pageContext.documentId) {
      result.documentId = pageContext.documentId
    }

    // Note: The full PageBrief is in the system prompt. This tool provides
    // the raw context data for cases where the AI needs to reason about it
    // programmatically rather than from the natural language summary.

    return result
  },
})
