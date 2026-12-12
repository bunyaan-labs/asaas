import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { resilientProviderFetch } from '../providerFetch'
import type { AIProviderAdapter } from '../types'

/**
 * Built-in adapter for OpenRouter (https://openrouter.ai).
 * Uses the OpenAI-compatible interface with OpenRouter's base URL.
 * Supports chat and fast slots only.
 * Method names verified against @ai-sdk/openai-compatible v1:
 *   callable (modelId) / .languageModel() — language models
 */
export const openrouterAdapter: AIProviderAdapter = {
  id: 'openrouter',
  label: 'OpenRouter',
  supports: ['chat', 'fast'],

  languageModel(creds, modelId) {
    return createOpenAICompatible({
      name: 'openrouter',
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: creds.apiKey,
      fetch: resilientProviderFetch,
    })(modelId)
  },
}
