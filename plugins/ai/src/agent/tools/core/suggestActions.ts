import { z } from 'zod'
import { defineAITool } from '../defineTool'

/**
 * Schema for suggested follow-up actions.
 * Exported for UI use in SuggestionChips component.
 *
 * Safety rule enforced by schema: only prompt, navigate, or openProposal allowed.
 * - prompt: sends a visible prompt to the chat
 * - navigate: navigates to an admin path (must start with /admin)
 * - openProposal: opens an existing proposal for review
 */
export const SuggestedAction = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('prompt'),
    label: z.string().max(48),
    prompt: z.string().max(400),
  }),
  z.object({
    kind: z.literal('navigate'),
    label: z.string().max(48),
    href: z.string().startsWith('/admin'),
  }),
  z.object({
    kind: z.literal('openProposal'),
    label: z.string().max(48),
    proposalId: z.string(),
  }),
])

export type SuggestedActionType = z.infer<typeof SuggestedAction>

export const suggestActions = defineAITool({
  name: 'core_suggestActions',
  kind: 'ui',
  description:
    'At the end of a turn, offer 1–4 short, relevant next steps for the admin (e.g. "Save as draft", ' +
    '"Chart sales for last 30 days", "Translate to Arabic"). Never suggest something you cannot do. ' +
    'Prefer actions grounded in the page context and the last tool results.',
  input: z.object({
    actions: z.array(SuggestedAction).min(1).max(4),
  }),
  isAvailable: (ctx) => ctx.channel === 'admin',
  async execute({ actions }) {
    // Rendered as SuggestionChips; clicking a prompt chip calls sendMessage(prompt)
    return { actions }
  },
})
