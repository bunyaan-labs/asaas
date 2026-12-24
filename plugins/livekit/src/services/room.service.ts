import 'only-server'
import { DataPacket_Kind, RoomServiceClient, type ParticipantPermission } from 'livekit-server-sdk'
import type { BasePayload } from 'payload'
import { resolveRuntimeLiveKitConfig, type ResolvedLiveKitConfig } from '../config'

async function getClient(
  payload?: BasePayload,
): Promise<{ client: RoomServiceClient; config: ResolvedLiveKitConfig }> {
  const config = await resolveRuntimeLiveKitConfig(payload)
  if (!config.serverUrl || !config.apiKey || !config.apiSecret) {
    throw new Error('[@bunyaan/payload-livekit] Credentials not configured.')
  }
  const apiUrl = config.serverUrl.replace('wss://', 'https://').replace('ws://', 'http://')
  return { client: new RoomServiceClient(apiUrl, config.apiKey, config.apiSecret), config }
}

export async function createLiveKitRoom(
  roomName: string,
  options?: {
    maxParticipants?: number
    emptyTimeout?: number
    metadata?: string
    payload?: BasePayload
  },
): Promise<void> {
  const { client, config } = await getClient(options?.payload)
  await client.createRoom({
    name: roomName,
    maxParticipants: options?.maxParticipants ?? config.roomDefaults.maxParticipants,
    emptyTimeout: options?.emptyTimeout ?? config.roomDefaults.emptyTimeout,
    metadata: options?.metadata,
  })
}

export async function deleteLiveKitRoom(roomName: string, payload?: BasePayload): Promise<void> {
  const { client } = await getClient(payload)
  await client.deleteRoom(roomName)
}

export async function listLiveKitRooms(payload?: BasePayload) {
  const { client } = await getClient(payload)
  return client.listRooms()
}

export async function getParticipants(roomName: string, payload?: BasePayload) {
  const { client } = await getClient(payload)
  return client.listParticipants(roomName)
}

export async function removeParticipant(
  roomName: string,
  identity: string,
  payload?: BasePayload,
): Promise<void> {
  const { client } = await getClient(payload)
  await client.removeParticipant(roomName, identity)
}

export async function muteParticipantTrack(
  roomName: string,
  identity: string,
  trackSid: string,
  muted: boolean,
  payload?: BasePayload,
): Promise<void> {
  const { client } = await getClient(payload)
  await client.mutePublishedTrack(roomName, identity, trackSid, muted)
}

export async function updateParticipantPermissions(
  roomName: string,
  identity: string,
  permission: Partial<ParticipantPermission>,
  payload?: BasePayload,
): Promise<void> {
  const { client } = await getClient(payload)
  await client.updateParticipant(roomName, identity, { permission })
}

export async function updateRoomMetadata(
  roomName: string,
  metadata: string,
  payload?: BasePayload,
): Promise<void> {
  const { client } = await getClient(payload)
  await client.updateRoomMetadata(roomName, metadata)
}

export async function sendRoomData(
  roomName: string,
  data: Uint8Array,
  destinationIdentities?: string[],
  options?: { topic?: string; payload?: BasePayload },
): Promise<void> {
  const { client } = await getClient(options?.payload)
  await client.sendData(roomName, data, DataPacket_Kind.RELIABLE, {
    destinationIdentities,
    topic: options?.topic,
  })
}
