import type { Payload } from 'payload'
import { resolveRuntimeLiveKitConfig } from '@bunyaan/payload-livekit'

export interface LiveKitConnectionStatus {
  configured: boolean
  serverUrl: string
  source: 'env-or-db' | 'missing'
}

/**
 * Server-side helper that checks whether LiveKit server credentials are present
 * in EITHER:
 *   1. Payload Admin → Settings → LiveKit Settings (`livekit-settings` global), OR
 *   2. Environment variables (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`).
 *
 * Never exposes API keys or secrets to the browser.
 */
export async function getLiveKitConnectionStatus(
  payload: Payload,
): Promise<LiveKitConnectionStatus> {
  try {
    const config = await resolveRuntimeLiveKitConfig(payload)
    const configured = Boolean(config.serverUrl && config.apiKey && config.apiSecret)
    return {
      configured,
      serverUrl: config.serverUrl || '',
      source: configured ? 'env-or-db' : 'missing',
    }
  } catch {
    const configured = Boolean(
      process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET,
    )
    return {
      configured,
      serverUrl: process.env.LIVEKIT_URL || '',
      source: configured ? 'env-or-db' : 'missing',
    }
  }
}
