import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { resilientProviderFetch } from '../providerFetch'
import type { AIProviderAdapter, ProviderCredentials } from '../types'

function createClient(creds: ProviderCredentials) {
  const baseURL = (creds.baseUrl?.trim() || 'http://localhost:11434').replace(/\/+$/, '') + '/v1'
  return createOpenAICompatible({
    name: 'ollama',
    baseURL,
    // Ollama does not require an API key; passing empty string satisfies the type.
    apiKey: creds.apiKey ?? '',
    fetch: resilientProviderFetch,
  })
}

/**
 * Built-in adapter for Ollama (local models).
 * Uses the OpenAI-compatible interface pointing at the local Ollama server.
 * Supports chat, fast, and embedding slots. No API key required.
 * Method names verified against @ai-sdk/openai-compatible v1:
 *   callable (modelId) / .languageModel() — language models
 *   .textEmbeddingModel()                  — text embeddings
 */
export const ollamaAdapter: AIProviderAdapter = {
  id: 'ollama',
  label: 'Ollama',
  supports: ['chat', 'fast', 'embedding'],

  languageModel(creds, modelId) {
    return createClient(creds)(modelId)
  },

  embeddingModel(creds, modelId) {
    return createClient(creds).textEmbeddingModel(modelId)
  },
}
