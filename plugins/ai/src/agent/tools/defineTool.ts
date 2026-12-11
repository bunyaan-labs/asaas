import type { ZodType, infer as ZodInfer } from 'zod'
import type { AgentContext } from '../context'

export type { AgentContext }

export interface AIToolDefinition<I extends ZodType = ZodType, O = unknown> {
  name: string
  kind: 'read' | 'propose' | 'ui'
  description: string
  input: I
  isAvailable?(ctx: AgentContext): boolean
  execute(input: ZodInfer<I>, ctx: AgentContext): Promise<O>
}

/**
 * Identity helper — gives full type inference for AIToolDefinition
 * while keeping the definition concise at the call site.
 */
export const defineAITool = <I extends ZodType, O>(
  def: AIToolDefinition<I, O>,
): AIToolDefinition<I, O> => def
