import { describe, expect, it, vi } from 'vitest'

const mockFind = vi.fn()
const mockFindGlobal = vi.fn()

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({
  getPayload: vi.fn(async () => ({
    collections: {
      'page-templates': {
        config: {
          slug: 'page-templates',
          versions: { drafts: true },
        },
      },
    },
    findGlobal: mockFindGlobal,
    find: mockFind,
  })),
}))

import { getAppSettings } from './getAppSettings'
import { PUBLISHED_OR_UNVERSIONED_WHERE } from '../../content/utils/drafts'

describe('getAppSettings page-templates draft safety', () => {
  it('filters templateSlugFields query to published default templates when drafts are enabled', async () => {
    mockFindGlobal.mockResolvedValue({
      siteName: 'Test Site',
      defaultCurrency: 'USD',
    })
    mockFind.mockResolvedValue({
      docs: [
        {
          id: 'tpl_pub',
          collectionSlug: 'posts',
          onSlug: 'slug',
          isDefault: true,
          _status: 'published',
        },
      ],
    })

    const settings = await getAppSettings()

    expect(mockFind).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'page-templates',
        where: {
          and: [PUBLISHED_OR_UNVERSIONED_WHERE, { isDefault: { equals: true } }],
        },
        overrideAccess: true,
      }),
    )
    expect(settings?.templateSlugFields).toEqual({
      posts: 'slug',
    })
  })
})
