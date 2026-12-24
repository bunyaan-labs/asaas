import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  buildAsaasLiveKitDefaults,
  attachAsaasLiveKitHooks,
} from '../livekit/asaasLivekitBridges'

const notifyMock = vi.fn().mockResolvedValue({ success: true })
const registerEventMock = vi.fn().mockResolvedValue({ success: true })

vi.mock('@bunyaan/payload-realtime/dispatcher/notify', () => ({
  notify: (...args: unknown[]) => notifyMock(...args),
}))

vi.mock('@bunyaan/payload-gamifications', () => ({
  GamificationEngine: {
    registerEvent: (...args: unknown[]) => registerEventMock(...args),
  },
}))

describe('asaasLivekitBridges', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('dispatches realtime incoming call alert via onCallInitiated', async () => {
    const defaults = buildAsaasLiveKitDefaults()
    const payload = {} as any

    await defaults.hooks?.onCallInitiated?.({
      payload,
      callId: 'call_abc',
      roomSlug: 'call_abc',
      callerUserId: 'u1',
      callerName: 'Alice',
      calleeUserId: 'u2',
      callType: 'video',
    })

    expect(notifyMock).toHaveBeenCalledTimes(1)
    expect(notifyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'LIVEKIT_INCOMING_CALL',
        recipients: { userIds: ['u2'] },
        channels: ['realtime', 'alert'],
      }),
    )
  })

  it('registers gamification live_session_attended only when duration >= 30s', async () => {
    const defaults = buildAsaasLiveKitDefaults()
    const payload = {} as any

    await defaults.hooks?.onSessionEnded?.({
      payload,
      roomId: 'r1',
      livekitRoomName: 'room-1',
      userId: 'u2',
      participantIdentity: 'user_u2',
      durationSeconds: 15,
    })
    expect(registerEventMock).not.toHaveBeenCalled()

    await defaults.hooks?.onSessionEnded?.({
      payload,
      roomId: 'r1',
      livekitRoomName: 'room-1',
      userId: 'u2',
      participantIdentity: 'user_u2',
      durationSeconds: 95,
    })
    expect(registerEventMock).toHaveBeenCalledTimes(1)
    expect(registerEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u2',
        activityKey: 'live_session_attended',
        value: 1,
      }),
    )
  })

  it('creates a private live-room idempotently when a reservation is confirmed', async () => {
    const config: any = {
      collections: [{ slug: 'reservations', hooks: {} }],
    }

    attachAsaasLiveKitHooks(config)
    const hook = config.collections[0].hooks.afterChange[0]

    const findMock = vi
      .fn()
      .mockResolvedValueOnce({ totalDocs: 0, docs: [] })
      .mockResolvedValueOnce({ totalDocs: 1, docs: [{ id: 'existing-room' }] })
    const createMock = vi.fn().mockResolvedValue({ id: 'new-room' })

    const req = { payload: { find: findMock, create: createMock } }
    const doc = {
      id: 'res_123',
      status: 'confirmed',
      customer: 'user_cust',
      resource: { user: 'user_staff' },
    }

    // First transition to confirmed -> creates room
    await hook({ doc, previousDoc: { status: 'pending' }, req })
    expect(createMock).toHaveBeenCalledTimes(1)
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'live-rooms',
        overrideAccess: true,
        data: expect.objectContaining({
          roomType: 'call',
          access: 'members_only',
          host: 'user_staff',
          presenters: ['user_cust'],
          integration: { reservation: 'res_123' },
        }),
      }),
    )

    // Already exists -> idempotent no-op
    await hook({ doc, previousDoc: { status: 'pending' }, req })
    expect(createMock).toHaveBeenCalledTimes(1)

    // No status transition -> no-op
    await hook({ doc, previousDoc: { status: 'confirmed' }, req })
    expect(findMock).toHaveBeenCalledTimes(2)
  })

  it('registers gamification live_super_chat via onSuperChatSent', async () => {
    const defaults = buildAsaasLiveKitDefaults()
    const payload = {} as any

    await defaults.hooks?.onSuperChatSent?.({
      payload,
      roomId: 'r1',
      livekitRoomName: 'room-1',
      userId: 'u2',
      amount: 20,
      currency: 'USD',
      text: 'Nice!',
      superChatId: 'sc_1',
    })

    expect(registerEventMock).toHaveBeenCalledTimes(1)
    expect(registerEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u2',
        activityKey: 'live_super_chat',
        value: 20,
        metadata: expect.objectContaining({
          currency: 'USD',
          superChatId: 'sc_1',
        }),
      }),
    )
  })
})
