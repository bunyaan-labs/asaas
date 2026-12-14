import { describe, expect, it, vi } from 'vitest'
import { resolveSourcePage } from './resolveSourcePage.service'

describe('resolveSourcePage', () => {
  it('ignores draft assigned templates/pages and draft default templates on live requests', async () => {
    const payload = {
      findByID: vi.fn(async ({ collection, id }: any) => {
        if (collection === 'page-templates' && id === 'tpl_draft') {
          return { id: 'tpl_draft', _status: 'draft', layout: [] }
        }
        return null
      }),
      find: vi.fn(async ({ collection }: any) => {
        if (collection === 'page-templates') {
          return { docs: [{ id: 'tpl_default_draft', _status: 'draft', isDefault: true }] }
        }
        return { docs: [] }
      }),
    } as any

    expect(
      await resolveSourcePage({
        payload,
        collection: 'courses',
        assignedPage: { id: 'tpl_draft_populated', _status: 'draft', layout: [{ blockType: 'singlePost' }] },
        draft: false,
      }),
    ).toBeNull()

    expect(
      await resolveSourcePage({
        payload,
        collection: 'courses',
        assignedPage: 'tpl_draft',
        draft: false,
      }),
    ).toBeNull()

    expect(
      await resolveSourcePage({
        payload,
        collection: 'courses',
        assignedPage: 'tpl_draft',
        draft: true,
      }),
    ).toMatchObject({ id: 'tpl_draft' })
  })

  it('resolves published default templates normally', async () => {
    const payload = {
      find: vi.fn(async () => ({
        docs: [{ id: 'tpl_pub', _status: 'published', isDefault: true, layout: [] }],
      })),
    } as any

    const res = await resolveSourcePage({
      payload,
      collection: 'courses',
      draft: false,
    })

    expect(res).toMatchObject({ id: 'tpl_pub' })
  })
})
