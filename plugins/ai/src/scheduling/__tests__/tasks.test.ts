import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ResolvedAIOptions } from '../../plugin/options'
import { aiApplyProposalTask } from '../tasks/aiApplyProposal.task'
import { aiProposalReminderTask } from '../tasks/aiProposalReminder.task'
import { aiExpireProposalsTask } from '../tasks/aiExpireProposals.task'
import { aiCleanupHistoryTask } from '../tasks/aiCleanupHistory.task'
import { dispatchOptionalRealtimeNotification } from '../realtimeNotify'

// ---------------------------------------------------------------------------
// Mock setup
// ---------------------------------------------------------------------------

const mockProposal = {
  id: 'proposal-1',
  shortId: 'ABC123',
  title: 'Test Proposal',
  state: 'scheduled',
  operation: 'update',
  targetCollection: 'products',
  items: [
    {
      documentId: 'doc-1',
      documentTitle: 'Test Product',
      patch: { price: 100 },
      changes: [],
      selected: true,
    },
  ],
  approvedBy: 'user-1',
  scheduledFor: new Date().toISOString(),
  timeline: [],
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
}

const mockUser = {
  id: 'user-1',
  email: 'test@example.com',
  name: 'Test User',
  role: 'admin',
}

const mockPayload = {
  findByID: vi.fn(),
  find: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  collections: {
    'ai-messages': true,
    'ai-audio': true,
  },
}

const mockReq = {
  payload: mockPayload,
}

const mockOpts: ResolvedAIOptions = {
  enabled: true,
  platformName: 'Test Platform',
  usersCollection: 'users',
  isAdmin: (user: unknown) => (user as { role?: string })?.role === 'admin',
  canUseAI: () => true,
  canApprove: () => true,
  providers: [],
  tools: [],
  channels: {},
  knowledge: {},
  trust: {
    proposalTtlMinutes: 30,
    bulkThreshold: 10,
    priceChangeThresholdPercent: 25,
    highRiskRequiresCode: true,
    externalChannelMaxRisk: 'medium',
    undoWindowDays: 7,
    maxToolSteps: 8,
  },
  scheduling: {
    queue: 'ai',
    maxHorizonDays: 90,
    reminderMinutesBefore: 15,
    autoRun: true,
  },
  voice: {
    enabled: true,
    maxSeconds: 120,
    maxBytes: 10 * 1024 * 1024,
  },
  admin: {
    group: 'AI & Copilot',
    launcher: true,
    reviewQueue: true,
  },
  dataAccess: {
    collections: {},
    globals: {},
    denied: [],
  },
  insights: {
    maxScanDocs: 10000,
    maxPoints: 100,
    allowInlineData: false,
  },
  suggestions: {
    proactive: true,
    cacheMinutes: 5,
    digest: {
      enabled: false,
      cron: '0 9 * * *',
    },
  },
  dateDisplay: {
    defaultLocale: 'auto',
    defaultFormat: 'auto',
    preferenceKey: 'admin-date-display',
  },
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('aiApplyProposalTask', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should have the correct slug and label', () => {
    const task = aiApplyProposalTask(mockOpts)

    expect(task.slug).toBe('aiApplyProposal')
    expect(task.label).toBe('AI · Apply approved proposal')
  })

  it('should have retry configuration', () => {
    const task = aiApplyProposalTask(mockOpts)

    expect(task.retries).toEqual({
      attempts: 2,
      backoff: { type: 'exponential', delay: 30_000 },
    })
  })

  it('should skip if proposal is not found', async () => {
    const task = aiApplyProposalTask(mockOpts)
    mockPayload.findByID.mockResolvedValueOnce(null)

    const handler = task.handler as (args: unknown) => Promise<{ output: { status: string } }>
    const result = await handler({
      input: { proposalId: 'non-existent' },
      req: mockReq,
    })

    expect(result.output.status).toBe('skipped:not-found')
  })

  it('should skip if proposal is not in scheduled state', async () => {
    const task = aiApplyProposalTask(mockOpts)
    mockPayload.findByID.mockResolvedValueOnce({ ...mockProposal, state: 'applied' })

    const handler = task.handler as (args: unknown) => Promise<{ output: { status: string } }>
    const result = await handler({
      input: { proposalId: 'proposal-1' },
      req: mockReq,
    })

    expect(result.output.status).toBe('skipped:applied')
  })

  it('should skip cancelled proposals', async () => {
    const task = aiApplyProposalTask(mockOpts)
    mockPayload.findByID.mockResolvedValueOnce({ ...mockProposal, state: 'cancelled' })

    const handler = task.handler as (args: unknown) => Promise<{ output: { status: string } }>
    const result = await handler({
      input: { proposalId: 'proposal-1' },
      req: mockReq,
    })

    expect(result.output.status).toBe('skipped:cancelled')
  })
})

describe('aiProposalReminderTask', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should have the correct slug and label', () => {
    const task = aiProposalReminderTask(mockOpts)

    expect(task.slug).toBe('aiProposalReminder')
    expect(task.label).toBe('AI · Send proposal reminder')
  })

  it('should skip if proposal is not found', async () => {
    const task = aiProposalReminderTask(mockOpts)
    mockPayload.findByID.mockResolvedValueOnce(null)

    const handler = task.handler as (args: unknown) => Promise<{ output: { status: string } }>
    const result = await handler({
      input: { proposalId: 'non-existent' },
      req: mockReq,
    })

    expect(result.output.status).toBe('skipped:not-found')
  })

  it('should skip if proposal is not in scheduled state', async () => {
    const task = aiProposalReminderTask(mockOpts)
    mockPayload.findByID.mockResolvedValueOnce({ ...mockProposal, state: 'cancelled' })

    const handler = task.handler as (args: unknown) => Promise<{ output: { status: string } }>
    const result = await handler({
      input: { proposalId: 'proposal-1' },
      req: mockReq,
    })

    expect(result.output.status).toBe('skipped:cancelled')
  })

  it('should send reminder for scheduled proposals', async () => {
    const task = aiProposalReminderTask(mockOpts)
    mockPayload.findByID.mockResolvedValueOnce(mockProposal)
    mockPayload.update.mockResolvedValueOnce(mockProposal)

    const handler = task.handler as (args: unknown) => Promise<{ output: { status: string } }>
    const result = await handler({
      input: { proposalId: 'proposal-1' },
      req: mockReq,
    })

    expect(result.output.status).toBe('sent')
  })
})

describe('aiExpireProposalsTask', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should have the correct slug and label', () => {
    const task = aiExpireProposalsTask(mockOpts)

    expect(task.slug).toBe('aiExpireProposals')
    expect(task.label).toBe('AI · Expire stale proposals')
  })

  it('should have cron schedule', () => {
    const task = aiExpireProposalsTask(mockOpts)

    expect(task.schedule).toEqual([{ cron: '*/10 * * * *', queue: 'ai' }])
  })

  it('should expire pending proposals past expiresAt', async () => {
    const task = aiExpireProposalsTask(mockOpts)
    const expiredProposal = {
      id: 'proposal-expired',
      state: 'pending',
      expiresAt: new Date(Date.now() - 3600000).toISOString(),
    }

    mockPayload.find.mockResolvedValueOnce({ docs: [expiredProposal] })
    mockPayload.findByID.mockResolvedValueOnce({ ...expiredProposal, timeline: [] })
    mockPayload.update.mockResolvedValueOnce({ ...expiredProposal, state: 'expired' })

    const handler = task.handler as (args: unknown) => Promise<{ output: { expiredCount: number } }>
    const result = await handler({
      input: {},
      req: mockReq,
    })

    expect(result.output.expiredCount).toBe(1)
  })

  it('should return 0 when no proposals to expire', async () => {
    const task = aiExpireProposalsTask(mockOpts)
    mockPayload.find.mockResolvedValueOnce({ docs: [] })

    const handler = task.handler as (args: unknown) => Promise<{ output: { expiredCount: number } }>
    const result = await handler({
      input: {},
      req: mockReq,
    })

    expect(result.output.expiredCount).toBe(0)
  })
})

describe('aiCleanupHistoryTask', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should have the correct slug and label', () => {
    const task = aiCleanupHistoryTask(mockOpts)

    expect(task.slug).toBe('aiCleanupHistory')
    expect(task.label).toBe('AI · Cleanup old messages')
  })

  it('should have daily cron schedule at 3am', () => {
    const task = aiCleanupHistoryTask(mockOpts)

    expect(task.schedule).toEqual([{ cron: '0 3 * * *', queue: 'ai' }])
  })

  it('should delete old messages', async () => {
    const task = aiCleanupHistoryTask(mockOpts)
    const oldMessage = { id: 'msg-1' }

    mockPayload.find
      .mockResolvedValueOnce({ docs: [oldMessage] }) // ai-messages
      .mockResolvedValueOnce({ docs: [] }) // ai-audio
    mockPayload.delete.mockResolvedValue({})

    const handler = task.handler as (
      args: unknown,
    ) => Promise<{ output: { deletedMessages: number; deletedAudioFiles: number } }>
    const result = await handler({
      input: {},
      req: mockReq,
    })

    expect(result.output.deletedMessages).toBe(1)
    expect(mockPayload.delete).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'ai-messages',
        id: 'msg-1',
      }),
    )
  })

  it('should delete unlinked audio files', async () => {
    const task = aiCleanupHistoryTask(mockOpts)
    const unlinkedAudio = { id: 'audio-1' }

    mockPayload.find
      .mockResolvedValueOnce({ docs: [] }) // ai-messages
      .mockResolvedValueOnce({ docs: [unlinkedAudio] }) // ai-audio
    mockPayload.delete.mockResolvedValue({})

    const handler = task.handler as (
      args: unknown,
    ) => Promise<{ output: { deletedMessages: number; deletedAudioFiles: number } }>
    const result = await handler({
      input: {},
      req: mockReq,
    })

    expect(result.output.deletedAudioFiles).toBe(1)
    expect(mockPayload.delete).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'ai-audio',
        id: 'audio-1',
      }),
    )
  })
})

describe('dispatchOptionalRealtimeNotification', () => {
  it('returns false when realtimeNotify is not mounted on payload.config.custom', async () => {
    const sent = await dispatchOptionalRealtimeNotification(
      { config: { custom: {} } },
      {
        event: 'ai.proposal.reminder',
        channels: ['realtime', 'database'],
        recipients: [{ userId: 'user-1' }],
        subject: 'Reminder',
        content: 'Body',
      },
    )

    expect(sent).toBe(false)
  })

  it('invokes payload.config.custom.realtimeNotify with canonical NotifyOptions shape', async () => {
    const realtimeNotify = vi.fn().mockResolvedValue({ success: true })
    const fakePayload = { config: { custom: { realtimeNotify } } }

    const sent = await dispatchOptionalRealtimeNotification(fakePayload, {
      event: 'ai.proposal.scheduled',
      channels: ['realtime', 'database'],
      recipients: [{ userId: 'user-42' }],
      subject: 'Scheduled',
      content: 'Will apply soon',
      cta: { label: 'View proposal', url: '/admin/collections/ai-change-proposals/123' },
    })

    expect(sent).toBe(true)
    expect(realtimeNotify).toHaveBeenCalledWith({
      payload: fakePayload,
      event: 'ai.proposal.scheduled',
      channels: ['realtime', 'database'],
      recipients: [{ userId: 'user-42' }],
      subject: 'Scheduled',
      content: 'Will apply soon',
      cta: {
        url: '/admin/collections/ai-change-proposals/123',
        buttonLabel: 'View proposal',
      },
    })
  })
})
