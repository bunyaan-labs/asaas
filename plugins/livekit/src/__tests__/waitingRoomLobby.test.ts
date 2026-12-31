import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { createRoomEndpoints } from '../endpoints/room.endpoint'
import { livekitPlugin } from '../index'
import { LobbyHostQueue } from '../components/primitives/LobbyHostQueue'
import { LiveConference } from '../components/composite/LiveConference'
import { LIVEKIT_STRINGS } from '../components/i18n'

const listParticipantsMock = vi.fn()
const updateParticipantMock = vi.fn().mockResolvedValue({})
const sendDataMock = vi.fn().mockResolvedValue(undefined)

vi.mock('livekit-server-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('livekit-server-sdk')>()
  return {
    ...actual,
    RoomServiceClient: vi.fn().mockImplementation(function (this: any) {
      this.listParticipants = listParticipantsMock
      this.updateParticipant = updateParticipantMock
      this.sendData = sendDataMock
    }),
  }
})

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')
const roomClientViewPath = path.resolve(
  __dirname,
  '../../../../dev/livekit-demo/src/app/(frontend)/rooms/[slug]/RoomClientView.tsx',
)

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

function findEndpoint(endpoints: any[], method: string, epPath: string) {
  const ep = endpoints.find((e) => e.method === method && e.path === epPath)
  if (!ep) throw new Error(`Endpoint not found: ${method.toUpperCase()} ${epPath}`)
  return ep
}

describe('LiveKit waiting room / lobby flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('serializes BigInt ParticipantInfo fields safely in GET /rooms/:roomName/participants', async () => {
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://lobby.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const endpoints = createRoomEndpoints('/livekit')
    const participantsEp = findEndpoint(endpoints, 'get', '/livekit/rooms/:roomName/participants')

    listParticipantsMock.mockResolvedValueOnce([
      {
        sid: 'PA_1',
        identity: 'guest_abc',
        name: 'Mobile Guest',
        state: 2,
        metadata: '',
        joinedAt: BigInt(1735000000),
        permission: {
          canSubscribe: false,
          canPublish: false,
          canPublishData: true,
          canUpdateMetadata: false,
          hidden: false,
          recorder: false,
        },
      },
    ])

    const roomDoc = {
      id: 'room_1',
      slug: 'asaas-planning',
      livekitRoomName: 'lk_asaas-planning',
      host: 'admin_1',
    }

    const res = await participantsEp.handler({
      payload: {
        config: pluginCfg,
        find: vi.fn().mockResolvedValue({ docs: [roomDoc] }),
      },
      user: { id: 'admin_1', role: 'admin' },
      routeParams: { roomName: 'asaas-planning' },
      headers: new Headers(),
    } as any)

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.participants).toHaveLength(1)
    expect(json.participants[0]).toEqual(
      expect.objectContaining({
        identity: 'guest_abc',
        name: 'Mobile Guest',
        joinedAt: 1735000000,
        permission: expect.objectContaining({
          canSubscribe: false,
          canPublish: false,
          canPublishData: true,
        }),
      }),
    )
  })

  it('upgrades participant media permissions on admit while keeping canUpdateMetadata false', async () => {
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://lobby.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const endpoints = createRoomEndpoints('/livekit')
    const admitEp = findEndpoint(endpoints, 'post', '/livekit/rooms/:roomName/lobby/admit')

    const roomDoc = {
      id: 'room_1',
      slug: 'asaas-planning',
      livekitRoomName: 'lk_asaas-planning',
      host: 'admin_1',
    }

    const res = await admitEp.handler({
      payload: {
        config: pluginCfg,
        find: vi.fn().mockResolvedValue({ docs: [roomDoc] }),
      },
      user: { id: 'admin_1', role: 'admin' },
      routeParams: { roomName: 'asaas-planning' },
      headers: new Headers(),
      json: async () => ({ identity: 'guest_abc' }),
    } as any)

    expect(res.status).toBe(200)
    expect(updateParticipantMock).toHaveBeenCalledWith('lk_asaas-planning', 'guest_abc', {
      permission: {
        canSubscribe: true,
        canPublish: true,
        canPublishData: true,
        canUpdateMetadata: false,
      },
    })
    expect(sendDataMock).toHaveBeenCalledTimes(1)
  })

  it('renders waiting room gate instead of conference grid or toolbar when inWaitingRoom is true', () => {
    const html = renderToStaticMarkup(
      React.createElement(LiveConference, {
        slug: 'asaas-planning',
        token: 'tok',
        serverUrl: 'wss://lobby.livekit.cloud',
        inWaitingRoom: true,
        locale: 'en',
      }),
    )
    expect(html).toContain('data-testid="lk-waiting-room-gate"')
    expect(html).toContain('Please wait')
    expect(html).not.toContain('lk-conference-grid')
    expect(html).not.toContain('role="toolbar"')
  })

  it('renders LobbyHostQueue with Admit, Decline, and Admit All actions', () => {
    const html = renderToStaticMarkup(
      React.createElement(LobbyHostQueue, {
        waitingParticipants: [
          { identity: 'guest_1', name: 'Sara', requestedAt: 1 },
          { identity: 'guest_2', name: 'Omar', requestedAt: 2 },
        ],
        onAdmit: vi.fn(),
        onAdmitAll: vi.fn(),
        onDecline: vi.fn(),
        locale: 'en',
      }),
    )
    expect(html).toContain('data-testid="lk-lobby-queue"')
    expect(html).toContain('Waiting Room (2)')
    expect(html).toContain('Admit All')
    expect(html).toContain('Sara')
    expect(html).toContain('Omar')
    expect(html).toContain('touch-action:manipulation')
  })

  it('wires waiting room permissions, host polling, and removes raw debug banner', () => {
    const provider = readSrc('components/primitives/LiveRoomProvider.tsx')
    expect(provider).toContain('inWaitingRoom?: boolean')
    expect(provider).toContain('setInWaitingRoom')
    expect(provider).toContain('RoomEvent.ParticipantPermissionsChanged')

    const lobbyHook = readSrc('hooks/useLiveLobby.ts')
    expect(lobbyHook).toContain('client.getParticipants(roomSlug)')
    expect(lobbyHook).toContain('RoomEvent.ParticipantPermissionsChanged')
    expect(lobbyHook).toContain('RoomEvent.ParticipantDisconnected')
    expect(lobbyHook).toContain("lobbyStatus === 'declined'")
    expect(lobbyHook).toContain('sendSelfLobbyRequest')
    expect(lobbyHook).toContain('reportError')

    const demoView = fs.readFileSync(roomClientViewPath, 'utf8')
    expect(demoView).toContain('inWaitingRoom={Boolean(joined.inWaitingRoom)}')
    expect(demoView).toContain("isHost={joined.role === 'host' || canEndRoom}")
    expect(demoView).not.toContain('restricted SFU permissions')

    expect(LIVEKIT_STRINGS.en.joinRequestDeclined).toBeTruthy()
    expect(LIVEKIT_STRINGS.ar.joinRequestDeclined).toBeTruthy()
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })

  it('calls no React hooks after early returns in LiveConference.ConferenceInner (prevents Error #310 on admit)', () => {
    const confSrc = readSrc('components/composite/LiveConference.tsx')
    const startIdx = confSrc.indexOf('function ConferenceInner(')
    const endIdx = confSrc.indexOf('export function LiveConference(', startIdx)
    expect(startIdx).toBeGreaterThan(-1)
    expect(endIdx).toBeGreaterThan(startIdx)
    const body = confSrc.slice(startIdx, endIdx)
    const firstReturnIdx = body.indexOf('if (roomEnded)')
    expect(firstReturnIdx).toBeGreaterThan(-1)
    const afterFirstReturn = body.slice(firstReturnIdx)
    expect(afterFirstReturn).not.toMatch(/\buse(State|Effect|Ref|Memo|Callback|Context|Live[A-Za-z]+)\s*\(/)
  })

  it('returns 200 on /lobby/admit even if sendData fails after SFU permission upgrade, and hardens client resync', async () => {
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://lobby.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const endpoints = createRoomEndpoints('/livekit')
    const admitEp = findEndpoint(endpoints, 'post', '/livekit/rooms/:roomName/lobby/admit')

    updateParticipantMock.mockResolvedValueOnce({})
    sendDataMock.mockRejectedValueOnce(new Error('transient data channel error'))

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const res = await admitEp.handler({
        payload: {
          config: pluginCfg,
          find: vi.fn().mockResolvedValue({
            docs: [
              {
                id: 'room_1',
                slug: 'asaas-planning',
                livekitRoomName: 'lk_asaas-planning',
                host: 'admin_1',
              },
            ],
          }),
        },
        user: { id: 'admin_1', role: 'admin' },
        routeParams: { roomName: 'asaas-planning' },
        headers: new Headers(),
        json: async () => ({ identity: 'guest_mobile' }),
      } as any)

      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json).toEqual({ success: true, identity: 'guest_mobile' })
      expect(updateParticipantMock).toHaveBeenCalledTimes(1)
    } finally {
      warnSpy.mockRestore()
    }

    const provider = readSrc('components/primitives/LiveRoomProvider.tsx')
    expect(provider).toContain('subscribeToRemoteTracks')
    expect(provider).toContain('handleSetInWaitingRoom')
    expect(provider).toContain('room.startAudio')
    expect(provider).toContain('admitSubscribeTimerRef')

    const lobbyHook = readSrc('hooks/useLiveLobby.ts')
    expect(lobbyHook).toContain('lpPerm.canPublish === true || lpPerm.canSubscribe === true')
  })
})
