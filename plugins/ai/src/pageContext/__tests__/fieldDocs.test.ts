import { describe, expect, it, vi, beforeEach } from 'vitest'

// Mock only-server to allow importing server modules in tests
vi.mock('only-server', () => ({}))

// Mock the knowledge service
vi.mock('../../knowledge/retrieve.service', () => ({
  searchKnowledge: vi.fn().mockResolvedValue([]),
}))

import { explainField, formatFieldExplanation, type FieldExplanation } from '../fieldDocs'
import type { AgentContext } from '../../agent/context'

// Create a mock Payload instance with realistic field configurations
const mockPayload = {
  config: {
    collections: [
      {
        slug: 'products',
        fields: [
          {
            name: 'title',
            type: 'text',
            required: true,
            label: 'Product Title',
            admin: {
              description: 'The main title displayed on the product page',
            },
          },
          {
            name: 'price',
            type: 'number',
            required: true,
            min: 0,
            max: 999999,
            label: { en: 'Price', ar: 'السعر' },
          },
          {
            name: 'category',
            type: 'select',
            options: [
              { label: 'Electronics', value: 'electronics' },
              { label: 'Clothing', value: 'clothing' },
              { label: 'Food', value: 'food' },
            ],
          },
          {
            name: 'tags',
            type: 'relationship',
            relationTo: 'tags',
            hasMany: true,
          },
          {
            name: 'meta',
            type: 'group',
            fields: [
              {
                name: 'description',
                type: 'textarea',
                label: 'Meta Description',
                max: 160,
                localized: true,
                admin: {
                  description: 'SEO description for search engines (max 160 characters)',
                },
              },
              {
                name: 'keywords',
                type: 'text',
                localized: true,
              },
            ],
          },
          {
            name: 'variants',
            type: 'array',
            fields: [
              { name: 'sku', type: 'text', unique: true },
              { name: 'stock', type: 'number', min: 0, defaultValue: 0 },
            ],
            minRows: 1,
            maxRows: 50,
          },
          {
            name: 'conditionalField',
            type: 'text',
            admin: {
              condition: (data: unknown) =>
                Boolean((data as Record<string, unknown>)?.showConditional),
            },
          },
        ],
      },
    ],
    globals: [
      {
        slug: 'site-settings',
        label: 'Site Settings',
        fields: [
          {
            name: 'siteName',
            type: 'text',
            required: true,
            label: 'Site Name',
          },
          {
            name: 'logo',
            type: 'upload',
            relationTo: 'media',
          },
        ],
      },
    ],
  },
} as unknown as Parameters<typeof explainField>[0]

// Create a minimal mock AgentContext
const mockCtx: AgentContext = {
  user: { id: '1', email: 'admin@example.com', role: 'admin' },
  channel: 'admin',
  conversationId: 'conv-1',
  locale: 'en',
  timezone: 'UTC',
  now: new Date(),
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
    search: vi.fn().mockResolvedValue([]),
  },
  audit: {
    toolCall: vi.fn(),
  },
  getProposalStatus: vi.fn(),
}

describe('explainField', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('explains a simple text field', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'title')

    expect(result).not.toBeNull()
    expect(result?.name).toBe('title')
    expect(result?.type).toBe('text')
    expect(result?.required).toBe(true)
    expect(result?.label).toBe('Product Title')
    expect(result?.description).toBe('The main title displayed on the product page')
  })

  it('explains a number field with constraints', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'price')

    expect(result).not.toBeNull()
    expect(result?.type).toBe('number')
    expect(result?.required).toBe(true)
    expect(result?.min).toBe(0)
    expect(result?.max).toBe(999999)
  })

  it('explains a select field with options', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'category')

    expect(result).not.toBeNull()
    expect(result?.type).toBe('select')
    expect(result?.options).toHaveLength(3)
    expect(result?.options?.[0]).toEqual({ label: 'Electronics', value: 'electronics' })
  })

  it('explains a relationship field with hasMany', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'tags')

    expect(result).not.toBeNull()
    expect(result?.type).toBe('relationship')
    expect(result?.relationTo).toBe('tags')
    expect(result?.hasMany).toBe(true)
  })

  it('explains a nested field in a group', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'meta.description')

    expect(result).not.toBeNull()
    expect(result?.name).toBe('description')
    expect(result?.path).toBe('meta.description')
    expect(result?.type).toBe('textarea')
    expect(result?.max).toBe(160)
    expect(result?.localized).toBe(true)
  })

  it('explains a field in an array', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'variants.sku')

    expect(result).not.toBeNull()
    expect(result?.name).toBe('sku')
    expect(result?.type).toBe('text')
    expect(result?.unique).toBe(true)
  })

  it('explains array field with row constraints', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'variants')

    expect(result).not.toBeNull()
    expect(result?.type).toBe('array')
    expect(result?.minRows).toBe(1)
    expect(result?.maxRows).toBe(50)
  })

  it('explains a field with conditional logic', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'conditionalField')

    expect(result).not.toBeNull()
    expect(result?.condition).toBe(
      'This field has conditional display logic based on other field values.',
    )
  })

  it('explains a global field', async () => {
    const result = await explainField(mockPayload, mockCtx, 'site-settings', 'siteName', true)

    expect(result).not.toBeNull()
    expect(result?.name).toBe('siteName')
    expect(result?.type).toBe('text')
    expect(result?.required).toBe(true)
  })

  it('returns null for non-existent collection', async () => {
    const result = await explainField(mockPayload, mockCtx, 'non-existent', 'field')

    expect(result).toBeNull()
  })

  it('returns null for non-existent field', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'nonExistentField')

    expect(result).toBeNull()
  })

  it('handles localized labels', async () => {
    const result = await explainField(mockPayload, mockCtx, 'products', 'price')

    expect(result).not.toBeNull()
    // Should extract English label from localized object
    expect(result?.label).toBe('Price')
  })
})

describe('formatFieldExplanation', () => {
  it('formats a simple field explanation', () => {
    const explanation: FieldExplanation = {
      name: 'title',
      path: 'title',
      type: 'text',
      required: true,
      label: 'Product Title',
      description: 'The main title',
    }

    const formatted = formatFieldExplanation(explanation)

    expect(formatted).toContain('**Product Title**')
    expect(formatted).toContain('`title`')
    expect(formatted).toContain('Type: text (required)')
    expect(formatted).toContain('Description: The main title')
  })

  it('formats options for select fields', () => {
    const explanation: FieldExplanation = {
      name: 'category',
      path: 'category',
      type: 'select',
      required: false,
      options: [
        { label: 'Electronics', value: 'electronics' },
        { label: 'Clothing', value: 'clothing' },
      ],
    }

    const formatted = formatFieldExplanation(explanation)

    expect(formatted).toContain('Options:')
    expect(formatted).toContain('Electronics (electronics)')
    expect(formatted).toContain('Clothing (clothing)')
  })

  it('formats relationship info', () => {
    const explanation: FieldExplanation = {
      name: 'tags',
      path: 'tags',
      type: 'relationship',
      required: false,
      relationTo: ['tags', 'categories'],
      hasMany: true,
    }

    const formatted = formatFieldExplanation(explanation)

    expect(formatted).toContain('Relates to: tags, categories (multiple)')
  })

  it('formats constraints', () => {
    const explanation: FieldExplanation = {
      name: 'price',
      path: 'price',
      type: 'number',
      required: true,
      min: 0,
      max: 1000,
      unique: true,
      localized: true,
    }

    const formatted = formatFieldExplanation(explanation)

    expect(formatted).toContain('Constraints:')
    expect(formatted).toContain('min: 0')
    expect(formatted).toContain('max: 1000')
    expect(formatted).toContain('unique')
    expect(formatted).toContain('localized')
  })

  it('formats default value', () => {
    const explanation: FieldExplanation = {
      name: 'stock',
      path: 'stock',
      type: 'number',
      required: false,
      defaultValue: 0,
    }

    const formatted = formatFieldExplanation(explanation)

    expect(formatted).toContain('Default: 0')
  })

  it('formats conditional note', () => {
    const explanation: FieldExplanation = {
      name: 'conditionalField',
      path: 'conditionalField',
      type: 'text',
      required: false,
      condition: 'This field has conditional display logic based on other field values.',
    }

    const formatted = formatFieldExplanation(explanation)

    expect(formatted).toContain('Note:')
    expect(formatted).toContain('conditional display logic')
  })

  it('formats related knowledge', () => {
    const explanation: FieldExplanation = {
      name: 'title',
      path: 'title',
      type: 'text',
      required: true,
      relatedKnowledge: [
        { heading: 'Product Titles', content: 'Best practices for writing product titles...' },
      ],
    }

    const formatted = formatFieldExplanation(explanation)

    expect(formatted).toContain('Related documentation:')
    expect(formatted).toContain('Product Titles')
    expect(formatted).toContain('Best practices')
  })

  it('truncates many options', () => {
    const explanation: FieldExplanation = {
      name: 'country',
      path: 'country',
      type: 'select',
      required: false,
      options: Array(15)
        .fill(null)
        .map((_, i) => ({ label: `Country ${i}`, value: `c${i}` })),
    }

    const formatted = formatFieldExplanation(explanation)

    expect(formatted).toContain('+5 more')
  })
})
