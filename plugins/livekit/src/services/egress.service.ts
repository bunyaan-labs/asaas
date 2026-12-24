import 'only-server'
import { EgressClient, EncodedFileOutput, EncodedFileType, S3Upload, StreamOutput } from 'livekit-server-sdk'
import type { BasePayload } from 'payload'
import { resolveRuntimeLiveKitConfig, type ResolvedLiveKitConfig } from '../config'
import type { StartRecordingRequest, StartMultistreamRequest, EgressResponse } from '../types'

async function getEgressClient(
  payload?: BasePayload,
): Promise<{ client: EgressClient; config: ResolvedLiveKitConfig }> {
  const config = await resolveRuntimeLiveKitConfig(payload)
  if (!config.serverUrl || !config.apiKey || !config.apiSecret) {
    throw new Error('[@bunyaan/payload-livekit] Credentials not configured.')
  }
  const apiUrl = config.serverUrl.replace('wss://', 'https://').replace('ws://', 'http://')
  return { client: new EgressClient(apiUrl, config.apiKey, config.apiSecret), config }
}

export async function startRoomCompositeRecording(
  request: StartRecordingRequest & { payload?: BasePayload },
): Promise<EgressResponse> {
  const { client, config } = await getEgressClient(request.payload)

  const bucket = request.s3Bucket ?? config.egress.bucket
  if (!bucket) {
    throw new Error('[@bunyaan/payload-livekit] S3 bucket not configured for egress recording.')
  }

  const outputPath = `${request.s3Path ?? config.egress.pathPrefix}${request.roomSlug}_${Date.now()}.mp4`

  const s3 = new S3Upload({
    accessKey: config.egress.accessKey,
    secret: config.egress.secretKey,
    region: config.egress.region,
    bucket,
    endpoint: config.egress.endpoint || undefined,
  })

  const fileOutput = new EncodedFileOutput({
    fileType: EncodedFileType.MP4,
    filepath: outputPath,
    output: { case: 's3', value: s3 },
  })

  const egress = await client.startRoomCompositeEgress(
    request.roomSlug,
    { file: fileOutput },
    { layout: request.layout ?? 'speaker' },
  )

  return { egressId: egress.egressId, status: 'starting' }
}

export async function startMultistreamEgress(
  request: StartMultistreamRequest & { payload?: BasePayload },
): Promise<EgressResponse> {
  const { client } = await getEgressClient(request.payload)

  const streamUrls = request.destinations.map((dest) => `${dest.rtmpUrl.replace(/\/+$/, '')}/${dest.streamKey}`)
  const streamOutput = new StreamOutput({ urls: streamUrls })

  const egress = await client.startRoomCompositeEgress(request.roomSlug, {
    stream: streamOutput,
  })

  return { egressId: egress.egressId, status: 'starting' }
}

export async function stopEgress(egressId: string, payload?: BasePayload): Promise<void> {
  const { client } = await getEgressClient(payload)
  await client.stopEgress(egressId)
}

export async function listEgresses(roomName: string, payload?: BasePayload) {
  const { client } = await getEgressClient(payload)
  return client.listEgress({ roomName })
}
