import 'only-server'
import { getResolvedConfig } from '../config'

/**
 * LiveKit Agents integration.
 *
 * LiveKit Agents run as separate worker processes (Python or Node.js).
 * This service provides helpers for dispatching agent jobs to an
 * already-running agent worker via the LiveKit API.
 *
 * Full LiveKit Agents setup guide:
 * https://docs.livekit.io/agents/
 */

export interface DispatchAgentOptions {
  /** The LiveKit room name to dispatch the agent to */
  roomName: string
  /** Type of agent job */
  agentType: 'transcriber' | 'summariser' | 'voice_assistant'
  /** Optional metadata passed to the agent */
  metadata?: Record<string, unknown>
}

/**
 * Dispatch a LiveKit Agent to a room by sending a room metadata update
 * that the agent worker monitors. The worker must be running separately
 * and listening for dispatch signals.
 */
export async function dispatchAgent(options: DispatchAgentOptions): Promise<void> {
  const config = getResolvedConfig()
  if (!config.serverUrl || !config.apiKey || !config.apiSecret) {
    throw new Error('[@bunyaan/payload-livekit] LiveKit credentials not configured.')
  }

  const apiUrl = config.serverUrl.replace('wss://', 'https://').replace('ws://', 'http://')

  // Set room metadata to signal the agent worker
  const metadata = JSON.stringify({
    agentDispatch: {
      type: options.agentType,
      requestedAt: Date.now(),
      ...options.metadata,
    },
  })

  const { RoomServiceClient } = await import('livekit-server-sdk')
  const client = new RoomServiceClient(apiUrl, config.apiKey, config.apiSecret)
  await client.updateRoomMetadata(options.roomName, metadata)
}

/**
 * Get the agent participant worker configuration snippet.
 *
 * Returns a Python code example for the host to set up their transcription
 * agent worker. This is documentation / scaffolding, not runtime code.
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
