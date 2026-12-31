import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import { livekitPlugin } from '../index'
import { createRoomEndpoints } from '../endpoints/room.endpoint'
import { createEgressEndpoints } from '../endpoints/egress.endpoint'
import { createLiveKitClient } from '../exports/sdk'
import { themeToCssVars, LK_THEME_CSS_VAR_MAP } from '../components/theme'
import { LiveKitUIProvider, useLiveKitIcons, useLiveKitComponents } from '../components/LiveKitUIProvider'
import { defaultLiveKitIcons, renderLiveKitIcon } from '../components/icons'
import { useLiveKitLocale } from '../components/i18n'
import { ParticipantTile } from '../components/primitives/ParticipantTile'
import { ParticipantListSheet } from '../components/primitives/ParticipantListSheet'
import { HandRaiseButton } from '../components/primitives/HandRaiseButton'

const listRoomsMock = vi.fn()

vi.mock('livekit-server-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('livekit-server-sdk')>()
  return {
    ...actual,
    RoomServiceClient: vi.fn().mockImplementation(function (this: any) {
      this.listRooms = listRoomsMock
    }),
  }
})

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pluginDir = path.resolve(__dirname, '../..')
const srcDir = path.resolve(__dirname, '..')

function walkFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'dist') continue
      walkFiles(full, acc)
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      acc.push(full)
    }
  }
  return acc
}

function makeParticipant(identity: string, name: string, isHost = false) {
  return {
    identity,
    name,
    isLocal: false,
    metadata: isHost ? '{"role":"host"}' : undefined,
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.Microphone) {
        return { trackSid: `TR_${identity}`, isMuted: false }
      }
      return undefined
    }),
    on: vi.fn(),
    off: vi.fn(),
  } as any
}

function findEndpoint(endpoints: any[], method: string, routePath: string) {
  const ep = endpoints.find((e) => e.method === method && e.path === routePath)
  if (!ep) throw new Error(`Endpoint not found: ${method.toUpperCase()} ${routePath}`)
  return ep
}

describe('UI customizability (colors, fonts, icons, strings, replaceable components)', () => {
  it('converts camelCase theme overrides into --lk-* CSS custom properties', () => {
    const vars = themeToCssVars({
      primary: '#0ea5e9',
      fontSans: '"Inter", sans-serif',
      radius: '12px',
      bg: '#09090b',
      text: '#fafafa',
      danger: '   ', // blank ignored
    })
    expect(vars).toEqual({
      '--lk-primary': '#0ea5e9',
      '--lk-font-sans': '"Inter", sans-serif',
      '--lk-radius': '12px',
      '--lk-bg': '#09090b',
      '--lk-text': '#fafafa',
    })
    expect(Object.values(LK_THEME_CSS_VAR_MAP).every((v) => v.startsWith('--lk-'))).toBe(true)
    expect(themeToCssVars(undefined)).toEqual({})
  })

  it('uses vector audio/mute icons (not microphone/emoji) and a disabled video camera icon (not photo camera)', () => {
    const micOnHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, renderLiveKitIcon(defaultLiveKitIcons.micOn)))
    const micOffHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, renderLiveKitIcon(defaultLiveKitIcons.micOff)))
    const audioOnHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, renderLiveKitIcon(defaultLiveKitIcons.audioOn)))
    const audioMutedHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, renderLiveKitIcon(defaultLiveKitIcons.audioMuted)))
    const muteParticipantHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, renderLiveKitIcon(defaultLiveKitIcons.muteParticipant)))
    const cameraOnHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, renderLiveKitIcon(defaultLiveKitIcons.cameraOn)))
    const cameraOffHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, renderLiveKitIcon(defaultLiveKitIcons.cameraOff)))

    for (const html of [micOnHtml, audioOnHtml]) {
      expect(html).toContain('data-icon="audio-on"')
      expect(html).toContain('<polygon')
      expect(html).not.toContain('M12 1a3 3')
      expect(html).not.toContain('🎤')
    }
    for (const html of [micOffHtml, audioMutedHtml]) {
      expect(html).toContain('data-icon="audio-off"')
      expect(html).toContain('<polygon')
      expect(html).toContain('x1="22" y1="9" x2="16" y2="15"')
      expect(html).not.toContain('🔇')
    }
    expect(muteParticipantHtml).toContain('data-icon="audio-mute"')
    expect(muteParticipantHtml).toContain('<polygon')
    expect(muteParticipantHtml).toContain('x1="22" y1="9" x2="16" y2="15"')
    expect(muteParticipantHtml).not.toContain('🔇')

    expect(cameraOnHtml).toContain('data-icon="video-on"')
    expect(cameraOffHtml).toContain('data-icon="video-off"')
    expect(cameraOffHtml).toContain('x1="2" y1="2" x2="22" y2="22"')
    expect(cameraOffHtml).not.toContain('a4 4')
  })

  it('cascades custom theme, icons, strings, and components through LiveKitUIProvider and merges nested providers', () => {
    const CustomTile = () => React.createElement('div', { 'data-testid': 'custom-tile' }, 'CUSTOM')
    const host = makeParticipant('user_h1', 'Sara', true)

    const Probe = () => {
      const { t } = useLiveKitLocale('en')
      const icons = useLiveKitIcons()
      const components = useLiveKitComponents()
      return React.createElement(
        'div',
        null,
        React.createElement('span', { 'data-testid': 'probe-host' }, t.host),
        React.createElement('span', { 'data-testid': 'probe-leave' }, t.leaveOnly),
        React.createElement('span', { 'data-testid': 'probe-has-icon' }, String(typeof icons.hostBadge)),
        React.createElement('span', { 'data-testid': 'probe-has-tile' }, String(Boolean(components.ParticipantTile))),
      )
    }

    const html = renderToStaticMarkup(
      React.createElement(LiveKitUIProvider, {
        theme: { primary: '#123456', fontSans: 'Outfit, sans-serif' },
        icons: {
          hostBadge: React.createElement('span', { 'data-custom-host-icon': 'yes' }, 'CROWN'),
          audioOn: React.createElement('span', { 'data-custom-mic': 'on' }, 'ON'),
          handRaise: React.createElement('span', { 'data-custom-hand': 'yes' }, 'RAISE'),
        },
        strings: { host: 'Moderator', leaveOnly: 'Step Out' },
        components: { ParticipantTile: CustomTile },
        children: React.createElement(LiveKitUIProvider, {
          theme: { radius: '16px' },
          strings: { leaveOnly: 'Disconnect Me' },
          children: React.createElement(
            React.Fragment,
            null,
            React.createElement(Probe),
            React.createElement(ParticipantTile, { participant: host, locale: 'en' }),
            React.createElement(ParticipantListSheet, { participants: [host], locale: 'en' }),
            React.createElement(HandRaiseButton, { isRaised: false, onToggle: () => {}, locale: 'en' }),
          ),
        }),
      }),
    )

    // Theme vars emitted on scope wrapper
    expect(html).toContain('--lk-primary:#123456')
    expect(html).toContain('--lk-font-sans:Outfit, sans-serif')
    expect(html).toContain('--lk-radius:16px')
    // Strings merged cleanly (outer host preserved, inner leaveOnly overrides)
    expect(html).toContain('Moderator')
    expect(html).toContain('Disconnect Me')
    // Component slot propagated across nested provider
    expect(html).toContain('data-testid="probe-has-tile">true')
    // Custom icons rendered inside primitives
    expect(html).toContain('data-custom-host-icon="yes"')
    expect(html).toContain('data-custom-mic="on"')
    expect(html).toContain('data-custom-hand="yes"')
  })

  it('wires replaceable component slots and LiveKitUIProvider in all composites and LiveRoomBlockView', () => {
    const compositeSlotChecks: Record<string, string[]> = {
      'components/composite/LiveConference.tsx': [
        'LiveKitUIProvider',
        'themeToCssVars',
        'slots.ParticipantTile',
        'slots.ScreenShareView',
        'slots.ControlBar',
        'slots.MicToggle',
        'slots.CameraToggle',
        'slots.ScreenShareToggle',
        'slots.LeaveButton',
        'slots.LiveChatBox',
        'slots.ParticipantListSheet',
        'slots.DeviceSettingsModal',
        'slots.WaitingRoomView',
        'slots.LobbyHostQueue',
        'slots.ReactionOverlay',
        'slots.RoomEndedView',
        'slots.RoomLeftView',
      ],
      'components/composite/LiveAudioRoom.tsx': [
        'LiveKitUIProvider',
        'themeToCssVars',
        'slots.ControlBar',
        'slots.MicToggle',
        'slots.HandRaiseButton',
        'slots.LeaveButton',
        'slots.AudioVisualizer',
        'slots.RoomEndedView',
        'slots.RoomLeftView',
      ],
      'components/composite/LiveStreamStudio.tsx': [
        'LiveKitUIProvider',
        'themeToCssVars',
        'slots.ParticipantTile',
        'slots.ControlBar',
        'slots.MicToggle',
        'slots.CameraToggle',
        'slots.ScreenShareToggle',
        'slots.LeaveButton',
        'slots.LiveChatBox',
        'slots.RoomEndedView',
        'slots.RoomLeftView',
      ],
      'components/composite/LiveStreamPlayer.tsx': [
        'LiveKitUIProvider',
        'themeToCssVars',
        'slots.ParticipantTile',
        'slots.LiveChatBox',
        'slots.ReactionOverlay',
        'slots.RoomEndedView',
      ],
    }

    for (const [rel, tokens] of Object.entries(compositeSlotChecks)) {
      const src = fs.readFileSync(path.join(srcDir, rel), 'utf8')
      for (const token of tokens) {
        expect(src, `${rel} should reference ${token}`).toContain(token)
      }
    }

    const blockViewSrc = fs.readFileSync(path.join(srcDir, 'blocks/LiveRoomBlockView.tsx'), 'utf8')
    expect(blockViewSrc).toContain('LiveKitUICustomizationProps')
    expect(blockViewSrc).toContain('...uiProps')

    // Keep server/client boundary strict
    const serverExport = fs.readFileSync(path.join(srcDir, 'exports/server.ts'), 'utf8')
    const rootExport = fs.readFileSync(path.join(srcDir, 'index.ts'), 'utf8')
    expect(serverExport).not.toContain('LiveKitUIProvider')
    expect(serverExport).not.toContain('icons')
    expect(rootExport).not.toContain('LiveKitUIProvider')
    expect(rootExport).not.toContain('icons')
  })
})

describe('Standalone Payload CMS independence (zero Asaas dependency)', () => {
  it('contains zero @bunyaan/asaas references and zero next/* or @payload-config imports in server/core/sdk', () => {
    const pkgJson = fs.readFileSync(path.join(pluginDir, 'package.json'), 'utf8')
    expect(pkgJson).not.toContain('@bunyaan/asaas')

    const allSrcFiles = walkFiles(srcDir)
    for (const file of allSrcFiles) {
      const content = fs.readFileSync(file, 'utf8')
      expect(content, `${path.relative(pluginDir, file)} must not reference @bunyaan/asaas`).not.toContain('@bunyaan/asaas')
    }

    // Core/server/SDK modules must stay framework-agnostic (no next/* or @payload-config)
    const frameworkAgnosticFiles = [
      path.join(srcDir, 'index.ts'),
      path.join(srcDir, 'config.ts'),
      path.join(srcDir, 'exports/server.ts'),
      path.join(srcDir, 'exports/sdk.ts'),
      ...walkFiles(path.join(srcDir, 'collections')),
      ...walkFiles(path.join(srcDir, 'globals')),
      ...walkFiles(path.join(srcDir, 'services')),
      ...walkFiles(path.join(srcDir, 'endpoints')),
      ...walkFiles(path.join(srcDir, 'sdk')),
    ]

    for (const file of frameworkAgnosticFiles) {
      const content = fs.readFileSync(file, 'utf8')
      expect(content, `${path.relative(pluginDir, file)} must not import next/*`).not.toMatch(/from\s+['"]next\//)
      expect(content, `${path.relative(pluginDir, file)} must not import @payload-config`).not.toContain('@payload-config')
    }

    // Zero external imports in SDK modules
    for (const sdkFile of ['sdk/client.ts', 'sdk/protocol.ts']) {
      const content = fs.readFileSync(path.join(srcDir, sdkFile), 'utf8')
      expect(content, `${sdkFile} must have zero import statements`).not.toMatch(/^\s*import\s+/m)
    }
  })

  it('propagates adminGroup, hidden: true, cancelled status, and global overrides', () => {
    const config = livekitPlugin({
      serverUrl: 'wss://solo.livekit.cloud',
      apiKey: 'solo_key',
      apiSecret: 'solo_secret_0123456789',
      adminGroup: 'Video',
      hidden: true,
      collections: { liveAuditLogs: {} },
      globals: { liveKitSettings: { label: 'Video Settings' } },
    })({
      collections: [],
      globals: [],
      endpoints: [],
    } as any) as any

    expect(config.collections.length).toBe(4)
    for (const col of config.collections) {
      expect(col.admin?.group).toBe('Video')
      expect(col.admin?.hidden).toBe(true)
    }

    const liveRooms = config.collections.find((c: any) => c.slug === 'live-rooms')
    const statusField = liveRooms.fields.find((f: any) => f.name === 'status')
    expect(statusField.options.map((o: any) => o.value)).toContain('cancelled')

    const settingsGlobal = config.globals.find((g: any) => g.slug === 'livekit-settings')
    expect(settingsGlobal.label).toBe('Video Settings')
    expect(settingsGlobal.admin?.group).toBe('Video')
    expect(settingsGlobal.admin?.hidden).toBe(true)
  })
})

describe('MACH REST endpoints (/directory, /rooms BigInt-safe, /start, /recordings) & Mobile SDK', () => {
  beforeEach(() => {
    listRoomsMock.mockReset()
  })

  it('GET /directory returns sanitized public rooms, excludes calls, and applies query filters', async () => {
    const pluginCfg = livekitPlugin({
      serverUrl: 'wss://dir.livekit.cloud',
      apiKey: 'dir_key',
      apiSecret: 'dir_secret_0123456789',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const findMock = vi.fn(async () => ({
      docs: [
        {
          id: 'r1',
          title: 'Weekly Standup',
          slug: 'weekly-standup',
          roomType: 'conference',
          status: 'live',
          access: 'public',
          password: 'scrypt$hashed_password',
          simulcastDestinations: [{ platform: 'youtube', streamKey: 'secret' }],
          host: 'u1',
        },
      ],
      totalDocs: 1,
      page: 2,
      totalPages: 2,
      hasNextPage: false,
    }))

    const directoryEp = findEndpoint(createRoomEndpoints('/livekit'), 'get', '/livekit/directory')
    const res = await directoryEp.handler({
      url: 'https://api.example.com/api/livekit/directory?status=live,scheduled&roomType=conference&search=Standup&limit=10&page=2',
      payload: { config: pluginCfg, find: findMock },
    } as any)

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.rooms).toHaveLength(1)
    expect(json.rooms[0].hasPassword).toBe(true)
    expect(json.rooms[0].password).toBeUndefined()
    expect(json.rooms[0].simulcastDestinations).toBeUndefined()
    expect(findMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-rooms',
        limit: 10,
        page: 2,
        overrideAccess: true,
        context: { internalLiveKitRead: true },
        where: {
          and: expect.arrayContaining([
            { roomType: { not_equals: 'call' } },
            { status: { in: ['live', 'scheduled'] } },
            { roomType: { in: ['conference'] } },
          ]),
        },
      }),
    )
  })

  it('GET /rooms safely serializes SFU protobuf rooms containing BigInt timestamps', async () => {
    const pluginCfg = livekitPlugin({
      serverUrl: 'wss://sfu.livekit.cloud',
      apiKey: 'sfu_key',
      apiSecret: 'sfu_secret_0123456789',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    listRoomsMock.mockResolvedValueOnce([
      {
        sid: 'RM_123',
        name: 'lk_demo',
        numParticipants: 4,
        maxParticipants: 50,
        emptyTimeout: 300,
        creationTime: BigInt(1700000000),
        metadata: '{"tier":"pro"}',
      },
    ])

    const roomsEp = findEndpoint(createRoomEndpoints('/livekit'), 'get', '/livekit/rooms')
    const res = await roomsEp.handler({
      payload: { config: pluginCfg },
      user: { id: 'admin_1', role: 'admin' },
    } as any)

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.rooms[0]).toEqual({
      sid: 'RM_123',
      name: 'lk_demo',
      numParticipants: 4,
      maxParticipants: 50,
      emptyTimeout: 300,
      creationTime: 1700000000,
      metadata: '{"tier":"pro"}',
    })
  })

  it('POST /rooms/:roomName/start enforces host/admin auth and terminal status guards', async () => {
    const pluginCfg = livekitPlugin({
      serverUrl: 'wss://start.livekit.cloud',
      apiKey: 'st_key',
      apiSecret: 'st_secret_0123456789',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const startEp = findEndpoint(createRoomEndpoints('/livekit'), 'post', '/livekit/rooms/:roomName/start')

    // Non-host rejected (403)
    const forbiddenRes = await startEp.handler({
      routeParams: { roomName: 'plan' },
      user: { id: 'guest_1', role: 'member' },
      payload: {
        config: pluginCfg,
        find: vi.fn(async () => ({ docs: [{ id: 'r1', slug: 'plan', host: 'host_1', status: 'scheduled' }] })),
        update: vi.fn(),
      },
    } as any)
    expect(forbiddenRes.status).toBe(403)

    // Ended room rejected (410)
    const endedRes = await startEp.handler({
      routeParams: { roomName: 'plan' },
      user: { id: 'host_1', role: 'member' },
      payload: {
        config: pluginCfg,
        find: vi.fn(async () => ({ docs: [{ id: 'r1', slug: 'plan', host: 'host_1', status: 'ended' }] })),
        update: vi.fn(),
      },
    } as any)
    expect(endedRes.status).toBe(410)

    // Host starts scheduled room (200 -> live)
    const updateMock = vi.fn(async () => ({ id: 'r1', status: 'live' }))
    const okRes = await startEp.handler({
      routeParams: { roomName: 'plan' },
      user: { id: 'host_1', role: 'member' },
      payload: {
        config: pluginCfg,
        find: vi.fn(async () => ({
          docs: [{ id: 'r1', slug: 'plan', host: 'host_1', status: 'scheduled', livekitRoomName: 'lk_plan' }],
        })),
        update: updateMock,
        create: vi.fn(async () => ({})),
      },
    } as any)
    expect(okRes.status).toBe(200)
    const okJson = await okRes.json()
    expect(okJson.started).toBe(true)
    expect(okJson.room.status).toBe('live')
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'r1', data: { status: 'live' } }),
    )
  })

  it('GET /rooms/:roomName/recordings enforces auth and returns sanitized recordings', async () => {
    const pluginCfg = livekitPlugin({
      serverUrl: 'wss://rec.livekit.cloud',
      apiKey: 'rec_key',
      apiSecret: 'rec_secret_0123456789',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const recEp = findEndpoint(createEgressEndpoints('/livekit'), 'get', '/livekit/rooms/:roomName/recordings')

    // Anonymous -> 401
    const unauthRes = await recEp.handler({
      routeParams: { roomName: 'plan' },
      user: null,
      payload: { config: pluginCfg, find: vi.fn() },
    } as any)
    expect(unauthRes.status).toBe(401)

    // Non-host -> 403
    const forbiddenRes = await recEp.handler({
      routeParams: { roomName: 'plan' },
      user: { id: 'other', role: 'member' },
      payload: {
        config: pluginCfg,
        find: vi.fn(async () => ({ docs: [{ id: 'r1', host: 'host_1' }] })),
      },
    } as any)
    expect(forbiddenRes.status).toBe(403)

    // Host -> 200 sanitized recordings
    const okRes = await recEp.handler({
      routeParams: { roomName: 'plan' },
      user: { id: 'host_1', role: 'member' },
      payload: {
        config: pluginCfg,
        find: vi.fn(async ({ collection }: any) => {
          if (collection === 'live-rooms') return { docs: [{ id: 'r1', host: 'host_1' }] }
          return {
            docs: [
              {
                id: 'rec_1',
                egressId: 'EG_1',
                status: 'completed',
                fileUrl: 'https://cdn.example.com/rec.mp4',
                durationSeconds: 120,
                sizeBytes: 2048,
                recordedAt: '2026-01-01T00:00:00.000Z',
                internalSecret: 'should-not-leak',
              },
            ],
          }
        }),
      },
    } as any)
    expect(okRes.status).toBe(200)
    const okJson = await okRes.json()
    expect(okJson.recordings).toHaveLength(1)
    expect(okJson.recordings[0].egressId).toBe('EG_1')
    expect(okJson.recordings[0].internalSecret).toBeUndefined()
  })

  it('exposes listDirectory, startRoom, and listRecordings on zero-dependency mobile SDK', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ rooms: [], totalDocs: 0, page: 1, totalPages: 1, hasNextPage: false }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ started: true, room: { id: 'r1', slug: 'my-room', status: 'live' } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ recordings: [{ id: 'rec1', egressId: 'EG_1', status: 'completed' }] }), { status: 200 }))

    const client = createLiveKitClient({
      baseUrl: 'https://api.myapp.com',
      authToken: 'mob_jwt',
      authScheme: 'Bearer',
      fetch: mockFetch as any,
    })

    await client.listDirectory({
      status: ['live', 'scheduled'],
      roomType: ['conference'],
      search: 'standup',
      limit: 12,
      page: 2,
    })
    expect(mockFetch).toHaveBeenNthCalledWith(
      1,
      'https://api.myapp.com/api/livekit/directory?status=live%2Cscheduled&roomType=conference&search=standup&limit=12&page=2',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer mob_jwt' }),
      }),
    )

    await client.startRoom('my-room')
    expect(mockFetch).toHaveBeenNthCalledWith(
      2,
      'https://api.myapp.com/api/livekit/rooms/my-room/start',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer mob_jwt' }),
      }),
    )

    await client.listRecordings('my-room')
    expect(mockFetch).toHaveBeenNthCalledWith(
      3,
      'https://api.myapp.com/api/livekit/rooms/my-room/recordings',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer mob_jwt' }),
      }),
    )
  })
})
