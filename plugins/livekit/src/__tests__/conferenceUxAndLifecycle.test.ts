import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import { livekitPlugin } from '../index'
import { createLiveRoomsCollection } from '../collections/LiveRooms'
import { createTokenEndpoints } from '../endpoints/token.endpoint'
import { authorizeRoomJoin } from '../services/authz.service'
import {
  createAndProvisionLiveRoom,
  markLiveRoomAsLiveIfScheduled,
} from '../services/room.service'
import {
  hashRoomPassword,
  isMaskedPasswordPlaceholder,
  stripPasswordMaskPlaceholder,
  verifyRoomPassword,
} from '../security/secrets'
import { isWaitingRoomParticipant } from '../utils/participantRole'
import {
  playLobbyJoinSound,
  playRoomJoinSound,
  resetNotificationAudioContext,
} from '../utils/notificationSound'
import { ParticipantTile } from '../components/primitives/ParticipantTile'
import { LIVEKIT_STRINGS } from '../components/i18n'

const createRoomMock = vi.fn().mockResolvedValue({ name: 'lk_test' })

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
  name: string
  isLocal?: boolean
  metadata?: string
  permissions?: { canPublish?: boolean; canSubscribe?: boolean }
}) {
  return {
    identity: options.identity,
    name: options.name,
    isLocal: options.isLocal ?? false,
    metadata: options.metadata,
    permissions: options.permissions,
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.Microphone) {
        return { trackSid: `TR_${options.identity}`, isMuted: true }
      }
      return undefined
    }),
    on: vi.fn(),
    off: vi.fn(),
  } as any
}

describe('LiveKit conference lifecycle, password hardening, lobby UX, sounds & spotlight', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetNotificationAudioContext()
  })

  afterEach(() => {
    resetNotificationAudioContext()
    vi.unstubAllGlobals()
  })

  it('transitions scheduled rooms to live when host joins and blocks non-hosts until started', async () => {
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://lifecycle.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const tokenEp = createTokenEndpoints('/livekit').find(
      (e) => e.method === 'post' && e.path === '/livekit/token',
    )!

    const scheduledRoom = {
      id: 'room_sched_1',
      slug: 'weekly-sync',
      livekitRoomName: 'lk_weekly-sync',
      roomType: 'conference',
      status: 'scheduled',
      access: 'public',
      host: 'host_1',
    }
    const updateMock = vi.fn().mockResolvedValue({ ...scheduledRoom, status: 'live' })
    const createMock = vi.fn().mockResolvedValue({})
    const payload = {
      config: pluginCfg,
      find: vi.fn().mockImplementation(async () => ({ docs: [{ ...scheduledRoom }] })),
      update: updateMock,
      create: createMock,
    }

    // 1. Non-host cannot join an unstarted scheduled room
    const guestRes = await tokenEp.handler({
      payload,
      user: { id: 'member_1', role: 'member', name: 'Guest' },
      headers: new Headers(),
      json: async () => ({ roomSlug: 'weekly-sync' }),
    } as any)
    expect(guestRes.status).toBe(403)
    const guestBody = await guestRes.json()
    expect(guestBody.error).toContain('scheduled and has not started yet')
    expect(updateMock).not.toHaveBeenCalled()

    // 2. Host joining a scheduled room succeeds and promotes status -> 'live'
    const hostRes = await tokenEp.handler({
      payload,
      user: { id: 'host_1', role: 'admin', name: 'Host' },
      headers: new Headers(),
      json: async () => ({ roomSlug: 'weekly-sync' }),
    } as any)
    expect(hostRes.status).toBe(200)
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-rooms',
        id: 'room_sched_1',
        data: { status: 'live' },
        overrideAccess: true,
        context: { internalLiveKitRead: true },
      }),
    )

    // 3. markLiveRoomAsLiveIfScheduled is idempotent for already live/ended rooms
    expect(
      await markLiveRoomAsLiveIfScheduled({
        payload: payload as any,
        room: { id: 'room_live', status: 'live' },
      }),
    ).toBe(false)
    expect(
      await markLiveRoomAsLiveIfScheduled({
        payload: payload as any,
        room: { id: 'room_ended', status: 'ended' },
      }),
    ).toBe(false)

    // 4. Cancelled rooms return 410
    const cancelledRes = await authorizeRoomJoin({
      payload: payload as any,
      user: { id: 'host_1', role: 'admin' },
      room: { ...scheduledRoom, status: 'cancelled' },
      config: (pluginCfg.custom as any).livekitPlugin,
    })
    expect(cancelledRes.ok).toBe(false)
    if (!cancelledRes.ok) {
      expect(cancelledRes.status).toBe(410)
      expect(cancelledRes.error).toContain('cancelled')
    }
  })

  it('hardens room password masking, partial edits, trimming, and internalRead create', async () => {
    expect(isMaskedPasswordPlaceholder('••••••••')).toBe(true)
    expect(isMaskedPasswordPlaceholder('  ••••  ')).toBe(true)
    expect(isMaskedPasswordPlaceholder('••••••••newpass')).toBe(false)
    expect(isMaskedPasswordPlaceholder('secret')).toBe(false)
    expect(isMaskedPasswordPlaceholder('')).toBe(false)
    expect(stripPasswordMaskPlaceholder('••••••••newpass')).toBe('newpass')
    expect(stripPasswordMaskPlaceholder('newpass••••')).toBe('newpass')

    const col = createLiveRoomsCollection()
    const beforeChange = col.hooks!.beforeChange![0] as any
    const existingHash = hashRoomPassword('original-pin')

    // Keeps existing hash on exact bullet placeholder
    const kept = beforeChange({
      data: { password: '••••••••' },
      originalDoc: { password: existingHash },
      operation: 'update',
    })
    expect(kept.password).toBe(existingHash)

    // Never writes bullet mask or undefined if originalDoc lacks a real hash
    const deleted = beforeChange({
      data: { password: '••••••••' },
      originalDoc: { password: '••••••••' },
      operation: 'update',
    })
    expect('password' in deleted).toBe(false)

    // Strips placeholder prefix when admin types without clearing mask first
    const replaced = beforeChange({
      data: { password: '••••••••newpass' },
      originalDoc: { password: existingHash },
      operation: 'update',
    })
    expect(replaced.password.startsWith('scrypt:')).toBe(true)
    expect(verifyRoomPassword('newpass', replaced.password)).toBe(true)
    expect(verifyRoomPassword('  newpass  ', replaced.password)).toBe(true)
    expect(verifyRoomPassword('wrong', replaced.password)).toBe(false)

    // Trims new password on create and clears whitespace-only to ''
    const trimmed = beforeChange({
      data: { password: '  team-pin  ' },
      operation: 'create',
    })
    expect(verifyRoomPassword('team-pin', trimmed.password)).toBe(true)

    const cleared = beforeChange({
      data: { password: '   ' },
      originalDoc: { password: existingHash },
      operation: 'update',
    })
    expect(cleared.password).toBe('')

    // createAndProvisionLiveRoom passes trimmed password + internalLiveKitRead context
    const createMock = vi.fn().mockResolvedValue({
      id: 'r_pw',
      slug: 'pw-room',
      title: 'PW Room',
      password: trimmed.password,
    })
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://pw.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    await createAndProvisionLiveRoom({
      payload: { config: pluginCfg, create: createMock } as any,
      user: { id: 'admin_1', role: 'admin' },
      title: 'PW Room',
      slug: 'pw-room',
      password: '  room-pin-99  ',
      config: (pluginCfg.custom as any).livekitPlugin,
    })
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        context: { internalLiveKitRead: true },
        data: expect.objectContaining({ password: 'room-pin-99' }),
      }),
    )
  })

  it('identifies waiting-room participants strictly and excludes them from tiles/hooks', () => {
    expect(isWaitingRoomParticipant({ permissions: { canPublish: false, canSubscribe: false } })).toBe(true)
    // Stream viewers can subscribe, so they must NOT be filtered as lobby guests
    expect(isWaitingRoomParticipant({ permissions: { canPublish: false, canSubscribe: true } })).toBe(false)
    expect(isWaitingRoomParticipant({ permissions: { canPublish: true, canSubscribe: true } })).toBe(false)
    expect(isWaitingRoomParticipant({})).toBe(false)
    expect(isWaitingRoomParticipant(null)).toBe(false)

    const useLiveParticipantsSrc = readSrc('hooks/useLiveParticipants.ts')
    expect(useLiveParticipantsSrc).toContain('isWaitingRoomParticipant')
    expect(useLiveParticipantsSrc).toContain('RoomEvent.ParticipantPermissionsChanged')

    const providerSrc = readSrc('components/primitives/LiveRoomProvider.tsx')
    expect(providerSrc).toContain('isWaitingRoomParticipant')

    const confSrc = readSrc('components/composite/LiveConference.tsx')
    expect(confSrc).toContain('waitingIdentitySet')
    expect(confSrc).toContain('visibleParticipants')
    expect(confSrc).toContain('visibleRemoteParticipants')
    expect(confSrc).toContain('isHost={isHost}')
  })

  it('synthesizes distinct Web Audio notification sounds for lobby join vs direct room join', () => {
    const oscillators: Array<{ type: string; freqs: number[]; startCount: number; stopCount: number }> = []
    class MockAudioContext {
      state = 'running'
      currentTime = 10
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
        const entry = { type: 'sine', freqs: [] as number[], startCount: 0, stopCount: 0 }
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
              entry.freqs.push(freq)
            },
          },
          connect: vi.fn(),
          start: () => {
            entry.startCount += 1
          },
          stop: () => {
            entry.stopCount += 1
          },
        }
      }
    }

    vi.stubGlobal('window', { AudioContext: MockAudioContext })

    playLobbyJoinSound()
    const lobbyOscs = oscillators.splice(0)
    expect(lobbyOscs).toHaveLength(2)
    expect(lobbyOscs.map((o) => o.type)).toEqual(['sine', 'sine'])
    expect(lobbyOscs.map((o) => o.freqs[0])).toEqual([523.25, 659.25])

    playRoomJoinSound()
    const roomOscs = oscillators.splice(0)
    expect(roomOscs).toHaveLength(3)
    expect(roomOscs.map((o) => o.type)).toEqual(['triangle', 'triangle', 'triangle'])
    expect(roomOscs.map((o) => o.freqs[0])).toEqual([440, 587.33, 880])

    // Safe no-op when AudioContext is unavailable
    resetNotificationAudioContext()
    vi.stubGlobal('window', {})
    expect(() => playLobbyJoinSound()).not.toThrow()
    expect(() => playRoomJoinSound()).not.toThrow()
  })

  it('renders expand/restore spotlight toggle button on ParticipantTile and wires demo pages', () => {
    const alice = makeParticipant({ identity: 'user_alice', name: 'Alice' })

    const normalTile = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: alice,
        isExpanded: false,
        onToggleExpand: vi.fn(),
        locale: 'en',
      }),
    )
    expect(normalTile).toContain('data-testid="lk-tile-expand-btn"')
    expect(normalTile).toContain('aria-pressed="false"')
    expect(normalTile).toContain('title="Expand"')

    const expandedTile = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: alice,
        isExpanded: true,
        onToggleExpand: vi.fn(),
        locale: 'en',
      }),
    )
    expect(expandedTile).toContain('data-testid="lk-tile-expand-btn"')
    expect(expandedTile).toContain('aria-pressed="true"')
    expect(expandedTile).toContain('Restore grid')

    expect(LIVEKIT_STRINGS.en.expandTile).toBe('Expand')
    expect(LIVEKIT_STRINGS.en.restoreLayout).toBe('Restore grid')
    expect(LIVEKIT_STRINGS.ar.expandTile).toBe('تكبير')
    expect(LIVEKIT_STRINGS.ar.restoreLayout).toBe('استعادة الشبكة')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())

    // Demo wiring assertions
    const roomPageSrc = readDemo('rooms/[slug]/page.tsx')
    expect(roomPageSrc).toContain('markLiveRoomAsLiveIfScheduled')
    expect(roomPageSrc).toContain('scheduledStart=')

    const roomClientSrc = readDemo('rooms/[slug]/RoomClientView.tsx')
    expect(roomClientSrc).toContain('data-testid="lk-scheduled-not-started"')
    expect(roomClientSrc).toContain('This room is scheduled and has not started yet')
    expect(roomClientSrc).toContain('enableWaitingRoom={enableWaitingRoom}')
    expect(roomClientSrc).toContain('password.trim()')
    expect(roomClientSrc).toContain('WebkitTextSecurity')

    const createFormSrc = readDemo('CreateRoomForm.tsx')
    expect(createFormSrc).toContain('WebkitTextSecurity')
    expect(createFormSrc).not.toContain('isPasswordReadOnly')

    const leaveBtnSrc = readSrc('components/primitives/LeaveButton.tsx')
    expect(leaveBtnSrc).toContain('client.endRoom(ctx.roomSlug)')
    expect(leaveBtnSrc).toContain('doEndForAll')

    const homePageSrc = readDemo('page.tsx')
    expect(homePageSrc).toContain('Start Conference')
  })
})
