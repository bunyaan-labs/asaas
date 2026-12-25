import 'only-server'
import { IngressClient, IngressInput } from 'livekit-server-sdk'
import type { BasePayload } from 'payload'
import { resolveRuntimeLiveKitConfig } from '../config'

async function getIngressClient(payload?: BasePayload): Promise<IngressClient> {
  const config = await resolveRuntimeLiveKitConfig(payload)
  if (!config.serverUrl || !config.apiKey || !config.apiSecret) {
    throw new Error('[@bunyaan/payload-livekit] Credentials not configured.')
  }
  const apiUrl = config.serverUrl.replace('wss://', 'https://').replace('ws://', 'http://')
  return new IngressClient(apiUrl, config.apiKey, config.apiSecret)
}

export interface IngressInfo {
  ingressId: string
  streamKey: string
  url: string
}

export async function createRtmpIngress(
  roomName: string,
  participantName = 'Broadcaster',
  payload?: BasePayload,
): Promise<IngressInfo> {
  const client = await getIngressClient(payload)

  const ingress = await client.createIngress(IngressInput.RTMP_INPUT, {
    name: `ingress_${roomName}`,
    roomName,
    participantName,
    participantIdentity: `broadcaster_${roomName}`,
  })

  return {
    ingressId: ingress.ingressId,
    streamKey: ingress.streamKey,
    url: ingress.url,
  }
}

export async function createWhipIngress(
  roomName: string,
  participantName = 'Broadcaster',
  payload?: BasePayload,
): Promise<IngressInfo> {
  const client = await getIngressClient(payload)

  const ingress = await client.createIngress(IngressInput.WHIP_INPUT, {
    name: `whip_${roomName}`,
    roomName,
    participantName,
    participantIdentity: `broadcaster_whip_${roomName}`,
  })

  return {
    ingressId: ingress.ingressId,
    streamKey: ingress.streamKey,
    url: ingress.url,
  }
}

export async function deleteIngress(ingressId: string, payload?: BasePayload): Promise<void> {
  const client = await getIngressClient(payload)
  await client.deleteIngress(ingressId)
}

export async function listIngresses(roomName: string, payload?: BasePayload) {
  const client = await getIngressClient(payload)
  return client.listIngress({ roomName })
}
