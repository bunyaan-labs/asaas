import 'only-server'
import { generateText, stepCountIs, tool } from 'ai'
import type { Payload } from 'payload'
import { z } from 'zod'
import type { ProviderCredentials } from './types'
import { getProviderAdapter } from './registry'
import { getAISettingsDecrypted, isMaskedValue } from './secrets.service'
import { envFallback } from './resolveModel.service'

interface ProbeBinding {
  providerId: string
  modelId: string
  apiKey?: string
  baseUrl?: string
}

interface ProbeResult {
  ok: boolean
  latencyMs: number
  supportsTools: boolean
  error?: string
}

/**
 * Probes a provider adapter to verify connectivity and basic capability.
 *
 * 1. Sends a trivial prompt to measure latency.
 * 2. Sends a second prompt with a tool definition to check tool-call support.
 *
 * Returns a structured result — never throws.
 */
export async function probeProvider(payload: Payload, binding: ProbeBinding): Promise<ProbeResult> {
  const t0 = Date.now()
  try {
    // Resolve credentials from AI Settings.
    const settings = await getAISettingsDecrypted(payload)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic settings shape
    const providers = (settings['providers'] as Array<Record<string, any>>) ?? []
    const providerEntry = providers.find(
      (p) => p['providerKey'] === binding.providerId || p['adapter'] === binding.providerId,
    )

    const adapterId = (providerEntry?.['adapter'] as string | undefined) ?? binding.providerId

    // Prefer unmasked live apiKey if provided directly from the test UI
    const resolvedApiKey =
      binding.apiKey && !isMaskedValue(binding.apiKey)
        ? binding.apiKey.trim()
        : ((providerEntry?.['apiKey'] as string | undefined) ?? envFallback(adapterId))

    // Guard: Prevent sending masked or missing keys to avoid ByteString header encoding errors
    if (!resolvedApiKey || isMaskedValue(resolvedApiKey)) {
      return {
        ok: false,
        latencyMs: 0,
        supportsTools: false,
        error: !resolvedApiKey
          ? `No API key configured for provider "${binding.providerId}". Please enter your API key in AI Settings and save.`
          : `API key for provider "${binding.providerId}" is masked or invalid. Please re-enter your actual API key and save before testing.`,
      }
    }

    const creds: ProviderCredentials = {
      apiKey: resolvedApiKey,
      baseUrl: binding.baseUrl || (providerEntry?.['baseUrl'] as string | undefined),
      organization: providerEntry?.['organization'] as string | undefined,
    }

    const adapter = getProviderAdapter(payload, adapterId)
    const model = adapter.languageModel(creds, binding.modelId)

    // --- Step 1: Connectivity check ---
    await generateText({
      model,
      prompt: 'Reply with OK',
      maxOutputTokens: 5,
    })

    const latencyMs = Date.now() - t0

    // --- Step 2: Tool-call support check ---
    let supportsTools = false
    try {
      const toolResult = await generateText({
        model,
        prompt: 'Call ping with ok=true',
        tools: {
          ping: tool({
            inputSchema: z.object({ ok: z.boolean() }),
            execute: async () => 'pong' as const,
          }),
        },
        // AI SDK v5: maxSteps replaced by stopWhen + stepCountIs
        stopWhen: stepCountIs(2),
      })
      // If any tool was called in the steps, the model supports tools.
      supportsTools = toolResult.steps.some((step) => step.toolCalls.length > 0)
    } catch {
      // Tool call failure is non-fatal — model just doesn't support tools.
      supportsTools = false
    }

    return { ok: true, latencyMs, supportsTools }
  } catch (err) {
    const latencyMs = Date.now() - t0
    const rawError = String(err)

    // Provide user-friendly error messages for common network issues
    let userFriendlyError = rawError

    if (rawError.includes('ECONNRESET') || rawError.includes('ECONNREFUSED')) {
      userFriendlyError = `Network error: Connection was reset or refused. This usually means:\n• The API endpoint is unreachable from your server\n• A firewall or proxy is blocking the connection\n• The provider's API is temporarily down\n\nTry again in a few moments, or check your network configuration.`
    } else if (rawError.includes('ETIMEDOUT') || rawError.includes('timeout')) {
      userFriendlyError = `Connection timed out. The API endpoint took too long to respond. This may be due to network latency or provider issues. Try again.`
    } else if (rawError.includes('ENOTFOUND') || rawError.includes('getaddrinfo')) {
      userFriendlyError = `DNS lookup failed. Could not resolve the API hostname. Check your network connection and DNS settings.`
    } else if (rawError.includes('401') || rawError.includes('Unauthorized')) {
      userFriendlyError = `Authentication failed (401). Your API key may be invalid, expired, or not have the required permissions. Double-check your API key in AI Settings.`
    } else if (rawError.includes('403') || rawError.includes('Forbidden')) {
      userFriendlyError = `Access denied (403). Your API key doesn't have permission to access this model. Check your provider account settings.`
    } else if (rawError.includes('429') || rawError.includes('rate limit')) {
      userFriendlyError = `Rate limit exceeded (429). You've made too many requests. Wait a moment and try again.`
    } else if (rawError.includes('500') || rawError.includes('502') || rawError.includes('503')) {
      userFriendlyError = `Provider server error. The AI provider is experiencing issues. Try again in a few moments.`
    } else if (
      rawError.includes('certificate') ||
      rawError.includes('SSL') ||
      rawError.includes('TLS')
    ) {
      userFriendlyError = `SSL/TLS certificate error. There may be a security issue with the connection. Check your server's certificate configuration.`
    }

    return {
      ok: false,
      latencyMs,
      supportsTools: false,
      error: userFriendlyError,
    }
  }
}
