import type { BasePayload } from 'payload'
import type {
  LiveKitPluginLifecycleHooks,
  LiveKitPluginOptions,
  LiveKitRoleCheck,
  LiveKitRoleUser,
  LiveKitServiceMode,
  LiveKitSuperChatVerifier,
  LiveKitTicketVerifier,
  LiveKitUserResolver,
} from './types'
import { tryDecryptLiveKitSecret } from './security/secrets'

export const LIVEKIT_CUSTOM_CONFIG_KEY = 'livekitPlugin'

export interface ResolvedLiveKitConfig {
  enabled: boolean
  mode: LiveKitServiceMode
  serverUrl: string
  apiKey: string
  apiSecret: string
  webhookSecret: string
  adminGroup: string
  usersCollection: string
  allowedRoleOptions?: Array<{ label: string; value: string }>
  hasSettingsGlobal: boolean
  isAdmin: LiveKitRoleCheck
  isEditor: LiveKitRoleCheck
  resolveUser?: LiveKitUserResolver
  verifyTicket?: LiveKitTicketVerifier
  verifySuperChatPayment?: LiveKitSuperChatVerifier
  allowUnverifiedSuperChat?: boolean
  enableRestApi: boolean
  restApiBasePath: string
  roomDefaults: {
    maxParticipants: number
    emptyTimeout: number
    enableRecording: boolean
    enableChat: boolean
    enableScreenShare: boolean
    enableWaitingRoom: boolean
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
  hooks?: LiveKitPluginLifecycleHooks
}

export function defaultIsAdmin(user: LiveKitRoleUser | null | undefined): boolean {
  if (!user) return false
  if (user.role === 'admin') return true
  if (Array.isArray(user.roles) && user.roles.includes('admin')) return true
  return false
}

export function defaultIsEditor(user: LiveKitRoleUser | null | undefined): boolean {
  if (!user) return false
  if (defaultIsAdmin(user)) return true
  if (user.role === 'editor') return true
  if (Array.isArray(user.roles) && user.roles.includes('editor')) return true
  return false
}

export function resolveConfig(options: LiveKitPluginOptions): ResolvedLiveKitConfig {
  const serverUrl = options.serverUrl ?? ''
  const apiKey = options.apiKey ?? ''
  const apiSecret = options.apiSecret ?? ''
  const webhookSecret = options.webhookSecret ?? ''

  const enableRestApi = options.enableRestApi !== false
  const rawRestApiBasePath =
    typeof options.enableRestApi === 'object'
      ? (options.enableRestApi.basePath ?? '/livekit')
      : '/livekit'
  // Payload mounts `config.endpoints` under `/api`, so strip a leading `/api`
  // prefix to avoid double-mounting at `/api/api/livekit/*`.
  const restApiBasePath =
    rawRestApiBasePath.replace(/^\/api(?=\/|$)/, '').replace(/\/+$/, '') || '/livekit'

  const isAdmin = options.isAdmin ?? defaultIsAdmin
  const isEditor = options.isEditor ?? ((user) => isAdmin(user) || defaultIsEditor(user))

  return {
    enabled: true,
    mode: options.defaultMode ?? 'self-hosted',
    serverUrl,
    apiKey,
    apiSecret,
    webhookSecret,
    adminGroup: options.adminGroup ?? 'LiveKit',
    usersCollection: options.usersCollection?.trim() || 'users',
    allowedRoleOptions: options.allowedRoleOptions,
    hasSettingsGlobal: options.globals?.liveKitSettings !== false,
    isAdmin,
    isEditor,
    resolveUser: options.resolveUser,
    verifyTicket: options.verifyTicket,
    verifySuperChatPayment: options.verifySuperChatPayment,
    allowUnverifiedSuperChat: options.allowUnverifiedSuperChat ?? false,
    enableRestApi,
    restApiBasePath,
    roomDefaults: {
      maxParticipants: options.roomDefaults?.maxParticipants ?? 50,
      emptyTimeout: options.roomDefaults?.emptyTimeout ?? 300,
      enableRecording: options.roomDefaults?.enableRecording ?? false,
      enableChat: options.roomDefaults?.enableChat ?? true,
      enableScreenShare: options.roomDefaults?.enableScreenShare ?? true,
      enableWaitingRoom: options.roomDefaults?.enableWaitingRoom ?? false,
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
      bucket: options.egress?.bucket ?? '',
      accessKey: options.egress?.accessKey ?? '',
      secretKey: options.egress?.secretKey ?? '',
      region: options.egress?.region ?? 'us-east-1',
      endpoint: options.egress?.endpoint ?? '',
      pathPrefix: options.egress?.pathPrefix ?? 'recordings/',
    },
    hooks: options.hooks,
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

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function getLiveKitNotConfiguredMessage(config: ResolvedLiveKitConfig): string {
  if (config.mode === 'managed') {
    return (
      '[@bunyaan/payload-livekit] Bunyaan Managed LiveKit service is coming soon. ' +
      'Switch Service Mode in Admin → Settings → LiveKit Settings to Self-Hosted or Third-Party LiveKit Service to connect your own server today.'
    )
  }
  return (
    '[@bunyaan/payload-livekit] LiveKit server credentials are not configured. ' +
    'Open Admin → Settings → LiveKit Settings to enter your server URL, API key, and API secret.'
  )
}

export function assertLiveKitCredentials(
  config: ResolvedLiveKitConfig,
  options?: { requireServerUrl?: boolean },
): void {
  const requireServerUrl = options?.requireServerUrl ?? true
  if ((requireServerUrl && !config.serverUrl) || !config.apiKey || !config.apiSecret) {
    throw new Error(getLiveKitNotConfiguredMessage(config))
  }
}

/**
 * Resolves the effective LiveKit configuration for a request.
 *
 * Reads the base config from `payload.config.custom.livekitPlugin` FIRST for
 * stateless multi-instance / multi-tenant isolation, falling back to the
 * process-level singleton only when `payload` does not carry custom config.
 * Then overlays decrypted values from the `livekit-settings` global (when present).
 */
export async function resolveRuntimeLiveKitConfig(
  payload?: BasePayload,
): Promise<ResolvedLiveKitConfig> {
  const customConfig = (
    payload?.config?.custom as Record<string, unknown> | undefined
  )?.[LIVEKIT_CUSTOM_CONFIG_KEY] as ResolvedLiveKitConfig | undefined
  const base = customConfig ?? getResolvedConfig()
  if (!payload || typeof payload.findGlobal !== 'function') {
    return base
  }

  if (base.hasSettingsGlobal === false) {
    return base
  }

  const globals = payload.config?.globals
  if (Array.isArray(globals) && !globals.some((g) => String(g?.slug) === 'livekit-settings')) {
    return base
  }

  let settings: Record<string, unknown> | null = null
  try {
    settings = (await payload.findGlobal({
      slug: 'livekit-settings' as any,
      depth: 0,
      overrideAccess: true,
      context: { internalLiveKitRead: true },
    })) as Record<string, unknown> | null
  } catch {
    return base
  }

  if (!settings || typeof settings !== 'object') {
    return base
  }

  const rawMode = settings.mode
  const effectiveMode: LiveKitServiceMode =
    rawMode === 'self-hosted' || rawMode === 'third-party' || rawMode === 'managed'
      ? rawMode
      : base.mode

  if (effectiveMode === 'managed') {
    const managedSecretKey = nonEmptyString(settings.managedSecretKey)
      ? tryDecryptLiveKitSecret(settings.managedSecretKey as string)
      : ''
    const managedWebhookSecret = nonEmptyString(settings.managedWebhookSecret)
      ? tryDecryptLiveKitSecret(settings.managedWebhookSecret as string)
      : ''

    return {
      ...base,
      enabled: typeof settings.enabled === 'boolean' ? settings.enabled : base.enabled,
      mode: 'managed',
      serverUrl: nonEmptyString(settings.managedServerUrl) ?? '',
      apiKey: nonEmptyString(settings.managedApiKey) ?? '',
      apiSecret: managedSecretKey,
      webhookSecret: managedWebhookSecret,
      egress: {
        bucket: '',
        accessKey: '',
        secretKey: '',
        region: base.egress.region,
        endpoint: '',
        pathPrefix: base.egress.pathPrefix,
      },
    }
  }

  const decryptedApiSecret = nonEmptyString(settings.apiSecret)
    ? tryDecryptLiveKitSecret(settings.apiSecret as string)
    : ''
  const decryptedWebhookSecret = nonEmptyString(settings.webhookSecret)
    ? tryDecryptLiveKitSecret(settings.webhookSecret as string)
    : ''
  const decryptedEgressSecret = nonEmptyString(settings.egressS3SecretKey)
    ? tryDecryptLiveKitSecret(settings.egressS3SecretKey as string)
    : ''

  return {
    ...base,
    enabled: typeof settings.enabled === 'boolean' ? settings.enabled : base.enabled,
    mode: effectiveMode,
    serverUrl: nonEmptyString(settings.serverUrl) ?? base.serverUrl,
    apiKey: nonEmptyString(settings.apiKey) ?? base.apiKey,
    apiSecret: decryptedApiSecret || base.apiSecret,
    webhookSecret: decryptedWebhookSecret || base.webhookSecret,
    egress: {
      bucket: nonEmptyString(settings.egressS3Bucket) ?? base.egress.bucket,
      accessKey: nonEmptyString(settings.egressS3AccessKey) ?? base.egress.accessKey,
      secretKey: decryptedEgressSecret || base.egress.secretKey,
      region: nonEmptyString(settings.egressS3Region) ?? base.egress.region,
      endpoint: nonEmptyString(settings.egressS3Endpoint) ?? base.egress.endpoint,
      pathPrefix: nonEmptyString(settings.egressPathPrefix) ?? base.egress.pathPrefix,
    },
  }
}
