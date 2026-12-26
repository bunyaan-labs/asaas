import type { Payload } from 'payload'
import { resolveRuntimeLiveKitConfig, type LiveKitServiceMode } from '@bunyaan/payload-livekit'

export interface LiveKitConnectionStatus {
  configured: boolean
  serverUrl: string
  mode: LiveKitServiceMode
  source: 'settings' | 'missing'
}

/**
 * Server-side helper that checks whether LiveKit server credentials are
 * configured in Payload Admin → Settings → LiveKit Settings (`livekit-settings`).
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
      mode: config.mode,
      source: configured ? 'settings' : 'missing',
    }
  } catch {
    return {
      configured: false,
      serverUrl: '',
      mode: 'self-hosted',
      source: 'missing',
    }
  }
}
