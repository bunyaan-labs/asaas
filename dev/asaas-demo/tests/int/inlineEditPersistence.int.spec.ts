import { getPayload, type Payload, type PayloadRequest } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { inlineEditEndpoint } from '../../../../plugins/frontend-editor/src/endpoints/inlineEdit'

describe('Frontend Editor inline-edit persistence with Pages drafts & autosave', () => {
  let payload: Payload
  let adminUser: { id: string; role?: string; roles?: string[]; collection?: string } | null = null
  let createdPageId: string | null = null
  const testSlug = `test-inline-edit-home-${Date.now()}`

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    const adminRes = await payload.find({
      collection: 'users',
      where: { role: { equals: 'admin' } },
      limit: 1,
      overrideAccess: true,
    })

    adminUser = (adminRes.docs[0] as unknown as { id: string; role?: string }) ?? {
      id: 'test-admin',
      role: 'admin',
      roles: ['admin'],
      collection: 'users',
    }
  }, 60000)

  afterAll(async () => {
    if (createdPageId) {
      await payload
        .delete({
          collection: 'pages',
          id: createdPageId,
          overrideAccess: true,
        })
        .catch(() => {})
    }
  })

  it('keeps a published page _status: "published" and preserves slug when inline-editing after an autosave draft', async () => {
    const created = await payload.create({
      collection: 'pages',
      locale: 'en',
      overrideAccess: true,
      data: {
        title: 'Home',
        slug: testSlug,
        generateSlug: false,
        _status: 'published',
        publishedAt: new Date().toISOString(),
        layout: [
          {
            blockType: 'heroSplit',
            title: 'Original Live Headline',
          } as any,
        ],
      },
    })

    createdPageId = String(created.id)
    const blockId = String((created.layout as Array<{ id?: string }>)[0]?.id)
    expect(blockId).toBeTruthy()

    // Simulate opening/editing the page in Payload Admin where autosave saves a newer draft version
    await payload.update({
      collection: 'pages',
      id: createdPageId,
      locale: 'en',
      draft: true,
      autosave: true,
      overrideAccess: true,
      data: {
        title: 'Unsaved Draft Title',
        generateSlug: true,
      },
    })

    // Ensure live page is still published right before inline edit
    const liveBefore = await payload.find({
      collection: 'pages',
      draft: false,
      overrideAccess: false,
      where: { slug: { equals: testSlug } },
      limit: 1,
    })
    expect(liveBefore.docs).toHaveLength(1)
    expect(liveBefore.docs[0]?._status).toBe('published')

    const req = {
      user: adminUser,
      headers: new Headers(),
      context: {},
      payload,
      json: async () => ({
        pageId: createdPageId,
        blockId,
        field: 'title',
        value: 'Updated Via Frontend Editor',
        locale: 'en',
      }),
    } as unknown as PayloadRequest

    const res = await inlineEditEndpoint.handler(req)
    expect(res.status).toBe(200)

    // Public frontend query (draft: false, overrideAccess: false) must still find the published page
    const liveAfter = await payload.find({
      collection: 'pages',
      draft: false,
      overrideAccess: false,
      locale: 'en',
      where: { slug: { equals: testSlug } },
      limit: 1,
    })

    expect(liveAfter.docs).toHaveLength(1)
    expect(liveAfter.docs[0]?._status).toBe('published')
    expect(liveAfter.docs[0]?.slug).toBe(testSlug)
    expect((liveAfter.docs[0]?.layout?.[0] as { title?: string })?.title).toBe(
      'Updated Via Frontend Editor',
    )
  })
})
