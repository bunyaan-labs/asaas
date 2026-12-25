import 'only-server'
import type { BasePayload } from 'payload'
import { AgentDispatchClient } from 'livekit-server-sdk'
import { resolveRuntimeLiveKitConfig } from '../config'

/**
 * LiveKit Agents integration.
 *
 * Uses LiveKit's explicit `AgentDispatchClient` API so dispatching an agent
 * never overwrites existing room metadata.
 *
 * Full LiveKit Agents setup guide:
 * https://docs.livekit.io/agents/
 */

export interface DispatchAgentOptions {
  /** The LiveKit room name to dispatch the agent to */
  roomName: string
  /** Type of agent job */
  agentType: 'transcriber' | 'summariser' | 'voice_assistant'
  /** Registered worker agent name (defaults to `agentType`) */
  agentName?: string
  /** Optional metadata passed to the agent job */
  metadata?: Record<string, unknown>
  /** Optional Payload instance to resolve DB-backed LiveKit credentials */
  payload?: BasePayload
}

/**
 * Dispatch a LiveKit Agent to a room using explicit `AgentDispatchClient.createDispatch`.
 */
export async function dispatchAgent(options: DispatchAgentOptions): Promise<void> {
  const config = await resolveRuntimeLiveKitConfig(options.payload)
  if (!config.serverUrl || !config.apiKey || !config.apiSecret) {
    throw new Error('[@bunyaan/payload-livekit] LiveKit credentials not configured.')
  }

  const apiUrl = config.serverUrl.replace('wss://', 'https://').replace('ws://', 'http://')
  const metadata = JSON.stringify({
    type: options.agentType,
    requestedAt: Date.now(),
    ...options.metadata,
  })

  const client = new AgentDispatchClient(apiUrl, config.apiKey, config.apiSecret)
  await client.createDispatch(options.roomName, options.agentName ?? options.agentType, {
    metadata,
  })
}

/**
 * Get the agent participant worker configuration snippet.
 */
export function getAgentWorkerTemplate(agentType: 'transcriber' | 'voice_assistant'): string {
  if (agentType === 'transcriber') {
    return `# LiveKit Transcription Agent Worker (Python)
# Install: pip install livekit-agents livekit-plugins-deepgram
#
# Save as agent_worker.py and run: python agent_worker.py start
#
# from livekit import agents, rtc
# from livekit.plugins import deepgram
#
# async def entrypoint(ctx: agents.JobContext):
#     await ctx.connect()
#     transcription = deepgram.STT()
#     async for event in transcription.stream(ctx.room):
#         # Broadcast subtitle segment to all participants
#         payload = json.dumps({
#             "type": "subtitle",
#             "segment": {
#                 "id": str(uuid.uuid4()),
#                 "text": event.alternatives[0].transcript,
#                 "locale": "en",
#                 "speakerIdentity": event.speaker_id or "agent",
#                 "isFinal": event.is_final,
#             }
#         }).encode()
#         await ctx.room.local_participant.publish_data(payload, reliable=True)
#
# if __name__ == "__main__":
#     agents.cli.run_app(agents.WorkerOptions(entrypoint_fnc=entrypoint))`
  }

  return `# LiveKit Voice Assistant Agent Worker — see https://docs.livekit.io/agents/`
}
