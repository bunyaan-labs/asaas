import 'only-server'
import { EgressClient, EncodedFileOutput, EncodedFileType, S3Upload, StreamOutput } from 'livekit-server-sdk'
import { getResolvedConfig } from '../config'
import type { StartRecordingRequest, StartMultistreamRequest, EgressResponse } from '../types'

function getEgressClient(): EgressClient {
  const config = getResolvedConfig()
  const apiUrl = config.serverUrl.replace('wss://', 'https://').replace('ws://', 'http://')
  return new EgressClient(apiUrl, config.apiKey, config.apiSecret)
}

export async function startRoomCompositeRecording(
  request: StartRecordingRequest,
): Promise<EgressResponse> {
  const config = getResolvedConfig()
  const client = getEgressClient()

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
  request: StartMultistreamRequest,
): Promise<EgressResponse> {
  const client = getEgressClient()

  const streamUrls = request.destinations.map((dest) => `${dest.rtmpUrl}/${dest.streamKey}`)
  const streamOutput = new StreamOutput({ urls: streamUrls })

  const egress = await client.startRoomCompositeEgress(request.roomSlug, {
    stream: streamOutput,
  })

  return { egressId: egress.egressId, status: 'starting' }
}

export async function stopEgress(egressId: string): Promise<void> {
  const client = getEgressClient()
  await client.stopEgress(egressId)
}

export async function listEgresses(roomName: string) {
  const client = getEgressClient()
  return client.listEgress({ roomName })
}
