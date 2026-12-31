import 'only-server'
import { streamText, stepCountIs, convertToModelMessages } from 'ai'
import type { UIMessage } from 'ai'
import type { Payload } from 'payload'
import { resolveModel } from '../providers/resolveModel.service'
import { resolveDataAccess } from '../access/dataAccess'
import { getAIPluginOptions } from '../plugin/options'
import { buildSystemPrompt } from './systemPrompt'
import { buildToolSet, getRegisteredTools } from './tools/registry'
import { coreTools } from './tools/core'
import { persistAssistantMessages } from './conversation.service'
import type { AgentContext } from './context'

/**
 * Normalizes messages loaded from DB to the format expected by convertToModelMessages.
 *
 * SIMPLIFIED APPROACH: Strip all tool invocations from historical messages.
 * The model doesn't need past tool calls — it just needs conversation context.
 * The text response already contains information derived from tool calls.
 * This avoids complex format conversions that fail with different providers.
 */
function normalizeMessagesForModel(messages: UIMessage[]): UIMessage[] {
  return messages
    .map((msg) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const parts = (msg.parts ?? []) as any[]

      // Keep only non-empty text parts from all messages
      const textParts = parts.filter(
        (p) => p?.type === 'text' && typeof p.text === 'string' && p.text.trim().length > 0,
      )

      // If no text parts, this message was tool-only (like a tool response message)
      // Skip it entirely
      if (textParts.length === 0) {
        return null
      }

      return {
        ...msg,
        parts: textParts,
      } as UIMessage
    })
    .filter((msg): msg is UIMessage => msg !== null)
}

/**
 * Runs the AI agent for a given conversation turn.
 *
 * - Resolves the language model, data-access policy, and system prompt.
 * - Merges core tools with any plugin-registered tools.
 * - Streams the response using AI SDK v5 streamText with stepCountIs stop condition.
 * - Persists assistant messages to the database via onFinish.
 */
export function runAgent(payload: Payload, ctx: AgentContext, messages: UIMessage[]) {
  // Start an async IIFE that resolves the async deps, then delegates to streamText.
  // streamText itself is sync (returns a StreamTextResult), so we need this pattern
  // to avoid making runAgent async (which would change the return type).
  const resultPromise = (async () => {
    try {
      const opts = getAIPluginOptions(payload)
      const model = await resolveModel(payload, 'chat')
      const policyMap = await resolveDataAccess(payload)
      const system = await buildSystemPrompt(payload, ctx, policyMap)
      const allTools = [...coreTools, ...getRegisteredTools(payload)]
      const tools = buildToolSet(ctx, allTools)

      // Normalize messages: strip tool invocations, keep only text parts
      const normalizedMessages = normalizeMessagesForModel(messages)
      const modelMessages = convertToModelMessages(normalizedMessages as any)

      return streamText({
        model,
        system,
        messages: modelMessages,
        tools,
        stopWhen: stepCountIs(opts.trust.maxToolSteps),
        onFinish: async ({ response }) => {
          try {
            await persistAssistantMessages(
              payload,
              ctx.conversationId,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any -- ResponseMessage[] → UIMessage[]
              response.messages as unknown as UIMessage[],
            )
          } catch (err) {
            // Log but don't rethrow — onFinish errors shouldn't break the stream
            console.error('[AI] Error in onFinish callback:', err)
          }
        },
        onError: ({ error }) => {
          // Log the full error details for debugging
          console.error('[AI] Stream error:', error)
          if (error instanceof Error) {
            console.error('[AI] Stream error stack:', error.stack)
          }
        },
      })
    } catch (err) {
      console.error('[AI runAgent] Error during setup:', err)
      if (err instanceof Error) {
        console.error('[AI runAgent] Setup error stack:', err.stack)
      }
      throw err
    }
  })()

  return resultPromise
}
