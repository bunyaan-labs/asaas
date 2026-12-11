import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cancelProposal } from '../cancelProposal'
import { rescheduleProposal } from '../rescheduleProposal'

// ---------------------------------------------------------------------------
// Mock setup
// ---------------------------------------------------------------------------

vi.mock('../notifyProposalEvent.service', () => ({
  notifyProposalEvent: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../../trust/stateMachine', () => ({
  transitionProposal: vi.fn(),
}))

vi.mock('../../plugin/options', () => ({
  getAIPluginOptions: vi.fn(() => ({
    isAdmin: (user: unknown) => (user as { role?: string })?.role === 'admin',
    canUseAI: () => true,
    scheduling: {
      queue: 'ai',
      maxHorizonDays: 90,
      reminderMinutesBefore: 15,
    },
  })),
}))

const mockProposal = {
  id: 'proposal-1',
  shortId: 'ABC123',
  title: 'Test Proposal',
  state: 'scheduled',
  operation: 'update',
  targetCollection: 'products',
  items: [],
  approvedBy: 'user-1',
  scheduledFor: new Date(Date.now() + 3600000).toISOString(),
  jobId: 'job-1',
  reminderJobId: 'reminder-job-1',
  timeline: [],
}

const mockApprover = {
  id: 'user-1',
  email: 'approver@example.com',
  name: 'Approver',
  role: 'admin',
}

const mockAdmin = {
  id: 'admin-1',
  email: 'admin@example.com',
  name: 'Admin',
  role: 'admin',
}

const mockNonApprover = {
  id: 'user-2',
  email: 'other@example.com',
  name: 'Other User',
  role: 'editor',
}

// ---------------------------------------------------------------------------
// Tests: cancelProposal
// ---------------------------------------------------------------------------

describe('cancelProposal', () => {
  let mockPayload: {
    findByID: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
    jobs: { cancelByID: ReturnType<typeof vi.fn> }
  }
  let mockTransitionProposal: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    vi.clearAllMocks()

    mockPayload = {
      findByID: vi.fn(),
      update: vi.fn(),
      jobs: {
        cancelByID: vi.fn().mockResolvedValue(undefined),
      },
    }

    // Get the mock from the module
    const stateMachine = await vi.importMock<typeof import('../../trust/stateMachine')>(
      '../../trust/stateMachine',
    )
    mockTransitionProposal = stateMachine.transitionProposal as unknown as ReturnType<typeof vi.fn>
    mockTransitionProposal.mockReset()
  })

  it('should return error if proposal is not found', async () => {
    mockPayload.findByID.mockResolvedValueOnce(null)

    const result = await cancelProposal({
      payload: mockPayload as any,
      proposalId: 'non-existent',
      actor: mockApprover,
    })

    expect(result.ok).toBe(false)
    expect(result.error).toBe('Proposal not found')
  })

  it('should return error if proposal is not in scheduled state', async () => {
    mockPayload.findByID.mockResolvedValueOnce({ ...mockProposal, state: 'applied' })

    const result = await cancelProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockApprover,
    })

    expect(result.ok).toBe(false)
    expect(result.error).toContain('not scheduled')
  })

  it('should return error if actor is not approver or admin', async () => {
    mockPayload.findByID.mockResolvedValueOnce(mockProposal)

    const result = await cancelProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockNonApprover,
    })

    expect(result.ok).toBe(false)
    expect(result.error).toContain('Only the approver or an admin')
  })

  it('should cancel proposal when actor is the approver', async () => {
    mockPayload.findByID.mockResolvedValueOnce(mockProposal)
    mockTransitionProposal.mockResolvedValueOnce({ ...mockProposal, state: 'cancelled' })

    const result = await cancelProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockApprover,
    })

    expect(result.ok).toBe(true)
    expect(mockTransitionProposal).toHaveBeenCalledWith(
      mockPayload,
      'proposal-1',
      ['scheduled'],
      'cancelled',
    )
  })

  it('should cancel proposal when actor is an admin', async () => {
    mockPayload.findByID.mockResolvedValueOnce(mockProposal)
    mockTransitionProposal.mockResolvedValueOnce({ ...mockProposal, state: 'cancelled' })

    const result = await cancelProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockAdmin,
    })

    expect(result.ok).toBe(true)
  })

  it('should attempt to cancel associated jobs', async () => {
    mockPayload.findByID.mockResolvedValueOnce(mockProposal)
    mockTransitionProposal.mockResolvedValueOnce({ ...mockProposal, state: 'cancelled' })

    await cancelProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockApprover,
    })

    expect(mockPayload.jobs.cancelByID).toHaveBeenCalledWith({ id: 'job-1' })
    expect(mockPayload.jobs.cancelByID).toHaveBeenCalledWith({ id: 'reminder-job-1' })
  })
})

// ---------------------------------------------------------------------------
// Tests: rescheduleProposal
// ---------------------------------------------------------------------------

describe('rescheduleProposal', () => {
  let mockPayload: {
    findByID: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
    jobs: {
      cancelByID: ReturnType<typeof vi.fn>
      queue: ReturnType<typeof vi.fn>
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()

    mockPayload = {
      findByID: vi.fn(),
      update: vi.fn(),
      jobs: {
        cancelByID: vi.fn().mockResolvedValue(undefined),
        queue: vi.fn().mockResolvedValue({ id: 'new-job-id' }),
      },
    }

    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-06-15T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should return error if proposal is not found', async () => {
    mockPayload.findByID.mockResolvedValueOnce(null)

    const result = await rescheduleProposal({
      payload: mockPayload as any,
      proposalId: 'non-existent',
      actor: mockApprover,
      newScheduledFor: '2024-06-15T14:00:00Z',
      timezone: 'UTC',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toBe('Proposal not found')
  })

  it('should return error if proposal is not in scheduled state', async () => {
    mockPayload.findByID.mockResolvedValueOnce({ ...mockProposal, state: 'applied' })

    const result = await rescheduleProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockApprover,
      newScheduledFor: '2024-06-15T14:00:00Z',
      timezone: 'UTC',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toContain('not scheduled')
  })

  it('should return error if actor is not approver or admin', async () => {
    mockPayload.findByID.mockResolvedValueOnce(mockProposal)

    const result = await rescheduleProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockNonApprover,
      newScheduledFor: '2024-06-15T14:00:00Z',
      timezone: 'UTC',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toContain('Only the approver or an admin')
  })

  it('should return error for invalid schedule time', async () => {
    mockPayload.findByID.mockResolvedValueOnce(mockProposal)

    const result = await rescheduleProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockApprover,
      newScheduledFor: '2024-06-15T09:00:00Z', // In the past
      timezone: 'UTC',
    })

    expect(result.ok).toBe(false)
    expect(result.error).toContain('past')
  })

  it('should reschedule proposal to new time', async () => {
    mockPayload.findByID
      .mockResolvedValueOnce(mockProposal)
      .mockResolvedValueOnce({ ...mockProposal, requestedBy: 'user-1' })
    mockPayload.update.mockResolvedValue({})

    const result = await rescheduleProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockApprover,
      newScheduledFor: '2024-06-15T14:00:00Z',
      timezone: 'UTC',
    })

    expect(result.ok).toBe(true)
    expect(result.scheduleDisplay).toContain('UTC')
    expect(mockPayload.jobs.cancelByID).toHaveBeenCalled()
    expect(mockPayload.jobs.queue).toHaveBeenCalled()
  })

  it('should update proposal with new job IDs', async () => {
    mockPayload.findByID
      .mockResolvedValueOnce(mockProposal)
      .mockResolvedValueOnce({ ...mockProposal, requestedBy: 'user-1' })
    mockPayload.update.mockResolvedValue({})

    await rescheduleProposal({
      payload: mockPayload as any,
      proposalId: 'proposal-1',
      actor: mockApprover,
      newScheduledFor: '2024-06-15T14:00:00Z',
      timezone: 'UTC',
    })

    expect(mockPayload.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'ai-change-proposals',
        id: 'proposal-1',
        data: expect.objectContaining({
          scheduledFor: '2024-06-15T14:00:00.000Z',
          jobId: 'new-job-id',
        }),
      }),
    )
  })
})
