import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import { livekitPlugin } from '../index'
import { authorizeRoomJoin } from '../services/authz.service'
import { createAndProvisionLiveRoom } from '../services/room.service'
import {
  countBroadcastViewers,
  getStreamStageParticipants,
  isBroadcastPublisher,
  selectPrimaryBroadcaster,
} from '../utils/participantRole'
import { LIVEKIT_STRINGS } from '../components/i18n'

const createRoomMock = vi.fn().mockResolvedValue({ name: 'lk_broadcast' })

vi.mock('livekit-server-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('livekit-server-sdk')>()
  return {
    ...actual,
    RoomServiceClient: vi.fn().mockImplementation(function (this: any) {
      this.createRoom = createRoomMock
    }),
  }
})

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')
const demoDir = path.resolve(__dirname, '../../../../dev/livekit-demo/src/app/(frontend)')

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

function readDemo(relPath: string): string {
  return fs.readFileSync(path.join(demoDir, relPath), 'utf8')
}

function makeParticipant(options: {
  identity: string
  isLocal?: boolean
  role?: 'host' | 'presenter' | 'participant' | 'viewer'
  canPublish?: boolean
  canSubscribe?: boolean
  hasCamera?: boolean
  hasScreenShare?: boolean
  hasMic?: boolean
}) {
  return {
    identity: options.identity,
    isLocal: options.isLocal ?? false,
    metadata: options.role ? JSON.stringify({ role: options.role }) : undefined,
    permissions:
      options.canPublish !== undefined || options.canSubscribe !== undefined
        ? {
            canPublish: options.canPublish,
            canSubscribe: options.canSubscribe ?? true,
          }
        : undefined,
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.Camera && options.hasCamera) return { trackSid: 'cam' }
      if (source === Track.Source.ScreenShare && options.hasScreenShare) return { trackSid: 'scr' }
      if (source === Track.Source.Microphone && options.hasMic) return { trackSid: 'mic' }
      return undefined
    }),
  }
}

describe('Live Broadcast creation, audience gating, publisher selection & studio UI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('distinguishes broadcast publishers from passive viewers and selects the host over viewers', () => {
    const viewer1 = makeParticipant({
      identity: 'guest_v1',
      role: 'viewer',
      canPublish: false,
    })
    const viewer2 = makeParticipant({
      identity: 'user_v2',
      role: 'viewer',
      canPublish: false,
    })
    const presenter = makeParticipant({
      identity: 'user_p1',
      role: 'presenter',
      canPublish: true,
      hasCamera: true,
    })
    const hostWithoutVideo = makeParticipant({
      identity: 'user_host',
      role: 'host',
      canPublish: true,
    })
    const hostWithVideo = makeParticipant({
      identity: 'user_host',
      role: 'host',
      canPublish: true,
      hasCamera: true,
    })

    // Publisher detection
    expect(isBroadcastPublisher(viewer1)).toBe(false)
    expect(isBroadcastPublisher(viewer2)).toBe(false)
    expect(isBroadcastPublisher(presenter)).toBe(true)
    expect(isBroadcastPublisher(hostWithoutVideo, { hostId: 'host' })).toBe(true)
    expect(isBroadcastPublisher(makeParticipant({ identity: 'user_host' }), { hostId: 'host' })).toBe(true)
    expect(isBroadcastPublisher(makeParticipant({ identity: 'anon', canPublish: false }))).toBe(false)
    expect(isBroadcastPublisher(makeParticipant({ identity: 'anon', canPublish: true }))).toBe(true)
    expect(isBroadcastPublisher(makeParticipant({ identity: 'anon', hasMic: true }))).toBe(true)

    // Never picks passive viewers even when they come first in remoteParticipants
    expect(selectPrimaryBroadcaster([viewer1, viewer2], { hostId: 'host' })).toBeNull()
    expect(
      selectPrimaryBroadcaster([viewer1, viewer2, hostWithVideo], { hostId: 'host' })?.identity,
    ).toBe('user_host')
    expect(
      selectPrimaryBroadcaster([viewer1, presenter, hostWithoutVideo], { hostId: 'host' })
        ?.identity,
    ).toBe('user_host')
    expect(
      selectPrimaryBroadcaster([viewer1, viewer2, presenter], { hostId: 'host' })?.identity,
    ).toBe('user_p1')

    // Studio stage excludes viewers so large audiences never clutter the host grid
    const localHost = makeParticipant({
      identity: 'user_host',
      isLocal: true,
      role: 'host',
      canPublish: true,
    })
    const stage = getStreamStageParticipants([localHost, viewer1, viewer2, presenter], {
      hostId: 'host',
      isLocalHost: true,
    })
    expect(stage.map((p) => p.identity)).toEqual(['user_host', 'user_p1'])

    // Falls back to local participant before permissions hydrate
    const unhydratedLocal = makeParticipant({ identity: 'local_only', isLocal: true })
    expect(getStreamStageParticipants([unhydratedLocal, viewer1])).toEqual([unhydratedLocal])

    // Viewer count counts only passive viewers
    expect(countBroadcastViewers([localHost], { hostId: 'host', isLocalHost: true })).toBe(0)
    expect(
      countBroadcastViewers([localHost, viewer1, viewer2, presenter], {
        hostId: 'host',
        isLocalHost: true,
      }),
    ).toBe(2)
  })

  it('creates public & members_only live broadcasts and enforces audience authz in authorizeRoomJoin', async () => {
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://broadcast.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)
    const livekitConfig = (pluginCfg.custom as any).livekitPlugin

    const createMock = vi.fn().mockImplementation(async ({ data }) => ({
      id: `room_${data.access}`,
      ...data,
    }))
    const payload = { config: pluginCfg, create: createMock } as any

    await createAndProvisionLiveRoom({
      payload,
      user: { id: 'admin_1', role: 'admin' },
      title: 'Public Keynote',
      roomType: 'stream',
      access: 'public',
      settings: { enableWaitingRoom: false, enableChat: true, enableScreenShare: true },
      config: livekitConfig,
    })

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          roomType: 'stream',
          access: 'public',
          settings: expect.objectContaining({ enableWaitingRoom: false }),
        }),
      }),
    )

    // Public live broadcast: anonymous guest joins directly as viewer (no waiting room)
    const publicStream = {
      id: 'stream_pub',
      slug: 'public-keynote',
      roomType: 'stream',
      status: 'live',
      access: 'public',
      host: 'admin_1',
      settings: { enableWaitingRoom: false },
    }
    const guestPublic = await authorizeRoomJoin({
      payload,
      user: null,
      room: publicStream,
      config: livekitConfig,
    })
    expect(guestPublic.ok).toBe(true)
    if (guestPublic.ok) {
      expect(guestPublic.role).toBe('viewer')
      expect(guestPublic.inWaitingRoom).toBeFalsy()
    }

    // Members-only live broadcast: anonymous -> 401, member -> viewer, host -> host
    const membersStream = {
      ...publicStream,
      id: 'stream_mem',
      access: 'members_only',
    }
    const guestMembers = await authorizeRoomJoin({
      payload,
      user: null,
      room: membersStream,
      config: livekitConfig,
    })
    expect(guestMembers.ok).toBe(false)
    if (!guestMembers.ok) {
      expect(guestMembers.status).toBe(401)
    }

    const memberRes = await authorizeRoomJoin({
      payload,
      user: { id: 'member_7', role: 'member' },
      room: membersStream,
      config: livekitConfig,
    })
    expect(memberRes.ok).toBe(true)
    if (memberRes.ok) {
      expect(memberRes.role).toBe('viewer')
      expect(memberRes.inWaitingRoom).toBeFalsy()
    }

    const hostRes = await authorizeRoomJoin({
      payload,
      user: { id: 'admin_1', role: 'admin' },
      room: membersStream,
      config: livekitConfig,
    })
    expect(hostRes.ok).toBe(true)
    if (hostRes.ok) {
      expect(hostRes.role).toBe('host')
    }
  })

  it('wires LiveStreamPlayer, LiveStreamStudio, CreateRoomForm, Hub page, and RoomClientView', () => {
    const playerSrc = readSrc('components/composite/LiveStreamPlayer.tsx')
    expect(playerSrc).toContain('selectPrimaryBroadcaster')
    expect(playerSrc).toContain('findActiveScreenSharer')
    expect(playerSrc).toContain('countBroadcastViewers')
    expect(playerSrc).toContain('ScreenShareView')
    expect(playerSrc).toContain('hostId?: string')
    expect(playerSrc).toContain('data-testid="lk-stream-viewer-count"')

    const studioSrc = readSrc('components/composite/LiveStreamStudio.tsx')
    expect(studioSrc).toContain('getStreamStageParticipants')
    expect(studioSrc).toContain('countBroadcastViewers')
    expect(studioSrc).toContain('ReactionOverlay')
    expect(studioSrc).toContain('useLiveReactions')
    expect(studioSrc).toContain('hostId?: string')
    expect(studioSrc).toContain('data-testid="lk-stream-viewer-count"')

    const createFormSrc = readDemo('CreateRoomForm.tsx')
    expect(createFormSrc).toContain('data-testid="lk-type-conference"')
    expect(createFormSrc).toContain('data-testid="lk-type-stream"')
    expect(createFormSrc).toContain('data-testid="lk-access-select"')
    expect(createFormSrc).toContain("?mode=studio")
    expect(createFormSrc).toContain('Start Live Broadcast')
    expect(createFormSrc).toContain('enableWaitingRoom: isBroadcast ? false : enableWaitingRoom')

    const homePageSrc = readDemo('page.tsx')
    expect(homePageSrc).toContain('Live Broadcast')
    expect(homePageSrc).toContain('Start Broadcast')
    expect(homePageSrc).toContain('Open Studio')
    expect(homePageSrc).toContain('Watch Broadcast')
    expect(homePageSrc).toContain('?mode=studio')

    const roomPageSrc = readDemo('rooms/[slug]/page.tsx')
    expect(roomPageSrc).toContain('isSignedIn={Boolean(user)}')

    const roomClientSrc = readDemo('rooms/[slug]/RoomClientView.tsx')
    expect(roomClientSrc).toContain('const isStudio = isBroadcast && canEndRoom && mode !== \'viewer\'')
    expect(roomClientSrc).toContain('isBroadcast && canEndRoom')
    expect(roomClientSrc).toContain('data-testid="lk-members-only-gate"')
    expect(roomClientSrc).toContain('Watch Live Broadcast')
    expect(roomClientSrc).toContain('?mode=viewer')
    expect(roomClientSrc).toContain('?mode=studio')
    expect(roomClientSrc.match(/hostId=\{hostId\}/g)?.length).toBeGreaterThanOrEqual(3)

    // i18n EN/AR parity
    expect(LIVEKIT_STRINGS.en.viewers).toBe('viewers')
    expect(LIVEKIT_STRINGS.ar.viewers).toBe('مشاهد')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })
})
