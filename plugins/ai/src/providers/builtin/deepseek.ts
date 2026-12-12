import { createDeepSeek } from '@ai-sdk/deepseek'
import { resilientProviderFetch } from '../providerFetch'
import type { AIProviderAdapter } from '../types'

/**
 * Built-in adapter for DeepSeek.
 * Supports chat and fast slots only — no embedding / STT / TTS.
 * Method names verified against @ai-sdk/deepseek v1:
 *   callable (modelId) / .languageModel() — language models
 */
export const deepseekAdapter: AIProviderAdapter = {
  id: 'deepseek',
  label: 'DeepSeek',
  supports: ['chat', 'fast'],

  languageModel(creds, modelId) {
    return createDeepSeek({
      apiKey: creds.apiKey,
      ...(creds.baseUrl ? { baseURL: creds.baseUrl } : {}),
      fetch: resilientProviderFetch,
    })(modelId)
  },
}
