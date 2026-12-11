import type { Payload } from 'payload'
import { AIConfigError } from '../errors'
import { getAIPluginOptions } from '../plugin/options'
import type { AIProviderAdapter } from './types'

/** Module-level registry populated by registerBuiltinAdapters(). */
export const BUILTIN_ADAPTERS: Map<string, AIProviderAdapter> = new Map()

/**
 * Register a single built-in adapter into the module-level map.
 * Called once per process by registerBuiltinAdapters() in builtin/index.ts.
 */
export function registerBuiltinAdapter(adapter: AIProviderAdapter): void {
  BUILTIN_ADAPTERS.set(adapter.id, adapter)
}

/**
 * Resolve an adapter by id.
 * Checks user-supplied custom adapters (from plugin options) first,
 * then falls back to the built-in registry.
 * Throws AIConfigError if no adapter is found.
 */
export function getProviderAdapter(payload: Payload, adapterId: string): AIProviderAdapter {
  // 1. Custom adapters provided by the developer take precedence.
  const options = getAIPluginOptions(payload)
  const custom = options.providers.find((a) => a.id === adapterId)
  if (custom) return custom

  // 2. Fall back to built-ins.
  const builtin = BUILTIN_ADAPTERS.get(adapterId)
  if (builtin) return builtin

  throw new AIConfigError(
    `[payload-ai] No provider adapter found for id '${adapterId}'. ` +
      `Available built-ins: ${[...BUILTIN_ADAPTERS.keys()].join(', ')}`,
  )
}
