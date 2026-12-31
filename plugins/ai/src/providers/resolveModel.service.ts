import 'only-server'
import type { EmbeddingModel, LanguageModel, SpeechModel, TranscriptionModel } from 'ai'
import type { Payload } from 'payload'
import { AIConfigError } from '../errors'
import type { ProviderCredentials } from './types'
import { getProviderAdapter } from './registry'
import { getAISettingsDecrypted, isMaskedValue } from './secrets.service'

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

interface SlotConfig {
  providerId?: string
  modelId?: string
}

interface ProviderEntry {
  id?: string // Payload's internal array row id — do NOT use for lookups
  providerKey?: string // user-defined key, e.g. "deepseek" — matches slots.*.providerId
  adapter?: string
  apiKey?: string
  baseUrl?: string
  organization?: string
  enabled?: boolean
}

/**
 * Reads OPENAI_API_KEY, ANTHROPIC_API_KEY, etc. as a last-resort fallback
 * when no apiKey is stored in AI Settings for a given adapter id.
 */
export function envFallback(adapterId: string): string | undefined {
  const map: Record<string, string> = {
    openai: 'OPENAI_API_KEY',
    anthropic: 'ANTHROPIC_API_KEY',
    google: 'GOOGLE_GENERATIVE_AI_API_KEY',
    groq: 'GROQ_API_KEY',
    deepseek: 'DEEPSEEK_API_KEY',
  }
  const envVar = map[adapterId]
  return envVar ? process.env[envVar] : undefined
}

/**
 * Shared logic: resolve a slot config + provider entry + adapter + creds
 * from the decrypted AI Settings document.
 */
async function resolveSlot(
  payload: Payload,
  slotName: string,
  fallbackSlot?: string,
): Promise<{ adapterId: string; creds: ProviderCredentials; modelId: string }> {
  const settings = await getAISettingsDecrypted(payload)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic settings shape
  const slots = (settings['slots'] as Record<string, any>) ?? {}
  const slotConfig: SlotConfig =
    (slots[slotName] as SlotConfig | undefined) ??
    (fallbackSlot ? (slots[fallbackSlot] as SlotConfig | undefined) : undefined) ??
    {}

  if (!slotConfig.providerId || !slotConfig.modelId) {
    throw new AIConfigError(
      `[payload-ai] No model configured for slot '${slotName}'. ` +
        `Configure it in AI Settings → Slots.`,
    )
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic settings shape
  const providers = (settings['providers'] as Array<any>) ?? []
  const providerEntry: ProviderEntry | undefined = (providers as Array<ProviderEntry>).find(
    (p) =>
      (p.providerKey === slotConfig.providerId || p.adapter === slotConfig.providerId) &&
      p.enabled !== false,
  )

  if (!providerEntry) {
    throw new AIConfigError(
      `[payload-ai] Provider '${slotConfig.providerId}' is not configured or is disabled. ` +
        `Enable it in AI Settings → Providers.`,
    )
  }

  const adapterId = providerEntry.adapter ?? slotConfig.providerId!
  const rawKey = typeof providerEntry.apiKey === 'string' ? providerEntry.apiKey.trim() : ''

  if (rawKey && (isMaskedValue(rawKey) || rawKey.startsWith('v1:'))) {
    throw new AIConfigError(
      `[payload-ai] API key for provider '${slotConfig.providerId}' is masked or could not be decrypted. ` +
        `Please re-enter and save your API key in AI Settings → Providers.`,
    )
  }

  const apiKey = rawKey || envFallback(adapterId)?.trim() || undefined

  if (adapterId !== 'ollama' && !apiKey) {
    throw new AIConfigError(
      `[payload-ai] No API key configured for provider '${slotConfig.providerId}'. ` +
        `Please add your API key in AI Settings → Providers.`,
    )
  }

  const baseUrl =
    typeof providerEntry.baseUrl === 'string' && providerEntry.baseUrl.trim()
      ? providerEntry.baseUrl.trim()
      : undefined
  const organization =
    typeof providerEntry.organization === 'string' && providerEntry.organization.trim()
      ? providerEntry.organization.trim()
      : undefined

  const creds: ProviderCredentials = {
    apiKey,
    baseUrl,
    organization,
  }

  return { adapterId, creds, modelId: slotConfig.modelId! }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Resolve the LanguageModel for the given slot ('chat' or 'fast').
 * Falls back to the 'chat' slot when the requested slot is not configured.
 */
export async function resolveModel(
  payload: Payload,
  slot: 'chat' | 'fast',
): Promise<LanguageModel> {
  const { adapterId, creds, modelId } = await resolveSlot(payload, slot, 'chat')
  const adapter = getProviderAdapter(payload, adapterId)
  return adapter.languageModel(creds, modelId)
}

/**
 * Resolve the EmbeddingModel configured for the 'embedding' slot.
 */
export async function resolveEmbeddingModel(payload: Payload): Promise<EmbeddingModel<string>> {
  const { adapterId, creds, modelId } = await resolveSlot(payload, 'embedding')
  const adapter = getProviderAdapter(payload, adapterId)
  if (!adapter.embeddingModel) {
    throw new AIConfigError(
      `[payload-ai] Adapter '${adapterId}' does not support the embedding slot.`,
    )
  }
  return adapter.embeddingModel(creds, modelId)
}

/**
 * Resolve the TranscriptionModel configured for the 'stt' slot.
 */
export async function resolveTranscriptionModel(payload: Payload): Promise<TranscriptionModel> {
  const { adapterId, creds, modelId } = await resolveSlot(payload, 'stt')
  const adapter = getProviderAdapter(payload, adapterId)
  if (!adapter.transcriptionModel) {
    throw new AIConfigError(
      `[payload-ai] Adapter '${adapterId}' does not support the stt (transcription) slot.`,
    )
  }
  return adapter.transcriptionModel(creds, modelId)
}

/**
 * Resolve the SpeechModel configured for the 'tts' slot.
 */
export async function resolveSpeechModel(payload: Payload): Promise<SpeechModel> {
  const { adapterId, creds, modelId } = await resolveSlot(payload, 'tts')
  const adapter = getProviderAdapter(payload, adapterId)
  if (!adapter.speechModel) {
    throw new AIConfigError(
      `[payload-ai] Adapter '${adapterId}' does not support the tts (speech) slot.`,
    )
  }
  return adapter.speechModel(creds, modelId)
}
