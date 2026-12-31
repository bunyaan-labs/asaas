import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import {
  LIVEKIT_DATA_TOPICS,
  decodeDataPacket,
  encodeDataPacket,
  type RoomLifecycleDataPacket,
} from '../sdk/protocol'
import { endLiveRoom } from '../services/room.service'
import {
  isAudioTrackInterrupted,
  reacquireMicrophone,
} from '../hooks/useLiveMedia'
import { resolveConfig } from '../config'
import { LIVEKIT_STRINGS } from '../components/i18n'

const sendDataMock = vi.fn().mockResolvedValue(undefined)
const deleteRoomMock = vi.fn().mockResolvedValue(undefined)

vi.mock('livekit-server-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('livekit-server-sdk')>()
  return {
    ...actual,
    RoomServiceClient: vi.fn().mockImplementation(function (this: any) {
      this.sendData = sendDataMock
      this.deleteRoom = deleteRoomMock
    }),
  }
})

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

describe('Mobile audio recovery after phone calls & host end-room for all', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('round-trips RoomLifecycleDataPacket on canonical room topic', () => {
    const packet: RoomLifecycleDataPacket = {
      type: 'room',
      action: 'ended',
      reason: 'host_ended',
    }
    expect(LIVEKIT_DATA_TOPICS.room).toBe('room')
    expect(decodeDataPacket<RoomLifecycleDataPacket>(encodeDataPacket(packet))).toEqual(packet)
  })

  it('broadcasts room-ended packet BEFORE deleting SFU room and persists status ended', async () => {
    const callOrder: string[] = []
    sendDataMock.mockImplementationOnce(async () => {
      callOrder.push('sendData')
    })
    deleteRoomMock.mockImplementationOnce(async () => {
      callOrder.push('deleteRoom')
    })

    const updateMock = vi.fn().mockImplementation(async () => {
      callOrder.push('db.update')
      return { id: 'room_1', slug: 'planning', status: 'ended' }
    })

    const config = resolveConfig({
      serverUrl: 'wss://lk.example.com',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
    })

    const payload = {
      config: { custom: { livekitPlugin: config } },
      find: vi.fn().mockResolvedValue({
        docs: [
          {
            id: 'room_1',
            slug: 'planning',
            livekitRoomName: 'lk_planning',
            status: 'live',
            host: 'host_1',
          },
        ],
      }),
      update: updateMock,
      create: vi.fn().mockResolvedValue({}),
    }

    await endLiveRoom({
      payload: payload as any,
      user: { id: 'host_1', role: 'admin' },
      roomIdOrSlug: 'planning',
      config,
    })

    expect(callOrder).toEqual(['sendData', 'deleteRoom', 'db.update'])
    expect(sendDataMock).toHaveBeenCalledTimes(1)
    const sentBytes = sendDataMock.mock.calls[0][1] as Uint8Array
    expect(decodeDataPacket<RoomLifecycleDataPacket>(sentBytes)).toEqual({
      type: 'room',
      action: 'ended',
      reason: 'host_ended',
    })
    expect(deleteRoomMock).toHaveBeenCalledWith('lk_planning')
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'room_1',
        data: { status: 'ended' },
        context: { internalLiveKitRead: true },
      }),
    )

    // Still deletes SFU room & marks DB ended even if sendData fails
    sendDataMock.mockRejectedValueOnce(new Error('sfu empty'))
    await endLiveRoom({
      payload: payload as any,
      user: { id: 'host_1', role: 'admin' },
      roomIdOrSlug: 'planning',
      config,
    })
    expect(deleteRoomMock).toHaveBeenCalledTimes(2)
  })

  it('detects interrupted microphone tracks accurately', () => {
    expect(isAudioTrackInterrupted(null)).toBe(true)
    expect(isAudioTrackInterrupted({})).toBe(true)
    expect(isAudioTrackInterrupted({ mediaStreamTrack: { readyState: 'ended', muted: false } })).toBe(true)
    expect(isAudioTrackInterrupted({ mediaStreamTrack: { readyState: 'live', muted: true } })).toBe(true)
    expect(isAudioTrackInterrupted({ mediaStreamTrack: { readyState: 'live', muted: false } })).toBe(false)
  })

  it('recovers interrupted microphones via restartTrack, hard republish fallback, and busy retry', async () => {
    // 1. Healthy restartTrack succeeds without unpublishing
    const healthyTrack = {
      mediaStreamTrack: { readyState: 'live', muted: false },
      restartTrack: vi.fn().mockResolvedValue(undefined),
    }
    const healthyLp = {
      getTrackPublication: vi.fn((source: Track.Source) =>
        source === Track.Source.Microphone ? { audioTrack: healthyTrack } : undefined,
      ),
      unpublishTrack: vi.fn().mockResolvedValue(undefined),
      setMicrophoneEnabled: vi.fn().mockResolvedValue(undefined),
    }
    await reacquireMicrophone(healthyLp as any)
    expect(healthyTrack.restartTrack).toHaveBeenCalledTimes(1)
    expect(healthyLp.unpublishTrack).not.toHaveBeenCalled()
    expect(healthyLp.setMicrophoneEnabled).toHaveBeenCalledWith(true)

    // 2. Dead iOS track after phone call forces unpublish + fresh getUserMedia
    const deadTrack = {
      mediaStreamTrack: { readyState: 'ended', muted: true },
      restartTrack: vi.fn().mockRejectedValue(new Error('Track ended')),
    }
    const unpublishMock = vi.fn().mockResolvedValue(undefined)
    const setMicMock = vi.fn().mockResolvedValue(undefined)
    const deadLp = {
      getTrackPublication: vi.fn((source: Track.Source) =>
        source === Track.Source.Microphone ? { audioTrack: deadTrack } : undefined,
      ),
      unpublishTrack: unpublishMock,
      setMicrophoneEnabled: setMicMock,
    }
    await reacquireMicrophone(deadLp as any)
    expect(unpublishMock).toHaveBeenCalledWith(deadTrack, true)
    expect(setMicMock).toHaveBeenCalledWith(true)

    // 3. Single retry on NotReadableError while mobile OS releases audio focus
    vi.useFakeTimers()
    const busyErr = Object.assign(new Error('Device busy'), { name: 'NotReadableError' })
    const retryLp = {
      getTrackPublication: vi.fn(() => undefined),
      unpublishTrack: vi.fn(),
      setMicrophoneEnabled: vi
        .fn()
        .mockRejectedValueOnce(busyErr)
        .mockResolvedValueOnce(undefined),
    }
    const promise = reacquireMicrophone(retryLp as any)
    await vi.advanceTimersByTimeAsync(400)
    await promise
    expect(retryLp.setMicrophoneEnabled).toHaveBeenCalledTimes(2)
  })

  it('wires anti-spoofed room-ended handling, foreground recovery, and EN/AR strings', () => {
    const provider = readSrc('components/primitives/LiveRoomProvider.tsx')
    expect(provider).toContain('if (participant) return')
    expect(provider).toContain('DisconnectReason.ROOM_DELETED')
    expect(provider).toContain('DisconnectReason.ROOM_CLOSED')
    expect(provider).toContain('visibilitychange')
    expect(provider).toContain('pageshow')
    expect(provider).toContain('onRoomEndedRef')

    const mediaHook = readSrc('hooks/useLiveMedia.ts')
    expect(mediaHook).toContain('RoomEvent.LocalAudioSilenceDetected')
    expect(mediaHook).toContain('reacquireMicrophone')
    expect(mediaHook).toContain('visibilitychange')
    expect(mediaHook).toContain('pageshow')
    expect(mediaHook).toContain('focus')
    expect(mediaHook).toContain("addEventListener('ended'")
    expect(mediaHook).toContain("addEventListener('mute'")
    expect(mediaHook).toContain("addEventListener('unmute'")

    const renderer = readSrc('components/primitives/RoomAudioRenderer.tsx')
    expect(renderer).toContain('visibilitychange')
    expect(renderer).toContain('pageshow')
    expect(renderer).toContain('focus')

    for (const rel of [
      'components/composite/LiveConference.tsx',
      'components/composite/LiveAudioRoom.tsx',
      'components/composite/LiveStreamPlayer.tsx',
    ]) {
      const src = readSrc(rel)
      expect(src, `${rel} should render lk-room-ended`).toContain('data-testid="lk-room-ended"')
      expect(src, `${rel} should forward onRoomEnded`).toContain('onRoomEnded')
    }

    expect(LIVEKIT_STRINGS.en.roomEndedTitle).toBe('Meeting Ended')
    expect(LIVEKIT_STRINGS.ar.roomEndedTitle).toBe('انتهى الاجتماع')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })
})
