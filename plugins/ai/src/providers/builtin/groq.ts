import { createGroq } from '@ai-sdk/groq'
import { resilientProviderFetch } from '../providerFetch'
import type { AIProviderAdapter } from '../types'

/**
 * Built-in adapter for Groq.
 * Method names verified against @ai-sdk/groq v2:
 *   callable (modelId) / .languageModel() — language models
 *   .transcription()                       — speech-to-text (Whisper on Groq)
 */
export const groqAdapter: AIProviderAdapter = {
  id: 'groq',
  label: 'Groq',
  supports: ['chat', 'fast', 'stt'],

  languageModel(creds, modelId) {
    return createGroq({
      apiKey: creds.apiKey,
      fetch: resilientProviderFetch,
    })(modelId)
  },

  transcriptionModel(creds, modelId) {
    return createGroq({
      apiKey: creds.apiKey,
      fetch: resilientProviderFetch,
    }).transcription(modelId)
  },
}
