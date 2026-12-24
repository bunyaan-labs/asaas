import type { LiveKitPluginOptions } from './types'

export interface ResolvedLiveKitConfig {
  serverUrl: string
  apiKey: string
  apiSecret: string
  webhookSecret: string
  adminGroup: string
  enableRestApi: boolean
  restApiBasePath: string
  roomDefaults: {
    maxParticipants: number
    emptyTimeout: number
    enableRecording: boolean
    enableChat: boolean
    enableScreenShare: boolean
    autoEndIdleMinutes: number
  }
  tokenDefaults: {
    ttl: number
    permissions: {
      canPublish: boolean
      canSubscribe: boolean
      canPublishData: boolean
      canUpdateOwnMetadata: boolean
    }
  }
  egress: {
    bucket: string
    accessKey: string
    secretKey: string
    region: string
    endpoint: string
    pathPrefix: string
  }
}

export function resolveConfig(options: LiveKitPluginOptions): ResolvedLiveKitConfig {
  const serverUrl = options.serverUrl || process.env.LIVEKIT_URL || ''
  const apiKey = options.apiKey || process.env.LIVEKIT_API_KEY || ''
  const apiSecret = options.apiSecret || process.env.LIVEKIT_API_SECRET || ''
  const webhookSecret = options.webhookSecret || process.env.LIVEKIT_WEBHOOK_SECRET || ''

  if (!serverUrl && process.env.NODE_ENV !== 'test') {
    console.warn(
      '[@bunyaan/payload-livekit] No server URL configured. ' +
        'Set LIVEKIT_URL env var or pass serverUrl option.',
    )
  }

  if ((!apiKey || !apiSecret) && process.env.NODE_ENV !== 'test') {
    console.warn(
      '[@bunyaan/payload-livekit] No API credentials configured. ' +
        'Set LIVEKIT_API_KEY and LIVEKIT_API_SECRET env vars.',
    )
  }

  const enableRestApi = options.enableRestApi !== false
  const rawRestApiBasePath =
    typeof options.enableRestApi === 'object'
      ? (options.enableRestApi.basePath ?? '/livekit')
      : '/livekit'
  // Payload mounts `config.endpoints` under `/api`, so strip a leading `/api`
  // prefix to avoid double-mounting at `/api/api/livekit/*`.
  const restApiBasePath =
    rawRestApiBasePath.replace(/^\/api(?=\/|$)/, '').replace(/\/+$/, '') || '/livekit'

  return {
    serverUrl,
    apiKey,
    apiSecret,
    webhookSecret,
    adminGroup: options.adminGroup ?? 'LiveKit',
    enableRestApi,
    restApiBasePath,
    roomDefaults: {
      maxParticipants: options.roomDefaults?.maxParticipants ?? 50,
      emptyTimeout: options.roomDefaults?.emptyTimeout ?? 300,
      enableRecording: options.roomDefaults?.enableRecording ?? false,
      enableChat: options.roomDefaults?.enableChat ?? true,
      enableScreenShare: options.roomDefaults?.enableScreenShare ?? true,
      autoEndIdleMinutes: options.roomDefaults?.autoEndIdleMinutes ?? 15,
    },
    tokenDefaults: {
      ttl: options.tokenDefaults?.ttl ?? 3600,
      permissions: {
        canPublish: options.tokenDefaults?.permissions?.canPublish ?? true,
        canSubscribe: options.tokenDefaults?.permissions?.canSubscribe ?? true,
        canPublishData: options.tokenDefaults?.permissions?.canPublishData ?? true,
        canUpdateOwnMetadata: options.tokenDefaults?.permissions?.canUpdateOwnMetadata ?? true,
      },
    },
    egress: {
      bucket: options.egress?.bucket || process.env.LIVEKIT_EGRESS_S3_BUCKET || '',
      accessKey: options.egress?.accessKey || process.env.LIVEKIT_EGRESS_S3_ACCESS_KEY || '',
      secretKey: options.egress?.secretKey || process.env.LIVEKIT_EGRESS_S3_SECRET_KEY || '',
      region: options.egress?.region || process.env.LIVEKIT_EGRESS_S3_REGION || 'us-east-1',
      endpoint: options.egress?.endpoint || process.env.LIVEKIT_EGRESS_S3_ENDPOINT || '',
      pathPrefix: options.egress?.pathPrefix || 'recordings/',
    },
  }
}

let _resolvedConfig: ResolvedLiveKitConfig | null = null

export function setResolvedConfig(config: ResolvedLiveKitConfig): void {
  _resolvedConfig = config
}

export function getResolvedConfig(): ResolvedLiveKitConfig {
  if (!_resolvedConfig) {
    throw new Error(
      '[@bunyaan/payload-livekit] Plugin not initialized. ' +
        'Add livekitPlugin() to your Payload config.',
    )
  }
  return _resolvedConfig
}

export function isConfigured(): boolean {
  return _resolvedConfig !== null
}
