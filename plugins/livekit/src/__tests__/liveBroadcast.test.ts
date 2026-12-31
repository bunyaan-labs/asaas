import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import { livekitPlugin } from '../index'
import { authorizeRoomJoin } from '../services/authz.service'
import { createAndProvisionLiveRoom } from '../services/room.service'
import {
  countBroadcastViewers,
  getBroadcastPublishers,
  getBroadcastViewers,
  getStreamStageParticipants,
  isBroadcastPublisher,
  isCoHostParticipant,
  selectPrimaryBroadcaster,
} from '../utils/participantRole'
import { createRoomEndpoints } from '../endpoints/room.endpoint'
import { BroadcastCoHostsPanel } from '../components/primitives/BroadcastCoHostsPanel'
import { BroadcastViewersList } from '../components/primitives/BroadcastViewersList'
import { ParticipantTile } from '../components/primitives/ParticipantTile'
import { LIVEKIT_STRINGS } from '../components/i18n'
import {
  LIVEKIT_BROADCAST_REACTIONS,
  LIVEKIT_BROADCAST_RANKS,
  LIVEKIT_FEATURED_REACTION_EMOJIS,
  LIVEKIT_REACTIONS,
  buildReactionScoreSummary,
  getBroadcastRank,
  getReactionPoints,
} from '../hooks/useLiveReactions'
import {
  LIVEKIT_DATA_TOPICS,
  decodeDataPacket,
  encodeDataPacket,
  type ChatControlDataPacket,
  type CoHostDataPacket,
  type ReactionStatsDataPacket,
} from '../sdk/protocol'
import {
  MAX_CHAT_MESSAGE_WORDS,
  countMessageWords,
  truncateMessageToMaxWords,
  validateChatMessage,
} from '../utils/chatMessage'
import { isPrimaryBroadcastHostLeaving } from '../services/webhook.service'
import { LIVEKIT_RESPONSIVE_CSS } from '../components/responsiveStyles'
import { ReactionOverlay } from '../components/primitives/ReactionOverlay'
import { BroadcastScoreboard } from '../components/primitives/BroadcastScoreboard'
import { LiveChatBox } from '../components/primitives/LiveChatBox'
import {
  playReactionSound,
  resetNotificationAudioContext,
} from '../utils/notificationSound'

const createRoomMock = vi.fn().mockResolvedValue({ name: 'lk_broadcast' })
const updateParticipantMock = vi.fn().mockResolvedValue({})
const removeParticipantMock = vi.fn().mockResolvedValue(undefined)
const sendDataMock = vi.fn().mockResolvedValue(undefined)

vi.mock('livekit-server-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('livekit-server-sdk')>()
  return {
    ...actual,
    RoomServiceClient: vi.fn().mockImplementation(function (this: any) {
      this.createRoom = createRoomMock
      this.updateParticipant = updateParticipantMock
      this.removeParticipant = removeParticipantMock
      this.sendData = sendDataMock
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
    resetNotificationAudioContext()
  })

  afterEach(() => {
    resetNotificationAudioContext()
    vi.unstubAllGlobals()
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
    expect(roomClientSrc).toContain('const isStudio = isBroadcast && canEndRoom')
    expect(roomClientSrc).not.toContain('Viewer Player')
    expect(roomClientSrc).not.toContain('Broadcaster Studio')
    expect(roomClientSrc).toContain('data-testid="lk-members-only-gate"')
    expect(roomClientSrc).toContain('Watch Live Broadcast')
    expect(roomClientSrc).toContain('h-[calc(100dvh-76px)]')
    expect(roomClientSrc.match(/hostId=\{hostId\}/g)?.length).toBeGreaterThanOrEqual(3)

    // i18n EN/AR parity
    expect(LIVEKIT_STRINGS.en.viewers).toBe('viewers')
    expect(LIVEKIT_STRINGS.ar.viewers).toBe('مشاهد')
    expect(LIVEKIT_STRINGS.en.moreReactions).toBe('More reactions')
    expect(LIVEKIT_STRINGS.ar.moreReactions).toBe('المزيد من التفاعلات')
    expect(LIVEKIT_STRINGS.en.broadcastChat).toBe('Live chat')
    expect(LIVEKIT_STRINGS.ar.broadcastChat).toBe('الدردشة المباشرة')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })

  it('removes chat sidebar/tab in favor of bottom-right overlay chat and enriches reactions with featured Lion', () => {
    // All core reactions are present plus enriched icons including Lion
    for (const core of LIVEKIT_REACTIONS) {
      expect(LIVEKIT_BROADCAST_REACTIONS.some((r) => r.emoji === core.emoji)).toBe(true)
    }
    const lion = LIVEKIT_BROADCAST_REACTIONS.find((r) => r.emoji === '🦁')
    expect(lion).toMatchObject({ key: 'lion', labelEn: 'Lion', labelAr: 'أسد', featured: true })
    for (const emoji of ['👑', '🚀', '💎', '🌟', '🌹', '💯', '🫶']) {
      expect(LIVEKIT_BROADCAST_REACTIONS.some((r) => r.emoji === emoji)).toBe(true)
    }
    expect(LIVEKIT_FEATURED_REACTION_EMOJIS.has('🦁')).toBe(true)

    // Lion has a dedicated 4-tone majestic sound starting at 146.83 Hz
    const oscillators: Array<{ type: string; freq: number }> = []
    class MockAudioContext {
      state = 'running'
      currentTime = 0
      destination = {}
      resume = vi.fn().mockResolvedValue(undefined)
      close = vi.fn().mockResolvedValue(undefined)
      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        }
      }
      createOscillator() {
        const entry = { type: 'sine', freq: 0 }
        oscillators.push(entry)
        return {
          set type(v: string) {
            entry.type = v
          },
          get type() {
            return entry.type
          },
          frequency: {
            setValueAtTime: (freq: number) => {
              entry.freq = freq
            },
          },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }
      }
    }
    vi.stubGlobal('window', { AudioContext: MockAudioContext })
    playReactionSound('🦁')
    expect(oscillators).toHaveLength(4)
    expect(oscillators[0]?.freq).toBe(146.83)

    // Featured class applied for Lion, standard class for non-featured emoji
    const overlayHtml = renderToStaticMarkup(
      React.createElement(ReactionOverlay, {
        reactions: [
          { id: 'r_lion', emoji: '🦁', sender: 'Ali', lanePercent: 40, swayPx: 8 },
          { id: 'r_party', emoji: '🎉', sender: 'Sara', lanePercent: 60, swayPx: -8 },
        ],
      }),
    )
    expect(overlayHtml).toContain('class="lk-floating-reaction lk-floating-reaction--featured"')
    expect(overlayHtml).toContain('class="lk-floating-reaction"')

    // Overlay LiveChatBox renders inline form + optional aboveInput node
    const overlayChatHtml = renderToStaticMarkup(
      React.createElement(LiveChatBox, {
        variant: 'overlay',
        aboveInput: React.createElement('div', { 'data-testid': 'mock-dock' }, 'dock'),
        locale: 'en',
      }),
    )
    expect(overlayChatHtml).toContain('data-testid="lk-broadcast-chat-overlay"')
    expect(overlayChatHtml).toContain('data-testid="lk-broadcast-chat-input"')
    expect(overlayChatHtml).toContain('data-testid="lk-broadcast-chat-send"')
    expect(overlayChatHtml).toContain('data-testid="mock-dock"')

    // Both player and studio remove sidebar/hideChat and render overlay chat on video
    const playerSrc = readSrc('components/composite/LiveStreamPlayer.tsx')
    expect(playerSrc).not.toContain('lk-sidebar')
    expect(playerSrc).not.toContain('hideChat')
    expect(playerSrc).toContain('variant="overlay"')
    expect(playerSrc).toContain('data-testid="lk-broadcast-overlay"')
    expect(playerSrc).toContain('LIVEKIT_BROADCAST_REACTIONS')
    expect(playerSrc).toContain('data-testid="lk-broadcast-reactions-more"')
    expect(playerSrc).toContain('data-testid="lk-broadcast-reaction-grid"')

    const studioSrc = readSrc('components/composite/LiveStreamStudio.tsx')
    expect(studioSrc).not.toContain('lk-sidebar')
    expect(studioSrc).not.toMatch(/t\.hideChat\b/)
    expect(studioSrc).toContain('variant="overlay"')
    expect(studioSrc).toContain('data-testid="lk-broadcast-overlay"')
  })

  it('tracks per-emoji counts, ranks Lion highest at 100 pts, computes total points & renders BroadcastScoreboard', () => {
    // Explicit point ranks with Lion strictly the highest
    expect(getReactionPoints('👍')).toBe(1)
    expect(getReactionPoints('❤️')).toBe(5)
    expect(getReactionPoints('🦁')).toBe(100)
    const maxPts = Math.max(...LIVEKIT_BROADCAST_REACTIONS.map((r) => r.points))
    expect(maxPts).toBe(100)
    const highestItems = LIVEKIT_BROADCAST_REACTIONS.filter((r) => r.points === maxPts)
    expect(highestItems).toHaveLength(1)
    expect(highestItems[0]?.emoji).toBe('🦁')

    // Pure tally & ranking summary sorted highest point value first
    const summary = buildReactionScoreSummary({
      '👍': 2,
      '❤️': 3,
      '🦁': 1,
    })
    expect(summary.totalPoints).toBe(117)
    expect(summary.totalReactions).toBe(6)
    expect(summary.breakdown.map((entry) => entry.emoji)).toEqual(['🦁', '❤️', '👍'])
    expect(summary.breakdown[0]).toMatchObject({
      emoji: '🦁',
      count: 1,
      pointsEach: 100,
      totalPoints: 100,
    })
    expect(summary.rank.key).toBe('fire')

    // Rank progression thresholds
    expect(LIVEKIT_BROADCAST_RANKS.length).toBeGreaterThanOrEqual(6)
    expect(getBroadcastRank(0).key).toBe('starter')
    expect(getBroadcastRank(25).key).toBe('rising')
    expect(getBroadcastRank(100).key).toBe('fire')
    expect(getBroadcastRank(250).key).toBe('vip')
    expect(getBroadcastRank(500).key).toBe('royal')
    expect(getBroadcastRank(1000).key).toBe('lion_king')

    // Late-joiner stats snapshot round-trip
    const statsPacket: ReactionStatsDataPacket = {
      type: 'reaction_stats',
      counts: { '🦁': 2, '❤️': 4, '👍': 10 },
      timestamp: 1735600000000,
    }
    expect(decodeDataPacket<ReactionStatsDataPacket>(encodeDataPacket(statsPacket))).toEqual(
      statsPacket,
    )

    // BroadcastScoreboard collapsed view shows total points, rank & compact emoji chips
    const collapsedHtml = renderToStaticMarkup(
      React.createElement(BroadcastScoreboard, {
        totalPoints: summary.totalPoints,
        totalReactions: summary.totalReactions,
        breakdown: summary.breakdown,
        rank: summary.rank,
        locale: 'en',
      }),
    )
    expect(collapsedHtml).toContain('data-testid="lk-broadcast-scoreboard"')
    expect(collapsedHtml).toContain('data-testid="lk-broadcast-points-pill"')
    expect(collapsedHtml).toContain('data-testid="lk-broadcast-total-points"')
    expect(collapsedHtml).toContain('117 pts')
    expect(collapsedHtml).toContain('On Fire')
    expect(collapsedHtml).toContain('data-testid="lk-broadcast-tally-chips"')
    expect(collapsedHtml).toContain('🦁')
    expect(collapsedHtml).toContain('×1')

    // BroadcastScoreboard expanded view lists every emoji ranked by point value
    const expandedHtml = renderToStaticMarkup(
      React.createElement(BroadcastScoreboard, {
        totalPoints: summary.totalPoints,
        totalReactions: summary.totalReactions,
        breakdown: summary.breakdown,
        rank: summary.rank,
        defaultExpanded: true,
        locale: 'en',
      }),
    )
    expect(expandedHtml).toContain('data-testid="lk-broadcast-points-breakdown"')
    expect(expandedHtml.match(/data-testid="lk-broadcast-tally-row"/g)?.length).toBe(3)
    expect(expandedHtml.indexOf('Lion')).toBeLessThan(expandedHtml.indexOf('Love'))
    expect(expandedHtml.indexOf('Love')).toBeLessThan(expandedHtml.indexOf('Like'))

    // Both composites wire BroadcastScoreboard & points
    const playerSrc = readSrc('components/composite/LiveStreamPlayer.tsx')
    expect(playerSrc).toContain('BroadcastScoreboard')
    expect(playerSrc).toContain('totalPoints={totalPoints}')
    expect(playerSrc).toContain('breakdown={reactionBreakdown}')
    expect(playerSrc).toContain('rank={broadcastRank}')
    expect(playerSrc).toContain('points: r.points')

    const studioSrc = readSrc('components/composite/LiveStreamStudio.tsx')
    expect(studioSrc).toContain('BroadcastScoreboard')
    expect(studioSrc).toContain('totalPoints={totalPoints}')
    expect(studioSrc).toContain('breakdown={reactionBreakdown}')
    expect(studioSrc).toContain('rank={broadcastRank}')
    expect(studioSrc).toContain('points: r.points')

    // EN/AR i18n parity for points & rank strings
    expect(LIVEKIT_STRINGS.en.points).toBe('pts')
    expect(LIVEKIT_STRINGS.ar.points).toBe('نقطة')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })

  it('supports promoting and demoting multiple co-hosts via backend endpoints, helpers & UI', async () => {
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://cohost.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const endpoints = createRoomEndpoints('/livekit')
    const promoteEp = endpoints.find(
      (e) => e.method === 'post' && e.path === '/livekit/rooms/:roomName/cohosts/promote',
    )!
    const demoteEp = endpoints.find(
      (e) => e.method === 'post' && e.path === '/livekit/rooms/:roomName/cohosts/demote',
    )!
    expect(promoteEp).toBeDefined()
    expect(demoteEp).toBeDefined()

    const roomDoc = {
      id: 'stream_1',
      slug: 'keynote',
      livekitRoomName: 'lk_keynote',
      roomType: 'stream',
      host: 'host_1',
    }
    const payload = {
      config: pluginCfg,
      find: vi.fn().mockResolvedValue({ docs: [roomDoc] }),
    }

    // Unauthenticated rejected with 401
    const unauth = await promoteEp.handler({
      payload,
      user: null,
      routeParams: { roomName: 'keynote' },
      headers: new Headers(),
      json: async () => ({ identity: 'guest_1' }),
    } as any)
    expect(unauth.status).toBe(401)

    // Non-host viewer rejected with 403
    const forbidden = await promoteEp.handler({
      payload,
      user: { id: 'viewer_1', role: 'member' },
      routeParams: { roomName: 'keynote' },
      headers: new Headers(),
      json: async () => ({ identity: 'guest_1' }),
    } as any)
    expect(forbidden.status).toBe(403)

    // Host promotes multiple partners/co-hosts (even if sendData has a transient warning)
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      sendDataMock.mockRejectedValueOnce(new Error('transient'))
      const p1 = await promoteEp.handler({
        payload,
        user: { id: 'host_1', role: 'admin' },
        routeParams: { roomName: 'keynote' },
        headers: new Headers(),
        json: async () => ({ identity: 'guest_1' }),
      } as any)
      expect(p1.status).toBe(200)
      expect(await p1.json()).toEqual({ success: true, identity: 'guest_1', role: 'presenter' })

      const p2 = await promoteEp.handler({
        payload,
        user: { id: 'host_1', role: 'admin' },
        routeParams: { roomName: 'keynote' },
        headers: new Headers(),
        json: async () => ({ identity: 'user_partner2' }),
      } as any)
      expect(p2.status).toBe(200)
      expect(await p2.json()).toEqual({
        success: true,
        identity: 'user_partner2',
        role: 'presenter',
      })
    } finally {
      warnSpy.mockRestore()
    }

    expect(updateParticipantMock).toHaveBeenCalledWith('lk_keynote', 'guest_1', {
      metadata: JSON.stringify({ role: 'presenter' }),
      permission: {
        canSubscribe: true,
        canPublish: true,
        canPublishData: true,
        canUpdateMetadata: false,
      },
    })
    expect(updateParticipantMock).toHaveBeenCalledWith('lk_keynote', 'user_partner2', {
      metadata: JSON.stringify({ role: 'presenter' }),
      permission: {
        canSubscribe: true,
        canPublish: true,
        canPublishData: true,
        canUpdateMetadata: false,
      },
    })

    // Host demotes one co-host back to viewer
    const demoted = await demoteEp.handler({
      payload,
      user: { id: 'host_1', role: 'admin' },
      routeParams: { roomName: 'keynote' },
      headers: new Headers(),
      json: async () => ({ identity: 'guest_1' }),
    } as any)
    expect(demoted.status).toBe(200)
    expect(await demoted.json()).toEqual({ success: true, identity: 'guest_1', role: 'viewer' })
    expect(updateParticipantMock).toHaveBeenCalledWith('lk_keynote', 'guest_1', {
      metadata: JSON.stringify({ role: 'viewer' }),
      permission: {
        canSubscribe: true,
        canPublish: false,
        canPublishData: true,
        canUpdateMetadata: false,
      },
    })

    // Co-host helper checks: live canPublish overrides stale viewer metadata & host sorts first
    const viewerPromoted = makeParticipant({
      identity: 'guest_1',
      role: 'viewer', // stale metadata
      canPublish: true, // authoritative live SFU grant
    })
    const partner2 = makeParticipant({
      identity: 'user_partner2',
      role: 'presenter',
      canPublish: true,
    })
    const host = makeParticipant({
      identity: 'user_host',
      role: 'host',
      canPublish: true,
    })
    const passiveViewer = makeParticipant({
      identity: 'guest_v9',
      role: 'viewer',
      canPublish: false,
    })

    expect(isCoHostParticipant(host, { hostId: 'host' })).toBe(false)
    expect(isCoHostParticipant(viewerPromoted, { hostId: 'host' })).toBe(true)
    expect(isBroadcastPublisher(viewerPromoted, { hostId: 'host' })).toBe(true)
    expect(isCoHostParticipant(passiveViewer, { hostId: 'host' })).toBe(false)
    expect(
      getBroadcastPublishers([viewerPromoted, passiveViewer, partner2, host], {
        hostId: 'host',
      }).map((p) => p.identity),
    ).toEqual(['user_host', 'guest_1', 'user_partner2'])

    // Protocol round-trip
    expect(LIVEKIT_DATA_TOPICS.cohost).toBe('cohost')
    const pkt: CoHostDataPacket = { type: 'cohost', action: 'promoted', identity: 'guest_1' }
    expect(decodeDataPacket<CoHostDataPacket>(encodeDataPacket(pkt))).toEqual(pkt)

    // BroadcastCoHostsPanel renders multiple active co-hosts + viewers with promote/demote buttons
    const panelHtml = renderToStaticMarkup(
      React.createElement(BroadcastCoHostsPanel, {
        coHosts: [
          { identity: 'guest_1', name: 'Ali' },
          { identity: 'user_partner2', name: 'Sara' },
        ],
        viewers: [
          { identity: 'guest_v3', name: 'Omar' },
          { identity: 'guest_v4', name: 'Noor' },
        ],
        onPromote: vi.fn(),
        onDemote: vi.fn(),
        locale: 'en',
      }),
    )
    expect(panelHtml).toContain('data-testid="lk-cohosts-panel"')
    expect(panelHtml).toContain('Co-Hosts (2)')
    expect(panelHtml.match(/data-testid="lk-demote-cohost-btn"/g)?.length).toBe(2)
    expect(panelHtml.match(/data-testid="lk-promote-cohost-btn"/g)?.length).toBe(2)

    // ParticipantTile renders Co-Host badge ONLY when explicitly passed (broadcast views),
    // never automatically for regular conference participants who have canPublish: true.
    const coHostTileHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: { ...partner2, name: 'Sara', on: vi.fn(), off: vi.fn() } as any,
        hostId: 'host',
        isCoHost: true,
        locale: 'en',
      }),
    )
    expect(coHostTileHtml).toContain('data-testid="lk-cohost-badge"')
    expect(coHostTileHtml).not.toContain('data-testid="lk-host-badge"')

    const conferenceParticipantTileHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: {
          ...makeParticipant({ identity: 'user_p1', role: 'participant', canPublish: true }),
          name: 'Alex',
          on: vi.fn(),
          off: vi.fn(),
        } as any,
        hostId: 'host',
        locale: 'en',
      }),
    )
    expect(conferenceParticipantTileHtml).not.toContain('data-testid="lk-cohost-badge"')
    expect(conferenceParticipantTileHtml).not.toContain('data-testid="lk-host-badge"')

    const confSrc = readSrc('components/composite/LiveConference.tsx')
    expect(confSrc).not.toContain('isCoHostParticipant')
    expect(confSrc.match(/isCoHost=\{false\}/g)?.length).toBe(6)

    const hostTileHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: { ...host, name: 'Admin', on: vi.fn(), off: vi.fn() } as any,
        hostId: 'host',
        locale: 'en',
      }),
    )
    expect(hostTileHtml).toContain('data-testid="lk-host-badge"')
    expect(hostTileHtml).not.toContain('data-testid="lk-cohost-badge"')

    // Studio & player wiring checks
    const studioSrc = readSrc('components/composite/LiveStreamStudio.tsx')
    expect(studioSrc).toContain('data-testid="lk-cohosts-btn"')
    expect(studioSrc).toContain('BroadcastCoHostsPanel')
    expect(studioSrc).toContain('useLiveCoHosts')

    const playerSrc = readSrc('components/composite/LiveStreamPlayer.tsx')
    expect(playerSrc).toContain('useLiveCoHosts')
    expect(playerSrc).toContain('data-testid="lk-broadcast-stage-grid"')
    expect(playerSrc).toContain('data-testid="lk-cohost-controls"')
    expect(playerSrc).toContain('data-testid="lk-cohost-stepdown-btn"')
    expect(playerSrc).toContain('data-testid="lk-cohost-active-banner"')

    // EN/AR i18n parity
    expect(LIVEKIT_STRINGS.en.coHosts).toBe('Co-Hosts')
    expect(LIVEKIT_STRINGS.ar.coHosts).toBe('المشاركون في البث')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })

  it('lets host and viewers click the viewer count eye button to inspect viewer display names', () => {
    const host = makeParticipant({ identity: 'user_host', role: 'host', canPublish: true })
    const coHost = makeParticipant({ identity: 'user_co', role: 'presenter', canPublish: true })
    const viewerA = makeParticipant({ identity: 'guest_a', role: 'viewer', canPublish: false })
    const viewerB = makeParticipant({ identity: 'guest_b', role: 'viewer', canPublish: false })

    const viewers = getBroadcastViewers([host, viewerA, coHost, viewerB], { hostId: 'host' })
    expect(viewers.map((v) => v.identity)).toEqual(['guest_a', 'guest_b'])

    const listHtml = renderToStaticMarkup(
      React.createElement(BroadcastViewersList, {
        viewers: [
          { identity: 'guest_b', name: 'Zaid', isLocal: false },
          { identity: 'guest_a', name: 'Amina', isLocal: true },
        ],
        onClose: vi.fn(),
        locale: 'en',
      }),
    )
    expect(listHtml).toContain('data-testid="lk-stream-viewers-list"')
    expect(listHtml).toContain('Viewers (2)')
    expect(listHtml.match(/data-testid="lk-stream-viewer-item"/g)?.length).toBe(2)
    expect(listHtml).toContain('Amina')
    expect(listHtml).toContain('(You)')
    expect(listHtml).toContain('Zaid')
    expect(listHtml.indexOf('Amina')).toBeLessThan(listHtml.indexOf('Zaid'))

    const emptyHtml = renderToStaticMarkup(
      React.createElement(BroadcastViewersList, { viewers: [], locale: 'en' }),
    )
    expect(emptyHtml).toContain('No viewers watching yet')

    for (const rel of [
      'components/composite/LiveStreamPlayer.tsx',
      'components/composite/LiveStreamStudio.tsx',
    ]) {
      const src = readSrc(rel)
      expect(src, `${rel} should use BroadcastViewersList`).toContain('BroadcastViewersList')
      expect(src, `${rel} should use getBroadcastViewers`).toContain('getBroadcastViewers')
      expect(src, `${rel} should toggle showViewers`).toContain('setShowViewers')
      expect(src, `${rel} should set aria-expanded on viewer count`).toContain('aria-expanded={showViewers}')
    }

    expect(LIVEKIT_STRINGS.en.viewersList).toBe('Viewers')
    expect(LIVEKIT_STRINGS.ar.viewersList).toBe('المشاهدون')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })

  it('allows the broadcast host to kick a viewer and prevents auto-reconnection on removal', async () => {
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://kick.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const endpoints = createRoomEndpoints('/livekit')
    const deleteEp = endpoints.find(
      (e) => e.method === 'delete' && e.path === '/livekit/rooms/:roomName/participants/:identity',
    )!
    expect(deleteEp).toBeDefined()

    const payload = {
      config: pluginCfg,
      find: vi.fn().mockResolvedValue({
        docs: [
          {
            id: 'stream_1',
            slug: 'keynote',
            livekitRoomName: 'lk_keynote',
            roomType: 'stream',
            host: 'host_1',
          },
        ],
      }),
      create: vi.fn().mockResolvedValue({}),
    }

    // Reject unauthenticated & non-host callers
    const unauth = await deleteEp.handler({
      payload,
      user: null,
      routeParams: { roomName: 'keynote', identity: 'guest_trouble' },
      headers: new Headers(),
    } as any)
    expect(unauth.status).toBe(401)

    const forbidden = await deleteEp.handler({
      payload,
      user: { id: 'viewer_1', role: 'member' },
      routeParams: { roomName: 'keynote', identity: 'guest_trouble' },
      headers: new Headers(),
    } as any)
    expect(forbidden.status).toBe(403)
    expect(removeParticipantMock).not.toHaveBeenCalled()

    // Host kicks viewer
    const okRes = await deleteEp.handler({
      payload,
      user: { id: 'host_1', role: 'admin' },
      routeParams: { roomName: 'keynote', identity: 'guest_trouble' },
      headers: new Headers(),
    } as any)
    expect(okRes.status).toBe(200)
    expect(await okRes.json()).toEqual({ success: true })
    expect(removeParticipantMock).toHaveBeenCalledWith('lk_keynote', 'guest_trouble')

    // BroadcastViewersList shows Kick only when onKick is supplied and never for local viewer
    const hostListHtml = renderToStaticMarkup(
      React.createElement(BroadcastViewersList, {
        viewers: [
          { identity: 'guest_local', name: 'Me', isLocal: true },
          { identity: 'guest_remote', name: 'Troublemaker', isLocal: false },
        ],
        onKick: vi.fn(),
        locale: 'en',
      }),
    )
    expect(hostListHtml.match(/data-testid="lk-kick-viewer-btn"/g)?.length).toBe(1)

    const viewerListHtml = renderToStaticMarkup(
      React.createElement(BroadcastViewersList, {
        viewers: [{ identity: 'guest_remote', name: 'Other', isLocal: false }],
        locale: 'en',
      }),
    )
    expect(viewerListHtml).not.toContain('data-testid="lk-kick-viewer-btn"')

    // BroadcastCoHostsPanel shows Kick button on viewers when onKick is provided
    const coHostsHtml = renderToStaticMarkup(
      React.createElement(BroadcastCoHostsPanel, {
        coHosts: [],
        viewers: [{ identity: 'guest_remote', name: 'Other' }],
        onPromote: vi.fn(),
        onDemote: vi.fn(),
        onKick: vi.fn(),
        locale: 'en',
      }),
    )
    expect(coHostsHtml).toContain('data-testid="lk-kick-viewer-btn"')

    // LiveRoomProvider blocks reconnect after PARTICIPANT_REMOVED
    const providerSrc = readSrc('components/primitives/LiveRoomProvider.tsx')
    expect(providerSrc).toContain('DisconnectReason.PARTICIPANT_REMOVED')
    expect(providerSrc).toContain('removedFromRoomRef')
    expect(providerSrc).toContain('removedFromRoom')

    // Studio wires kick handler; Player renders removed state and never exposes kick button
    const studioSrc = readSrc('components/composite/LiveStreamStudio.tsx')
    expect(studioSrc).toContain('client.removeParticipant')
    expect(studioSrc).toContain('onKick={isHost ?')

    const playerSrc = readSrc('components/composite/LiveStreamPlayer.tsx')
    expect(playerSrc).toContain('data-testid="lk-removed-from-room"')
    expect(playerSrc).not.toContain('onKick=')

    // EN/AR parity
    expect(LIVEKIT_STRINGS.en.kickViewer).toBe('Kick')
    expect(LIVEKIT_STRINGS.ar.kickViewer).toBe('طرد')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })

  it('covers all 10 broadcast & conference UX improvements', async () => {
    // 1. Co-host invite endpoint & acceptance prompt
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://invite.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)
    const inviteEp = createRoomEndpoints('/livekit').find(
      (e) => e.method === 'post' && e.path === '/livekit/rooms/:roomName/cohosts/invite',
    )!
    expect(inviteEp).toBeDefined()
    const payload = {
      config: pluginCfg,
      find: vi.fn().mockResolvedValue({
        docs: [
          {
            id: 'stream_1',
            slug: 'keynote',
            livekitRoomName: 'lk_keynote',
            roomType: 'stream',
            host: 'host_1',
          },
        ],
      }),
    }
    expect(
      (
        await inviteEp.handler({
          payload,
          user: { id: 'viewer_1', role: 'member' },
          routeParams: { roomName: 'keynote' },
          headers: new Headers(),
          json: async () => ({ identity: 'guest_2' }),
        } as any)
      ).status,
    ).toBe(403)
    const invOk = await inviteEp.handler({
      payload,
      user: { id: 'host_1', role: 'admin', name: 'Main Host' },
      routeParams: { roomName: 'keynote' },
      headers: new Headers(),
      json: async () => ({ identity: 'guest_2' }),
    } as any)
    expect(invOk.status).toBe(200)
    expect(await invOk.json()).toEqual({ success: true, identity: 'guest_2', invited: true })

    const invitedPanelHtml = renderToStaticMarkup(
      React.createElement(BroadcastCoHostsPanel, {
        coHosts: [],
        viewers: [{ identity: 'guest_2', name: 'Omar' }],
        invitedIdentities: ['guest_2'],
        onPromote: vi.fn(),
        onDemote: vi.fn(),
        locale: 'en',
      }),
    )
    expect(invitedPanelHtml).toContain('Invited…')

    // 2. Local recording wired in studio (not unconfigured S3 Egress)
    const studioSrc = readSrc('components/composite/LiveStreamStudio.tsx')
    expect(studioSrc).toContain('useLocalRecording')
    expect(studioSrc).toContain('publishersOnly: true')
    expect(studioSrc).toContain('RecordButton')
    expect(studioSrc).not.toContain('useLiveEgress')
    expect(studioSrc).toContain('inviteCoHost')

    // 3. Top 4 most-awarded emojis in collapsed chips & total points per emoji in expanded view
    const tally = buildReactionScoreSummary({
      '👍': 20,
      '❤️': 12,
      '🔥': 8,
      '👏': 5,
      '🦁': 1,
    })
    expect(tally.topAwarded.slice(0, 4).map((e) => e.emoji)).toEqual(['👍', '❤️', '🔥', '👏'])
    const chipsHtml = renderToStaticMarkup(
      React.createElement(BroadcastScoreboard, {
        totalPoints: tally.totalPoints,
        totalReactions: tally.totalReactions,
        breakdown: tally.breakdown,
        topAwarded: tally.topAwarded,
        rank: tally.rank,
        locale: 'en',
      }),
    )
    expect(chipsHtml).toContain('×20')
    expect(chipsHtml).toContain('×12')
    const detailsHtml = renderToStaticMarkup(
      React.createElement(BroadcastScoreboard, {
        totalPoints: tally.totalPoints,
        totalReactions: tally.totalReactions,
        breakdown: tally.breakdown,
        topAwarded: tally.topAwarded,
        rank: tally.rank,
        defaultExpanded: true,
        locale: 'en',
      }),
    )
    expect(detailsHtml).toContain('(100 pts)')
    expect(detailsHtml).toContain('(20 pts)')

    // 4. Mobile responsiveness & 3-message cap CSS
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('max-height: 108px')
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('max-height: 92px')
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('.lk-studio-grid--multi')
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('.lk-broadcast-topbar')

    // 5. Device settings modal wired in BOTH Studio and Player (host + co-host)
    const playerSrc = readSrc('components/composite/LiveStreamPlayer.tsx')
    expect(studioSrc).toContain('DeviceSettingsModal')
    expect(studioSrc).toContain('data-testid="lk-settings-btn"')
    expect(playerSrc).toContain('DeviceSettingsModal')
    expect(playerSrc).toContain('data-testid="lk-settings-btn"')
    expect(playerSrc).toContain('data-testid="lk-cohost-invite-prompt"')
    expect(playerSrc).toContain('data-testid="lk-cohost-invite-accept"')
    expect(playerSrc).toContain('data-testid="lk-cohost-invite-decline"')

    // 6. Primary host leaving ends broadcast immediately; co-host leaving does NOT
    const liveStreamRoom = { roomType: 'stream', status: 'live', host: 'host_1' }
    expect(
      isPrimaryBroadcastHostLeaving({ identity: 'user_host_1', metadata: '{"role":"host"}' }, liveStreamRoom),
    ).toBe(true)
    expect(
      isPrimaryBroadcastHostLeaving({ identity: 'user_cohost', metadata: '{"role":"presenter"}' }, liveStreamRoom),
    ).toBe(false)
    expect(
      isPrimaryBroadcastHostLeaving({ identity: 'guest_v1', metadata: '{"role":"viewer"}' }, liveStreamRoom),
    ).toBe(false)
    expect(
      isPrimaryBroadcastHostLeaving({ identity: 'user_host_1', metadata: '{"role":"host"}' }, {
        roomType: 'conference',
        status: 'live',
        host: 'host_1',
      }),
    ).toBe(false)
    expect(studioSrc).toContain('endOnHostLeave={isHost}')
    expect(studioSrc).toContain('pagehide')
    expect(studioSrc).toContain('beforeunload')
    expect(studioSrc).toContain('keepalive: true')

    // 8. Dedicated topbar separates LIVE / Viewers / Scoreboard from Host tile badges
    expect(studioSrc).toContain('data-testid="lk-broadcast-topbar"')
    expect(playerSrc).toContain('data-testid="lk-broadcast-topbar"')

    // 9. 10-word chat message limit (Broadcast + Conference)
    expect(MAX_CHAT_MESSAGE_WORDS).toBe(10)
    expect(countMessageWords('one two three')).toBe(3)
    expect(validateChatMessage('one two three four five six seven eight nine ten').ok).toBe(true)
    const eleven = 'one two three four five six seven eight nine ten eleven'
    expect(validateChatMessage(eleven)).toMatchObject({ ok: false, exceeded: true, wordCount: 11 })
    expect(truncateMessageToMaxWords(eleven)).toBe(
      'one two three four five six seven eight nine ten',
    )
    const providerSrc = readSrc('components/primitives/LiveRoomProvider.tsx')
    expect(providerSrc).toContain('truncateMessageToMaxWords')
    const chatBoxSrc = readSrc('components/primitives/LiveChatBox.tsx')
    expect(chatBoxSrc).toContain('validateChatMessage')
    expect(chatBoxSrc.match(/data-testid="lk-chat-word-limit"/g)?.length).toBe(2)

    // 10. Host hide/show chat control
    const ccPkt: ChatControlDataPacket = {
      type: 'chat_control',
      chatHidden: true,
      timestamp: 1735600000000,
    }
    expect(decodeDataPacket<ChatControlDataPacket>(encodeDataPacket(ccPkt))).toEqual(ccPkt)
    expect(studioSrc).toContain('data-testid="lk-toggle-chat-visibility-btn"')
    expect(playerSrc).toContain("data.type !== 'chat_control'")

    // EN/AR parity
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })
})
