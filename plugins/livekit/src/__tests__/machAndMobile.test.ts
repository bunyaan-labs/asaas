import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { livekitPlugin, LIVEKIT_CUSTOM_CONFIG_KEY, resolveRuntimeLiveKitConfig } from '../index'
import { createTokenEndpoints } from '../endpoints/token.endpoint'
import { createRoomEndpoints } from '../endpoints/room.endpoint'
import { createCallEndpoints } from '../endpoints/call.endpoint'
import { createMediaEndpoints } from '../endpoints/media.endpoint'
import {
  createLiveKitClient,
  LiveKitApiError,
  encodeDataPacket,
  decodeDataPacket,
  LIVEKIT_DATA_TOPICS,
} from '../exports/sdk'
import { sanitizePublicRoom } from '../services/room.service'

const createRoomMock = vi.fn().mockResolvedValue({ name: 'lk_test' })
const deleteRoomMock = vi.fn().mockResolvedValue(undefined)
const sendDataMock = vi.fn().mockResolvedValue(undefined)
const removeParticipantMock = vi.fn().mockResolvedValue(undefined)
const createIngressMock = vi.fn().mockResolvedValue({
  ingressId: 'ing_123',
  streamKey: 'sk_secret_value',
  url: 'rtmps://ingest.livekit.cloud/x',
})
const createDispatchMock = vi.fn().mockResolvedValue({ id: 'disp_1' })

vi.mock('livekit-server-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('livekit-server-sdk')>()
  return {
    ...actual,
    RoomServiceClient: vi.fn().mockImplementation(function (this: any) {
      this.createRoom = createRoomMock
      this.deleteRoom = deleteRoomMock
      this.sendData = sendDataMock
      this.removeParticipant = removeParticipantMock
    }),
    IngressClient: vi.fn().mockImplementation(function (this: any) {
      this.createIngress = createIngressMock
    }),
    AgentDispatchClient: vi.fn().mockImplementation(function (this: any) {
      this.createDispatch = createDispatchMock
    }),
  }
})

function findEndpoint(endpoints: any[], method: string, path: string) {
  const ep = endpoints.find((e) => e.method === method && e.path === path)
  if (!ep) throw new Error(`Endpoint not found: ${method.toUpperCase()} ${path}`)
  return ep
}

describe('MACH architecture, standalone Payload, and mobile SDK', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('works standalone without Asaas, honors custom usersCollection and globals: { liveKitSettings: false }', async () => {
    const config = await livekitPlugin({
      serverUrl: 'wss://standalone.livekit.cloud',
      apiKey: 'lk_standalone',
      apiSecret: 'secret_0123456789abcdef',
      usersCollection: 'members',
      globals: { liveKitSettings: false },
      collections: { liveAuditLogs: {} },
    })({
      admin: { user: 'members' },
      collections: [],
      globals: [],
      endpoints: [],
    } as any)

    const liveRooms = (config.collections ?? []).find((c) => c.slug === 'live-rooms')
    const hostField = liveRooms?.fields.find((f: any) => f.name === 'host') as any
    expect(hostField?.relationTo).toBe('members')

    const liveSessions = (config.collections ?? []).find((c) => c.slug === 'live-sessions')
    const sessUserField = liveSessions?.fields.find((f: any) => f.name === 'user') as any
    expect(sessUserField?.relationTo).toBe('members')

    const liveAuditLogs = (config.collections ?? []).find((c) => c.slug === 'live-audit-logs')
    const auditUserField = liveAuditLogs?.fields.find((f: any) => f.name === 'user') as any
    expect(auditUserField?.relationTo).toBe('members')

    expect((config.globals ?? []).some((g) => g.slug === 'livekit-settings')).toBe(false)
    expect((config.custom as any)?.[LIVEKIT_CUSTOM_CONFIG_KEY]?.usersCollection).toBe('members')
    expect((config.custom as any)?.[LIVEKIT_CUSTOM_CONFIG_KEY]?.hasSettingsGlobal).toBe(false)

    // No orders/reservations relation injected when those collections are absent
    const integrationField = liveRooms?.fields.find((f: any) => f.name === 'integration') as any
    const integrationNames = (integrationField?.fields ?? []).map((f: any) => f.name)
    expect(integrationNames).not.toContain('reservation')
    expect(integrationNames).not.toContain('featuredProducts')
  })

  it('isolates multi-instance config via payload.config.custom.livekitPlugin', async () => {
    const cfgA = await livekitPlugin({
      serverUrl: 'wss://tenant-a.livekit.cloud',
      apiKey: 'key_a',
      apiSecret: 'secret_a_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const cfgB = await livekitPlugin({
      serverUrl: 'wss://tenant-b.livekit.cloud',
      apiKey: 'key_b',
      apiSecret: 'secret_b_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const resolvedA = await resolveRuntimeLiveKitConfig({ config: cfgA, findGlobal: vi.fn() } as any)
    const resolvedB = await resolveRuntimeLiveKitConfig({ config: cfgB, findGlobal: vi.fn() } as any)

    expect(resolvedA.serverUrl).toBe('wss://tenant-a.livekit.cloud')
    expect(resolvedB.serverUrl).toBe('wss://tenant-b.livekit.cloud')
    expect(resolvedA.apiKey).toBe('key_a')
    expect(resolvedB.apiKey).toBe('key_b')
  })

  it('supports custom resolveUser Bearer auth and verifyTicket without orders collection', async () => {
    const verifyTicket = vi.fn().mockResolvedValue({ hasAccess: true, previewDurationSeconds: 60 })
    const resolveUser = vi.fn(async (req: any) =>
      req.headers.get('authorization') === 'Bearer mobile_tok'
        ? { id: 'm1', role: 'member', name: 'Mobile User' }
        : null,
    )

    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://mobile.livekit.cloud',
      apiKey: 'lk_mob',
      apiSecret: 'secret_mob_0123456789abcdef',
      globals: { liveKitSettings: false },
      resolveUser,
      verifyTicket,
    })({ collections: [], globals: [], endpoints: [] } as any)

    const tokenEp = findEndpoint(pluginCfg.endpoints ?? [], 'post', '/livekit/token')
    const payload = {
      config: pluginCfg,
      find: vi.fn().mockResolvedValue({
        docs: [
          {
            id: 'room_tkt',
            slug: 'vip-stream',
            livekitRoomName: 'lk_vip_stream',
            roomType: 'stream',
            status: 'live',
            access: 'ticketed',
            host: 'host_1',
          },
        ],
      }),
      create: vi.fn().mockResolvedValue({}),
    }

    const res = await tokenEp.handler({
      payload,
      user: null,
      headers: new Headers({ authorization: 'Bearer mobile_tok' }),
      json: async () => ({ roomSlug: 'vip-stream' }),
    } as any)

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.token).toBeTruthy()
    expect(json.role).toBe('viewer')
    expect(json.previewDurationSeconds).toBe(60)
    expect(verifyTicket).toHaveBeenCalledTimes(1)
  })

  it('serves full REST lifecycle (/health, /rooms, /end, /lobby/decline, /call/pending, /call/end, /audit/consent, /ingress, /agents/dispatch)', async () => {
    const onRoomCreated = vi.fn()
    const onRoomEnded = vi.fn()
    const onCallEnded = vi.fn()

    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://api.livekit.cloud',
      apiKey: 'lk_api',
      apiSecret: 'secret_api_0123456789abcdef',
      globals: { liveKitSettings: false },
      collections: { liveAuditLogs: {} },
      hooks: { onRoomCreated, onRoomEnded, onCallEnded },
      egress: { bucket: 'bkt', accessKey: 'ak', secretKey: 'sk' },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const endpoints = [
      ...createTokenEndpoints('/livekit'),
      ...createRoomEndpoints('/livekit'),
      ...createCallEndpoints('/livekit'),
      ...createMediaEndpoints('/livekit'),
    ]

    const roomDoc = {
      id: 'room_1',
      title: 'Team Sync',
      slug: 'team-sync',
      livekitRoomName: 'lk_team-sync',
      roomType: 'conference',
      status: 'live',
      access: 'public',
      host: 'admin_1',
      password: 'hashed_secret_password',
      simulcastDestinations: [{ platform: 'youtube', rtmpUrl: 'rtmp://x', streamKey: 'enc_key' }],
    }

    const callDoc = {
      id: 'call_room_1',
      slug: 'call_abc',
      livekitRoomName: 'call_abc',
      roomType: 'call',
      status: 'live',
      host: { id: 'caller_1', name: 'Dr. Sara' },
      presenters: ['callee_2'],
      createdAt: new Date().toISOString(),
    }

    const payload = {
      config: pluginCfg,
      create: vi.fn().mockResolvedValue(roomDoc),
      find: vi.fn().mockImplementation(async ({ collection }: any) => {
        if (collection === 'live-rooms') return { docs: [roomDoc], totalDocs: 1 }
        return { docs: [], totalDocs: 0 }
      }),
      findByID: vi.fn().mockResolvedValue(roomDoc),
      update: vi.fn().mockResolvedValue({ ...roomDoc, status: 'ended' }),
    }
    const adminUser = { id: 'admin_1', role: 'admin', name: 'Admin' }

    // GET /health
    const healthRes = await findEndpoint(endpoints, 'get', '/livekit/health').handler({
      payload,
      headers: new Headers(),
    } as any)
    expect(healthRes.status).toBe(200)
    const health = await healthRes.json()
    expect(health.ok).toBe(true)
    expect(health.capabilities.recording).toBe(true)
    expect(health.capabilities.auditLogs).toBe(true)
    expect(JSON.stringify(health)).not.toContain('secret_api')

    // POST /rooms (non-localized Payload passes string title)
    const createRes = await findEndpoint(endpoints, 'post', '/livekit/rooms').handler({
      payload,
      user: adminUser,
      headers: new Headers(),
      json: async () => ({ title: 'Team Sync', slug: 'team-sync' }),
    } as any)
    expect(createRes.status).toBe(201)
    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ title: 'Team Sync' }),
      }),
    )
    expect(onRoomCreated).toHaveBeenCalledTimes(1)

    // GET /rooms/:roomName strips secrets
    const getRes = await findEndpoint(endpoints, 'get', '/livekit/rooms/:roomName').handler({
      payload,
      routeParams: { roomName: 'team-sync' },
      headers: new Headers(),
    } as any)
    expect(getRes.status).toBe(200)
    const got = await getRes.json()
    expect(got.room.hasPassword).toBe(true)
    expect(got.room.password).toBeUndefined()
    expect(got.room.simulcastDestinations).toBeUndefined()
    expect(sanitizePublicRoom(roomDoc).hasPassword).toBe(true)

    // POST /rooms/:roomName/lobby/decline
    const declineRes = await findEndpoint(endpoints, 'post', '/livekit/rooms/:roomName/lobby/decline').handler({
      payload,
      user: adminUser,
      routeParams: { roomName: 'team-sync' },
      headers: new Headers(),
      json: async () => ({ identity: 'guest_99' }),
    } as any)
    expect(declineRes.status).toBe(200)
    expect(sendDataMock).toHaveBeenCalled()
    expect(removeParticipantMock).toHaveBeenCalledWith('lk_team-sync', 'guest_99')

    // POST /rooms/:roomName/end
    const endRes = await findEndpoint(endpoints, 'post', '/livekit/rooms/:roomName/end').handler({
      payload,
      user: adminUser,
      routeParams: { roomName: 'team-sync' },
      headers: new Headers(),
    } as any)
    expect(endRes.status).toBe(200)
    expect(onRoomEnded).toHaveBeenCalledTimes(1)

    // GET /call/pending
    payload.find.mockResolvedValueOnce({ docs: [callDoc], totalDocs: 1 })
    const pendingRes = await findEndpoint(endpoints, 'get', '/livekit/call/pending').handler({
      payload,
      user: { id: 'callee_2', role: 'member' },
      headers: new Headers(),
    } as any)
    expect(pendingRes.status).toBe(200)
    const pending = await pendingRes.json()
    expect(pending.calls[0].callId).toBe('call_abc')
    expect(pending.calls[0].callerName).toBe('Dr. Sara')

    // POST /call/end
    payload.find.mockResolvedValueOnce({ docs: [callDoc], totalDocs: 1 })
    const endCallRes = await findEndpoint(endpoints, 'post', '/livekit/call/end').handler({
      payload,
      user: { id: 'callee_2', role: 'member' },
      headers: new Headers(),
      json: async () => ({ callId: 'call_abc' }),
    } as any)
    expect(endCallRes.status).toBe(200)
    expect(onCallEnded).toHaveBeenCalledTimes(1)

    // POST /audit/consent
    const consentRes = await findEndpoint(endpoints, 'post', '/livekit/audit/consent').handler({
      payload,
      user: adminUser,
      headers: new Headers(),
      json: async () => ({ roomSlug: 'team-sync', consentVersion: 'v2' }),
    } as any)
    expect(consentRes.status).toBe(200)

    // POST /ingress
    const ingressRes = await findEndpoint(endpoints, 'post', '/livekit/ingress').handler({
      payload,
      user: adminUser,
      headers: new Headers(),
      json: async () => ({ roomSlug: 'team-sync', streamType: 'rtmp' }),
    } as any)
    expect(ingressRes.status).toBe(201)
    expect(createIngressMock).toHaveBeenCalled()

    // POST /agents/dispatch
    const dispatchRes = await findEndpoint(endpoints, 'post', '/livekit/agents/dispatch').handler({
      payload,
      user: adminUser,
      headers: new Headers(),
      json: async () => ({ roomSlug: 'team-sync', agentType: 'transcriber' }),
    } as any)
    expect(dispatchRes.status).toBe(200)
    expect(createDispatchMock).toHaveBeenCalled()
  })

  it('provides zero-dependency mobile SDK client and canonical data-channel protocol', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ token: 'lk_jwt', serverUrl: 'wss://lk', roomName: 'r1', participantIdentity: 'u1', expiresAt: 123, role: 'host' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 }),
      )

    const client = createLiveKitClient({
      baseUrl: 'https://api.myapp.com/',
      authToken: async () => 'mobile-bearer-token',
      authScheme: 'Bearer',
      fetch: mockFetch as any,
    })

    const tok = await client.getToken({ roomSlug: 'r1', participantName: 'Alice' })
    expect(tok.role).toBe('host')
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.myapp.com/api/livekit/token',
      expect.objectContaining({
        method: 'POST',
        credentials: 'omit',
        headers: expect.objectContaining({
          Authorization: 'Bearer mobile-bearer-token',
          'Content-Type': 'application/json',
        }),
      }),
    )

    await expect(client.endRoom('r1')).rejects.toBeInstanceOf(LiveKitApiError)

    const encoded = encodeDataPacket({
      type: LIVEKIT_DATA_TOPICS.chat,
      id: 'm1',
      text: 'مرحبا',
      senderIdentity: 'u1',
      senderName: 'Alice',
      timestamp: 1000,
    })
    expect(decodeDataPacket(encoded)).toEqual({
      type: 'chat',
      id: 'm1',
      text: 'مرحبا',
      senderIdentity: 'u1',
      senderName: 'Alice',
      timestamp: 1000,
    })
    expect(decodeDataPacket(new Uint8Array([0xff, 0x00]))).toBeNull()
  })
})
