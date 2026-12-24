// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { livekitPlugin, liveRoomBlock } from '@bunyaan/payload-livekit'
import { livekitDemoExtraBlocks } from '../../src/blocks/config'

describe('@asaas/livekit-demo integration', () => {
  it('registers liveRoomBlock into extraBlocks', () => {
    expect(livekitDemoExtraBlocks).toContain(liveRoomBlock)
    expect(liveRoomBlock.slug).toBe('liveRoomBlock')
  })

  it('mounts LiveKit collections, global, and single-/api endpoints without double prefix', async () => {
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
})
