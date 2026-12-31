import { asSchema, jsonSchema, tool } from 'ai'
import type { ToolSet } from 'ai'
import type { Config, Payload } from 'payload'
import type { AIToolDefinition } from './defineTool'
import type { AgentContext } from './defineTool'

const PORTABLE_STRING_FORMATS = new Set([
  'date-time',
  'date',
  'time',
  'email',
  'uri',
  'uuid',
  'enum',
])

/**
 * Normalizes JSON Schema emitted from Zod v4 so all LLM providers (OpenAI,
 * Gemini, Anthropic, DeepSeek, Groq, OpenRouter, Ollama) accept tool schemas:
 * - Strips `propertyNames` emitted by `z.record(z.string(), ...)`
 * - Strips non-standard string `format` values (e.g. `starts_with` from Zod v4)
 * - Converts `oneOf` to `anyOf` (merging cleanly if `anyOf` already exists)
 */
export function sanitizeToolJsonSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const visit = (node: unknown): unknown => {
    if (Array.isArray(node)) {
      return node.map(visit)
    }
    if (!node || typeof node !== 'object') {
      return node
    }

    const input = node as Record<string, unknown>
    const out: Record<string, unknown> = {}

    for (const [key, value] of Object.entries(input)) {
      if (key === 'propertyNames') continue
      if (key === 'format' && typeof value === 'string' && !PORTABLE_STRING_FORMATS.has(value)) {
        continue
      }
      if (key === 'oneOf') continue
      out[key] = visit(value)
    }

    if (Array.isArray(input.oneOf)) {
      const converted = input.oneOf.map(visit)
      if (Array.isArray(out.anyOf)) {
        out.anyOf = [...out.anyOf, ...converted]
      } else {
        out.anyOf = converted
      }
    }

    return out
  }

  return visit(schema) as Record<string, unknown>
}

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
 *  - Sanitizes the emitted JSON Schema for cross-provider compatibility while
 *    keeping strict Zod runtime validation via jsonSchema(..., { validate }).
 *  - Wraps the definition with tool({ inputSchema, execute }) from the AI SDK.
 *  - Times each call, audits the result, and catches errors into { error: string }.
 */
export function buildToolSet(ctx: AgentContext, defs: AIToolDefinition[]): ToolSet {
  const result: ToolSet = {}

  for (const def of defs) {
    if (def.isAvailable?.(ctx) === false) continue

    const rawSchema = asSchema(def.input).jsonSchema as Record<string, unknown>
    const sanitized = sanitizeToolJsonSchema(rawSchema)
    const wrappedSchema = jsonSchema(sanitized as Parameters<typeof jsonSchema>[0], {
      validate: (value) => {
        const parsed = def.input.safeParse(value)
        return parsed.success
          ? { success: true, value: parsed.data }
          : { success: false, error: parsed.error }
      },
    })

    result[def.name] = tool({
      description: def.description,
      inputSchema: wrappedSchema,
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
