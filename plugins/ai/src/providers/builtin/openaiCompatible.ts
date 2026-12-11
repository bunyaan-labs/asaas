import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import type { AIProviderAdapter } from '../types'

/**
 * Built-in adapter for any OpenAI-compatible API endpoint.
 * Requires baseUrl to be configured in AI Settings.
 * Supports chat, fast, and embedding slots.
 * Method names verified against @ai-sdk/openai-compatible v1:
 *   callable (modelId) / .languageModel() — language models
 *   .textEmbeddingModel()                  — text embeddings
 */
export const openaiCompatibleAdapter: AIProviderAdapter = {
  id: 'openai-compatible',
  label: 'OpenAI-Compatible',
  supports: ['chat', 'fast', 'embedding'],

  languageModel(creds, modelId) {
    return createOpenAICompatible({
      name: 'openai-compatible',
      baseURL: creds.baseUrl ?? '',
      apiKey: creds.apiKey,
    })(modelId)
  },

  embeddingModel(creds, modelId) {
    return createOpenAICompatible({
      name: 'openai-compatible',
      baseURL: creds.baseUrl ?? '',
      apiKey: creds.apiKey,
    }).textEmbeddingModel(modelId)
  },
}
