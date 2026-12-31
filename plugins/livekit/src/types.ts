import type { CollectionConfig, GlobalConfig } from 'payload'

// ── Service mode ──────────────────────────────────────────────────────────────

export type LiveKitServiceMode = 'self-hosted' | 'managed'

export type LiveKitManagedSubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled'
  | 'unconnected'

// ── Role helpers ──────────────────────────────────────────────────────────────

export type LiveKitRoleCheck = (user: LiveKitRoleUser | null | undefined) => boolean

export interface LiveKitRoleUser {
  id?: string | number
  role?: unknown
  roles?: unknown
}

// ── Room types ────────────────────────────────────────────────────────────────

export type RoomType = 'conference' | 'stream' | 'call' | 'audio_room'
export type RoomStatus = 'scheduled' | 'live' | 'ended' | 'cancelled'
export type RoomAccess = 'public' | 'members_only' | 'roles_only' | 'ticketed'
export type SimulcastPlatform = 'youtube' | 'twitch' | 'facebook' | 'linkedin' | 'kick' | 'custom'
export type StreamType = 'whip' | 'rtmp'

export interface SimulcastDestination {
  platform: SimulcastPlatform
  label?: string
  rtmpUrl: string
  streamKey: string
  enabled: boolean
}

export interface RoomSettings {
  maxParticipants: number
  isRecordingEnabled: boolean
  enableChat: boolean
  enableScreenShare: boolean
  muteOnEntry: boolean
  enableWaitingRoom?: boolean
  autoEndIdleMinutes: number
}

export interface RoomIngress {
  streamKey?: string
  serverUrl?: string
  streamType?: StreamType
}

export interface RoomIntegration {
  reservation?: string
  featuredProducts?: string[]
  ingress?: RoomIngress
}

export interface LiveRoom {
  id: string
  title: string
  slug: string
  roomType: RoomType
  status: RoomStatus
  scheduledStart?: string
  scheduledEnd?: string
  host: string
  presenters?: string[]
  access: RoomAccess
  allowedRoles?: string[]
  password?: string
  settings: RoomSettings
  simulcastDestinations?: SimulcastDestination[]
  integration?: RoomIntegration
  livekitRoomName?: string
  createdAt: string
  updatedAt: string
}

// ── Recording types ───────────────────────────────────────────────────────────

export type RecordingStatus = 'starting' | 'active' | 'completed' | 'failed'

export interface LiveRecording {
  id: string
  room: string
  egressId: string
  status: RecordingStatus
  fileUrl?: string
  durationSeconds?: number
  sizeBytes?: number
  recordedAt?: string
  createdAt: string
  updatedAt: string
}

// ── Session types ─────────────────────────────────────────────────────────────

export interface LiveSession {
  id: string
  room: string
  user?: string
  participantIdentity: string
  joinedAt: string
  leftAt?: string
  durationSeconds?: number
  createdAt: string
  updatedAt: string
}

// ── Token types ───────────────────────────────────────────────────────────────

export type ParticipantRole = 'host' | 'presenter' | 'participant' | 'viewer'

export interface TokenRequest {
  roomSlug: string
  participantName: string
  participantIdentity?: string
  role?: ParticipantRole
  metadata?: Record<string, unknown>
  ttl?: number
}

export interface TokenResponse {
  token: string
  serverUrl: string
  roomName: string
  participantIdentity: string
  expiresAt: number
  role?: ParticipantRole
  previewDurationSeconds?: number
  inWaitingRoom?: boolean
}

// ── Public / SDK DTOs ─────────────────────────────────────────────────────────

export interface PublicLiveRoom {
  id: string
  title: string | Record<string, string>
  slug: string
  roomType: RoomType
  status: RoomStatus
  access: RoomAccess
  hasPassword: boolean
  scheduledStart?: string
  scheduledEnd?: string
  settings?: Partial<RoomSettings>
  livekitRoomName?: string
  hostId?: string
  ticketing?: {
    price?: number
    currency?: string
    maxTickets?: number
    previewDurationSeconds?: number
    enableTipping?: boolean
  }
}

export interface PendingCall {
  callId: string
  roomSlug: string
  roomId: string
  callerUserId: string
  callerName?: string
  callType?: CallType
  createdAt: string
}

export interface LiveKitHealthResponse {
  ok: boolean
  enabled: boolean
  configured: boolean
  mode?: LiveKitServiceMode
  managedComingSoon?: boolean
  serverUrl: string
  capabilities: {
    recording: boolean
    multistream: boolean
    agents: boolean
    aiSummary: boolean
    auditLogs: boolean
  }
}

export interface CreateRoomRequest {
  title: string
  slug?: string
  roomType?: RoomType
  access?: RoomAccess
  allowedRoles?: string[]
  password?: string
  scheduledStart?: string
  scheduledEnd?: string
  settings?: Partial<RoomSettings>
  hostUserId?: string
  locale?: string
}

// ── Auth & Ticketing Extension Points ─────────────────────────────────────────

export type LiveKitUserResolver = (
  req: any,
) => Promise<LiveKitRoleUser | null | undefined> | LiveKitRoleUser | null | undefined

export type LiveKitTicketVerifier = (args: {
  payload: any
  user: LiveKitRoleUser
  room: Record<string, unknown>
}) => Promise<{ hasAccess: boolean; previewDurationSeconds?: number }>

export type LiveKitSuperChatVerifier = (args: {
  payload: any
  user: LiveKitRoleUser
  room: Record<string, unknown>
  amount: number
  currency: string
  paymentReference?: string
}) => Promise<{ verified: boolean; error?: string }>

// ── Call types ────────────────────────────────────────────────────────────────

export type CallType = 'audio' | 'video'
export type CallStatus =
  | 'idle'
  | 'calling'
  | 'ringing'
  | 'connected'
  | 'ended'
  | 'declined'
  | 'missed'

export interface StartCallRequest {
  targetUserId: string
  callType: CallType
  callerName?: string
  callerIdentity?: string
}

export interface CallResponse {
  callId: string
  roomSlug: string
  token: string
  serverUrl: string
}

// ── Egress types ──────────────────────────────────────────────────────────────

export type EgressStatus = 'starting' | 'active' | 'completed' | 'failed'

export interface StartRecordingRequest {
  roomSlug: string
  layout?: 'speaker' | 'grid' | 'custom'
  s3Bucket?: string
  s3Path?: string
}

export interface StartMultistreamRequest {
  roomSlug: string
  destinations: Array<{
    platform: SimulcastPlatform
    rtmpUrl: string
    streamKey: string
  }>
}

export interface EgressResponse {
  egressId: string
  status: EgressStatus
}

// ── Plugin options ────────────────────────────────────────────────────────────

export interface LiveKitPluginLifecycleHooks {
  onCallInitiated?: (args: {
    payload?: any
    callId: string
    roomSlug: string
    callerUserId: string
    callerName: string
    calleeUserId: string
    callType: CallType
  }) => Promise<void> | void
  onCallAccepted?: (args: {
    payload?: any
    callId: string
    roomSlug: string
    calleeUserId: string
    calleeName: string
    callType: CallType
  }) => Promise<void> | void
  onCallDeclined?: (args: {
    payload?: any
    callId: string
    roomSlug: string
    userId: string
  }) => Promise<void> | void
  onCallEnded?: (args: {
    payload?: any
    callId: string
    roomSlug: string
    userId: string
  }) => Promise<void> | void
  onRoomCreated?: (args: {
    payload?: any
    roomId: string
    slug: string
    livekitRoomName: string
    hostUserId: string
    roomType: RoomType
  }) => Promise<void> | void
  onRoomEnded?: (args: {
    payload?: any
    roomId: string
    slug: string
    livekitRoomName?: string
    endedByUserId?: string
  }) => Promise<void> | void
  onSessionEnded?: (args: {
    payload?: any
    roomId?: string | number
    livekitRoomName: string
    userId?: string
    participantIdentity: string
    durationSeconds: number
  }) => Promise<void> | void
  onSuperChatSent?: (args: {
    payload?: any
    roomId?: string | number
    livekitRoomName: string
    userId: string
    amount: number
    currency: string
    text: string
    superChatId: string
  }) => Promise<void> | void
}

export interface LiveKitPluginOptions {
  /**
   * Enable or disable `@bunyaan/payload-livekit`.
   * @default true
   */
  enabled?: boolean

  /**
   * Disable the plugin entirely (alias for `enabled: false`).
   * @default false
   */
  disabled?: boolean

  /**
   * Keep API endpoints active while hiding LiveKit collections/globals/blocks in Admin UI.
   * @default false
   */
  hidden?: boolean

  /**
   * Optional lifecycle hooks for integrating with external systems
   * (e.g. `@bunyaan/payload-realtime` incoming call alerts, `@bunyaan/payload-gamifications`).
   */
  hooks?: LiveKitPluginLifecycleHooks

  /**
   * Default LiveKit service mode before an admin saves `LiveKit Settings`.
   * @default 'self-hosted'
   */
  defaultMode?: LiveKitServiceMode

  /**
   * Optional programmatic override for LiveKit server URL (e.g. tests or custom code).
   * In production, configure credentials in Admin → Settings → LiveKit Settings (encrypted at rest).
   * No `.env` fallback is read.
   */
  serverUrl?: string

  /**
   * Optional programmatic override for LiveKit API Key.
   * Configure credentials in Admin → Settings → LiveKit Settings (no `.env` fallback).
   */
  apiKey?: string

  /**
   * Optional programmatic override for LiveKit API Secret.
   * Configure credentials in Admin → Settings → LiveKit Settings (encrypted at rest, no `.env` fallback).
   */
  apiSecret?: string

  /**
   * Optional programmatic override for LiveKit Webhook Secret.
   * Configure credentials in Admin → Settings → LiveKit Settings (encrypted at rest, no `.env` fallback).
   */
  webhookSecret?: string

  /**
   * Admin panel group label for LiveKit collections.
   * @default 'LiveKit'
   */
  adminGroup?: string

  isAdmin?: LiveKitRoleCheck
  isEditor?: LiveKitRoleCheck

  /**
   * Slug of the Payload auth collection used for host/presenter/session/audit relations.
   * Auto-detected from `config.admin.user`, defaulting to `'users'`.
   */
  usersCollection?: string

  /**
   * Role options shown in `allowedRoles` for `roles_only` rooms.
   * Defaults to Admin / Editor / Member.
   */
  allowedRoleOptions?: Array<{ label: string; value: string }>

  /**
   * Optional custom user resolver invoked when `req.user` is absent.
   * Useful for mobile apps authenticating with external JWTs (Firebase, Auth0, Better Auth, etc.).
   */
  resolveUser?: LiveKitUserResolver

  /**
   * Optional custom ticket access verifier for `access: 'ticketed'` rooms.
   * When omitted, falls back to checking a Payload `'orders'` collection (if present) and fails closed otherwise.
   */
  verifyTicket?: LiveKitTicketVerifier

  /**
   * Optional payment verifier invoked by `POST /api/livekit/rooms/:roomName/superchat`.
   * In production (`NODE_ENV=production`), Super Chat fails closed unless this is
   * configured or `allowUnverifiedSuperChat: true` is explicitly set.
   */
  verifySuperChatPayment?: LiveKitSuperChatVerifier

  /**
   * Explicitly allow Super Chat broadcasts without payment verification
   * (useful for free appreciation / demo environments).
   * @default false
   */
  allowUnverifiedSuperChat?: boolean

  collections?: {
    liveRooms?: false | Partial<CollectionConfig>
    liveRecordings?: false | Partial<CollectionConfig>
    liveSessions?: false | Partial<CollectionConfig>
    liveAuditLogs?: false | Partial<CollectionConfig>
  }

  globals?: {
    liveKitSettings?: false | Partial<GlobalConfig>
  }

  enableRestApi?:
    | boolean
    | {
        basePath?: string
      }

  roomDefaults?: {
    maxParticipants?: number
    emptyTimeout?: number
    enableRecording?: boolean
    enableChat?: boolean
    enableScreenShare?: boolean
    enableWaitingRoom?: boolean
    autoEndIdleMinutes?: number
  }

  tokenDefaults?: {
    ttl?: number
    permissions?: {
      canPublish?: boolean
      canSubscribe?: boolean
      canPublishData?: boolean
      canUpdateOwnMetadata?: boolean
    }
  }

  /**
   * Optional programmatic override for S3/R2 egress recording config.
   * In production, configure credentials in Admin → Settings → LiveKit Settings (no `.env` fallback).
   */
  egress?: {
    bucket?: string
    accessKey?: string
    secretKey?: string
    region?: string
    endpoint?: string
    pathPrefix?: string
  }
}
