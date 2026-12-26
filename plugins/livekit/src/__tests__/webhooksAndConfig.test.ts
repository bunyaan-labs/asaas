import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EgressStatus } from 'livekit-server-sdk'
import {
  getLiveKitNotConfiguredMessage,
  resolveConfig,
  resolveRuntimeLiveKitConfig,
  setResolvedConfig,
} from '../config'
import { encryptLiveKitSecret, isEncryptedSecret } from '../security/secrets'
import { createWebhookEndpoint } from '../endpoints/webhook.endpoint'
import { createTokenEndpoints } from '../endpoints/token.endpoint'
import { createLiveKitSettingsGlobal } from '../globals/LiveKitSettings'
import { generateToken } from '../services/token.service'
import { LiveKitManagedDashboard } from '../components/admin/LiveKitManagedDashboard'

const mockWebhookReceive = vi.fn()

vi.mock('../services/webhook.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/webhook.service')>()
  return {
    ...actual,
    verifyAndParseWebhook: (...args: unknown[]) => mockWebhookReceive(...args),
  }
})

describe('Runtime LiveKit settings resolution', () => {
  const savedLiveKitEnv: Record<string, string | undefined> = {}
  const liveKitEnvKeys = [
    'LIVEKIT_URL',
    'LIVEKIT_API_KEY',
    'LIVEKIT_API_SECRET',
    'LIVEKIT_WEBHOOK_SECRET',
    'LIVEKIT_EGRESS_S3_BUCKET',
    'LIVEKIT_EGRESS_S3_ACCESS_KEY',
    'LIVEKIT_EGRESS_S3_SECRET_KEY',
    'LIVEKIT_EGRESS_S3_REGION',
    'LIVEKIT_EGRESS_S3_ENDPOINT',
  ]

  beforeEach(() => {
    process.env.PAYLOAD_SECRET = 'test-master-secret-32-chars-minimum!'
    for (const key of liveKitEnvKeys) {
      savedLiveKitEnv[key] = process.env[key]
    }
    setResolvedConfig(
      resolveConfig({
        serverUrl: 'wss://base.example.com',
        apiKey: 'base_key',
        apiSecret: 'base_secret',
        webhookSecret: 'base_wh',
      }),
    )
  })

  afterEach(() => {
    for (const key of liveKitEnvKeys) {
      if (savedLiveKitEnv[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = savedLiveKitEnv[key]
      }
    }
  })

  it('does not read LIVEKIT_* environment variables in resolveConfig', () => {
    process.env.LIVEKIT_URL = 'wss://env-should-be-ignored.livekit.cloud'
    process.env.LIVEKIT_API_KEY = 'env_key'
    process.env.LIVEKIT_API_SECRET = 'env_secret'
    process.env.LIVEKIT_WEBHOOK_SECRET = 'env_wh'
    process.env.LIVEKIT_EGRESS_S3_BUCKET = 'env-bucket'
    process.env.LIVEKIT_EGRESS_S3_ACCESS_KEY = 'env-ak'
    process.env.LIVEKIT_EGRESS_S3_SECRET_KEY = 'env-sk'
    process.env.LIVEKIT_EGRESS_S3_REGION = 'eu-central-1'
    process.env.LIVEKIT_EGRESS_S3_ENDPOINT = 'https://r2.example.com'

    const resolved = resolveConfig({})
    expect(resolved.mode).toBe('self-hosted')
    expect(resolved.serverUrl).toBe('')
    expect(resolved.apiKey).toBe('')
    expect(resolved.apiSecret).toBe('')
    expect(resolved.webhookSecret).toBe('')
    expect(resolved.egress.bucket).toBe('')
    expect(resolved.egress.accessKey).toBe('')
    expect(resolved.egress.secretKey).toBe('')
    expect(resolved.egress.region).toBe('us-east-1')
    expect(resolved.egress.endpoint).toBe('')
  })

  it('overlays decrypted credentials from livekit-settings global for self-hosted mode and falls back for legacy mode values', async () => {
    const payload = {
      findGlobal: vi.fn(async () => ({
        enabled: false,
        mode: 'self-hosted',
        serverUrl: 'wss://db.example.com',
        apiKey: 'db_key',
        apiSecret: encryptLiveKitSecret('db_api_secret'),
        webhookSecret: encryptLiveKitSecret('db_wh_secret'),
        egressS3Bucket: 'db-bucket',
        egressS3SecretKey: encryptLiveKitSecret('db_s3_secret'),
      })),
    } as any

    const resolved = await resolveRuntimeLiveKitConfig(payload)
    expect(resolved.enabled).toBe(false)
    expect(resolved.mode).toBe('self-hosted')
    expect(resolved.serverUrl).toBe('wss://db.example.com')
    expect(resolved.apiKey).toBe('db_key')
    expect(resolved.apiSecret).toBe('db_api_secret')
    expect(resolved.webhookSecret).toBe('db_wh_secret')
    expect(resolved.egress.bucket).toBe('db-bucket')
    expect(resolved.egress.secretKey).toBe('db_s3_secret')

    const legacyPayload = {
      findGlobal: vi.fn(async () => ({
        enabled: true,
        mode: 'third-party',
        serverUrl: 'wss://legacy.livekit.cloud',
        apiKey: 'legacy_key',
        apiSecret: encryptLiveKitSecret('legacy_secret'),
      })),
    } as any

    const legacyResolved = await resolveRuntimeLiveKitConfig(legacyPayload)
    expect(legacyResolved.mode).toBe('self-hosted')
    expect(legacyResolved.serverUrl).toBe('wss://legacy.livekit.cloud')
    expect(legacyResolved.apiKey).toBe('legacy_key')
    expect(legacyResolved.apiSecret).toBe('legacy_secret')
  })

  it('isolates Bunyaan Managed mode, reports managedComingSoon in /health, and throws clear Coming Soon error', async () => {
    const payload = {
      config: { globals: [{ slug: 'livekit-settings' }], collections: [] },
      findGlobal: vi.fn(async () => ({
        enabled: true,
        mode: 'managed',
        serverUrl: 'wss://self-hosted-must-not-leak.example.com',
        apiKey: 'self_key_must_not_leak',
        apiSecret: encryptLiveKitSecret('self_secret_must_not_leak'),
        webhookSecret: encryptLiveKitSecret('self_wh_must_not_leak'),
      })),
    } as any

    const resolved = await resolveRuntimeLiveKitConfig(payload)
    expect(resolved.mode).toBe('managed')
    expect(resolved.serverUrl).toBe('')
    expect(resolved.apiKey).toBe('')
    expect(resolved.apiSecret).toBe('')
    expect(resolved.webhookSecret).toBe('')
    expect(getLiveKitNotConfiguredMessage(resolved)).toContain('coming soon')

    const healthEndpoint = createTokenEndpoints('/livekit').find(
      (ep) => ep.path === '/livekit/health',
    )!
    const healthRes = await healthEndpoint.handler({ payload } as any)
    expect(healthRes.status).toBe(200)
    const healthJson = await healthRes.json()
    expect(healthJson.mode).toBe('managed')
    expect(healthJson.configured).toBe(false)
    expect(healthJson.managedComingSoon).toBe(true)

    await expect(
      generateToken({
        roomSlug: 'demo',
        participantName: 'Alice',
        payload,
      }),
    ).rejects.toThrow(/coming soon/i)
  })
})

describe('LiveKitSettings 2-mode schema & Managed Coming Soon dashboard', () => {
  beforeEach(() => {
    process.env.PAYLOAD_SECRET = 'test-master-secret-32-chars-minimum!'
  })

  it('defines self-hosted and managed modes with conditional fields and encrypted managed secrets', () => {
    const settings = createLiveKitSettingsGlobal()
    const fields = settings.fields as any[]

    const modeField = fields.find((f) => f.name === 'mode')
    expect(modeField).toBeDefined()
    expect(modeField.defaultValue).toBe('self-hosted')
    expect(modeField.options.map((o: any) => o.value)).toEqual(['self-hosted', 'managed'])

    const uiField = fields.find((f) => f.name === 'managedServiceUI')
    expect(uiField?.type).toBe('ui')
    expect(uiField?.admin?.components?.Field).toBe(
      '@bunyaan/payload-livekit/client#LiveKitManagedDashboard',
    )
    expect(uiField.admin.condition({ mode: 'managed' }, {})).toBe(true)
    expect(uiField.admin.condition({ mode: 'self-hosted' }, {})).toBe(false)

    const serverCollapsible = fields.find(
      (f) => f.type === 'collapsible' && f.label === 'Server Connection',
    )
    const egressCollapsible = fields.find(
      (f) => f.type === 'collapsible' && f.label === 'Egress / Cloud Recording',
    )
    expect(serverCollapsible.admin.condition({}, {})).toBe(true) // legacy doc without mode
    expect(serverCollapsible.admin.condition({ mode: 'self-hosted' }, {})).toBe(true)
    expect(serverCollapsible.admin.condition({ mode: 'managed' }, {})).toBe(false)
    expect(egressCollapsible.admin.condition({ mode: 'self-hosted' }, {})).toBe(true)
    expect(egressCollapsible.admin.condition({ mode: 'managed' }, {})).toBe(false)

    expect(serverCollapsible.fields.find((f: any) => f.name === 'providerName')).toBeUndefined()

    const beforeChange = settings.hooks!.beforeChange![0] as any
    const stored = beforeChange({
      data: {
        mode: 'managed',
        managedSecretKey: 'bn_lk_secret_123456',
        managedWebhookSecret: 'bn_lk_wh_123456',
      },
      originalDoc: {},
    })
    expect(isEncryptedSecret(stored.managedSecretKey)).toBe(true)
    expect(isEncryptedSecret(stored.managedWebhookSecret)).toBe(true)

    const afterRead = settings.hooks!.afterRead![0] as any
    const masked = afterRead({
      doc: { ...stored },
      req: { context: {} },
    })
    expect(masked.managedSecretKey).toContain('…')
    expect(masked.managedWebhookSecret).toContain('…')
  })

  it('renders LiveKitManagedDashboard with a Coming Soon notice and no packages or prices', () => {
    const html = renderToStaticMarkup(React.createElement(LiveKitManagedDashboard))
    expect(html).toContain('Coming Soon')
    expect(html).toContain('Bunyaan Managed LiveKit Service')
    expect(html).toContain('launching soon')
    expect(html).toContain('https://bunyaan.io')
    expect(html).toContain('Self-Hosted / Third-Party LiveKit Server')
    expect(html).not.toContain('$0/mo')
    expect(html).not.toContain('$19/mo')
    expect(html).not.toContain('$59/mo')
    expect(html).not.toContain('$149/mo')
    expect(html).not.toContain('Starter')
    expect(html).not.toContain('Growth')
    expect(html).not.toContain('Recommended')
    expect(html).not.toContain('early-access')
  })
})

describe('Webhook endpoint overrideAccess, egress upsert, and audit logging', () => {
  beforeEach(() => {
    mockWebhookReceive.mockReset()
  })

  it('converts nanosecond egress timestamps, upserts live-recordings, and writes audit logs with overrideAccess', async () => {
    const startedNs = BigInt('1700000000000000000')
    const endedNs = BigInt('1700000125000000000') // +125s

    mockWebhookReceive.mockResolvedValueOnce({
      event: 'egress_ended',
      egressInfo: {
        egressId: 'eg_new_1',
        roomName: 'lk_demo_1',
        status: EgressStatus.EGRESS_COMPLETE,
        startedAt: startedNs,
        endedAt: endedNs,
        fileResults: [{ size: BigInt(4096), filename: 'recordings/demo.mp4' }],
      },
    })

    const findMock = vi.fn(async ({ collection }: any) => {
      if (collection === 'live-recordings') return { docs: [] }
      if (collection === 'live-rooms') return { docs: [{ id: 'room_1', host: 'u_host' }] }
      return { docs: [] }
    })
    const createMock = vi.fn(async () => ({ id: 'created_1' }))
    const updateMock = vi.fn(async () => ({ id: 'updated_1' }))

    const endpoint = createWebhookEndpoint('/livekit')[0]!
    const res = await endpoint.handler({
      text: async () => '{"event":"egress_ended"}',
      headers: new Headers({ Authorization: 'Bearer sig' }),
      payload: {
        collections: { 'live-audit-logs': {} },
        find: findMock,
        create: createMock,
        update: updateMock,
      },
    } as any)

    expect(res.status).toBe(200)
    for (const call of findMock.mock.calls) {
      expect(call[0].overrideAccess).toBe(true)
    }
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-recordings',
        overrideAccess: true,
        data: expect.objectContaining({
          room: 'room_1',
          egressId: 'eg_new_1',
          status: 'completed',
          durationSeconds: 125,
          sizeBytes: 4096,
          fileUrl: 'recordings/demo.mp4',
        }),
      }),
    )
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-audit-logs',
        overrideAccess: true,
        data: expect.objectContaining({
          eventType: 'recording_stopped',
          room: 'room_1',
        }),
      }),
    )
  })
})

describe('Server/Client module boundaries', () => {
  it('does not re-export client-only e2ee.service.ts or LiveKitManagedDashboard from server exports', () => {
    const dir = path.dirname(fileURLToPath(import.meta.url))
    const serverExport = readFileSync(path.resolve(dir, '../exports/server.ts'), 'utf8')
    const rootExport = readFileSync(path.resolve(dir, '../index.ts'), 'utf8')
    const clientExport = readFileSync(path.resolve(dir, '../exports/client.ts'), 'utf8')
    const uiExport = readFileSync(path.resolve(dir, '../exports/ui.ts'), 'utf8')

    expect(serverExport).not.toContain('e2ee.service')
    expect(serverExport).not.toContain('LiveKitManagedDashboard')
    expect(rootExport).not.toContain('LiveKitManagedDashboard')
    expect(clientExport).toContain('e2ee.service')
    expect(clientExport).toContain('LiveKitManagedDashboard')
    expect(uiExport).toContain('e2ee.service')
  })
})
