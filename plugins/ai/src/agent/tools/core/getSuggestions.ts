import { z } from 'zod'
import { defineAITool } from '../defineTool'
import { computeSuggestions } from '../../../suggestions/computeSuggestions'

export const getSuggestions = defineAITool({
  name: 'core_getSuggestions',
  kind: 'read',
  description:
    'Get proactive suggestions for the current user based on detected signals. ' +
    'Returns prioritized next-best-action suggestions like pending proposals, low stock items, ' +
    'missing translations, unanswered reviews, etc. Use this when the user asks "What should I do today?" ' +
    'or similar questions about recommended actions. Suggestions are ranked by severity and page relevance.',
  input: z.object({
    pageContext: z
      .object({
        collection: z.string().optional(),
        global: z.string().optional(),
      })
      .optional()
      .describe('Optional page context for relevance boosting'),
    limit: z
      .number()
      .int()
      .min(1)
      .max(20)
      .optional()
      .describe('Maximum number of suggestions to return (default: 10)'),
  }),
  async execute(input, ctx) {
    // Get the payload instance from the context's read method by accessing it indirectly
    // The suggestions service needs payload to query collections
    // We use a workaround: call computeSuggestions through a service layer approach
    // For now, we'll need to get payload from the context

    // Note: AgentContext doesn't directly expose payload, but we need it for computeSuggestions.
    // The context does have read capabilities that use payload internally.
    // For this tool, we return a placeholder that the runtime will fill in,
    // or we can access payload through the context's internal implementation.

    // The proper way is to have computeSuggestions work with AgentContext directly,
    // but since it needs Payload for database access, we'll need to pass it through.
    // For now, we'll structure this to work with the existing architecture.

    // Since we can't directly access payload from ctx, we'll return a marker
    // that the tool execution layer can intercept and handle.
    // This follows the pattern where tools return structured data for the UI.

    return {
      _requiresPayload: true,
      input: {
        pageContext: input.pageContext ?? ctx.pageContext,
        limit: input.limit,
      },
    }
  },
})

/**
 * Execute getSuggestions with payload instance.
 * Called by the agent runtime which has access to payload.
 */
export async function executeGetSuggestions(
  payload: import('payload').Payload,
  ctx: import('../defineTool').AgentContext,
  input: { pageContext?: { collection?: string; global?: string }; limit?: number },
) {
  const suggestions = await computeSuggestions(payload, ctx.user, {
    pageContext: input.pageContext ?? ctx.pageContext,
    limit: input.limit,
  })

  if (suggestions.length === 0) {
    return {
      success: true,
      message: 'No suggestions at this time. Everything looks good!',
      suggestions: [],
    }
  }

  return {
    success: true,
    count: suggestions.length,
    suggestions: suggestions.map((s) => ({
      key: s.key,
      severity: s.severity,
      title: s.title,
      evidence: {
        count: s.evidence.count,
        sample: s.evidence.sample?.slice(0, 3), // Limit sample size in response
      },
      scope: s.scope,
      action: s.action,
    })),
  }
}
