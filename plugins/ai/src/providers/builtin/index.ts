import { registerBuiltinAdapter } from '../registry'
import { anthropicAdapter } from './anthropic'
import { deepseekAdapter } from './deepseek'
import { googleAdapter } from './google'
import { groqAdapter } from './groq'
import { ollamaAdapter } from './ollama'
import { openaiAdapter } from './openai'
import { openaiCompatibleAdapter } from './openaiCompatible'
import { openrouterAdapter } from './openrouter'

/** Module-level idempotency guard — prevents re-registration if this module is
 *  loaded multiple times (e.g. in test suites that re-import aiPlugin). */
let _registered = false

/**
 * Register all 8 built-in provider adapters into the BUILTIN_ADAPTERS map.
 * Safe to call multiple times — subsequent calls are no-ops.
 */
export function registerBuiltinAdapters(): void {
  if (_registered) return
  ;[
    openaiAdapter,
    anthropicAdapter,
    googleAdapter,
    groqAdapter,
    deepseekAdapter,
    openrouterAdapter,
    ollamaAdapter,
    openaiCompatibleAdapter,
  ].forEach(registerBuiltinAdapter)
  _registered = true
}
