// Provider adapter types — Phase 1: real AI SDK model return types.
import type { EmbeddingModel, LanguageModel, SpeechModel, TranscriptionModel } from 'ai'
import type { Field } from 'payload'

export type ModelSlot = 'chat' | 'fast' | 'embedding' | 'stt' | 'tts'

export interface ProviderCredentials {
  apiKey?: string
  baseUrl?: string
  organization?: string
  headers?: Record<string, string>
}

export interface AIProviderAdapter {
  id: string
  label: string
  supports: ModelSlot[]
  /** Extra admin fields rendered conditionally in AI Settings for this provider. */
  fields?: Field[]
  languageModel(creds: ProviderCredentials, modelId: string): LanguageModel
  embeddingModel?(creds: ProviderCredentials, modelId: string): EmbeddingModel<string>
  transcriptionModel?(creds: ProviderCredentials, modelId: string): TranscriptionModel
  speechModel?(creds: ProviderCredentials, modelId: string): SpeechModel
  listModels?(creds: ProviderCredentials): Promise<string[]>
}
