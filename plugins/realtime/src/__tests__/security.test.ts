import crypto from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { realtimePlugin } from '../index'
import { createRealtimeLogsCollection } from '../collections/RealtimeLogs'
import {
  ADMIN_CHANNEL_RE,
  USER_CHANNEL_RE,
  isPresencePusherChannel,
  isProtectedPusherChannel,
  isValidPusherChannelName,
  isValidPusherSocketId,
  timingSafeEqualString,
} from '../utils/wsSecurity'

const mockDispatchEvent = vi.fn()

vi.mock('../dispatcher/dispatchEvent', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../dispatcher/dispatchEvent')>()
  return {
    ...actual,
    dispatchEvent: (...args: unknown[]) => mockDispatchEvent(...args),
  }
})

const WS_SECRET = 'super-secret-ws-app-key-for-tests'
const WS_KEY = 'pub_test_key'

function makeMockPayload(overrides: Record<string, any> = {}) {
  return {
    config: { custom: {} },
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
    findGlobal: vi.fn().mockResolvedValue({
      enabled: true,
      mode: 'self-hosted',
      wsEnabled: true,
      wsHost: '127.0.0.1',
      wsPort: 6001,
      wsAppId: 'app1',
      wsAppKey: WS_KEY,
      wsAppSecret: WS_SECRET,
    }),
    create: vi.fn().mockResolvedValue({ id: 'log_1' }),
    ...overrides,
  } as any
}

function buildConfiguredPlugin(options: Record<string, any> = {}) {
  return realtimePlugin(options)({
    collections: [],
    globals: [],
    endpoints: [],
  } as any)
}

function findEndpoint(configured: any, path: string, method: string) {
  const ep = configured.endpoints?.find((e: any) => e.path === path && e.method === method)
  expect(ep, `Endpoint ${method.toUpperCase()} ${path} should exist`).toBeDefined()
  return ep
}

describe('wsSecurity helpers', () => {
  it('validates Pusher socket IDs and channel names strictly', () => {
    expect(isValidPusherSocketId('123.456')).toBe(true)
    expect(isValidPusherSocketId('0.1')).toBe(true)
    expect(isValidPusherSocketId('123.456:presence-user-1')).toBe(false)
    expect(isValidPusherSocketId('POST\n/apps/app1/events')).toBe(false)
    expect(isValidPusherSocketId('abc.123')).toBe(false)
    expect(isValidPusherSocketId('123')).toBe(false)
    expect(isValidPusherSocketId('1.2.3')).toBe(false)
    expect(isValidPusherSocketId(`${'1'.repeat(33)}.1`)).toBe(false)
    expect(isValidPusherSocketId(123)).toBe(false)

    expect(isValidPusherChannelName('notifications')).toBe(true)
    expect(isValidPusherChannelName('private-user-42')).toBe(true)
    expect(isValidPusherChannelName('presence-room_1=@,.;')).toBe(true)
    expect(isValidPusherChannelName('a'.repeat(200))).toBe(true)
    expect(isValidPusherChannelName('a'.repeat(201))).toBe(false)
    expect(isValidPusherChannelName('{"user_id":"1"}')).toBe(false)
    expect(isValidPusherChannelName('bad:channel')).toBe(false)
    expect(isValidPusherChannelName('bad channel')).toBe(false)
    expect(isValidPusherChannelName('bad/channel')).toBe(false)
    expect(isValidPusherChannelName('bad\nchannel')).toBe(false)
    expect(isValidPusherChannelName(['system'])).toBe(false)
  })

  it('recognizes protected, presence, admin, and user-scoped channel variants', () => {
    expect(isProtectedPusherChannel('private-user-1')).toBe(true)
    expect(isProtectedPusherChannel('presence-room-1')).toBe(true)
    expect(isProtectedPusherChannel('private-encrypted-user-1')).toBe(true)
    expect(isProtectedPusherChannel('cache-private-user-1')).toBe(true)
    expect(isProtectedPusherChannel('cache-presence-room-1')).toBe(true)
    expect(isProtectedPusherChannel('notifications')).toBe(false)

    expect(isPresencePusherChannel('presence-room-1')).toBe(true)
    expect(isPresencePusherChannel('cache-presence-room-1')).toBe(true)
    expect(isPresencePusherChannel('private-room-1')).toBe(false)

    expect(ADMIN_CHANNEL_RE.test('private-admin-notifications')).toBe(true)
    expect(ADMIN_CHANNEL_RE.test('private-admin')).toBe(true)
    expect(ADMIN_CHANNEL_RE.test('presence-admin-ops')).toBe(true)
    expect(ADMIN_CHANNEL_RE.test('private-encrypted-admin-alerts')).toBe(true)
    expect(ADMIN_CHANNEL_RE.test('cache-private-admin-feed')).toBe(true)
    expect(ADMIN_CHANNEL_RE.test('private-administrators-chat')).toBe(false)

    expect('private-user-u1'.match(USER_CHANNEL_RE)?.[1]).toBe('u1')
    expect('cache-private-user-u2'.match(USER_CHANNEL_RE)?.[1]).toBe('u2')
    expect('presence-user-42'.match(USER_CHANNEL_RE)?.[1]).toBe('42')
  })

  it('performs constant-time string comparisons safely', () => {
    expect(timingSafeEqualString('abc', 'abc')).toBe(true)
    expect(timingSafeEqualString('abc', 'abd')).toBe(false)
    expect(timingSafeEqualString('abc', 'ab')).toBe(false)
    expect(timingSafeEqualString('', '')).toBe(true)
    expect(timingSafeEqualString(null, 'abc')).toBe(false)
    expect(timingSafeEqualString('abc', undefined)).toBe(false)
  })
})

describe('POST /ws/auth & /soketi/auth (CWE-347 HMAC signing oracle)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('blocks PoC 1a (presence signature forgery via ":" in socket_id) on JSON, form, and /soketi/auth', async () => {
    const configured = buildConfiguredPlugin()
    const payload = makeMockPayload({ config: configured })
    const authEp = findEndpoint(configured, '/ws/auth', 'post')
    const legacyEp = findEndpoint(configured, '/soketi/auth', 'post')

    const jsonReq = {
      payload,
      user: null,
      headers: new Headers(),
      text: async () =>
        JSON.stringify({
          socket_id: '123.456:presence-user-1',
          channel_name: JSON.stringify({ user_id: '1' }),
        }),
    }
    const formReq = {
      payload,
      user: null,
      headers: new Headers(),
      text: async () =>
        `socket_id=${encodeURIComponent('123.456:presence-user-1')}&channel_name=${encodeURIComponent('{"user_id":"1"}')}`,
    }

    for (const [ep, req] of [
      [authEp, jsonReq],
      [authEp, formReq],
      [legacyEp, jsonReq],
    ] as const) {
      const res = await ep.handler(req as any)
      expect(res.status).toBe(400)
      const body = await res.json()
      expect(body.auth).toBeUndefined()
    }
  })

  it('blocks PoC 1a in SaaS mode before proxying to the gateway', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const configured = buildConfiguredPlugin({ saasGatewayUrl: 'https://saas.example.com/v1' })
    const payload = makeMockPayload({
      config: configured,
      findGlobal: vi.fn().mockResolvedValue({
        enabled: true,
        mode: 'saas',
        saasApiKey: 'saas_key',
        saasStatus: 'active',
        tenantId: 'ten_1',
      }),
    })
    const authEp = findEndpoint(configured, '/ws/auth', 'post')

    const res = await authEp.handler({
      payload,
      user: null,
      headers: new Headers(),
      text: async () =>
        JSON.stringify({
          socket_id: '123.456:presence-user-1',
          channel_name: '{"user_id":"1"}',
        }),
    } as any)

    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('blocks PoC 1b (webhook HMAC forgery) and verifies webhooks with constant-time HMAC', async () => {
    const configured = buildConfiguredPlugin()
    const payload = makeMockPayload({ config: configured })
    const authEp = findEndpoint(configured, '/ws/auth', 'post')
    const webhookEp = findEndpoint(configured, '/ws/webhooks', 'post')

    const hookBody = JSON.stringify({
      time_ms: 1,
      events: [{ name: 'member_added', channel: 'presence-forged', user_id: '999' }],
    })
    const idx = hookBody.indexOf(':')
    const oracleRes = await authEp.handler({
      payload,
      user: null,
      headers: new Headers(),
      text: async () =>
        JSON.stringify({
          socket_id: hookBody.slice(0, idx),
          channel_name: hookBody.slice(idx + 1),
        }),
    } as any)
    expect(oracleRes.status).toBe(400)

    const badSigRes = await webhookEp.handler({
      payload,
      headers: new Headers({ 'x-pusher-signature': '0'.repeat(64) }),
      text: async () => hookBody,
    } as any)
    expect(badSigRes.status).toBe(401)
    expect(payload.create).not.toHaveBeenCalled()

    const shortSigRes = await webhookEp.handler({
      payload,
      headers: new Headers({ 'x-pusher-signature': 'short' }),
      text: async () => hookBody,
    } as any)
    expect(shortSigRes.status).toBe(401)
    expect(payload.create).not.toHaveBeenCalled()

    const validSig = crypto.createHmac('sha256', WS_SECRET).update(hookBody).digest('hex')
    const invalidShapeBody = JSON.stringify({ time_ms: 1, events: 'not-an-array' })
    const invalidShapeSig = crypto
      .createHmac('sha256', WS_SECRET)
      .update(invalidShapeBody)
      .digest('hex')
    const badShapeRes = await webhookEp.handler({
      payload,
      headers: new Headers({ 'x-pusher-signature': invalidShapeSig }),
      text: async () => invalidShapeBody,
    } as any)
    expect(badShapeRes.status).toBe(400)
    expect(payload.create).not.toHaveBeenCalled()

    const goodRes = await webhookEp.handler({
      payload,
      headers: new Headers({ 'x-pusher-signature': validSig }),
      text: async () => hookBody,
    } as any)
    expect(goodRes.status).toBe(200)
    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'realtime-logs',
        overrideAccess: true,
        data: expect.objectContaining({
          event: 'member_added',
          channel: 'presence-forged',
          userId: '999',
        }),
      }),
    )
  })

  it('blocks PoC 1c (Pusher REST canonical string with newlines) and malformed socket/channel values', async () => {
    const configured = buildConfiguredPlugin()
    const payload = makeMockPayload({ config: configured })
    const authEp = findEndpoint(configured, '/ws/auth', 'post')

    const cases = [
      {
        socket_id: 'POST\n/apps/app1/events\nauth_key=testkey&auth_timestamp=1&auth_version=1.0&body_md5=0&z=',
        channel_name: 'x',
      },
      { socket_id: 'abc.123', channel_name: 'notifications' },
      { socket_id: '123', channel_name: 'notifications' },
      { socket_id: '1.2.3', channel_name: 'notifications' },
      { socket_id: '123.456', channel_name: 'a'.repeat(201) },
      { socket_id: '123.456', channel_name: 'bad channel' },
      { socket_id: '123.456', channel_name: 'bad:channel' },
      { socket_id: '123.456', channel_name: 'bad/channel' },
      { socket_id: '123.456', channel_name: 'bad\nchannel' },
    ]

    for (const body of cases) {
      const res = await authEp.handler({
        payload,
        user: { id: 'u1', role: 'admin' },
        headers: new Headers(),
        text: async () => JSON.stringify(body),
      } as any)
      expect(res.status, `Expected 400 for ${JSON.stringify(body)}`).toBe(400)
    }
  })

  it('enforces auth across protected channel variants and allows valid public/private/presence requests', async () => {
    const configured = buildConfiguredPlugin()
    const payload = makeMockPayload({ config: configured })
    const authEp = findEndpoint(configured, '/ws/auth', 'post')

    const call = (socket_id: string, channel_name: string, user: any) =>
      authEp.handler({
        payload,
        user,
        headers: new Headers(),
        text: async () => JSON.stringify({ socket_id, channel_name }),
      } as any)

    // Unauthenticated rejected for protected variants
    for (const ch of [
      'private-admin-notifications',
      'private-admin',
      'presence-admin-ops',
      'private-encrypted-admin-alerts',
      'cache-private-user-1',
      'presence-user-1',
    ]) {
      expect((await call('123.456', ch, null)).status, `Expected 401 for ${ch}`).toBe(401)
    }

    // Non-admin rejected for admin channel variants
    for (const ch of [
      'private-admin-notifications',
      'private-admin',
      'presence-admin-ops',
      'private-encrypted-admin-alerts',
    ]) {
      expect(
        (await call('123.456', ch, { id: 'u1', role: 'member' })).status,
        `Expected 403 for ${ch}`,
      ).toBe(403)
    }

    // Wrong user rejected for cache-private-user-*
    expect(
      (await call('123.456', 'cache-private-user-2', { id: '1', role: 'member' })).status,
    ).toBe(403)

    // Authorized user on presence channel receives valid HMAC + channel_data
    const okPresence = await call('123.456', 'presence-user-1', {
      id: '1',
      role: 'member',
      email: 'u1@example.com',
    })
    expect(okPresence.status).toBe(200)
    const okPresenceBody = (await okPresence.json()) as { auth: string; channel_data: string }
    const expectedPresenceSig = crypto
      .createHmac('sha256', WS_SECRET)
      .update(`123.456:presence-user-1:${okPresenceBody.channel_data}`)
      .digest('hex')
    expect(okPresenceBody.auth).toBe(`${WS_KEY}:${expectedPresenceSig}`)

    // Authorized admin on encrypted admin channel succeeds
    expect(
      (await call('123.456', 'private-encrypted-admin-alerts', { id: 'a1', role: 'admin' })).status,
    ).toBe(200)

    // Valid public channel with valid socket_id still succeeds
    const okPublic = await call('123.456', 'posts', null)
    expect(okPublic.status).toBe(200)
    const okPublicBody = (await okPublic.json()) as { auth: string }
    const expectedPublicSig = crypto
      .createHmac('sha256', WS_SECRET)
      .update('123.456:posts')
      .digest('hex')
    expect(okPublicBody.auth).toBe(`${WS_KEY}:${expectedPublicSig}`)
  })
})

describe('POST /admin-alert (CWE-306)', () => {
  beforeEach(() => {
    mockDispatchEvent.mockReset()
  })

  it('requires authenticated admin and blocks protected or invalid channels and messages', async () => {
    const configured = buildConfiguredPlugin()
    const payload = makeMockPayload({ config: configured })
    const adminAlertEp = findEndpoint(configured, '/admin-alert', 'post')

    const call = (body: unknown, user: any) =>
      adminAlertEp.handler({
        payload,
        user,
        headers: new Headers(),
        json: async () => body,
      } as any)

    // Anonymous -> 401
    expect((await call({ message: 'hi', collection: 'system' }, null)).status).toBe(401)
    expect(mockDispatchEvent).not.toHaveBeenCalled()

    // Logged-in non-admin -> 403
    expect(
      (await call({ message: 'hi', collection: 'system' }, { id: 'u1', role: 'member' })).status,
    ).toBe(403)
    expect(mockDispatchEvent).not.toHaveBeenCalled()

    const admin = { id: 'a1', role: 'admin' }

    // Protected / invalid collections -> 400
    for (const badBody of [
      { message: 'hi', collection: 'private-user-1' },
      { message: 'hi', collection: 'presence-x' },
      { message: 'hi', collection: 'cache-private-x' },
      { message: 'hi', collection: ['system'] },
      { message: 'hi', collection: 'bad:ch' },
      { message: 123, collection: 'system' },
      { message: 'x'.repeat(2001), collection: 'system' },
      ['not-an-object'],
    ]) {
      expect(
        (await call(badBody, admin)).status,
        `Expected 400 for ${JSON.stringify(badBody)}`,
      ).toBe(400)
      expect(mockDispatchEvent).not.toHaveBeenCalled()
    }

    // Valid admin alerts -> 200 and dispatch
    const resSystem = await call({ message: 'Disk at 90%', collection: 'system' }, admin)
    expect(resSystem.status).toBe(200)
    expect(await resSystem.json()).toEqual({ success: true })
    expect(mockDispatchEvent).toHaveBeenCalledWith(
      payload,
      expect.objectContaining({
        event: 'admin.alert',
        collection: 'system',
        data: expect.objectContaining({ message: 'Disk at 90%' }),
      }),
    )

    mockDispatchEvent.mockClear()
    const resDefault = await call({}, admin)
    expect(resDefault.status).toBe(200)
    expect(mockDispatchEvent).toHaveBeenCalledWith(
      payload,
      expect.objectContaining({
        event: 'admin.alert',
        collection: 'posts',
        data: expect.objectContaining({ message: 'Alert from client' }),
      }),
    )
  })

  it('honors custom isAdmin callback on /admin-alert', async () => {
    const configured = buildConfiguredPlugin({
      isAdmin: (user: any) => user?.role === 'superadmin',
    })
    const payload = makeMockPayload({ config: configured })
    const adminAlertEp = findEndpoint(configured, '/admin-alert', 'post')

    const denied = await adminAlertEp.handler({
      payload,
      user: { id: 'u1', role: 'admin' },
      headers: new Headers(),
      json: async () => ({ message: 'test', collection: 'system' }),
    } as any)
    expect(denied.status).toBe(403)
    expect(mockDispatchEvent).not.toHaveBeenCalled()

    const allowed = await adminAlertEp.handler({
      payload,
      user: { id: 's1', role: 'superadmin' },
      headers: new Headers(),
      json: async () => ({ message: 'test', collection: 'system' }),
    } as any)
    expect(allowed.status).toBe(200)
    expect(mockDispatchEvent).toHaveBeenCalledTimes(1)
  })
})

describe('RealtimeLogs access control & /ws/connections, /ws/channels hardening', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('restricts realtime-logs read access to admins and denies all direct writes', () => {
    const logs = createRealtimeLogsCollection({
      isAdmin: (user: any) => user?.role === 'ops-admin',
    })
    const read = logs.access!.read as any
    expect(read({ req: { user: null } })).toBe(false)
    expect(read({ req: { user: { id: 'u1', role: 'member' } } })).toBe(false)
    expect(read({ req: { user: { id: 'u2', role: 'admin' } } })).toBe(false)
    expect(read({ req: { user: { id: 'u3', role: 'ops-admin' } } })).toBe(true)

    expect((logs.access!.create as any)({})).toBe(false)
    expect((logs.access!.update as any)({})).toBe(false)
    expect((logs.access!.delete as any)({})).toBe(false)
  })

  it('requires admin and valid channel/prefix on GET /ws/connections and GET /ws/channels', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ subscription_count: 3, channels: { notifications: {} } }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const configured = buildConfiguredPlugin()
    const payload = makeMockPayload({ config: configured })
    const connectionsEp = findEndpoint(configured, '/ws/connections', 'get')
    const channelsEp = findEndpoint(configured, '/ws/channels', 'get')

    const callGet = (ep: any, url: string, user: any) =>
      ep.handler({ payload, user, url, headers: new Headers() } as any)

    expect((await callGet(connectionsEp, 'http://localhost/api/ws/connections', null)).status).toBe(
      401,
    )
    expect(
      (
        await callGet(connectionsEp, 'http://localhost/api/ws/connections', {
          id: 'u1',
          role: 'member',
        })
      ).status,
    ).toBe(403)
    expect(
      (
        await callGet(
          connectionsEp,
          'http://localhost/api/ws/connections?channel=' + encodeURIComponent('bad:ch&x=1'),
          { id: 'a1', role: 'admin' },
        )
      ).status,
    ).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()

    const okConn = await callGet(
      connectionsEp,
      'http://localhost/api/ws/connections?channel=notifications',
      { id: 'a1', role: 'admin' },
    )
    expect(okConn.status).toBe(200)
    expect(await okConn.json()).toEqual({ count: 3 })

    fetchMock.mockClear()
    expect((await callGet(channelsEp, 'http://localhost/api/ws/channels', null)).status).toBe(401)
    expect(
      (await callGet(channelsEp, 'http://localhost/api/ws/channels', { id: 'u1', role: 'member' }))
        .status,
    ).toBe(403)
    expect(
      (
        await callGet(
          channelsEp,
          'http://localhost/api/ws/channels?filter_by_prefix=' + encodeURIComponent('a&auth_key=x'),
          { id: 'a1', role: 'admin' },
        )
      ).status,
    ).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()

    const okChan = await callGet(
      channelsEp,
      'http://localhost/api/ws/channels?filter_by_prefix=private-',
      { id: 'a1', role: 'admin' },
    )
    expect(okChan.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
