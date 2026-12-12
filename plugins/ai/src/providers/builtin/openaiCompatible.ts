import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { resilientProviderFetch } from '../providerFetch'
import type { AIProviderAdapter, ProviderCredentials } from '../types'

function createClient(creds: ProviderCredentials) {
  return createOpenAICompatible({
    name: 'openai-compatible',
    baseURL: creds.baseUrl ?? '',
    apiKey: creds.apiKey,
    fetch: resilientProviderFetch,
  })
}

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
    return createClient(creds)(modelId)
  },

  embeddingModel(creds, modelId) {
    return createClient(creds).textEmbeddingModel(modelId)
  },
}
