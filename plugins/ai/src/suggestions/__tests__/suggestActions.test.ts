import { describe, it, expect, vi } from 'vitest'
import { z } from 'zod'
import {
  SuggestedAction,
  suggestActions,
  type SuggestedActionType,
} from '../../agent/tools/core/suggestActions'

describe('SuggestedAction schema', () => {
  describe('valid actions', () => {
    it('accepts valid prompt action', () => {
      const action = {
        kind: 'prompt' as const,
        label: 'Show orders',
        prompt: 'Show me all pending orders',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(action)
    })

    it('accepts valid navigate action', () => {
      const action = {
        kind: 'navigate' as const,
        label: 'Open Products',
        href: '/admin/collections/products',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(action)
    })

    it('accepts valid openProposal action', () => {
      const action = {
        kind: 'openProposal' as const,
        label: 'Review Proposal',
        proposalId: 'prop-123-abc',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
      expect(result.data).toEqual(action)
    })
  })

  describe('actions array constraints', () => {
    it('rejects actions array with less than 1 item', () => {
      const schema = z.object({
        actions: z.array(SuggestedAction).min(1).max(4),
      })

      const result = schema.safeParse({ actions: [] })

      expect(result.success).toBe(false)
      if (!result.success) {
        // Zod v4 uses ">=1" format
        expect(result.error.issues[0].message).toMatch(/>=1|least 1|minimum/)
      }
    })

    it('rejects actions array with more than 4 items', () => {
      const schema = z.object({
        actions: z.array(SuggestedAction).min(1).max(4),
      })

      const actions: SuggestedActionType[] = [
        { kind: 'prompt', label: 'Action 1', prompt: 'Do 1' },
        { kind: 'prompt', label: 'Action 2', prompt: 'Do 2' },
        { kind: 'prompt', label: 'Action 3', prompt: 'Do 3' },
        { kind: 'prompt', label: 'Action 4', prompt: 'Do 4' },
        { kind: 'prompt', label: 'Action 5', prompt: 'Do 5' },
      ]

      const result = schema.safeParse({ actions })

      expect(result.success).toBe(false)
      if (!result.success) {
        // Zod v4 uses "<=4" format
        expect(result.error.issues[0].message).toMatch(/<=4|most 4|maximum/)
      }
    })

    it('accepts actions array with exactly 1 item', () => {
      const schema = z.object({
        actions: z.array(SuggestedAction).min(1).max(4),
      })

      const result = schema.safeParse({
        actions: [{ kind: 'prompt', label: 'Single action', prompt: 'Do it' }],
      })

      expect(result.success).toBe(true)
    })

    it('accepts actions array with exactly 4 items', () => {
      const schema = z.object({
        actions: z.array(SuggestedAction).min(1).max(4),
      })

      const actions: SuggestedActionType[] = [
        { kind: 'prompt', label: 'Action 1', prompt: 'Do 1' },
        { kind: 'navigate', label: 'Action 2', href: '/admin/page' },
        { kind: 'openProposal', label: 'Action 3', proposalId: 'p1' },
        { kind: 'prompt', label: 'Action 4', prompt: 'Do 4' },
      ]

      const result = schema.safeParse({ actions })

      expect(result.success).toBe(true)
      expect(result.data?.actions).toHaveLength(4)
    })
  })

  describe('label constraints', () => {
    it('rejects labels longer than 48 characters', () => {
      const longLabel = 'A'.repeat(49)
      const action = {
        kind: 'prompt' as const,
        label: longLabel,
        prompt: 'Test prompt',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes('label'))).toBe(true)
      }
    })

    it('accepts labels with exactly 48 characters', () => {
      const exactLabel = 'A'.repeat(48)
      const action = {
        kind: 'prompt' as const,
        label: exactLabel,
        prompt: 'Test prompt',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
    })

    it('accepts short labels', () => {
      const action = {
        kind: 'prompt' as const,
        label: 'OK',
        prompt: 'Test',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
    })
  })

  describe('prompt constraints', () => {
    it('rejects prompts longer than 400 characters', () => {
      const longPrompt = 'A'.repeat(401)
      const action = {
        kind: 'prompt' as const,
        label: 'Test',
        prompt: longPrompt,
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes('prompt'))).toBe(true)
      }
    })

    it('accepts prompts with exactly 400 characters', () => {
      const exactPrompt = 'A'.repeat(400)
      const action = {
        kind: 'prompt' as const,
        label: 'Test',
        prompt: exactPrompt,
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
    })

    it('accepts short prompts', () => {
      const action = {
        kind: 'prompt' as const,
        label: 'Test',
        prompt: 'Show orders',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
    })
  })

  describe('navigate href constraints', () => {
    it('rejects href not starting with /admin', () => {
      const action = {
        kind: 'navigate' as const,
        label: 'External Link',
        href: '/collections/products',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes('href'))).toBe(true)
      }
    })

    it('rejects external URLs', () => {
      const action = {
        kind: 'navigate' as const,
        label: 'External',
        href: 'https://example.com/admin',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(false)
    })

    it('rejects relative paths not starting with /admin', () => {
      const action = {
        kind: 'navigate' as const,
        label: 'Products',
        href: 'admin/products', // Missing leading /
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(false)
    })

    it('accepts href starting with /admin', () => {
      const action = {
        kind: 'navigate' as const,
        label: 'Products',
        href: '/admin/collections/products',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
    })

    it('accepts /admin root path', () => {
      const action = {
        kind: 'navigate' as const,
        label: 'Dashboard',
        href: '/admin',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
    })

    it('accepts /admin paths with query strings', () => {
      const action = {
        kind: 'navigate' as const,
        label: 'Pending Orders',
        href: '/admin/collections/orders?where[status][equals]=pending',
      }

      const result = SuggestedAction.safeParse(action)

      expect(result.success).toBe(true)
    })
  })

  describe('admin channel restriction', () => {
    it('isAvailable returns true for admin channel', () => {
      const mockCtx = {
        channel: 'admin' as const,
        user: { id: '1', email: 'admin@example.com', role: 'admin' },
        conversationId: 'conv-1',
        locale: 'en' as const,
        timezone: 'UTC',
        now: new Date(),
        read: {} as any,
        propose: {} as any,
        schema: {} as any,
        knowledge: {} as any,
        audit: {} as any,
        getProposalStatus: vi.fn(),
      }

      expect(suggestActions.isAvailable?.(mockCtx)).toBe(true)
    })

    it('isAvailable returns false for whatsapp channel', () => {
      const mockCtx = {
        channel: 'whatsapp' as const,
        user: { id: '1', email: 'admin@example.com', role: 'admin' },
        conversationId: 'conv-1',
        locale: 'en' as const,
        timezone: 'UTC',
        now: new Date(),
        read: {} as any,
        propose: {} as any,
        schema: {} as any,
        knowledge: {} as any,
        audit: {} as any,
        getProposalStatus: vi.fn(),
      }

      expect(suggestActions.isAvailable?.(mockCtx)).toBe(false)
    })

    it('isAvailable returns false for telegram channel', () => {
      const mockCtx = {
        channel: 'telegram' as const,
        user: { id: '1', email: 'admin@example.com', role: 'admin' },
        conversationId: 'conv-1',
        locale: 'en' as const,
        timezone: 'UTC',
        now: new Date(),
        read: {} as any,
        propose: {} as any,
        schema: {} as any,
        knowledge: {} as any,
        audit: {} as any,
        getProposalStatus: vi.fn(),
      }

      expect(suggestActions.isAvailable?.(mockCtx)).toBe(false)
    })

    it('isAvailable returns false for mcp channel', () => {
      const mockCtx = {
        channel: 'mcp' as const,
        user: { id: '1', email: 'admin@example.com', role: 'admin' },
        conversationId: 'conv-1',
        locale: 'en' as const,
        timezone: 'UTC',
        now: new Date(),
        read: {} as any,
        propose: {} as any,
        schema: {} as any,
        knowledge: {} as any,
        audit: {} as any,
        getProposalStatus: vi.fn(),
      }

      expect(suggestActions.isAvailable?.(mockCtx)).toBe(false)
    })
  })

  describe('safety rule: schema only allows prompt/navigate/openProposal', () => {
    it('does not accept apply kind in schema', () => {
      // Attempt to parse an action with 'apply' kind
      const invalidAction = {
        kind: 'apply',
        label: 'Apply Change',
        proposalId: 'prop-123',
      }

      const result = SuggestedAction.safeParse(invalidAction)

      expect(result.success).toBe(false)
      if (!result.success) {
        // Should fail because 'apply' is not a valid discriminator value
        expect(result.error.issues[0].message).toContain('Invalid discriminator value')
      }
    })

    it('does not accept execute kind in schema', () => {
      const invalidAction = {
        kind: 'execute',
        label: 'Execute',
        action: 'some-action',
      }

      const result = SuggestedAction.safeParse(invalidAction)

      expect(result.success).toBe(false)
    })

    it('does not accept unknown kinds', () => {
      const invalidAction = {
        kind: 'dangerous',
        label: 'Danger',
        payload: {},
      }

      const result = SuggestedAction.safeParse(invalidAction)

      expect(result.success).toBe(false)
    })

    it('only accepts the three allowed kinds', () => {
      // Verify the schema only has three options in the discriminated union
      const validKinds = ['prompt', 'navigate', 'openProposal']

      for (const kind of validKinds) {
        let action: Record<string, unknown>
        switch (kind) {
          case 'prompt':
            action = { kind, label: 'Test', prompt: 'Test prompt' }
            break
          case 'navigate':
            action = { kind, label: 'Test', href: '/admin/test' }
            break
          case 'openProposal':
            action = { kind, label: 'Test', proposalId: 'prop-1' }
            break
          default:
            continue
        }

        const result = SuggestedAction.safeParse(action)
        expect(result.success).toBe(true)
      }
    })
  })

  describe('execute function', () => {
    it('returns actions unchanged', async () => {
      const actions: SuggestedActionType[] = [
        { kind: 'prompt', label: 'Test', prompt: 'Test prompt' },
        { kind: 'navigate', label: 'Go', href: '/admin/page' },
      ]

      const mockCtx = {
        channel: 'admin' as const,
        user: { id: '1', email: 'admin@example.com', role: 'admin' },
        conversationId: 'conv-1',
        locale: 'en' as const,
        timezone: 'UTC',
        now: new Date(),
        read: {} as any,
        propose: {} as any,
        schema: {} as any,
        knowledge: {} as any,
        audit: {} as any,
        getProposalStatus: vi.fn(),
      }

      const result = await suggestActions.execute({ actions }, mockCtx)

      expect(result.actions).toEqual(actions)
    })
  })
})

describe('suggestActions tool definition', () => {
  it('has correct name', () => {
    expect(suggestActions.name).toBe('core_suggestActions')
  })

  it('has kind "ui"', () => {
    expect(suggestActions.kind).toBe('ui')
  })

  it('has description', () => {
    expect(suggestActions.description).toBeDefined()
    expect(suggestActions.description.length).toBeGreaterThan(0)
  })

  it('has input schema with actions array', () => {
    const inputSchema = suggestActions.input
    const shape = inputSchema.shape

    expect(shape.actions).toBeDefined()
  })
})
