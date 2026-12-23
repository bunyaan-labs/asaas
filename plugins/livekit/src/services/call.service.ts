import 'only-server'
import { generateRoomToken } from './token.service'
import { createLiveKitRoom } from './room.service'
import type { CallResponse, CallType } from '../types'

/**
 * Creates a private LiveKit room for a 1:1 or group call and returns
 * the caller's access token. The callee fetches their own token via
 * /api/livekit/token after accepting the call signal.
 */
export async function initiateCall(options: {
  callerUserId: string
  callerName: string
  calleeUserId: string
  callType: CallType
}): Promise<CallResponse> {
  const { callerUserId, callerName, callType } = options

  // Generate a unique room for this call
  const callId = `call_${callerUserId}_${Date.now()}`
  const roomSlug = callId

  // Create the LiveKit room (private, 2 participants, 2-minute idle timeout)
  await createLiveKitRoom(roomSlug, { maxParticipants: 2, emptyTimeout: 120 })

  // Mint caller's token as host
  const tokenResponse = await generateRoomToken(roomSlug, callerName, 'host', callerUserId)

  return {
    callId,
    roomSlug,
    token: tokenResponse.token,
    serverUrl: tokenResponse.serverUrl,
  }
}

/**
 * Returns an access token for a callee joining an existing call room.
 */
export async function joinCall(options: {
  roomSlug: string
  calleeUserId: string
  calleeName: string
  callType: CallType
}): Promise<{ token: string; serverUrl: string }> {
  const { roomSlug, calleeUserId, calleeName } = options
  const tokenResponse = await generateRoomToken(roomSlug, calleeName, 'participant', calleeUserId)
  return { token: tokenResponse.token, serverUrl: tokenResponse.serverUrl }
}
