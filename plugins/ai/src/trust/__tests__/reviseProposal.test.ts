import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Payload } from 'payload'

vi.mock('ai', () => ({
  generateText: vi.fn(),
}))

vi.mock('../../providers/resolveModel.service', () => ({
  resolveModel: vi.fn().mockResolvedValue({ modelId: 'mock-chat-model' }),
}))

import { generateText } from 'ai'
import {
  applyDirectProposalRevision,
  extractJsonObject,
  reviseProposalWithAI,
} from '../reviseProposal.service'
import type { AuthenticatedUser } from '../types'

const adminUser: AuthenticatedUser = {
  id: 'user-admin',
  email: 'admin@example.com',
  name: 'Admin',
  role: 'admin',
}

function makeFakePayload(proposalDoc: Record<string, unknown> | null) {
  return {
    config: {
      admin: { user: 'users' },
      localization: false,
      i18n: {
        fallbackLanguage: 'en',
        supportedLanguages: {
          en: { dateFNSKey: 'en-US', translations: {} },
        },
      },
      collections: [
        {
          slug: 'posts',
          fields: [
            { name: 'title', type: 'text', required: true },
            { name: 'excerpt', type: 'textarea' },
            { name: 'content', type: 'richText' },
          ],
        },
      ],
      custom: {
        aiPluginOptions: {
          isAdmin: (u: { role?: string }) => u?.role === 'admin',
          canUseAI: () => true,
          canApprove: (u: { role?: string }) => u?.role === 'admin',
          dataAccess: {
            collections: {
              posts: {
                access: 'propose',
                allowDelete: false,
                excludeFields: ['internalNotes'],
                description: 'Blog posts',
              },
            },
            globals: {},
            denied: [],
          },
          trust: {
            proposalTtlMinutes: 30,
            undoWindowDays: 7,
            bulkThreshold: 10,
            priceChangeThresholdPercent: 25,
            highRiskRequiresCode: true,
            externalChannelMaxRisk: 'medium',
            maxToolSteps: 8,
          },
        },
      },
    },
    collections: {
      posts: {
        config: {
          labels: { singular: 'Post', plural: 'Posts' },
          admin: { useAsTitle: 'title' },
          fields: [
            { name: 'title', type: 'text', label: 'Title' },
            { name: 'excerpt', type: 'textarea', label: 'Excerpt' },
            { name: 'content', type: 'richText', label: 'Body' },
          ],
        },
      },
    },
    findByID: vi.fn().mockResolvedValue(proposalDoc),
    find: vi
      .fn()
      .mockResolvedValue({ docs: proposalDoc ? [proposalDoc] : [] }),
    update: vi.fn().mockImplementation(async ({ data }) => ({ ...proposalDoc, ...data })),
  } as unknown as Payload
}

describe('extractJsonObject', () => {
  it('parses raw JSON, fenced JSON blocks, and prose-wrapped JSON', () => {
    expect(extractJsonObject('{"ok": true}')).toEqual({ ok: true })
    expect(extractJsonObject('```json\n{"revisionSummary": "Updated"}\n```')).toEqual({
      revisionSummary: 'Updated',
    })
    expect(extractJsonObject('Here is the revision:\n{"title": "New"}\nDone.')).toEqual({
      title: 'New',
    })
  })
})

describe('reviseProposalWithAI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('revises a pending post creation proposal in-place with updated Lexical content, stripped excluded fields, and timeline audit entry', async () => {
    const pendingProposal = {
      id: 'prop-post-1',
      shortId: 'POST',
      title: 'Create "Intro to Asaas"',
      state: 'pending',
      operation: 'create',
      targetCollection: 'posts',
      goal: 'Publish introductory article',
      rationale: 'User asked for an intro blog post',
      requestedBy: 'user-admin',
      risk: { level: 'low', reasons: [] },
      allowedModes: ['live', 'draft', 'staged'],
      expiresAt: new Date(Date.now() - 10_000).toISOString(),
      timeline: [{ event: 'proposed', at: '2026-12-07T20:00:00Z', actor: 'user:user-admin' }],
      items: [
        {
          documentId: null,
          documentTitle: 'Intro to Asaas',
          patch: {
            title: 'Intro to Asaas',
            content: {
              root: {
                type: 'root',
                children: [{ type: 'paragraph', children: [{ type: 'text', text: 'Short draft.' }] }],
              },
            },
          },
          changes: [],
          expectedBefore: null,
          baseVersionUpdatedAt: null,
          selected: true,
          result: null,
        },
      ],
    }

    const updatedLexicalBody = {
      root: {
        type: 'root',
        direction: 'ltr',
        format: '',
        indent: 0,
        version: 1,
        children: [
          { type: 'heading', tag: 'h2', children: [{ type: 'text', text: 'Conclusion' }] },
          {
            type: 'paragraph',
            children: [{ type: 'text', text: 'Expanded full article body per admin notes.' }],
          },
        ],
      },
    }

    vi.mocked(generateText).mockResolvedValueOnce({
      text: JSON.stringify({
        title: 'Create "Intro to Asaas (Expanded)"',
        goal: 'Publish introductory article with full conclusion',
        rationale: 'Expanded conclusion per reviewer request',
        revisionSummary: 'Added a dedicated Conclusion section and warmer tone.',
        items: [
          {
            documentId: null,
            patch: {
              title: 'Intro to Asaas (Expanded)',
              content: updatedLexicalBody,
              internalNotes: 'should be stripped',
            },
          },
        ],
      }),
    } as never)

    const payload = makeFakePayload(pendingProposal)
    const updateSpy = payload.update as ReturnType<typeof vi.fn>

    const result = await reviseProposalWithAI({
      payload,
      proposalId: 'prop-post-1',
      actor: adminUser,
      feedback: 'Please expand the conclusion and use a warmer tone.',
    })

    expect(result).toMatchObject({
      ok: true,
      id: 'prop-post-1',
      shortId: 'POST',
      revisionSummary: 'Added a dedicated Conclusion section and warmer tone.',
    })

    expect(updateSpy).toHaveBeenCalledTimes(1)
    const updateCall = updateSpy.mock.calls[0]![0]
    expect(updateCall.collection).toBe('ai-change-proposals')
    expect(updateCall.id).toBe('prop-post-1')
    expect(updateCall.data.title).toBe('Create "Intro to Asaas (Expanded)"')
    expect(updateCall.data.items[0].patch).not.toHaveProperty('internalNotes')
    expect(updateCall.data.items[0].patch.content).toEqual(updatedLexicalBody)
    expect(updateCall.data.items[0].changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'title' }),
        expect.objectContaining({ path: 'content', kind: 'richText' }),
      ]),
    )
    expect(updateCall.data.timeline).toHaveLength(2)
    expect(updateCall.data.timeline[1]).toMatchObject({
      event: 'changes_requested',
      actor: 'user:user-admin',
      detail: {
        note: 'Please expand the conclusion and use a warmer tone.',
        revisionSummary: 'Added a dedicated Conclusion section and warmer tone.',
      },
    })
  })

  it('refuses revising non-pending proposals and prompts user to undo first', async () => {
    const payload = makeFakePayload({
      id: 'prop-applied',
      shortId: 'APP1',
      title: 'Already Applied',
      state: 'applied',
      operation: 'update',
      targetCollection: 'posts',
      requestedBy: 'user-admin',
      items: [],
      timeline: [],
    })

    const res = await reviseProposalWithAI({
      payload,
      proposalId: 'prop-applied',
      actor: adminUser,
      feedback: 'Change title',
    })

    expect(res.ok).toBe(false)
    expect(res.error).toMatch(/Only pending proposals can be revised/i)
    expect(vi.mocked(generateText)).not.toHaveBeenCalled()
  })

  it('preserves unchanged existing patch fields when revision returns a partial patch', async () => {
    const pendingProposal = {
      id: 'prop-partial-1',
      shortId: 'PAR1',
      title: 'Create "Draft Title"',
      state: 'pending',
      operation: 'create',
      targetCollection: 'posts',
      goal: 'Publish article',
      rationale: 'User requested article',
      requestedBy: 'user-admin',
      items: [
        {
          documentId: null,
          documentTitle: 'Draft Title',
          patch: {
            title: 'Draft Title',
            excerpt: 'Keep this excerpt untouched',
          },
          changes: [],
          expectedBefore: null,
          baseVersionUpdatedAt: null,
          selected: true,
          result: null,
        },
      ],
      risk: { level: 'low', reasons: [] },
      allowedModes: ['live', 'draft', 'staged'],
      timeline: [],
    }

    const payload = makeFakePayload(pendingProposal)

    vi.mocked(generateText).mockResolvedValueOnce({
      text: JSON.stringify({
        revisionSummary: 'Updated post title only.',
        items: [
          {
            documentId: null,
            patch: {
              title: 'Sharper Updated Title',
            },
          },
        ],
      }),
    } as never)

    const res = await reviseProposalWithAI({
      payload,
      proposalId: 'prop-partial-1',
      actor: adminUser,
      feedback: 'Make the title sharper',
    })

    expect(res.ok).toBe(true)
    const updateCall = vi.mocked(payload.update).mock.calls[0]![0] as unknown as {
      data: { items: Array<{ patch: Record<string, unknown> }> }
    }
    expect(updateCall.data.items[0]!.patch).toEqual({
      title: 'Sharper Updated Title',
      excerpt: 'Keep this excerpt untouched',
    })
  })

  it('rejects no-op revisions instead of falsely claiming success when values did not change', async () => {
    const pendingProposal = {
      id: 'prop-noop-1',
      shortId: 'NOP1',
      title: 'Create "Original Title"',
      state: 'pending',
      operation: 'create',
      targetCollection: 'posts',
      goal: 'Same goal',
      rationale: 'Same rationale',
      requestedBy: 'user-admin',
      items: [
        {
          documentId: null,
          documentTitle: 'Original Title',
          patch: { title: 'Original Title' },
          changes: [
            {
              path: 'title',
              label: 'Title',
              before: undefined,
              after: 'Original Title',
              display: { before: '—', after: 'Original Title' },
              kind: 'scalar',
            },
          ],
          expectedBefore: null,
          baseVersionUpdatedAt: null,
          selected: true,
          result: null,
        },
      ],
      risk: { level: 'low', reasons: [] },
      allowedModes: ['live', 'draft', 'staged'],
      timeline: [],
    }

    const payload = makeFakePayload(pendingProposal)

    vi.mocked(generateText).mockResolvedValue({
      text: JSON.stringify({
        revisionSummary: 'Claimed to change it.',
        items: [{ documentId: null, patch: { title: 'Original Title' } }],
      }),
    } as never)

    const res = await reviseProposalWithAI({
      payload,
      proposalId: 'prop-noop-1',
      actor: adminUser,
      feedback: 'Change title to Something New',
    })

    expect(res.ok).toBe(false)
    expect(res.error).toMatch(/identical|distinct change/i)
    expect(vi.mocked(payload.update)).not.toHaveBeenCalled()
    // Should have retried once automatically before giving up
    expect(vi.mocked(generateText)).toHaveBeenCalledTimes(2)
  })
})

describe('applyDirectProposalRevision', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('updates a pending proposal resolved by conversationId, merges patches, recomputes changes, and returns ProposalResult metadata', async () => {
    const pendingProposal = {
      id: 'prop-chat-1',
      shortId: 'CHT1',
      title: 'Create "Initial Post"',
      state: 'pending',
      operation: 'create',
      targetCollection: 'posts',
      goal: 'Draft blog post',
      rationale: 'Requested in chat',
      requestedBy: 'user-admin',
      conversation: 'conv-123',
      items: [
        {
          documentId: null,
          documentTitle: 'Initial Post',
          patch: {
            title: 'Initial Post',
            excerpt: 'Original excerpt',
          },
          changes: [],
          expectedBefore: null,
          baseVersionUpdatedAt: null,
          selected: true,
          result: null,
        },
      ],
      risk: { level: 'low', reasons: [] },
      allowedModes: ['live', 'draft', 'staged'],
      timeline: [],
    }

    const payload = makeFakePayload(pendingProposal)

    const res = await applyDirectProposalRevision({
      payload,
      conversationId: 'conv-123',
      actor: adminUser,
      revisionSummary: 'Changed post title to Revised Chat Title',
      items: [{ patch: { title: 'Revised Chat Title', internalNotes: 'drop me' } }],
    })

    expect(res.ok).toBe(true)
    expect(res.id).toBe('prop-chat-1')
    expect(res.shortId).toBe('CHT1')
    expect(res.allowedModes).toEqual(['live', 'staged'])
    expect(res.summaryText).toContain('Revised Chat Title')

    expect(vi.mocked(payload.find)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(payload.update)).toHaveBeenCalledTimes(1)
    const updateCall = vi.mocked(payload.update).mock.calls[0]![0] as unknown as {
      data: {
        items: Array<{
          patch: Record<string, unknown>
          changes: Array<{ path: string; after: unknown }>
        }>
      }
    }
    expect(updateCall.data.items[0]!.patch).toEqual({
      title: 'Revised Chat Title',
      excerpt: 'Original excerpt',
    })
    expect(updateCall.data.items[0]!.changes.find((c) => c.path === 'title')?.after).toBe(
      'Revised Chat Title',
    )
  })

  it('rejects a direct no-op revision when patch values match existing proposal values', async () => {
    const pendingProposal = {
      id: 'prop-chat-noop',
      shortId: 'CNP1',
      title: 'Create "Same Post"',
      state: 'pending',
      operation: 'create',
      targetCollection: 'posts',
      goal: 'Goal',
      rationale: 'Rationale',
      requestedBy: 'user-admin',
      items: [
        {
          documentId: null,
          documentTitle: 'Same Post',
          patch: { title: 'Same Post' },
          changes: [
            {
              path: 'title',
              label: 'Title',
              before: undefined,
              after: 'Same Post',
              display: { before: '—', after: 'Same Post' },
              kind: 'scalar',
            },
          ],
          expectedBefore: null,
          baseVersionUpdatedAt: null,
          selected: true,
          result: null,
        },
      ],
      risk: { level: 'low', reasons: [] },
      allowedModes: ['live', 'draft', 'staged'],
      timeline: [],
    }

    const payload = makeFakePayload(pendingProposal)

    const res = await applyDirectProposalRevision({
      payload,
      shortId: 'P-CNP1',
      actor: adminUser,
      items: [{ patch: { title: 'Same Post' } }],
    })

    expect(res.ok).toBe(false)
    expect(res.error).toMatch(/No values changed/i)
    expect(vi.mocked(payload.update)).not.toHaveBeenCalled()
  })
})
