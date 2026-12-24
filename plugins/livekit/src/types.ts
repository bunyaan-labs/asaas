import type { CollectionConfig } from 'payload'

// ── Role helpers ──────────────────────────────────────────────────────────────

export type LiveKitRoleCheck = (user: LiveKitRoleUser | null | undefined) => boolean

export interface LiveKitRoleUser {
  id?: string | number
  role?: unknown
  roles?: unknown
}

// ── Room types ────────────────────────────────────────────────────────────────

export type RoomType = 'conference' | 'stream' | 'call' | 'audio_room'
export type RoomStatus = 'scheduled' | 'live' | 'ended'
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
}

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
  onSessionEnded?: (args: {
    payload?: any
    roomId?: string | number
    livekitRoomName: string
    userId?: string
    participantIdentity: string
    durationSeconds: number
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
   * LiveKit server URL (e.g. 'wss://project.livekit.cloud').
   * Falls back to LIVEKIT_URL env var.
   */
  serverUrl?: string

  /** Falls back to LIVEKIT_API_KEY env var. */
  apiKey?: string

  /** Falls back to LIVEKIT_API_SECRET env var. */
  apiSecret?: string

  /** Falls back to LIVEKIT_WEBHOOK_SECRET env var. */
  webhookSecret?: string

  /**
   * Admin panel group label for LiveKit collections.
   * @default 'LiveKit'
   */
  adminGroup?: string

  isAdmin?: LiveKitRoleCheck
  isEditor?: LiveKitRoleCheck

  collections?: {
    liveRooms?: false | Partial<CollectionConfig>
    liveRecordings?: false | Partial<CollectionConfig>
    liveSessions?: false | Partial<CollectionConfig>
    liveAuditLogs?: false | Partial<CollectionConfig>
  }

  globals?: {
    liveKitSettings?: false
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
   * S3/R2 bucket config for egress recordings.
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
