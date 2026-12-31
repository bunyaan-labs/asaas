import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveRoomStatusFromEvent } from '../services/webhook.service'
import { createWebhookEndpoint } from '../endpoints/webhook.endpoint'
import { LIVEKIT_STRINGS } from '../components/i18n'

const mockWebhookReceive = vi.fn()

vi.mock('../services/webhook.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/webhook.service')>()
  return {
    ...actual,
    verifyAndParseWebhook: (...args: unknown[]) => mockWebhookReceive(...args),
  }
})

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')
const repoRoot = path.resolve(__dirname, '../../../..')

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

function readDemo(relPath: string): string {
  return fs.readFileSync(
    path.join(repoRoot, 'dev/livekit-demo/src/app/(frontend)', relPath),
    'utf8',
  )
}

describe('Host explicit End for All vs Leave Only & accidental close protection', () => {
  beforeEach(() => {
    mockWebhookReceive.mockReset()
  })

  it('resolveRoomStatusFromEvent keeps non-call rooms live on room_finished and protects ended/cancelled rooms', () => {
    expect(resolveRoomStatusFromEvent('room_finished', { roomType: 'conference', status: 'live' })).toBeNull()
    expect(resolveRoomStatusFromEvent('room_finished', { roomType: 'stream', status: 'live' })).toBeNull()
    expect(resolveRoomStatusFromEvent('room_finished', { roomType: 'audio_room', status: 'live' })).toBeNull()

    expect(resolveRoomStatusFromEvent('room_finished', { roomType: 'call', status: 'live' })).toBe('ended')
    expect(resolveRoomStatusFromEvent('room_finished', { roomType: 'call', status: 'ended' })).toBeNull()
    expect(resolveRoomStatusFromEvent('room_finished', { roomType: 'call', status: 'cancelled' })).toBeNull()

    expect(resolveRoomStatusFromEvent('room_started', { roomType: 'conference', status: 'scheduled' })).toBe('live')
    expect(resolveRoomStatusFromEvent('room_started', { roomType: 'conference', status: 'ended' })).toBeNull()
    expect(resolveRoomStatusFromEvent('room_started', { roomType: 'conference', status: 'cancelled' })).toBeNull()
    expect(resolveRoomStatusFromEvent('unknown_event', { roomType: 'conference', status: 'live' })).toBeNull()
  })

  it('webhook endpoint ignores room_finished for live conference/stream/audio_room and ends live 1:1 calls', async () => {
    const endpoint = createWebhookEndpoint('/livekit')[0]!

    for (const roomType of ['conference', 'stream', 'audio_room']) {
      mockWebhookReceive.mockResolvedValueOnce({
        event: 'room_finished',
        room: { name: `lk_${roomType}_1` },
      })
      const findMock = vi.fn(async () => ({
        docs: [{ id: `id_${roomType}`, roomType, status: 'live' }],
      }))
      const updateMock = vi.fn()
      const createMock = vi.fn()

      const res = await endpoint.handler({
        text: async () => '{"event":"room_finished"}',
        headers: new Headers({ Authorization: 'Bearer sig' }),
        payload: {
          collections: { 'live-audit-logs': {} },
          find: findMock,
          update: updateMock,
          create: createMock,
        },
      } as any)

      expect(res.status).toBe(200)
      expect(updateMock).not.toHaveBeenCalled()
      expect(createMock).not.toHaveBeenCalled()
    }

    // 1:1 call DOES end on room_finished and writes session_ended audit log
    mockWebhookReceive.mockResolvedValueOnce({
      event: 'room_finished',
      room: { name: 'lk_call_1' },
    })
    const findCallMock = vi.fn(async () => ({
      docs: [{ id: 'id_call', roomType: 'call', status: 'live' }],
    }))
    const updateCallMock = vi.fn(async () => ({ id: 'id_call', status: 'ended' }))
    const createCallMock = vi.fn(async () => ({ id: 'audit_1' }))

    const callRes = await endpoint.handler({
      text: async () => '{"event":"room_finished"}',
      headers: new Headers({ Authorization: 'Bearer sig' }),
      payload: {
        collections: { 'live-audit-logs': {} },
        find: findCallMock,
        update: updateCallMock,
        create: createCallMock,
      },
    } as any)

    expect(callRes.status).toBe(200)
    expect(updateCallMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-rooms',
        id: 'id_call',
        data: { status: 'ended' },
        overrideAccess: true,
        context: { internalLiveKitRead: true },
      }),
    )
    expect(createCallMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-audit-logs',
        overrideAccess: true,
        data: expect.objectContaining({
          eventType: 'session_ended',
          room: 'id_call',
        }),
      }),
    )

    // room_started marks scheduled conference live, but does not resurrect ended or cancelled rooms
    mockWebhookReceive.mockResolvedValueOnce({
      event: 'room_started',
      room: { name: 'lk_sched_1' },
    })
    const updateSchedMock = vi.fn(async () => ({ id: 'id_sched', status: 'live' }))
    await endpoint.handler({
      text: async () => '{"event":"room_started"}',
      headers: new Headers({ Authorization: 'Bearer sig' }),
      payload: {
        collections: { 'live-audit-logs': {} },
        find: vi.fn(async () => ({ docs: [{ id: 'id_sched', roomType: 'conference', status: 'scheduled' }] })),
        update: updateSchedMock,
        create: vi.fn(async () => ({})),
      },
    } as any)
    expect(updateSchedMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'id_sched',
        data: { status: 'live' },
      }),
    )

    for (const terminalStatus of ['ended', 'cancelled']) {
      mockWebhookReceive.mockResolvedValueOnce({
        event: 'room_started',
        room: { name: `lk_${terminalStatus}_1` },
      })
      const updateTerminalMock = vi.fn()
      await endpoint.handler({
        text: async () => '{"event":"room_started"}',
        headers: new Headers({ Authorization: 'Bearer sig' }),
        payload: {
          collections: { 'live-audit-logs': {} },
          find: vi.fn(async () => ({
            docs: [{ id: `id_${terminalStatus}`, roomType: 'conference', status: terminalStatus }],
          })),
          update: updateTerminalMock,
          create: vi.fn(async () => ({})),
        },
      } as any)
      expect(updateTerminalMock).not.toHaveBeenCalled()
    }
  })

  it('wires LeaveButton, LiveRoomProvider, composites, demo RoomClientView, and hub CTAs cleanly', () => {
    const leaveBtnSrc = readSrc('components/primitives/LeaveButton.tsx')
    expect(leaveBtnSrc).toContain('t.endForAll')
    expect(leaveBtnSrc).toContain('t.leaveOnly')
    expect(leaveBtnSrc).toContain('data-testid="lk-leave-end-for-all"')
    expect(leaveBtnSrc).toContain('data-testid="lk-leave-only"')
    expect(leaveBtnSrc).toContain('data-testid="lk-leave-cancel"')
    expect(leaveBtnSrc).toContain('await ctx.disconnect()')
    expect(leaveBtnSrc).toContain('client.endRoom(ctx.roomSlug)')
    expect(leaveBtnSrc).toContain('await ctx.disconnect({ endedForAll: true })')
    expect(leaveBtnSrc).toContain('onAfterEndForAll')

    const providerSrc = readSrc('components/primitives/LiveRoomProvider.tsx')
    expect(providerSrc).toContain('leftRoom?: boolean')
    expect(providerSrc).toContain('rejoin?: () => Promise<void>')
    expect(providerSrc).toContain('endedForAll?: boolean')
    // Cleanup effect only disconnects locally, never calls endRoom
    expect(providerSrc).not.toContain('endRoom')

    for (const rel of [
      'components/composite/LiveConference.tsx',
      'components/composite/LiveAudioRoom.tsx',
      'components/composite/LiveStreamStudio.tsx',
    ]) {
      const src = readSrc(rel)
      expect(src, `${rel} should accept isHost`).toContain('isHost?: boolean')
      expect(src, `${rel} should accept onLeave`).toContain('onLeave?: () => void')
      expect(src, `${rel} should accept onRoomEnded`).toContain('onRoomEnded?: () => void')
      expect(src, `${rel} should pass isHost to LeaveButton`).toContain('isHost={isHost}')
      expect(src, `${rel} should render lk-room-left`).toContain('data-testid="lk-room-left"')
      expect(src, `${rel} should render lk-rejoin-btn`).toContain('data-testid="lk-rejoin-btn"')
      expect(src, `${rel} should render lk-room-ended`).toContain('data-testid="lk-room-ended"')
    }

    const demoView = readDemo('rooms/[slug]/RoomClientView.tsx')
    expect(demoView).toContain('data-testid="lk-header-end-room-btn"')
    expect(demoView).toContain('data-testid="lk-header-end-for-all"')
    expect(demoView).toContain('data-testid="lk-header-leave-only"')
    expect(demoView).toContain('data-testid="lk-header-end-cancel"')
    expect(demoView).toContain('data-testid="lk-left-room-card"')
    expect(demoView).toContain('data-testid="lk-demo-rejoin-btn"')
    expect(demoView.match(/onLeave=\{handleLeaveOnly\}/g)?.length).toBe(3)
    expect(demoView.match(/isHost=\{joined\.role === 'host' \|\| canEndRoom\}/g)?.length).toBe(3)

    const hubPage = readDemo('page.tsx')
    expect(hubPage).toContain('Start Conference')
    expect(hubPage).toContain('Rejoin Conference')
    expect(hubPage).toContain('Join Conference')
  })

  it('maintains EN/AR i18n parity with non-empty values for leave-only and rejoin strings', () => {
    const newKeys = [
      'endForAll',
      'leaveOnly',
      'youLeftTitle',
      'youLeftHostMsg',
      'youLeftParticipantMsg',
      'rejoinRoom',
    ] as const

    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
    for (const key of newKeys) {
      expect(LIVEKIT_STRINGS.en[key].trim().length).toBeGreaterThan(0)
      expect(LIVEKIT_STRINGS.ar[key].trim().length).toBeGreaterThan(0)
    }
  })
})
