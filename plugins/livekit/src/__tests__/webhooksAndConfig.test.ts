import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EgressStatus } from 'livekit-server-sdk'
import { resolveConfig, resolveRuntimeLiveKitConfig, setResolvedConfig } from '../config'
import { encryptLiveKitSecret } from '../security/secrets'
import { createWebhookEndpoint } from '../endpoints/webhook.endpoint'

const mockWebhookReceive = vi.fn()

vi.mock('../services/webhook.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/webhook.service')>()
  return {
    ...actual,
    verifyAndParseWebhook: (...args: unknown[]) => mockWebhookReceive(...args),
  }
})

describe('Runtime LiveKit settings resolution', () => {
  beforeEach(() => {
    process.env.PAYLOAD_SECRET = 'test-master-secret-32-chars-minimum!'
    setResolvedConfig(
      resolveConfig({
        serverUrl: 'wss://env.example.com',
        apiKey: 'env_key',
        apiSecret: 'env_secret',
        webhookSecret: 'env_wh',
      }),
    )
  })

  it('overlays decrypted credentials from livekit-settings global', async () => {
    const payload = {
      findGlobal: vi.fn(async () => ({
        enabled: false,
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
    expect(resolved.serverUrl).toBe('wss://db.example.com')
    expect(resolved.apiKey).toBe('db_key')
    expect(resolved.apiSecret).toBe('db_api_secret')
    expect(resolved.webhookSecret).toBe('db_wh_secret')
    expect(resolved.egress.bucket).toBe('db-bucket')
    expect(resolved.egress.secretKey).toBe('db_s3_secret')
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
  it('does not re-export client-only e2ee.service.ts from exports/server.ts', () => {
    const dir = path.dirname(fileURLToPath(import.meta.url))
    const serverExport = readFileSync(path.resolve(dir, '../exports/server.ts'), 'utf8')
    const clientExport = readFileSync(path.resolve(dir, '../exports/client.ts'), 'utf8')
    const uiExport = readFileSync(path.resolve(dir, '../exports/ui.ts'), 'utf8')

    expect(serverExport).not.toContain('e2ee.service')
    expect(clientExport).toContain('e2ee.service')
    expect(uiExport).toContain('e2ee.service')
  })
})
