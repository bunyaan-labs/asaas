import { tool } from 'ai'
import type { ToolSet } from 'ai'
import type { Config, Payload } from 'payload'
import type { AIToolDefinition } from './defineTool'
import type { AgentContext } from './defineTool'

/**
 * Appends extra tools to config.custom.aiTools so that companion plugins can
 * register domain tools without a hard dependency on @bunyaan/payload-ai.
 */
export function registerAITools(config: Config, tools: AIToolDefinition[]): Config {
  const custom = (config.custom ?? {}) as { aiTools?: AIToolDefinition[] }
  return {
    ...config,
    custom: {
      ...custom,
      aiTools: [...(custom.aiTools ?? []), ...tools],
    },
  }
}

/**
 * Returns the full list of registered AI tools from a live Payload instance.
 */
export function getRegisteredTools(payload: Payload): AIToolDefinition[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic Payload spread type
  return ((payload.config.custom as any)?.aiTools ?? []) as AIToolDefinition[]
}

/**
 * Builds the AI SDK v5 tool set from an array of AIToolDefinition objects.
 *
 * For each definition:
 *  - Skips tools whose isAvailable() returns false for this context.
 *  - Wraps the definition with tool({ inputSchema, execute }) from the AI SDK.
 *  - Times each call, audits the result, and catches errors into { error: string }.
 */
export function buildToolSet(ctx: AgentContext, defs: AIToolDefinition[]): ToolSet {
  const result: ToolSet = {}

  for (const def of defs) {
    if (def.isAvailable?.(ctx) === false) continue

    result[def.name] = tool({
      description: def.description,
      inputSchema: def.input,
      execute: async (input) => {
        const t0 = Date.now()
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- ZodInfer<I> is unknown at call site
          const output = await def.execute(input as any, ctx)
          await ctx.audit.toolCall(def.name, input, true, Date.now() - t0)
          return output
        } catch (err) {
          await ctx.audit.toolCall(def.name, input, false, Date.now() - t0)
          return { error: err instanceof Error ? err.message : String(err) }
        }
      },
    })
  }

  return result
}
