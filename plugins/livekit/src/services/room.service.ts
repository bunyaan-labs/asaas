import 'only-server'
import { RoomServiceClient } from 'livekit-server-sdk'
import { getResolvedConfig } from '../config'

function getClient(): RoomServiceClient {
  const config = getResolvedConfig()
  if (!config.serverUrl || !config.apiKey || !config.apiSecret) {
    throw new Error('[@bunyaan/payload-livekit] Credentials not configured.')
  }
  const apiUrl = config.serverUrl.replace('wss://', 'https://').replace('ws://', 'http://')
  return new RoomServiceClient(apiUrl, config.apiKey, config.apiSecret)
}

export async function createLiveKitRoom(
  roomName: string,
  options?: { maxParticipants?: number; emptyTimeout?: number; metadata?: string },
): Promise<void> {
  const config = getResolvedConfig()
  const client = getClient()
  await client.createRoom({
    name: roomName,
    maxParticipants: options?.maxParticipants ?? config.roomDefaults.maxParticipants,
    emptyTimeout: options?.emptyTimeout ?? config.roomDefaults.emptyTimeout,
    metadata: options?.metadata,
  })
}

export async function deleteLiveKitRoom(roomName: string): Promise<void> {
  await getClient().deleteRoom(roomName)
}

export async function listLiveKitRooms() {
  return getClient().listRooms()
}

export async function getParticipants(roomName: string) {
  return getClient().listParticipants(roomName)
}

export async function removeParticipant(roomName: string, identity: string): Promise<void> {
  await getClient().removeParticipant(roomName, identity)
}

export async function muteParticipantTrack(
  roomName: string,
  identity: string,
  trackSid: string,
  muted: boolean,
): Promise<void> {
  await getClient().mutePublishedTrack(roomName, identity, trackSid, muted)
}

export async function updateRoomMetadata(roomName: string, metadata: string): Promise<void> {
  await getClient().updateRoomMetadata(roomName, metadata)
}

export async function sendRoomData(
  roomName: string,
  data: Uint8Array,
  destinationIdentities?: string[],
): Promise<void> {
  await getClient().sendData(roomName, data, 1, { destinationIdentities })
}
