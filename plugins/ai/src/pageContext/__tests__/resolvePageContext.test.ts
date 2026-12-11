import { describe, expect, it, vi, beforeEach } from 'vitest'

// Mock only-server to allow importing server modules in tests
vi.mock('only-server', () => ({}))

// Mock the knowledge service
vi.mock('../../knowledge/retrieve.service', () => ({
  searchKnowledge: vi.fn().mockResolvedValue([]),
}))

// Mock the data access module
vi.mock('../../access/dataAccess', () => ({
  resolveDataAccess: vi.fn().mockResolvedValue(
    new Map([
      [
        'products',
        {
          slug: 'products',
          kind: 'collection',
          access: 'propose',
          description: 'Product catalog',
          excludeFields: ['internalNotes', 'costPrice'],
          maxItemsPerProposal: 100,
          allowDelete: true,
          supportsDrafts: true,
        },
      ],
    ]),
  ),
}))

import { resolvePageContext, buildLegacyBrief } from '../resolvePageContext.service'
import type { AgentContext } from '../../agent/context'
import type { PageContextV2 } from '../schema'

// Create a minimal mock Payload instance
const mockPayload = {
  config: {
    collections: [
      {
        slug: 'products',
        fields: [
          { name: 'title', type: 'text', required: true },
          { name: 'price', type: 'number' },
          { name: 'internalNotes', type: 'textarea' },
          { name: 'costPrice', type: 'number' },
        ],
        labels: { singular: 'Product', plural: 'Products' },
      },
    ],
    globals: [],
  },
  findByID: vi.fn().mockResolvedValue({
    id: '123',
    title: 'Test Product',
    price: 100,
  }),
} as unknown as Parameters<typeof resolvePageContext>[0]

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
    describe: vi
      .fn()
      .mockResolvedValue('Collection: products\nFields:\ntitle (text, required)\nprice (number)'),
    list: vi.fn().mockResolvedValue(['products']),
  },
  knowledge: {
    search: vi.fn().mockResolvedValue([]),
  },
  audit: {
    toolCall: vi.fn(),
  },
  getProposalStatus: vi.fn(),
}

describe('resolvePageContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('validates and returns PageBrief for valid context', async () => {
    const raw: PageContextV2 = {
      version: 2,
      pathname: '/admin/collections/products/123',
      view: 'edit',
      collection: 'products',
      documentId: '123',
      locale: 'en',
    }

    const result = await resolvePageContext(mockPayload, mockCtx, raw)

    expect(result).not.toBeNull()
    expect(result?.validated.version).toBe(2)
    expect(result?.validated.collection).toBe('products')
    expect(result?.brief.view).toBe('edit')
    expect(result?.brief.summary).toContain('Product')
  })

  it('returns null for invalid context', async () => {
    const raw = {
      version: 1, // Wrong version
      pathname: '/admin',
      view: 'dashboard',
    }

    const result = await resolvePageContext(mockPayload, mockCtx, raw)

    expect(result).toBeNull()
  })

  it('redacts excluded fields from dirtyFields', async () => {
    const raw: PageContextV2 = {
      version: 2,
      pathname: '/admin/collections/products/123',
      view: 'edit',
      collection: 'products',
      documentId: '123',
      form: {
        dirtyFields: [
          { path: 'title', value: 'New Title' },
          { path: 'internalNotes', value: 'Secret notes' },
          { path: 'costPrice', value: 50 },
        ],
      },
    }

    const result = await resolvePageContext(mockPayload, mockCtx, raw)

    expect(result).not.toBeNull()
    const dirtyFields = result?.validated.form?.dirtyFields ?? []

    // title should be unchanged
    const titleField = dirtyFields.find((f) => f.path === 'title')
    expect(titleField?.value).toBe('New Title')

    // internalNotes should be redacted
    const notesField = dirtyFields.find((f) => f.path === 'internalNotes')
    expect(notesField?.value).toBe('[REDACTED]')

    // costPrice should be redacted
    const costField = dirtyFields.find((f) => f.path === 'costPrice')
    expect(costField?.value).toBe('[REDACTED]')
  })

  it('includes document title in brief when available', async () => {
    const raw: PageContextV2 = {
      version: 2,
      pathname: '/admin/collections/products/123',
      view: 'edit',
      collection: 'products',
      documentId: '123',
    }

    const result = await resolvePageContext(mockPayload, mockCtx, raw)

    expect(result?.brief.documentTitle).toBe('Test Product')
  })

  it('handles missing document gracefully', async () => {
    // Mock findByID to throw
    mockPayload.findByID = vi.fn().mockRejectedValue(new Error('Not found'))

    const raw: PageContextV2 = {
      version: 2,
      pathname: '/admin/collections/products/999',
      view: 'edit',
      collection: 'products',
      documentId: '999',
    }

    const result = await resolvePageContext(mockPayload, mockCtx, raw)

    expect(result).not.toBeNull()
    expect(result?.brief.documentTitle).toBeUndefined()

    // Restore mock
    mockPayload.findByID = vi.fn().mockResolvedValue({
      id: '123',
      title: 'Test Product',
      price: 100,
    })
  })

  it('includes unsaved changes warning in brief', async () => {
    const raw: PageContextV2 = {
      version: 2,
      pathname: '/admin/collections/products/123',
      view: 'edit',
      collection: 'products',
      documentId: '123',
      form: {
        dirtyFields: [{ path: 'title', value: 'New Title' }],
      },
    }

    const result = await resolvePageContext(mockPayload, mockCtx, raw)

    expect(result?.brief.hasUnsavedChanges).toBe(true)
    expect(result?.brief.summary).toContain('unsaved')
  })

  it('includes validation errors in brief', async () => {
    const raw: PageContextV2 = {
      version: 2,
      pathname: '/admin/collections/products/123',
      view: 'edit',
      collection: 'products',
      documentId: '123',
      form: {
        validationErrors: [{ path: 'title', message: 'Title is required' }],
      },
    }

    const result = await resolvePageContext(mockPayload, mockCtx, raw)

    expect(result?.brief.hasValidationErrors).toBe(true)
    expect(result?.brief.summary).toContain('Validation')
  })
})

describe('buildLegacyBrief', () => {
  it('builds brief for collection edit', () => {
    const pageContext = {
      collection: 'products',
      documentId: '123',
    }

    const brief = buildLegacyBrief(pageContext)

    expect(brief.view).toBe('edit')
    expect(brief.collection).toBe('products')
    expect(brief.documentId).toBe('123')
    expect(brief.summary).toContain('products')
    expect(brief.summary).toContain('123')
  })

  it('builds brief for collection list', () => {
    const pageContext = {
      collection: 'products',
    }

    const brief = buildLegacyBrief(pageContext)

    expect(brief.view).toBe('list')
    expect(brief.collection).toBe('products')
    expect(brief.documentId).toBeUndefined()
  })

  it('builds brief for global', () => {
    const pageContext = {
      global: 'site-settings',
    }

    const brief = buildLegacyBrief(pageContext)

    expect(brief.view).toBe('global')
    expect(brief.global).toBe('site-settings')
    expect(brief.summary).toContain('site-settings')
  })

  it('builds brief for dashboard', () => {
    const pageContext = {}

    const brief = buildLegacyBrief(pageContext)

    expect(brief.view).toBe('dashboard')
    expect(brief.hasUnsavedChanges).toBe(false)
    expect(brief.hasValidationErrors).toBe(false)
  })
})
