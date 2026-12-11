import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Payload } from 'payload'
import type { AgentContext } from '../../agent/context'

// Mock only-server
vi.mock('only-server', () => ({}))

// Mock computeSuggestions
vi.mock('../computeSuggestions', () => ({
  computeSuggestions: vi.fn(),
}))

import { getSuggestions, executeGetSuggestions } from '../../agent/tools/core/getSuggestions'
import { computeSuggestions } from '../computeSuggestions'

describe('getSuggestions tool', () => {
  describe('tool definition', () => {
    it('has correct name', () => {
      expect(getSuggestions.name).toBe('core_getSuggestions')
    })

    it('has kind "read"', () => {
      expect(getSuggestions.kind).toBe('read')
    })

    it('has description', () => {
      expect(getSuggestions.description).toBeDefined()
      expect(getSuggestions.description.length).toBeGreaterThan(0)
    })

    it('has input schema with pageContext and limit', () => {
      const inputSchema = getSuggestions.input
      const shape = inputSchema.shape

      expect(shape.pageContext).toBeDefined()
      expect(shape.limit).toBeDefined()
    })
  })

  describe('execute', () => {
    it('returns marker requiring payload with input', async () => {
      const mockCtx: Partial<AgentContext> = {
        pageContext: { collection: 'products' },
      }

      const result = await getSuggestions.execute(
        { pageContext: { collection: 'orders' }, limit: 5 },
        mockCtx as AgentContext,
      )

      expect(result._requiresPayload).toBe(true)
      expect(result.input.pageContext).toEqual({ collection: 'orders' })
      expect(result.input.limit).toBe(5)
    })

    it('falls back to ctx.pageContext when not provided in input', async () => {
      const mockCtx: Partial<AgentContext> = {
        pageContext: { collection: 'products', documentId: 'doc-1' },
      }

      const result = await getSuggestions.execute({}, mockCtx as AgentContext)

      expect(result._requiresPayload).toBe(true)
      expect(result.input.pageContext).toEqual({ collection: 'products', documentId: 'doc-1' })
    })
  })
})

describe('executeGetSuggestions', () => {
  let mockPayload: Partial<Payload>
  let mockCtx: AgentContext

  beforeEach(() => {
    vi.clearAllMocks()

    mockPayload = {
      find: vi.fn(),
      config: {
        collections: [],
        globals: [],
      },
    } as unknown as Payload

    mockCtx = {
      user: { id: 'user-1', email: 'admin@example.com', role: 'admin' },
      channel: 'admin',
      conversationId: 'conv-1',
      locale: 'en',
      timezone: 'UTC',
      now: new Date(),
      pageContext: { collection: 'products' },
      read: {
        find: vi.fn(),
        findByID: vi.fn(),
        count: vi.fn(),
        findGlobal: vi.fn(),
        aggregate: vi.fn(),
      },
      propose: {
        update: vi.fn(),
        create: vi.fn(),
        delete_: vi.fn(),
        publish: vi.fn(),
        cancel: vi.fn(),
      },
      schema: {
        describe: vi.fn(),
        list: vi.fn(),
      },
      knowledge: {
        search: vi.fn(),
      },
      audit: {
        toolCall: vi.fn(),
      },
      getProposalStatus: vi.fn(),
    }
  })

  describe('returns computed suggestions', () => {
    it('returns suggestions with count and formatted data', async () => {
      const mockSuggestions = [
        {
          key: 'ecommerce.lowStock',
          severity: 'warning' as const,
          title: { en: '5 products low on stock', ar: '5 منتجات منخفضة المخزون' },
          evidence: {
            count: 5,
            ids: ['p1', 'p2', 'p3', 'p4', 'p5'],
            sample: [
              { id: 'p1', label: 'Product 1' },
              { id: 'p2', label: 'Product 2' },
              { id: 'p3', label: 'Product 3' },
              { id: 'p4', label: 'Product 4' },
            ],
          },
          scope: { collection: 'products' },
          action: {
            prompt: 'Show low stock products',
            href: '/admin/collections/products?where[stock][less_than]=10',
          },
        },
        {
          key: 'ai.pendingProposals',
          severity: 'info' as const,
          title: { en: '2 proposals pending', ar: 'اقتراحان معلقان' },
          evidence: { count: 2 },
          scope: { collection: 'ai-proposals' },
          action: { prompt: 'Show pending proposals' },
        },
      ]

      vi.mocked(computeSuggestions).mockResolvedValue(mockSuggestions)

      const result = await executeGetSuggestions(mockPayload as Payload, mockCtx, {})

      expect(result.success).toBe(true)
      expect(result.count).toBe(2)
      expect(result.suggestions).toHaveLength(2)

      // Check first suggestion format
      expect(result.suggestions[0]).toMatchObject({
        key: 'ecommerce.lowStock',
        severity: 'warning',
        title: { en: '5 products low on stock', ar: '5 منتجات منخفضة المخزون' },
        evidence: {
          count: 5,
          sample: expect.any(Array),
        },
        scope: { collection: 'products' },
        action: {
          prompt: 'Show low stock products',
          href: '/admin/collections/products?where[stock][less_than]=10',
        },
      })

      // Sample should be limited to 3
      expect(result.suggestions[0]!.evidence.sample!.length).toBeLessThanOrEqual(3)
    })

    it('passes user to computeSuggestions', async () => {
      vi.mocked(computeSuggestions).mockResolvedValue([])

      await executeGetSuggestions(mockPayload as Payload, mockCtx, {})

      expect(computeSuggestions).toHaveBeenCalledWith(mockPayload, mockCtx.user, expect.any(Object))
    })
  })

  describe('respects page context filter', () => {
    it('passes pageContext from input', async () => {
      vi.mocked(computeSuggestions).mockResolvedValue([])

      await executeGetSuggestions(mockPayload as Payload, mockCtx, {
        pageContext: { collection: 'orders' },
      })

      expect(computeSuggestions).toHaveBeenCalledWith(
        mockPayload,
        mockCtx.user,
        expect.objectContaining({
          pageContext: { collection: 'orders' },
        }),
      )
    })

    it('falls back to ctx.pageContext when not in input', async () => {
      vi.mocked(computeSuggestions).mockResolvedValue([])

      await executeGetSuggestions(mockPayload as Payload, mockCtx, {})

      expect(computeSuggestions).toHaveBeenCalledWith(
        mockPayload,
        mockCtx.user,
        expect.objectContaining({
          pageContext: { collection: 'products' },
        }),
      )
    })

    it('passes global context', async () => {
      vi.mocked(computeSuggestions).mockResolvedValue([])

      await executeGetSuggestions(mockPayload as Payload, mockCtx, {
        pageContext: { global: 'site-settings' },
      })

      expect(computeSuggestions).toHaveBeenCalledWith(
        mockPayload,
        mockCtx.user,
        expect.objectContaining({
          pageContext: { global: 'site-settings' },
        }),
      )
    })
  })

  describe('respects limit parameter', () => {
    it('passes limit to computeSuggestions', async () => {
      vi.mocked(computeSuggestions).mockResolvedValue([])

      await executeGetSuggestions(mockPayload as Payload, mockCtx, { limit: 5 })

      expect(computeSuggestions).toHaveBeenCalledWith(
        mockPayload,
        mockCtx.user,
        expect.objectContaining({
          limit: 5,
        }),
      )
    })

    it('works without limit (uses default)', async () => {
      vi.mocked(computeSuggestions).mockResolvedValue([])

      await executeGetSuggestions(mockPayload as Payload, mockCtx, {})

      expect(computeSuggestions).toHaveBeenCalledWith(
        mockPayload,
        mockCtx.user,
        expect.objectContaining({
          limit: undefined,
        }),
      )
    })
  })

  describe('handles empty suggestions', () => {
    it('returns success message when no suggestions', async () => {
      vi.mocked(computeSuggestions).mockResolvedValue([])

      const result = await executeGetSuggestions(mockPayload as Payload, mockCtx, {})

      expect(result.success).toBe(true)
      expect(result.message).toBe('No suggestions at this time. Everything looks good!')
      expect(result.suggestions).toEqual([])
    })

    it('does not include count when empty', async () => {
      vi.mocked(computeSuggestions).mockResolvedValue([])

      const result = await executeGetSuggestions(mockPayload as Payload, mockCtx, {})

      expect(result.count).toBeUndefined()
    })
  })

  describe('sample truncation', () => {
    it('limits sample to 3 items in response', async () => {
      const mockSuggestions = [
        {
          key: 'test.signal',
          severity: 'info' as const,
          title: { en: 'Test', ar: 'اختبار' },
          evidence: {
            count: 10,
            sample: [
              { id: '1', label: 'Item 1' },
              { id: '2', label: 'Item 2' },
              { id: '3', label: 'Item 3' },
              { id: '4', label: 'Item 4' },
              { id: '5', label: 'Item 5' },
            ],
          },
          scope: {},
          action: {},
        },
      ]

      vi.mocked(computeSuggestions).mockResolvedValue(mockSuggestions)

      const result = await executeGetSuggestions(mockPayload as Payload, mockCtx, {})

      expect(result.suggestions[0]!.evidence.sample).toHaveLength(3)
      expect(result.suggestions[0]!.evidence.sample![0]).toEqual({ id: '1', label: 'Item 1' })
      expect(result.suggestions[0]!.evidence.sample![2]).toEqual({ id: '3', label: 'Item 3' })
    })
  })
})

describe('input validation', () => {
  it('validates pageContext structure', () => {
    const schema = getSuggestions.input

    // Valid pageContext
    const validResult = schema.safeParse({
      pageContext: { collection: 'products' },
    })
    expect(validResult.success).toBe(true)

    // Invalid pageContext (extra property is stripped by default)
    const withExtra = schema.safeParse({
      pageContext: { collection: 'products', invalid: 'field' },
    })
    expect(withExtra.success).toBe(true)
  })

  it('validates limit range', () => {
    const schema = getSuggestions.input

    // Valid limit
    const validResult = schema.safeParse({ limit: 10 })
    expect(validResult.success).toBe(true)

    // Min limit
    const minResult = schema.safeParse({ limit: 1 })
    expect(minResult.success).toBe(true)

    // Max limit
    const maxResult = schema.safeParse({ limit: 20 })
    expect(maxResult.success).toBe(true)

    // Below min
    const belowMin = schema.safeParse({ limit: 0 })
    expect(belowMin.success).toBe(false)

    // Above max
    const aboveMax = schema.safeParse({ limit: 21 })
    expect(aboveMax.success).toBe(false)

    // Non-integer
    const nonInt = schema.safeParse({ limit: 5.5 })
    expect(nonInt.success).toBe(false)
  })

  it('allows empty input', () => {
    const schema = getSuggestions.input

    const result = schema.safeParse({})
    expect(result.success).toBe(true)
  })
})
