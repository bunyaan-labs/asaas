import 'only-server'
import { randomUUID } from 'node:crypto'
import type { BasePayload } from 'payload'
import { resolveRuntimeLiveKitConfig, type ResolvedLiveKitConfig } from '../config'
import { extractRelationId, isRoomHostOrAdmin, isRoomPresenter, resolveRoomBySlugOrName } from './authz.service'
import { generateRoomToken } from './token.service'
import { createLiveKitRoom, deleteLiveKitRoom, LiveKitServiceError } from './room.service'
import type { CallResponse, CallType, LiveKitRoleUser, PendingCall } from '../types'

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
        title: options.callType === 'audio' ? 'Voice Call' : 'Video Call',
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

/**
 * Ends a 1:1 call room (authorized for caller, callee, or admin), tears down
 * the LiveKit room best-effort, and fires `hooks.onCallEnded`.
 */
export async function endCallSession(options: {
  payload: BasePayload
  user: LiveKitRoleUser | null | undefined
  callId: string
  config?: ResolvedLiveKitConfig
}): Promise<{ ended: true; callId: string }> {
  const { payload, user, callId } = options
  const config = options.config ?? (await resolveRuntimeLiveKitConfig(payload))

  if (!user) throw new LiveKitServiceError('Unauthorized', 401)
  if (!callId) throw new LiveKitServiceError('callId is required', 400)

  const room = await resolveRoomBySlugOrName(payload, callId)
  if (!room || room.roomType !== 'call') {
    throw new LiveKitServiceError('Call not found', 404)
  }

  const allowed = isRoomHostOrAdmin(user, room, config) || isRoomPresenter(user, room)
  if (!allowed) {
    throw new LiveKitServiceError('Forbidden', 403)
  }

  const lkRoomName = typeof room.livekitRoomName === 'string' ? room.livekitRoomName : callId
  try {
    await deleteLiveKitRoom(lkRoomName, payload)
  } catch {
    /* SFU room may already be closed */
  }

  await payload.update({
    collection: 'live-rooms' as any,
    id: String(room.id),
    data: { status: 'ended' } as any,
    overrideAccess: true,
  })

  try {
    await config.hooks?.onCallEnded?.({
      payload,
      callId,
      roomSlug: lkRoomName,
      userId: user.id !== undefined ? String(user.id) : '',
    })
  } catch (err) {
    console.warn('[@bunyaan/payload-livekit] onCallEnded hook failed:', err)
  }

  return { ended: true, callId }
}

/**
 * Lists recent active incoming 1:1 calls where the authenticated user is a
 * callee (`presenters`). Used by mobile apps on CallKit/FCM wakeup or app resume.
 */
export async function listPendingIncomingCalls(options: {
  payload: BasePayload
  user: LiveKitRoleUser | null | undefined
  maxAgeSeconds?: number
}): Promise<PendingCall[]> {
  const { payload, user, maxAgeSeconds = 120 } = options
  if (!user || user.id === undefined) return []

  const cutoff = new Date(Date.now() - Math.max(10, maxAgeSeconds) * 1000).toISOString()

  const result = await payload.find({
    collection: 'live-rooms' as any,
    where: {
      and: [
        { roomType: { equals: 'call' } },
        { status: { equals: 'live' } },
        { presenters: { contains: String(user.id) } },
        { createdAt: { greater_than_equal: cutoff } },
      ],
    },
    limit: 20,
    sort: '-createdAt',
    depth: 1,
    overrideAccess: true,
  })

  return (result.docs ?? []).map((doc: any) => {
    const hostObj = doc?.host && typeof doc.host === 'object' ? doc.host : null
    const callerUserId = extractRelationId(doc?.host) ?? ''
    const callerName =
      typeof hostObj?.name === 'string'
        ? hostObj.name
        : typeof hostObj?.email === 'string'
          ? hostObj.email
          : undefined
    const callType: CallType = doc?.title === 'Voice Call' ? 'audio' : 'video'
    return {
      callId: String(doc?.slug ?? doc?.livekitRoomName ?? doc?.id ?? ''),
      roomSlug: String(doc?.livekitRoomName ?? doc?.slug ?? ''),
      roomId: String(doc?.id ?? ''),
      callerUserId,
      ...(callerName ? { callerName } : {}),
      callType,
      createdAt: String(doc?.createdAt ?? new Date().toISOString()),
    }
  })
}
