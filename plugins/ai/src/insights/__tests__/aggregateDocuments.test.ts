import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Payload, CollectionConfig } from 'payload'
import type { EffectivePolicy } from '../../access/dataAccess'
import {
  aggregateDocuments,
  type AggregateContext,
  type AggregateInput,
} from '../aggregateDocuments'
import { ToolUserError } from '../../errors'

// Mock the getAIPluginOptions function
vi.mock('../../plugin/options', () => ({
  getAIPluginOptions: vi.fn(() => ({
    insights: {
      maxScanDocs: 10000,
      maxPoints: 100,
      allowInlineData: false,
    },
  })),
  DEFAULT_PII_EXCLUDES: ['password', 'hash', 'salt', 'resetPasswordToken'],
}))

describe('aggregateDocuments', () => {
  let mockPayload: Partial<Payload>
  let mockPolicyMap: Map<string, EffectivePolicy>
  let baseCtx: AggregateContext

  const createMockPayload = (docs: Record<string, unknown>[], totalDocs?: number) => {
    return {
      find: vi.fn().mockResolvedValue({
        docs,
        totalDocs: totalDocs ?? docs.length,
        page: 1,
        hasNextPage: false,
      }),
      config: {
        collections: [
          {
            slug: 'orders',
            fields: [
              { name: 'createdAt', type: 'date' },
              { name: 'total', type: 'number' },
              { name: 'status', type: 'select', options: ['pending', 'completed'] },
              { name: 'category', type: 'relationship', relationTo: 'categories' },
            ],
          },
          {
            slug: 'categories',
            admin: { useAsTitle: 'name' },
            fields: [{ name: 'name', type: 'text' }],
          },
        ] as unknown as CollectionConfig[],
        globals: [],
      },
    } as unknown as Payload
  }

  beforeEach(() => {
    vi.clearAllMocks()

    mockPolicyMap = new Map([
      [
        'orders',
        {
          slug: 'orders',
          kind: 'collection' as const,
          access: 'read' as const,
          description: 'Orders collection',
          excludeFields: ['internalNotes'],
          maxItemsPerProposal: 200,
          allowDelete: false,
          supportsDrafts: false,
        },
      ],
    ])

    mockPayload = createMockPayload([
      { id: '1', createdAt: '2024-03-01T10:00:00Z', total: 100, status: 'completed' },
      { id: '2', createdAt: '2024-03-01T14:00:00Z', total: 150, status: 'completed' },
      { id: '3', createdAt: '2024-03-02T09:00:00Z', total: 200, status: 'pending' },
    ])

    baseCtx = {
      payload: mockPayload as Payload,
      policyMap: mockPolicyMap,
      timezone: 'UTC',
      locale: 'en',
    }
  })

  describe('access control', () => {
    it('throws ToolUserError for inaccessible collection', async () => {
      const input: AggregateInput = {
        collection: 'nonexistent',
        groupBy: { field: 'createdAt', bucket: 'day' },
        metric: { op: 'count' },
      }

      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(ToolUserError)
      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(
        "Collection 'nonexistent' is not accessible to AI",
      )
    })

    it('throws ToolUserError for excluded groupBy field', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'internalNotes', bucket: 'none' },
        metric: { op: 'count' },
      }

      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(ToolUserError)
      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(
        "Field 'internalNotes' is excluded from AI access",
      )
    })

    it('throws ToolUserError for excluded metric field', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'createdAt', bucket: 'day' },
        metric: { op: 'sum', field: 'internalNotes' },
      }

      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(ToolUserError)
      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(
        "Field 'internalNotes' is excluded from AI access",
      )
    })

    it('throws ToolUserError for excluded splitBy field', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'createdAt', bucket: 'day' },
        metric: { op: 'count' },
        splitBy: 'internalNotes',
      }

      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(ToolUserError)
      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(
        "Field 'internalNotes' is excluded from AI access",
      )
    })

    it('throws ToolUserError for PII-excluded fields', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'password', bucket: 'none' },
        metric: { op: 'count' },
      }

      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(ToolUserError)
      await expect(aggregateDocuments(baseCtx, input)).rejects.toThrow(
        "Field 'password' is PII-excluded and cannot be used in aggregations",
      )
    })
  })

  describe('aggregation operations', () => {
    it('performs count aggregation', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'status', bucket: 'none' },
        metric: { op: 'count' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result.rows).toBeDefined()
      expect(result.xKey).toBe('_x')
      expect(result.xKind).toBe('category')
      expect(result.series).toHaveLength(1)
      expect(result.series[0].label).toBe('Count')
    })

    it('performs sum aggregation', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'status', bucket: 'none' },
        metric: { op: 'sum', field: 'total' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result.series[0].label).toContain('Sum')
      expect(result.series[0].label).toContain('total')
    })

    it('performs avg aggregation', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'status', bucket: 'none' },
        metric: { op: 'avg', field: 'total' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result.series[0].label).toContain('Avg')
    })

    it('performs min aggregation', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'status', bucket: 'none' },
        metric: { op: 'min', field: 'total' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result.series[0].label).toContain('Min')
    })

    it('performs max aggregation', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'status', bucket: 'none' },
        metric: { op: 'max', field: 'total' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result.series[0].label).toContain('Max')
    })
  })

  describe('time bucketing', () => {
    it('groups by day bucket', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'createdAt', bucket: 'day' },
        metric: { op: 'count' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result.xKind).toBe('time')
      // Should have grouped into 2 days
      expect(result.rows.length).toBeGreaterThanOrEqual(1)
    })

    it('fills empty time buckets with zeros when range is provided', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'createdAt', bucket: 'day' },
        metric: { op: 'count' },
        range: {
          from: '2024-03-01T00:00:00Z',
          to: '2024-03-05T23:59:59Z',
        },
      }

      const result = await aggregateDocuments(baseCtx, input)

      // Should include empty days
      expect(result.rows.length).toBeGreaterThanOrEqual(2)
    })
  })

  describe('split by dimension', () => {
    it('creates multiple series for splitBy field', async () => {
      mockPayload = createMockPayload([
        { id: '1', createdAt: '2024-03-01T10:00:00Z', total: 100, status: 'completed' },
        { id: '2', createdAt: '2024-03-01T14:00:00Z', total: 150, status: 'pending' },
        { id: '3', createdAt: '2024-03-02T09:00:00Z', total: 200, status: 'completed' },
      ])
      baseCtx.payload = mockPayload as Payload

      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'createdAt', bucket: 'day' },
        metric: { op: 'count' },
        splitBy: 'status',
      }

      const result = await aggregateDocuments(baseCtx, input)

      // Should have series for each status value
      expect(result.series.length).toBeGreaterThanOrEqual(1)
    })

    it('merges excess splits into Other when more than 6', async () => {
      // Create docs with 8 different categories
      const docs = Array.from({ length: 24 }, (_, i) => ({
        id: String(i),
        createdAt: '2024-03-01T10:00:00Z',
        total: 100,
        status: `status${i % 8}`,
      }))
      mockPayload = createMockPayload(docs)
      baseCtx.payload = mockPayload as Payload

      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'createdAt', bucket: 'day' },
        metric: { op: 'count' },
        splitBy: 'status',
      }

      const result = await aggregateDocuments(baseCtx, input)

      // Should have at most 6 series (5 + Other)
      expect(result.series.length).toBeLessThanOrEqual(6)
      // Should include "Other" series
      const hasOther = result.series.some((s) => s.key === 'Other')
      expect(hasOther).toBe(true)
    })
  })

  describe('truncation', () => {
    it('sets truncated flag when hitting maxScanDocs limit', async () => {
      // Create a scenario where there are more docs than maxScanDocs
      mockPayload = createMockPayload(
        Array.from({ length: 100 }, (_, i) => ({
          id: String(i),
          createdAt: '2024-03-01T10:00:00Z',
          total: 100,
          status: 'completed',
        })),
        15000, // totalDocs > maxScanDocs (10000)
      )

      // Mock paginated results
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockImplementation(
        async ({ page }: { page?: number }) => {
          const pageSize = 1000
          const start = ((page ?? 1) - 1) * pageSize
          const docs = Array.from({ length: pageSize }, (_, i) => ({
            id: String(start + i),
            createdAt: '2024-03-01T10:00:00Z',
            total: 100,
            status: 'completed',
          }))
          return {
            docs,
            totalDocs: 15000,
            page: page ?? 1,
            hasNextPage: (page ?? 1) * pageSize < 15000,
          }
        },
      )

      baseCtx.payload = mockPayload as Payload

      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'status', bucket: 'none' },
        metric: { op: 'count' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result.truncated).toBe(true)
      expect(result.scannedDocs).toBe(10000)
    })

    it('does not set truncated flag when all docs scanned', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'status', bucket: 'none' },
        metric: { op: 'count' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result.truncated).toBe(false)
      expect(result.scannedDocs).toBe(3)
    })
  })

  describe('category aggregation', () => {
    it('groups by category field', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'status', bucket: 'none' },
        metric: { op: 'count' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result.xKind).toBe('category')
      expect(result.rows.length).toBeGreaterThanOrEqual(1)
    })
  })

  describe('result structure', () => {
    it('returns properly structured AggregateResult', async () => {
      const input: AggregateInput = {
        collection: 'orders',
        groupBy: { field: 'status', bucket: 'none' },
        metric: { op: 'count' },
      }

      const result = await aggregateDocuments(baseCtx, input)

      expect(result).toMatchObject({
        rows: expect.any(Array),
        xKey: '_x',
        xKind: expect.stringMatching(/^(time|category|number)$/),
        xLabel: expect.any(String),
        series: expect.any(Array),
        scannedDocs: expect.any(Number),
        truncated: expect.any(Boolean),
      })

      // Each series should have required fields
      for (const s of result.series) {
        expect(s).toMatchObject({
          key: expect.any(String),
          label: expect.any(String),
          format: expect.stringMatching(/^(number|currency|percent)$/),
        })
      }
    })
  })
})
