import 'only-server'
import { randomUUID } from 'node:crypto'
import type { BasePayload } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'
import { generateRoomToken } from './token.service'
import { createLiveKitRoom } from './room.service'
import type { CallResponse, CallType } from '../types'

/**
 * Creates a private LiveKit room for a 1:1 call, persists the caller/callee
 * membership in `live-rooms` (when `payload` is provided), and returns the
 * caller's access token.
 */
export async function initiateCall(options: {
  callerUserId: string
  callerName: string
  calleeUserId: string
  callType: CallType
  payload?: BasePayload
}): Promise<CallResponse> {
  const { callerUserId, callerName, calleeUserId, payload } = options

  // Cryptographically random call identifier (non-enumerable)
  const callId = `call_${randomUUID()}`
  const roomSlug = callId

  if (payload) {
    await payload.create({
      collection: 'live-rooms' as any,
      overrideAccess: true,
      data: {
        title: 'Direct Call',
        slug: callId,
        roomType: 'call',
        status: 'live',
        access: 'members_only',
        host: callerUserId,
        presenters: [calleeUserId],
        livekitRoomName: callId,
        settings: {
          maxParticipants: 2,
          isRecordingEnabled: false,
          enableChat: true,
          enableScreenShare: true,
          muteOnEntry: false,
          autoEndIdleMinutes: 2,
        },
      } as any,
    })
  }

  // Create the LiveKit SFU room (private, 2 participants, 2-minute idle timeout)
  await createLiveKitRoom(roomSlug, { maxParticipants: 2, emptyTimeout: 120, payload })

  // Mint caller's token as host
  const tokenResponse = await generateRoomToken(roomSlug, callerName, 'host', `user_${callerUserId}`, {
    payload,
  })

  // Notify ecosystem integrations (e.g. incoming call signaling via @bunyaan/payload-realtime)
  try {
    const config = await resolveRuntimeLiveKitConfig(payload)
    await config.hooks?.onCallInitiated?.({
      payload,
      callId,
      roomSlug,
      callerUserId,
      callerName,
      calleeUserId: options.calleeUserId,
      callType: options.callType,
    })
  } catch (err) {
    console.warn('[@bunyaan/payload-livekit] onCallInitiated hook failed:', err)
  }

  return {
    callId,
    roomSlug,
    token: tokenResponse.token,
    serverUrl: tokenResponse.serverUrl,
  }
}

/**
 * Returns an access token for an authorized callee joining an existing call room.
 */
export async function joinCall(options: {
  roomSlug: string
  calleeUserId: string
  calleeName: string
  callType: CallType
  payload?: BasePayload
}): Promise<{ token: string; serverUrl: string }> {
  const { roomSlug, calleeUserId, calleeName, payload } = options
  const tokenResponse = await generateRoomToken(
    roomSlug,
    calleeName,
    'participant',
    `user_${calleeUserId}`,
    { payload },
  )
  return { token: tokenResponse.token, serverUrl: tokenResponse.serverUrl }
}
