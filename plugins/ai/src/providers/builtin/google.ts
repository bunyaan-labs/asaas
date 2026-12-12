import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { resilientProviderFetch } from '../providerFetch'
import type { AIProviderAdapter } from '../types'

/**
 * Built-in adapter for Google Gemini.
 * Method names verified against @ai-sdk/google v2:
 *   callable (modelId) / .languageModel() — language models
 *   .textEmbedding()                       — text embeddings (preferred over deprecated .embedding())
 */
export const googleAdapter: AIProviderAdapter = {
  id: 'google',
  label: 'Google Gemini',
  supports: ['chat', 'fast', 'embedding'],

  languageModel(creds, modelId) {
    return createGoogleGenerativeAI({
      apiKey: creds.apiKey,
      fetch: resilientProviderFetch,
    })(modelId)
  },

  embeddingModel(creds, modelId) {
    return createGoogleGenerativeAI({
      apiKey: creds.apiKey,
      fetch: resilientProviderFetch,
    }).textEmbedding(modelId)
  },
}
