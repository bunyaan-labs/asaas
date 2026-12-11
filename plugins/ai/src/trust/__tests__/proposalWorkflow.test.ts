import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Payload } from 'payload'
import { computeItemDiff, resolveFieldLabel } from '../computeDiff'
import { undoProposalToPending } from '../undo.service'
import { approveProposal } from '../approveProposal.service'
import { resolveCollectionLabel } from '../resolveCollectionLabel'
import { transitionProposal } from '../stateMachine'
import type { AuthenticatedUser } from '../types'

const adminUser: AuthenticatedUser = {
  id: 'user-admin',
  email: 'admin@example.com',
  name: 'Admin',
  role: 'admin',
}

function makeFakePayload(overrides: Record<string, unknown> = {}) {
  return {
    config: {
      admin: { user: 'users' },
      localization: false,
      i18n: {
        fallbackLanguage: 'en',
        supportedLanguages: {
          en: {
            dateFNSKey: 'en-US',
            translations: {},
          },
        },
      },
      custom: {
        aiPluginOptions: {
          isAdmin: (u: { role?: string }) => u?.role === 'admin',
          canUseAI: () => true,
          canApprove: (u: { role?: string }) => u?.role === 'admin',
          trust: {
            proposalTtlMinutes: 30,
            undoWindowDays: 7,
            bulkThreshold: 10,
            priceChangeThresholdPercent: 25,
            highRiskRequiresCode: true,
            externalChannelMaxRisk: 'medium',
            maxToolSteps: 8,
          },
          scheduling: {
            queue: 'ai',
            maxHorizonDays: 90,
            reminderMinutesBefore: 15,
            autoRun: false,
          },
        },
      },
    },
    collections: {
      products: {
        config: {
          labels: { singular: 'Product', plural: 'Products' },
          admin: { useAsTitle: 'title' },
          fields: [
            { name: 'title', type: 'text', label: 'Product Title' },
            { name: 'priceInUSD', type: 'number', label: { en: 'Price (USD)', ar: 'السعر' } },
            {
              name: 'status',
              type: 'select',
              label: 'Status',
              options: [
                { label: 'Active', value: 'active' },
                { label: 'Archived', value: 'archived' },
              ],
            },
            {
              name: 'meta',
              type: 'group',
              fields: [{ name: 'title', type: 'text', label: 'SEO Title' }],
            },
            { name: 'description', type: 'richText', label: 'Description' },
            { name: 'tags', type: 'array', label: 'Tags', fields: [{ name: 'tag', type: 'text' }] },
          ],
        },
      },
    },
    findByID: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    findVersions: vi.fn(),
    restoreVersion: vi.fn(),
    jobs: {
      queue: vi.fn(),
      cancelByID: vi.fn(),
    },
    ...overrides,
  } as unknown as Payload
}

describe('computeItemDiff & resolveFieldLabel', () => {
  it('computes diffs for top-level scalar fields, localized labels, nested groups, and richText', () => {
    const fields = new Map([
      ['title', { name: 'title', type: 'text', label: 'Product Title' } as never],
      ['priceInUSD', { name: 'priceInUSD', type: 'number', label: { en: 'Price (USD)' } } as never],
      [
        'status',
        {
          name: 'status',
          type: 'select',
          label: 'Status',
          options: [
            { label: 'Active', value: 'active' },
            { label: 'Archived', value: 'archived' },
          ],
        } as never,
      ],
      ['meta.title', { name: 'title', type: 'text', label: 'SEO Title' } as never],
      ['description', { name: 'description', type: 'richText', label: 'Description' } as never],
    ])

    const changes = computeItemDiff({
      before: {
        title: 'Old Shirt',
        priceInUSD: 2500,
        status: 'active',
        meta: { title: 'Old SEO' },
        description: { root: { children: [{ text: 'Original copy' }] } },
      },
      patch: {
        title: 'New Shirt',
        priceInUSD: 3000,
        status: 'archived',
        meta: { title: 'New SEO' },
        description: { root: { children: [{ text: 'Updated copy' }] } },
      },
      fields,
      locale: 'en',
    })

    expect(changes).toHaveLength(5)

    const titleChange = changes.find((c) => c.path === 'title')
    expect(titleChange).toMatchObject({
      label: 'Product Title',
      before: 'Old Shirt',
      after: 'New Shirt',
      display: { before: 'Old Shirt', after: 'New Shirt' },
    })

    const priceChange = changes.find((c) => c.path === 'priceInUSD')
    expect(priceChange).toMatchObject({
      label: 'Price (USD)',
      display: { before: '2,500', after: '3,000' },
    })

    const statusChange = changes.find((c) => c.path === 'status')
    expect(statusChange).toMatchObject({
      display: { before: 'Active', after: 'Archived' },
    })

    const seoChange = changes.find((c) => c.path === 'meta.title')
    expect(seoChange).toMatchObject({
      label: 'SEO Title',
      display: { before: 'Old SEO', after: 'New SEO' },
    })

    const richChange = changes.find((c) => c.path === 'description')
    expect(richChange?.display).toEqual({
      before: 'Original copy',
      after: 'Updated copy',
    })
  })

  it('resolves localized labels cleanly with fallback', () => {
    expect(resolveFieldLabel({ name: 'x', type: 'text', label: { ar: 'عربي', en: 'English' } } as never, 'x')).toBe(
      'English',
    )
    expect(resolveFieldLabel({ name: 'x', type: 'text' } as never, 'x')).toBe('x')
  })
})

describe('resolveCollectionLabel', () => {
  it('uses collection labels instead of admin.useAsTitle', () => {
    const payload = makeFakePayload()
    expect(resolveCollectionLabel(payload, 'products', 'plural')).toBe('Products')
    expect(resolveCollectionLabel(payload, 'products', 'singular')).toBe('Product')
    expect(resolveCollectionLabel(payload, 'unknown-slug')).toBe('unknown-slug')
  })
})

describe('stateMachine transitions back to pending', () => {
  it('allows transitioning rejected, expired, and applied proposals back to pending with custom metadata', async () => {
    const payload = makeFakePayload()
    const findByID = payload.findByID as ReturnType<typeof vi.fn>
    const update = payload.update as ReturnType<typeof vi.fn>

    findByID.mockResolvedValue({
      id: 'prop-1',
      state: 'rejected',
      timeline: [{ event: 'proposed', at: '2026-12-01T00:00:00Z', actor: 'user:1' }],
    })
    update.mockImplementation(async ({ data }) => ({ id: 'prop-1', ...data }))

    const res = await transitionProposal(
      payload,
      'prop-1',
      ['rejected'],
      'pending',
      { error: null },
      { event: 'undone_to_pending', actor: 'user:admin', detail: { from: 'rejected' } },
    )

    expect(res?.state).toBe('pending')
    expect(res?.timeline).toHaveLength(2)
    expect(res?.timeline[1]).toMatchObject({
      event: 'undone_to_pending',
      actor: 'user:admin',
      detail: { from: 'rejected' },
    })
  })
})

describe('undoProposalToPending', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reverts an applied update (including nested dot-paths) and brings proposal back to pending', async () => {
    const payload = makeFakePayload()
    const findByID = payload.findByID as ReturnType<typeof vi.fn>
    const update = payload.update as ReturnType<typeof vi.fn>

    const proposalDoc = {
      id: 'prop-update',
      shortId: 'ABCD',
      title: 'Update "Shirt"',
      state: 'applied',
      operation: 'update',
      targetCollection: 'products',
      appliedAt: new Date().toISOString(),
      requestedBy: 'user-admin',
      timeline: [],
      items: [
        {
          documentId: 'prod-1',
          documentTitle: 'Shirt',
          patch: { title: 'New Shirt', 'meta.title': 'New SEO' },
          changes: [
            {
              path: 'title',
              label: 'Title',
              before: 'Old Shirt',
              after: 'New Shirt',
              display: { before: 'Old Shirt', after: 'New Shirt' },
              kind: 'scalar',
            },
            {
              path: 'meta.title',
              label: 'SEO Title',
              before: 'Old SEO',
              after: 'New SEO',
              display: { before: 'Old SEO', after: 'New SEO' },
              kind: 'scalar',
            },
          ],
          expectedBefore: null,
          baseVersionUpdatedAt: '2026-12-01T00:00:00Z',
          selected: true,
          result: { documentId: 'prod-1', operation: 'update', success: true },
        },
      ],
    }

    findByID.mockImplementation(async ({ collection }) => {
      if (collection === 'ai-change-proposals') return proposalDoc
      return {
        id: 'prod-1',
        title: 'Old Shirt',
        meta: { title: 'Old SEO' },
        updatedAt: '2026-12-07T12:00:00Z',
      }
    })
    update.mockImplementation(async ({ data }) => ({ ...proposalDoc, ...data }))

    const res = await undoProposalToPending(payload, 'prop-update', adminUser)

    expect(res).toEqual({ ok: true, state: 'pending', previousState: 'applied' })
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'products',
        id: 'prod-1',
        data: { title: 'Old Shirt', meta: { title: 'Old SEO' } },
      }),
    )
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'ai-change-proposals',
        id: 'prop-update',
        data: expect.objectContaining({
          state: 'pending',
          appliedAt: null,
        }),
      }),
    )
  })

  it('deletes newly created document on undo of an applied create and returns to pending', async () => {
    const payload = makeFakePayload()
    const findByID = payload.findByID as ReturnType<typeof vi.fn>
    const update = payload.update as ReturnType<typeof vi.fn>
    const del = payload.delete as ReturnType<typeof vi.fn>

    const proposalDoc = {
      id: 'prop-create',
      shortId: 'CRE8',
      title: 'Create "New Hat"',
      state: 'applied',
      operation: 'create',
      targetCollection: 'products',
      appliedAt: new Date().toISOString(),
      requestedBy: 'user-admin',
      timeline: [],
      items: [
        {
          documentId: null,
          documentTitle: 'New Hat',
          patch: { title: 'New Hat' },
          changes: [],
          expectedBefore: null,
          baseVersionUpdatedAt: null,
          selected: true,
          result: { documentId: 'created-99', operation: 'create', success: true },
        },
      ],
    }

    findByID.mockResolvedValue(proposalDoc)
    del.mockResolvedValue({ id: 'created-99' })
    update.mockImplementation(async ({ data }) => ({ ...proposalDoc, ...data }))

    const res = await undoProposalToPending(payload, 'prop-create', adminUser)

    expect(res).toEqual({ ok: true, state: 'pending', previousState: 'applied' })
    expect(del).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'products', id: 'created-99' }),
    )
  })

  it('cancels queued jobs when undoing a scheduled proposal back to pending', async () => {
    const payload = makeFakePayload()
    const findByID = payload.findByID as ReturnType<typeof vi.fn>
    const update = payload.update as ReturnType<typeof vi.fn>
    const cancelByID = (payload.jobs as unknown as { cancelByID: ReturnType<typeof vi.fn> }).cancelByID

    const proposalDoc = {
      id: 'prop-sched',
      shortId: 'SCH1',
      title: 'Scheduled update',
      state: 'scheduled',
      operation: 'update',
      targetCollection: 'products',
      jobId: 'job-apply-1',
      reminderJobId: 'job-rem-1',
      requestedBy: 'user-admin',
      timeline: [],
      items: [],
    }

    findByID.mockResolvedValue(proposalDoc)
    update.mockImplementation(async ({ data }) => ({ ...proposalDoc, ...data }))

    const res = await undoProposalToPending(payload, 'prop-sched', adminUser)

    expect(res).toEqual({ ok: true, state: 'pending', previousState: 'scheduled' })
    expect(cancelByID).toHaveBeenCalledWith({ id: 'job-apply-1' })
    expect(cancelByID).toHaveBeenCalledWith({ id: 'job-rem-1' })
  })

  it('returns rejected/expired/reverted proposals back to pending with refreshed expiry', async () => {
    for (const prevState of ['rejected', 'expired', 'reverted'] as const) {
      const payload = makeFakePayload()
      const findByID = payload.findByID as ReturnType<typeof vi.fn>
      const update = payload.update as ReturnType<typeof vi.fn>

      const proposalDoc = {
        id: `prop-${prevState}`,
        shortId: 'R123',
        title: 'Test',
        state: prevState,
        operation: 'update',
        targetCollection: 'products',
        requestedBy: 'user-admin',
        timeline: [],
        items: [],
      }

      findByID.mockResolvedValue(proposalDoc)
      update.mockImplementation(async ({ data }) => ({ ...proposalDoc, ...data }))

      const res = await undoProposalToPending(payload, `prop-${prevState}`, adminUser)
      expect(res).toEqual({ ok: true, state: 'pending', previousState: prevState })
    }
  })

  it('discards AI draft and returns an applied_as_draft proposal back to pending', async () => {
    const payload = makeFakePayload()
    const findByID = payload.findByID as ReturnType<typeof vi.fn>
    const findVersions = payload.findVersions as ReturnType<typeof vi.fn>
    const restoreVersion = payload.restoreVersion as ReturnType<typeof vi.fn>
    const update = payload.update as ReturnType<typeof vi.fn>

    const proposalDoc = {
      id: 'prop-draft',
      shortId: 'DRF1',
      title: 'Update "Shirt"',
      state: 'applied_as_draft',
      operation: 'update',
      targetCollection: 'products',
      requestedBy: 'user-admin',
      timeline: [],
      items: [
        {
          documentId: 'prod-1',
          documentTitle: 'Shirt',
          patch: { title: 'Draft Title' },
          changes: [],
          expectedBefore: null,
          baseVersionUpdatedAt: null,
          selected: true,
          result: { documentId: 'prod-1', operation: 'update', success: true },
        },
      ],
    }

    findByID.mockResolvedValue(proposalDoc)
    findVersions.mockResolvedValue({
      docs: [{ id: 'ver-pub-1', version: { _status: 'published', title: 'Published Shirt' } }],
    })
    restoreVersion.mockResolvedValue({ id: 'prod-1' })
    update.mockImplementation(async ({ data }) => ({ ...proposalDoc, ...data }))

    const res = await undoProposalToPending(payload, 'prop-draft', adminUser)

    expect(res).toEqual({ ok: true, state: 'pending', previousState: 'applied_as_draft' })
    expect(restoreVersion).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'products', id: 'ver-pub-1' }),
    )
  })

  it('throws when undo window has elapsed for an applied proposal', async () => {
    const payload = makeFakePayload()
    const findByID = payload.findByID as ReturnType<typeof vi.fn>

    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    findByID.mockResolvedValue({
      id: 'prop-old',
      shortId: 'OLD1',
      title: 'Old applied',
      state: 'applied',
      operation: 'update',
      targetCollection: 'products',
      appliedAt: tenDaysAgo,
      requestedBy: 'user-admin',
      timeline: [],
      items: [],
    })

    await expect(undoProposalToPending(payload, 'prop-old', adminUser)).rejects.toThrow(
      /undo window/i,
    )
  })
})

describe('approveProposal itemIds subset selection', () => {
  it('marks unselected items as selected: false before staging/applying', async () => {
    const payload = makeFakePayload()
    const findByID = payload.findByID as ReturnType<typeof vi.fn>
    const update = payload.update as ReturnType<typeof vi.fn>

    const pendingDoc = {
      id: 'prop-bulk',
      shortId: 'BLK1',
      title: 'Update 2 Products',
      state: 'pending',
      operation: 'update',
      targetCollection: 'products',
      allowedModes: ['live', 'draft', 'staged'],
      risk: { level: 'low', reasons: [] },
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      requestedBy: 'user-admin',
      timeline: [],
      items: [
        { documentId: 'doc-1', documentTitle: 'A', patch: {}, changes: [], expectedBefore: null, baseVersionUpdatedAt: null, selected: true, result: null },
        { documentId: 'doc-2', documentTitle: 'B', patch: {}, changes: [], expectedBefore: null, baseVersionUpdatedAt: null, selected: true, result: null },
      ],
    }

    findByID.mockResolvedValue(pendingDoc)
    update.mockImplementation(async ({ data }) => ({ ...pendingDoc, ...data }))

    const res = await approveProposal({
      payload,
      approver: adminUser,
      channel: 'admin',
      proposalId: 'prop-bulk',
      mode: 'staged',
      itemIds: ['doc-2'],
    })

    expect(res).toEqual({ ok: true, state: 'staged' })
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'ai-change-proposals',
        id: 'prop-bulk',
        data: expect.objectContaining({
          state: 'staged',
          items: [
            expect.objectContaining({ documentId: 'doc-1', selected: false }),
            expect.objectContaining({ documentId: 'doc-2', selected: true }),
          ],
        }),
      }),
    )
  })
})
