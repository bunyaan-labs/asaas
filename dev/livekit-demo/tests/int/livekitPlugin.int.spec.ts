// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { asaasPlugin } from '@bunyaan/asaas'
import { livekitPlugin, liveRoomBlock } from '@bunyaan/payload-livekit'
import { livekitDemoExtraBlocks } from '../../src/blocks/config'

describe('@asaas/livekit-demo integration', () => {
  it('exports liveRoomBlock with expected slug', () => {
    expect(livekitDemoExtraBlocks).toContain(liveRoomBlock)
    expect(liveRoomBlock.slug).toBe('liveRoomBlock')
  })

  it('mounts LiveKit collections, global, and single-/api endpoints standalone', async () => {
    const config = await livekitPlugin({
      serverUrl: 'wss://example.livekit.cloud',
      apiKey: 'test_key',
      apiSecret: 'test_secret',
      enableRestApi: { basePath: '/api/livekit' },
      collections: { liveAuditLogs: {} },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const collectionSlugs = (config.collections ?? []).map((c) => c.slug)
    expect(collectionSlugs).toContain('live-rooms')
    expect(collectionSlugs).toContain('live-recordings')
    expect(collectionSlugs).toContain('live-sessions')
    expect(collectionSlugs).toContain('live-audit-logs')

    const globalSlugs = (config.globals ?? []).map((g) => g.slug)
    expect(globalSlugs).toContain('livekit-settings')

    const endpointPaths = (config.endpoints ?? []).map((e) => e.path)
    expect(endpointPaths).toContain('/livekit/token')
    expect(endpointPaths).toContain('/livekit/webhooks')
    expect(endpointPaths).not.toContain('/api/livekit/token')
  })

  it('keeps LiveKit opt-in and mounts it via asaasPlugin({ plugins: { livekit } })', async () => {
    const baseConfig = await asaasPlugin({
      modules: { analytics: false, payments: false, reservations: true },
    })({ collections: [], globals: [], endpoints: [] } as any)

    expect((baseConfig.collections ?? []).map((c) => c.slug)).not.toContain('live-rooms')

    const enabledConfig = await asaasPlugin({
      modules: { analytics: false, payments: false, reservations: true },
      plugins: {
        livekit: {
          serverUrl: 'wss://example.livekit.cloud',
          apiKey: 'test_key',
          apiSecret: 'test_secret',
          collections: { liveAuditLogs: {} },
        },
      },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const collectionSlugs = (enabledConfig.collections ?? []).map((c) => c.slug)
    expect(collectionSlugs).toContain('live-rooms')
    expect(collectionSlugs).toContain('live-recordings')
    expect(collectionSlugs).toContain('live-sessions')
    expect(collectionSlugs).toContain('live-audit-logs')
    expect((enabledConfig.globals ?? []).map((g) => g.slug)).toContain('livekit-settings')
    expect((enabledConfig.endpoints ?? []).map((e) => e.path)).toContain('/livekit/token')
  })
})
