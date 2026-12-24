import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  decryptLiveKitSecret,
  encryptLiveKitSecret,
  hashRoomPassword,
  isEncryptedSecret,
  maskLiveKitSecret,
  tryDecryptLiveKitSecret,
  verifyRoomPassword,
} from '../security/secrets'
import { resolveConfig, setResolvedConfig } from '../config'
import { livekitPlugin } from '../index'
import { createLiveRoomsCollection } from '../collections/LiveRooms'
import { createLiveKitSettingsGlobal } from '../globals/LiveKitSettings'
import { createLiveAuditLogsCollection } from '../collections/LiveAuditLogs'
import { createLiveRecordingsCollection } from '../collections/LiveRecordings'
import { createLiveSessionsCollection } from '../collections/LiveSessions'
import { authorizeRoomJoin } from '../services/authz.service'
import { verifyTicketAccess } from '../services/ticket.service'
import { createTokenEndpoints } from '../endpoints/token.endpoint'
import { createRoomEndpoints } from '../endpoints/room.endpoint'
import { createCallEndpoints } from '../endpoints/call.endpoint'
import { createEgressEndpoints } from '../endpoints/egress.endpoint'

vi.mock('../services/egress.service', () => ({
  startRoomCompositeRecording: vi.fn(async () => ({ egressId: 'eg_123', status: 'starting' })),
  startMultistreamEgress: vi.fn(async () => ({ egressId: 'eg_ms_1', status: 'starting' })),
  stopEgress: vi.fn(async () => undefined),
  listEgresses: vi.fn(async () => []),
}))

vi.mock('../services/room.service', () => ({
  listLiveKitRooms: vi.fn(async () => []),
  getParticipants: vi.fn(async () => []),
  removeParticipant: vi.fn(async () => undefined),
  muteParticipantTrack: vi.fn(async () => undefined),
  updateParticipantPermissions: vi.fn(async () => undefined),
  sendRoomData: vi.fn(async () => undefined),
  createLiveKitRoom: vi.fn(async () => undefined),
}))

describe('LiveKit secrets & password hashing', () => {
  beforeEach(() => {
    process.env.PAYLOAD_SECRET = 'test-master-secret-32-chars-minimum!'
    delete process.env.FIELD_ENCRYPTION_KEY
  })

  it('encrypts, decrypts, and masks secrets with AES-256-GCM', () => {
    const encrypted = encryptLiveKitSecret('lk_super_secret_value_123')
    expect(isEncryptedSecret(encrypted)).toBe(true)
    expect(encrypted).not.toContain('lk_super_secret_value_123')
    expect(decryptLiveKitSecret(encrypted)).toBe('lk_super_secret_value_123')
    expect(tryDecryptLiveKitSecret(encrypted)).toBe('lk_super_secret_value_123')
    expect(tryDecryptLiveKitSecret('legacy-plain')).toBe('legacy-plain')
    expect(maskLiveKitSecret('lk_super_secret_value_123')).toBe('lk_s…_123')
    expect(maskLiveKitSecret('short')).toBe('••••••••')
  })

  it('hashes and verifies room passwords with scrypt + constant-time legacy support', () => {
    const hashed = hashRoomPassword('room-pin-42')
    expect(hashed.startsWith('scrypt:')).toBe(true)
    expect(hashed).not.toContain('room-pin-42')
    expect(verifyRoomPassword('room-pin-42', hashed)).toBe(true)
    expect(verifyRoomPassword('wrong-pin', hashed)).toBe(false)
    // Legacy plaintext fallback
    expect(verifyRoomPassword('legacy-pin', 'legacy-pin')).toBe(true)
    expect(verifyRoomPassword('wrong-pin', 'legacy-pin')).toBe(false)
  })
})

describe('Collection & Global RBAC + conditional relations', () => {
  const admin = { id: 'u-admin', role: 'admin' }
  const editor = { id: 'u-editor', role: 'editor' }
  const member = { id: 'u-member', role: 'member' }

  it('enforces admin-only access on LiveKitSettings and LiveAuditLogs', () => {
    const settings = createLiveKitSettingsGlobal()
    expect(settings.access?.read?.({ req: { user: admin } } as any)).toBe(true)
    expect(settings.access?.read?.({ req: { user: editor } } as any)).toBe(false)
    expect(settings.access?.read?.({ req: { user: member } } as any)).toBe(false)
    expect(settings.access?.update?.({ req: { user: member } } as any)).toBe(false)

    const audit = createLiveAuditLogsCollection()
    expect(audit.access?.read?.({ req: { user: admin } } as any)).toBe(true)
    expect(audit.access?.read?.({ req: { user: editor } } as any)).toBe(false)
    expect(audit.access?.create?.({ req: { user: admin } } as any)).toBe(false)
    expect(audit.access?.update?.({ req: { user: admin } } as any)).toBe(false)
    expect(audit.access?.delete?.({ req: { user: admin } } as any)).toBe(false)
  })

  it('scopes LiveRecordings and LiveSessions appropriately', () => {
    const recordings = createLiveRecordingsCollection()
    expect(recordings.access?.read?.({ req: { user: admin } } as any)).toBe(true)
    expect(recordings.access?.read?.({ req: { user: editor } } as any)).toBe(true)
    expect(recordings.access?.read?.({ req: { user: member } } as any)).toBe(false)
    expect(recordings.access?.delete?.({ req: { user: editor } } as any)).toBe(false)
    expect(recordings.access?.delete?.({ req: { user: admin } } as any)).toBe(true)

    const sessions = createLiveSessionsCollection()
    expect(sessions.access?.read?.({ req: { user: admin } } as any)).toBe(true)
    expect(sessions.access?.read?.({ req: { user: member } } as any)).toEqual({
      user: { equals: 'u-member' },
    })
    expect(sessions.access?.delete?.({ req: { user: member } } as any)).toBe(false)
  })

  it('protects LiveRooms secrets in field access and strips them in afterRead for non-hosts', () => {
    process.env.PAYLOAD_SECRET = 'test-master-secret-32-chars-minimum!'
    const col = createLiveRoomsCollection()
    expect(col.access?.create?.({ req: { user: member } } as any)).toBe(false)
    expect(col.access?.create?.({ req: { user: editor } } as any)).toBe(true)
    expect(col.access?.delete?.({ req: { user: editor } } as any)).toBe(false)
    expect(col.access?.delete?.({ req: { user: admin } } as any)).toBe(true)

    const passwordField = col.fields.find((f: any) => f.name === 'password') as any
    expect(passwordField.access.read({ req: { user: member }, doc: { host: 'u-host' } })).toBe(false)
    expect(
      passwordField.access.read({ req: { user: { id: 'u-host', role: 'editor' } }, doc: { host: 'u-host' } }),
    ).toBe(true)

    const beforeChange = col.hooks!.beforeChange![0] as any
    const stored = beforeChange({
      operation: 'create',
      data: {
        slug: 'my-stream',
        host: 'u-host',
        password: 'secret-pin',
        simulcastDestinations: [{ platform: 'youtube', rtmpUrl: 'rtmp://x', streamKey: 'yt_key_123456' }],
      },
      originalDoc: {},
    })
    expect(stored.password.startsWith('scrypt:')).toBe(true)
    expect(isEncryptedSecret(stored.simulcastDestinations[0].streamKey)).toBe(true)

    const afterRead = col.hooks!.afterRead![0] as any
    const anonDoc = afterRead({ doc: structuredClone(stored), req: { user: null, context: {} } })
    expect(anonDoc.password).toBeUndefined()
    expect(anonDoc.simulcastDestinations[0].streamKey).toBeUndefined()

    const hostDoc = afterRead({
      doc: structuredClone(stored),
      req: { user: { id: 'u-host', role: 'editor' }, context: {} },
    })
    expect(hostDoc.password).toBe('••••••••')
    expect(hostDoc.simulcastDestinations[0].streamKey).toContain('…')
  })

  it('omits reservations/products relationships when absent from incomingConfig', () => {
    const out = livekitPlugin({ serverUrl: 'wss://lk.test', apiKey: 'k', apiSecret: 's' })({
      collections: [],
      globals: [],
      endpoints: [],
    } as any) as any
    const liveRooms = out.collections.find((c: any) => c.slug === 'live-rooms')
    const integration = liveRooms.fields.find((f: any) => f.name === 'integration')
    const ticketing = liveRooms.fields.find((f: any) => f.name === 'ticketing')
    expect(integration.fields.some((f: any) => f.name === 'reservation')).toBe(false)
    expect(integration.fields.some((f: any) => f.name === 'featuredProducts')).toBe(false)
    expect(ticketing.fields.some((f: any) => f.name === 'ticketProduct')).toBe(false)
  })
})

describe('Authorization & fail-closed ticket checks', () => {
  const baseConfig = resolveConfig({
    serverUrl: 'wss://lk.example.com',
    apiKey: 'devkey',
    apiSecret: 'devsecret_at_least_32_characters_long!!',
  })

  beforeEach(() => {
    setResolvedConfig(baseConfig)
  })

  it('fails closed in verifyTicketAccess when orders lookup throws', async () => {
    const payload = {
      find: vi.fn(async ({ collection }: any) => {
        if (collection === 'live-rooms') {
          return {
            docs: [
              {
                id: 'r1',
                access: 'ticketed',
                ticketing: { ticketProduct: 'p1', previewDurationSeconds: 90 },
              },
            ],
          }
        }
        throw new Error('orders collection missing')
      }),
    } as any

    const res = await verifyTicketAccess({ userId: 'u1', roomId: 'r1', payload })
    expect(res).toEqual({ hasAccess: false, previewDurationSeconds: 90 })
  })

  it('prevents anonymous host escalation and enforces room access/password/ended state', async () => {
    const payload = { find: vi.fn(async () => ({ docs: [], totalDocs: 0 })) } as any

    const anonPublic = await authorizeRoomJoin({
      payload,
      user: null,
      room: { id: 'r1', roomType: 'conference', status: 'live', access: 'public', host: 'u-host' },
      requestedRole: 'host',
      config: baseConfig,
    })
    expect(anonPublic.ok).toBe(true)
    if (anonPublic.ok) {
      expect(anonPublic.role).toBe('participant')
      expect(anonPublic.participantIdentity.startsWith('guest_')).toBe(true)
    }

    const anonStream = await authorizeRoomJoin({
      payload,
      user: null,
      room: { id: 'r2', roomType: 'stream', status: 'live', access: 'public', host: 'u-host' },
      requestedRole: 'host',
      config: baseConfig,
    })
    expect(anonStream.ok).toBe(true)
    if (anonStream.ok) expect(anonStream.role).toBe('viewer')

    const ended = await authorizeRoomJoin({
      payload,
      user: { id: 'u-host', role: 'admin' },
      room: { id: 'r3', roomType: 'conference', status: 'ended', access: 'public', host: 'u-host' },
      config: baseConfig,
    })
    expect(ended.ok).toBe(false)
    if (!ended.ok) expect(ended.status).toBe(410)

    const membersOnly = await authorizeRoomJoin({
      payload,
      user: null,
      room: { id: 'r4', roomType: 'conference', status: 'live', access: 'members_only', host: 'u-host' },
      config: baseConfig,
    })
    expect(membersOnly.ok).toBe(false)
    if (!membersOnly.ok) expect(membersOnly.status).toBe(401)

    const rolesDenied = await authorizeRoomJoin({
      payload,
      user: { id: 'u2', role: 'member' },
      room: {
        id: 'r5',
        roomType: 'conference',
        status: 'live',
        access: 'roles_only',
        allowedRoles: ['editor'],
        host: 'u-host',
      },
      config: baseConfig,
    })
    expect(rolesDenied.ok).toBe(false)
    if (!rolesDenied.ok) expect(rolesDenied.status).toBe(403)

    const wrongPass = await authorizeRoomJoin({
      payload,
      user: { id: 'u2', role: 'member' },
      room: {
        id: 'r6',
        roomType: 'conference',
        status: 'live',
        access: 'public',
        password: hashRoomPassword('secret'),
        host: 'u-host',
      },
      password: 'wrong',
      config: baseConfig,
    })
    expect(wrongPass.ok).toBe(false)
    if (!wrongPass.ok) expect(wrongPass.status).toBe(403)
  })
})

describe('Hardened REST endpoints', () => {
  beforeEach(() => {
    setResolvedConfig(
      resolveConfig({
        serverUrl: 'wss://lk.example.com',
        apiKey: 'devkey',
        apiSecret: 'devsecret_at_least_32_characters_long!!',
      }),
    )
  })

  it('rejects non-host moderation and creates live-recordings doc when host starts recording', async () => {
    const createMock = vi.fn(async () => ({ id: 'rec_1' }))
    const payload = {
      collections: { 'live-audit-logs': {}, 'live-recordings': {} },
      findGlobal: vi.fn(async () => null),
      find: vi.fn(async () => ({
        docs: [
          {
            id: 'r1',
            slug: 'standup',
            livekitRoomName: 'lk_standup_1',
            roomType: 'conference',
            status: 'live',
            access: 'public',
            host: 'u-host',
          },
        ],
      })),
      create: createMock,
    }

    const roomEndpoints = createRoomEndpoints('/livekit')
    const kickEp = roomEndpoints.find((e) => e.method === 'delete')!
    const deniedKick = await kickEp.handler({
      user: { id: 'u-other', role: 'member' },
      routeParams: { roomName: 'standup', identity: 'user_abc' },
      payload,
      headers: new Headers(),
    } as any)
    expect(deniedKick.status).toBe(403)

    const egressEndpoints = createEgressEndpoints('/livekit')
    const startRecEp = egressEndpoints.find((e) => e.path === '/livekit/egress/recording/start')!
    const deniedRec = await startRecEp.handler({
      user: { id: 'u-other', role: 'member' },
      json: async () => ({ roomSlug: 'standup' }),
      payload,
      headers: new Headers(),
    } as any)
    expect(deniedRec.status).toBe(403)

    const okRec = await startRecEp.handler({
      user: { id: 'u-host', role: 'editor' },
      json: async () => ({ roomSlug: 'standup' }),
      payload,
      headers: new Headers(),
    } as any)
    expect(okRec.status).toBe(200)
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-recordings',
        overrideAccess: true,
        data: expect.objectContaining({ egressId: 'eg_123', room: 'r1', status: 'starting' }),
      }),
    )
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-audit-logs',
        data: expect.objectContaining({ eventType: 'recording_started' }),
      }),
    )
  })

  it('rejects third-party /call/respond requests and writes access_denied on failed /token', async () => {
    const createMock = vi.fn(async () => ({ id: 'log_1' }))
    const payload = {
      collections: { 'live-audit-logs': {} },
      findGlobal: vi.fn(async () => null),
      find: vi.fn(async () => ({
        docs: [
          {
            id: 'call_1',
            slug: 'call-uuid-1',
            livekitRoomName: 'call-uuid-1',
            roomType: 'call',
            status: 'live',
            access: 'members_only',
            host: 'u-caller',
            presenters: ['u-callee'],
          },
        ],
      })),
      create: createMock,
    }

    const callEndpoints = createCallEndpoints('/livekit')
    const respondEp = callEndpoints.find((e) => e.path === '/livekit/call/respond')!
    const denied = await respondEp.handler({
      user: { id: 'u-intruder', role: 'member' },
      json: async () => ({ callId: 'call-uuid-1', action: 'accept' }),
      payload,
      headers: new Headers(),
    } as any)
    expect(denied.status).toBe(403)

    const tokenEp = createTokenEndpoints('/livekit').find((e) => e.path === '/livekit/token')!
    const unauthToken = await tokenEp.handler({
      user: null,
      json: async () => ({ roomSlug: 'call-uuid-1', role: 'host' }),
      payload,
      headers: new Headers(),
    } as any)
    expect(unauthToken.status).toBe(401)
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-audit-logs',
        overrideAccess: true,
        data: expect.objectContaining({ eventType: 'access_denied' }),
      }),
    )
  })
})
