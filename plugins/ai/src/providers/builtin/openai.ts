import { createOpenAI } from '@ai-sdk/openai'
import type { AIProviderAdapter } from '../types'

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
    return createOpenAI({
      apiKey: creds.apiKey,
      baseURL: creds.baseUrl,
      organization: creds.organization,
    })(modelId)
  },

  embeddingModel(creds, modelId) {
    return createOpenAI({ apiKey: creds.apiKey }).embedding(modelId)
  },

  transcriptionModel(creds, modelId) {
    return createOpenAI({ apiKey: creds.apiKey }).transcription(modelId)
  },

  speechModel(creds, modelId) {
    return createOpenAI({ apiKey: creds.apiKey }).speech(modelId)
  },
}
