import 'only-server'
import { AccessToken } from 'livekit-server-sdk'
import type { BasePayload } from 'payload'
import { resolveRuntimeLiveKitConfig, type ResolvedLiveKitConfig } from '../config'
import type { TokenRequest, TokenResponse, ParticipantRole } from '../types'

function buildGrants(role: ParticipantRole, roomName: string) {
  const base = { room: roomName, roomJoin: true }
  switch (role) {
    case 'host':
      return {
        ...base,
        roomAdmin: true,
        roomRecord: true,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
        canUpdateOwnMetadata: true,
      }
    case 'presenter':
      return {
        ...base,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
        canUpdateOwnMetadata: true,
      }
    case 'viewer':
      return {
        ...base,
        canPublish: false,
        canSubscribe: true,
        canPublishData: true,
        canUpdateOwnMetadata: false,
      }
    case 'participant':
    default:
      return {
        ...base,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
        canUpdateOwnMetadata: true,
      }
  }
}

export async function generateToken(
  request: TokenRequest & {
    payload?: BasePayload
    configOverride?: ResolvedLiveKitConfig
    restrictedToWaitingRoom?: boolean
  },
): Promise<TokenResponse> {
  const config =
    request.configOverride ?? (await resolveRuntimeLiveKitConfig(request.payload))
  if (!config.apiKey || !config.apiSecret) {
    throw new Error('[@bunyaan/payload-livekit] API credentials not configured.')
  }

  const {
    roomSlug,
    participantName,
    participantIdentity,
    role = 'participant',
    metadata,
    ttl,
  } = request
  const roomName = roomSlug
  const identity =
    participantIdentity ??
    `${role}_${participantName.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`
  const effectiveTtl = ttl ?? config.tokenDefaults.ttl

  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity,
    name: participantName,
    metadata: metadata ? JSON.stringify(metadata) : undefined,
    ttl: effectiveTtl,
  })

  if (request.restrictedToWaitingRoom) {
    token.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: false,
      canSubscribe: false,
      canPublishData: true,
      canUpdateOwnMetadata: false,
    })
  } else {
    token.addGrant(buildGrants(role, roomName))
  }

  const jwt = await token.toJwt()
  return {
    token: jwt,
    serverUrl: config.serverUrl,
    roomName,
    participantIdentity: identity,
    expiresAt: Date.now() + effectiveTtl * 1000,
    ...(request.restrictedToWaitingRoom ? { inWaitingRoom: true } : {}),
  }
}

export async function generateRoomToken(
  roomName: string,
  participantName: string,
  role: ParticipantRole = 'participant',
  identity?: string,
  options?: { payload?: BasePayload; configOverride?: ResolvedLiveKitConfig },
): Promise<TokenResponse> {
  return generateToken({
    roomSlug: roomName,
    participantName,
    participantIdentity: identity,
    role,
    payload: options?.payload,
    configOverride: options?.configOverride,
  })
}
