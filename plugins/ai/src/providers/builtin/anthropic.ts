import { createAnthropic } from '@ai-sdk/anthropic'
import { resilientProviderFetch } from '../providerFetch'
import type { AIProviderAdapter } from '../types'

/**
 * Built-in adapter for Anthropic Claude.
 * Supports chat and fast slots only — no embedding / STT / TTS.
 * Method names verified against @ai-sdk/anthropic v2:
 *   callable (modelId) / .languageModel() — language models
 */
export const anthropicAdapter: AIProviderAdapter = {
  id: 'anthropic',
  label: 'Anthropic',
  supports: ['chat', 'fast'],

  languageModel(creds, modelId) {
    return createAnthropic({
      apiKey: creds.apiKey,
      fetch: resilientProviderFetch,
    })(modelId)
  },
}
