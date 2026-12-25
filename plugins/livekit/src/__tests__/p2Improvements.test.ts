import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { redactTranscriptPII, generateMeetingSummary } from '../services/ai.service'
import { dispatchAgent } from '../services/agent.service'
import { resolveConfig, setResolvedConfig } from '../config'
import { initiateCall } from '../services/call.service'
import { createWebhookEndpoint } from '../endpoints/webhook.endpoint'
import { lkTheme } from '../components/theme'
import { LIVEKIT_STRINGS } from '../components/i18n'
import { livekitPlugin } from '../index'

const createDispatchMock = vi.fn().mockResolvedValue({ id: 'dispatch_123' })
const createRoomMock = vi.fn().mockResolvedValue({ name: 'call_test' })
const receiveWebhookMock = vi.fn()

vi.mock('livekit-server-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('livekit-server-sdk')>()
  return {
    ...actual,
    AgentDispatchClient: vi.fn().mockImplementation(function (this: any) {
      this.createDispatch = createDispatchMock
    }),
    RoomServiceClient: vi.fn().mockImplementation(function (this: any) {
      this.createRoom = createRoomMock
    }),
    WebhookReceiver: vi.fn().mockImplementation(function (this: any) {
      this.receive = receiveWebhookMock
    }),
  }
})

describe('P2 improvements', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setResolvedConfig(
      resolveConfig({
        serverUrl: 'wss://example.livekit.cloud',
        apiKey: 'lk_key',
        apiSecret: 'lk_secret_0123456789abcdef',
        webhookSecret: 'wh_secret',
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('redacts emails and phone numbers from transcripts', () => {
    const raw = 'Contact alice@example.com or call +1 (415) 555-0199; ticket #42 is ready.'
    const redacted = redactTranscriptPII(raw)
    expect(redacted).not.toContain('alice@example.com')
    expect(redacted).not.toContain('555-0199')
    expect(redacted).toContain('[REDACTED_EMAIL]')
    expect(redacted).toContain('[REDACTED_PHONE]')
    expect(redacted).toContain('#42')
  })

  it('handles malformed JSON from OpenAI gracefully in generateMeetingSummary', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'sk-test-key')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'not-valid-json {{{' } }],
        }),
      }),
    )

    const result = await generateMeetingSummary({
      roomTitle: 'Weekly Sync',
      transcript: 'Email bob@test.io about launch',
      durationSeconds: 600,
      participantNames: ['Alice', 'Bob'],
      redactPII: true,
    })

    expect(result.summary).toBe('not-valid-json {{{')
    expect(result.keyDecisions).toEqual([])
    expect(result.actionItems).toEqual([])
    expect(result.locale).toBe('en')
  })

  it('dispatches agents using AgentDispatchClient.createDispatch', async () => {
    await dispatchAgent({
      roomName: 'standup-1',
      agentType: 'transcriber',
      agentName: 'custom-transcriber',
      metadata: { locale: 'ar' },
    })

    expect(createDispatchMock).toHaveBeenCalledTimes(1)
    expect(createDispatchMock).toHaveBeenCalledWith(
      'standup-1',
      'custom-transcriber',
      expect.objectContaining({
        metadata: expect.stringContaining('"type":"transcriber"'),
      }),
    )
  })

  it('respects enabled: false option in livekitPlugin', async () => {
    const out = await livekitPlugin({ enabled: false })({
      collections: [],
      globals: [],
      endpoints: [],
    } as any)
    expect(out.collections).toEqual([])
    expect(out.globals).toEqual([])
    expect(out.endpoints).toEqual([])
  })

  it('invokes hooks.onCallInitiated and hooks.onSessionEnded without failing on errors', async () => {
    const onCallInitiated = vi.fn().mockRejectedValue(new Error('realtime offline'))
    const onSessionEnded = vi.fn().mockResolvedValue(undefined)

    setResolvedConfig(
      resolveConfig({
        serverUrl: 'wss://example.livekit.cloud',
        apiKey: 'lk_key',
        apiSecret: 'lk_secret_0123456789abcdef',
        webhookSecret: 'wh_secret',
        hooks: { onCallInitiated, onSessionEnded },
      }),
    )

    const payload = {
      findGlobal: vi.fn().mockResolvedValue({}),
      create: vi.fn().mockResolvedValue({ id: 'room_1' }),
      find: vi.fn().mockResolvedValue({
        docs: [
          {
            id: 'sess_1',
            room: 'room_1',
            joinedAt: new Date(Date.now() - 120_000).toISOString(),
          },
        ],
      }),
      update: vi.fn().mockResolvedValue({}),
    } as any

    const callRes = await initiateCall({
      callerUserId: 'u1',
      callerName: 'Alice',
      calleeUserId: 'u2',
      callType: 'video',
      payload,
    })

    expect(callRes.callId).toMatch(/^call_/)
    expect(onCallInitiated).toHaveBeenCalledTimes(1)
    expect(onCallInitiated).toHaveBeenCalledWith(
      expect.objectContaining({
        callerUserId: 'u1',
        calleeUserId: 'u2',
        callType: 'video',
      }),
    )

    receiveWebhookMock.mockResolvedValue({
      event: 'participant_left',
      room: { name: 'room_1' },
      participant: { identity: 'user_u2' },
    })

    const [endpoint] = createWebhookEndpoint('/livekit')
    const req = {
      text: async () => JSON.stringify({ event: 'participant_left' }),
      headers: new Headers({ Authorization: 'Bearer valid' }),
      payload,
    } as any

    const res = await endpoint.handler(req)
    expect(res.status).toBe(200)
    expect(onSessionEnded).toHaveBeenCalledTimes(1)
    expect(onSessionEnded).toHaveBeenCalledWith(
      expect.objectContaining({
        livekitRoomName: 'room_1',
        userId: 'u2',
        participantIdentity: 'user_u2',
      }),
    )
  })

  it('defines Asaas CSS variable tokens and EN/AR i18n key parity', () => {
    expect(lkTheme.bg).toContain('--background')
    expect(lkTheme.primary).toContain('--primary')
    expect(lkTheme.surface).toContain('--card')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })
})
