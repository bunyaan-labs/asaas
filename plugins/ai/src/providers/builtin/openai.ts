import { createOpenAI } from '@ai-sdk/openai'
import { resilientProviderFetch } from '../providerFetch'
import type { AIProviderAdapter, ProviderCredentials } from '../types'

function createClient(creds: ProviderCredentials) {
  return createOpenAI({
    apiKey: creds.apiKey,
    baseURL: creds.baseUrl?.trim() || undefined,
    organization: creds.organization?.trim() || undefined,
    fetch: resilientProviderFetch,
  })
}

/**
 * Built-in adapter for OpenAI.
 * Method names verified against @ai-sdk/openai v2:
 *   .languageModel() / callable (modelId) — language models
 *   .embedding()                           — text embeddings
 *   .transcription()                       — speech-to-text
 *   .speech()                              — text-to-speech
 */
export const openaiAdapter: AIProviderAdapter = {
  id: 'openai',
  label: 'OpenAI',
  supports: ['chat', 'fast', 'embedding', 'stt', 'tts'],

  languageModel(creds, modelId) {
    return createClient(creds)(modelId)
  },

  embeddingModel(creds, modelId) {
    return createClient(creds).embedding(modelId)
  },

  transcriptionModel(creds, modelId) {
    return createClient(creds).transcription(modelId)
  },

  speechModel(creds, modelId) {
    return createClient(creds).speech(modelId)
  },
}
