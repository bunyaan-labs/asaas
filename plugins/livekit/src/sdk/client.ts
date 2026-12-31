/**
 * Framework-agnostic, zero-dependency HTTP client for `@bunyaan/payload-livekit`.
 *
 * Works identically in Web browsers, React Native / Expo, Node.js, Deno, Bun,
 * and Edge runtimes — no React, Next.js, DOM, Payload, or LiveKit SDK imports.
 */

export type SdkParticipantRole = 'host' | 'presenter' | 'participant' | 'viewer'
export type SdkRoomType = 'conference' | 'stream' | 'call' | 'audio_room'
export type SdkRoomStatus = 'scheduled' | 'live' | 'ended' | 'cancelled'
export type SdkRoomAccess = 'public' | 'members_only' | 'roles_only' | 'ticketed'
export type SdkCallType = 'audio' | 'video'
export type SdkStreamType = 'whip' | 'rtmp'
export type SdkSimulcastPlatform = 'youtube' | 'twitch' | 'facebook' | 'linkedin' | 'kick' | 'custom'

export interface SdkTokenRequest {
  roomSlug: string
  participantName?: string
  password?: string
  role?: SdkParticipantRole
  metadata?: Record<string, unknown>
  ttl?: number
}

export interface SdkTokenResponse {
  token: string
  serverUrl: string
  roomName: string
  participantIdentity: string
  expiresAt: number
  role?: SdkParticipantRole
  previewDurationSeconds?: number
  inWaitingRoom?: boolean
}

export interface SdkSuperChatMessage {
  id: string
  senderName: string
  senderIdentity: string
  text: string
  amount: number
  currency: string
  color: string
  sentAt: number
  isPinned: boolean
}

export interface SdkPublicLiveRoom {
  id: string
  title: string | Record<string, string>
  slug: string
  roomType: SdkRoomType
  status: SdkRoomStatus
  access: SdkRoomAccess
  hasPassword: boolean
  scheduledStart?: string
  scheduledEnd?: string
  settings?: {
    maxParticipants?: number
    isRecordingEnabled?: boolean
    enableChat?: boolean
    enableScreenShare?: boolean
    muteOnEntry?: boolean
    enableWaitingRoom?: boolean
    autoEndIdleMinutes?: number
  }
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

export interface SdkCreateRoomRequest {
  title: string
  slug?: string
  roomType?: SdkRoomType
  access?: SdkRoomAccess
  allowedRoles?: string[]
  password?: string
  scheduledStart?: string
  scheduledEnd?: string
  settings?: {
    maxParticipants?: number
    isRecordingEnabled?: boolean
    enableChat?: boolean
    enableScreenShare?: boolean
    muteOnEntry?: boolean
    enableWaitingRoom?: boolean
    autoEndIdleMinutes?: number
  }
  hostUserId?: string
  locale?: string
}

export interface SdkPendingCall {
  callId: string
  roomSlug: string
  roomId: string
  callerUserId: string
  callerName?: string
  callType?: SdkCallType
  createdAt: string
}

export interface SdkCallStartResponse {
  callId: string
  roomSlug: string
  token: string
  serverUrl: string
}

export interface SdkCallRespondResponse {
  declined?: boolean
  token?: string
  serverUrl?: string
}

export interface SdkParticipant {
  sid: string
  identity: string
  name: string
  state: number
  metadata: string
  joinedAt?: number
  permission?: {
    canSubscribe: boolean
    canPublish: boolean
    canPublishData: boolean
    canUpdateMetadata: boolean
    hidden: boolean
    recorder: boolean
  }
}

export interface SdkSfuRoom {
  sid: string
  name: string
  numParticipants: number
  maxParticipants: number
  emptyTimeout: number
  creationTime?: number
  metadata: string
}

export interface SdkRoomDirectoryQuery {
  status?: SdkRoomStatus[]
  roomType?: Array<Exclude<SdkRoomType, 'call'>>
  access?: SdkRoomAccess[]
  search?: string
  limit?: number
  page?: number
}

export interface SdkRoomDirectoryResponse {
  rooms: SdkPublicLiveRoom[]
  totalDocs: number
  page: number
  totalPages: number
  hasNextPage: boolean
}

export interface SdkLiveRecording {
  id: string
  egressId: string
  status: 'starting' | 'active' | 'completed' | 'failed'
  fileUrl?: string
  thumbnailUrl?: string
  durationSeconds?: number
  sizeBytes?: number
  recordedAt?: string
}

export interface SdkHealthResponse {
  ok: boolean
  enabled: boolean
  configured: boolean
  mode?: 'self-hosted' | 'managed'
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

export interface SdkEgressResponse {
  egressId: string
  status: 'starting' | 'active' | 'completed' | 'failed'
}

export interface SdkIngressInfo {
  ingressId: string
  streamKey: string
  url: string
  streamType: SdkStreamType
}

export interface SdkMeetingSummary {
  summary: string
  keyDecisions: string[]
  actionItems: Array<{ task: string; owner?: string }>
  locale: string
}

export class LiveKitApiError extends Error {
  status: number
  body: unknown

  constructor(message: string, status: number, body?: unknown) {
    super(message)
    this.name = 'LiveKitApiError'
    this.status = status
    this.body = body
  }
}

export interface LiveKitClientConfig {
  /**
   * Backend origin (e.g. `'https://api.example.com'`).
   * Omit or pass `''` for same-origin web apps. Required for mobile apps.
   */
  baseUrl?: string
  /**
   * Base REST path where `livekitPlugin` endpoints are mounted.
   * @default '/api/livekit'
   */
  apiBasePath?: string
  /**
   * Static token or async getter for mobile / external auth (`Authorization: <scheme> <token>`).
   */
  authToken?: string | (() => Promise<string | null | undefined> | string | null | undefined)
  /**
   * Authorization header scheme when `authToken` is used.
   * Payload CMS accepts `'JWT'`; custom `resolveUser` adapters often use `'Bearer'`.
   * @default 'JWT'
   */
  authScheme?: 'JWT' | 'Bearer' | 'API-Key' | (string & {})
  /**
   * Fetch credentials mode. Defaults to `'omit'` when `authToken` is provided,
   * otherwise `'include'` for same-origin cookie auth.
   */
  credentials?: RequestCredentials
  /**
   * Optional custom headers merged into every request.
   */
  getHeaders?: () =>
    | Promise<Record<string, string>>
    | Record<string, string>
  /**
   * Injectable `fetch` implementation (defaults to `globalThis.fetch`).
   */
  fetch?: typeof globalThis.fetch
}

export interface LiveKitApiClient {
  readonly baseUrl: string
  readonly apiBasePath: string

  getHealth(): Promise<SdkHealthResponse>
  listDirectory(query?: SdkRoomDirectoryQuery): Promise<SdkRoomDirectoryResponse>
  getRoom(roomSlugOrName: string): Promise<{ room: SdkPublicLiveRoom }>
  listRooms(): Promise<{ rooms: SdkSfuRoom[] }>
  createRoom(input: SdkCreateRoomRequest): Promise<{ room: SdkPublicLiveRoom }>
  startRoom(roomSlugOrId: string): Promise<{ started: boolean; room: SdkPublicLiveRoom }>
  endRoom(roomSlugOrId: string): Promise<{ ended: boolean; room: SdkPublicLiveRoom }>
  getToken(input: SdkTokenRequest): Promise<SdkTokenResponse>
  getParticipants(roomSlugOrName: string): Promise<{ participants: SdkParticipant[] }>
  listRecordings(roomSlugOrName: string): Promise<{ recordings: SdkLiveRecording[] }>
  removeParticipant(roomSlugOrName: string, identity: string): Promise<{ success: boolean }>
  muteParticipant(
    roomSlugOrName: string,
    input: { identity: string; trackSid: string; muted: boolean },
  ): Promise<{ success: boolean }>
  admitLobbyParticipant(
    roomSlugOrName: string,
    identity: string,
  ): Promise<{ success: boolean; identity: string }>
  declineLobbyParticipant(
    roomSlugOrName: string,
    identity: string,
  ): Promise<{ success: boolean; identity: string }>
  promoteCoHost(
    roomSlugOrName: string,
    identity: string,
  ): Promise<{ success: boolean; identity: string; role: 'presenter' }>
  inviteCoHost(
    roomSlugOrName: string,
    identity: string,
  ): Promise<{ success: boolean; identity: string; invited: boolean }>
  demoteCoHost(
    roomSlugOrName: string,
    identity: string,
  ): Promise<{ success: boolean; identity: string; role: 'viewer' }>
  broadcastData(
    roomSlugOrName: string,
    input: { topic: string; data: Record<string, unknown>; destinationIdentities?: string[] },
  ): Promise<{ success: boolean }>
  sendSuperChat(
    roomSlugOrName: string,
    input: { text: string; amount: number; currency: string; paymentReference?: string },
  ): Promise<{ superChat: SdkSuperChatMessage }>

  startCall(input: {
    targetUserId: string
    callType: SdkCallType
    callerName?: string
  }): Promise<SdkCallStartResponse>
  getPendingCalls(): Promise<{ calls: SdkPendingCall[] }>
  respondToCall(input: {
    callId: string
    action: 'accept' | 'decline'
    callType?: SdkCallType
    calleeName?: string
  }): Promise<SdkCallRespondResponse>
  endCall(input: { callId: string }): Promise<{ ended: boolean; callId: string }>

  startRecording(input: {
    roomSlug: string
    layout?: 'speaker' | 'grid' | 'custom'
  }): Promise<SdkEgressResponse>
  startMultistream(input: {
    roomSlug: string
    destinations?: Array<{ platform: SdkSimulcastPlatform; rtmpUrl: string; streamKey: string }>
  }): Promise<SdkEgressResponse>
  stopEgress(egressId: string): Promise<{ stopped: boolean }>
  listEgresses(roomSlugOrName: string): Promise<{ egresses: unknown[] }>

  createIngress(input: {
    roomSlug: string
    streamType?: SdkStreamType
    participantName?: string
  }): Promise<SdkIngressInfo>
  listIngresses(roomSlugOrName: string): Promise<{ ingresses: unknown[] }>
  deleteIngress(ingressId: string): Promise<{ deleted: boolean; ingressId: string }>

  dispatchAgent(input: {
    roomSlug: string
    agentType: 'transcriber' | 'summariser' | 'voice_assistant'
    agentName?: string
    metadata?: Record<string, unknown>
  }): Promise<{ dispatched: boolean }>
  generateSummary(input: {
    roomSlug: string
    roomTitle?: string
    transcript: string
    durationSeconds?: number
    participantNames?: string[]
    locale?: 'en' | 'ar'
    redactPII?: boolean
  }): Promise<SdkMeetingSummary>
  recordConsent(input?: {
    roomSlug?: string
    consentVersion?: string
    metadata?: Record<string, unknown>
  }): Promise<{ recorded: boolean }>
}

export function createLiveKitClient(config: LiveKitClientConfig = {}): LiveKitApiClient {
  const baseUrl = (config.baseUrl ?? '').replace(/\/+$/, '')
  const apiBasePath =
    (config.apiBasePath ?? '/api/livekit').replace(/\/+$/, '') || '/api/livekit'
  const authScheme = config.authScheme ?? 'JWT'
  const fetchImpl = config.fetch ?? ((...args: Parameters<typeof fetch>) => globalThis.fetch(...args))

  const request = async <T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> => {
    const url = `${baseUrl}${apiBasePath}${path.startsWith('/') ? path : `/${path}`}`
    const headers: Record<string, string> = {}

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }

    const token =
      typeof config.authToken === 'function' ? await config.authToken() : config.authToken
    if (token) {
      headers.Authorization = `${authScheme} ${token}`
    }

    if (typeof config.getHeaders === 'function') {
      Object.assign(headers, await config.getHeaders())
    }

    const credentials: RequestCredentials =
      config.credentials ?? (config.authToken ? 'omit' : 'include')

    const res = await fetchImpl(url, {
      method,
      headers,
      credentials,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) {
      const message =
        typeof data.error === 'string' && data.error.length > 0
          ? data.error
          : `Request failed (${res.status})`
      throw new LiveKitApiError(message, res.status, data)
    }
    return data as T
  }

  const enc = encodeURIComponent

  return {
    baseUrl,
    apiBasePath,

    getHealth: () => request('GET', '/health'),
    listDirectory: (query) => {
      const params = new URLSearchParams()
      if (query?.status?.length) params.set('status', query.status.join(','))
      if (query?.roomType?.length) params.set('roomType', query.roomType.join(','))
      if (query?.access?.length) params.set('access', query.access.join(','))
      if (query?.search?.trim()) params.set('search', query.search.trim())
      if (typeof query?.limit === 'number' && Number.isFinite(query.limit)) {
        params.set('limit', String(query.limit))
      }
      if (typeof query?.page === 'number' && Number.isFinite(query.page)) {
        params.set('page', String(query.page))
      }
      const qs = params.toString()
      return request('GET', qs ? `/directory?${qs}` : '/directory')
    },
    getRoom: (room) => request('GET', `/rooms/${enc(room)}`),
    listRooms: () => request('GET', '/rooms'),
    createRoom: (input) => request('POST', '/rooms', input),
    startRoom: (room) => request('POST', `/rooms/${enc(room)}/start`),
    endRoom: (room) => request('POST', `/rooms/${enc(room)}/end`),
    getToken: (input) => request('POST', '/token', input),
    getParticipants: (room) => request('GET', `/rooms/${enc(room)}/participants`),
    listRecordings: (room) => request('GET', `/rooms/${enc(room)}/recordings`),
    removeParticipant: (room, identity) =>
      request('DELETE', `/rooms/${enc(room)}/participants/${enc(identity)}`),
    muteParticipant: (room, input) =>
      request('POST', `/rooms/${enc(room)}/mute`, input),
    admitLobbyParticipant: (room, identity) =>
      request('POST', `/rooms/${enc(room)}/lobby/admit`, { identity }),
    declineLobbyParticipant: (room, identity) =>
      request('POST', `/rooms/${enc(room)}/lobby/decline`, { identity }),
    promoteCoHost: (room, identity) =>
      request('POST', `/rooms/${enc(room)}/cohosts/promote`, { identity }),
    inviteCoHost: (room, identity) =>
      request('POST', `/rooms/${enc(room)}/cohosts/invite`, { identity }),
    demoteCoHost: (room, identity) =>
      request('POST', `/rooms/${enc(room)}/cohosts/demote`, { identity }),
    broadcastData: (room, input) =>
      request('POST', `/rooms/${enc(room)}/data`, input),
    sendSuperChat: (room, input) =>
      request('POST', `/rooms/${enc(room)}/superchat`, input),

    startCall: (input) => request('POST', '/call/start', input),
    getPendingCalls: () => request('GET', '/call/pending'),
    respondToCall: (input) => request('POST', '/call/respond', input),
    endCall: (input) => request('POST', '/call/end', input),

    startRecording: (input) => request('POST', '/egress/recording/start', input),
    startMultistream: (input) => request('POST', '/egress/multistream/start', input),
    stopEgress: (egressId) => request('POST', '/egress/stop', { egressId }),
    listEgresses: (room) => request('GET', `/egress/${enc(room)}`),

    createIngress: (input) => request('POST', '/ingress', input),
    listIngresses: (room) => request('GET', `/ingress/${enc(room)}`),
    deleteIngress: (ingressId) => request('DELETE', `/ingress/${enc(ingressId)}`),

    dispatchAgent: (input) => request('POST', '/agents/dispatch', input),
    generateSummary: (input) => request('POST', '/summary', input),
    recordConsent: (input = {}) => request('POST', '/audit/consent', input),
  }
}
