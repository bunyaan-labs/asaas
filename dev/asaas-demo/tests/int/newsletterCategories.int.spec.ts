import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  Newsletters,
  Subscribers,
  SubscriptionBlockConfig,
  createNewslettersCollection,
  createSubscribersCollection,
  createSubscriptionBlock,
  subscribeToNewsletter,
  sendNewsletterToSubscribers,
  getNewsletterCategories,
  unsubscribeFromNewsletter,
  asaasMarketingPlugin,
} from '../../../../plugins/marketing/src/index'
import {
  fetchNewsletterCategories,
  generateUnsubscribeToken,
  verifyUnsubscribeToken,
  extractCategoryIds,
} from '../../../../plugins/marketing/src/utils/newsletter'

interface StoreRecord {
  id: string
  [key: string]: any
}

function createInMemoryPayload() {
  let seq = 1
  const db: Record<string, StoreRecord[]> = {
    categories: [],
    subscribers: [],
    newsletters: [],
  }

  const sentEmails: Array<{ to: string; subject: string; html: string }> = []

  const matchesClause = (doc: StoreRecord, clause: Record<string, any>): boolean => {
    if (!clause) return true
    if (Array.isArray(clause.and)) {
      return clause.and.every((c: any) => matchesClause(doc, c))
    }
    if (Array.isArray(clause.or)) {
      return clause.or.some((c: any) => matchesClause(doc, c))
    }
    for (const [field, cond] of Object.entries(clause)) {
      const val = doc[field]
      if (cond && typeof cond === 'object') {
        if ('equals' in cond) {
          if (val !== cond.equals) return false
        }
        if ('in' in cond && Array.isArray(cond.in)) {
          if (Array.isArray(val)) {
            if (!val.some((v) => cond.in.includes(String(v)))) return false
          } else {
            if (!cond.in.includes(String(val))) return false
          }
        }
        if ('exists' in cond) {
          const exists = val !== undefined && val !== null
          if (Boolean(cond.exists) !== exists) return false
        }
      }
    }
    return true
  }

  const mockPayload: any = {
    collections: {
      categories: {},
      subscribers: {},
      newsletters: {},
    },
    config: {
      custom: {
        marketingPlugin: {
          options: { enableCategories: true },
          roleChecks: {
            isAdmin: (u: any) => u?.role === 'admin',
            isEditor: (u: any) => u?.role === 'editor',
          },
          usersCollection: 'users',
          contactsCollection: 'contacts',
        },
      },
    },
    auth: vi.fn(async () => ({ user: { id: 'admin-1', role: 'admin', roles: ['admin'] } })),
    sendEmail: vi.fn(async (msg: { to: string; subject: string; html: string }) => {
      sentEmails.push(msg)
    }),
    find: vi.fn(async ({ collection, where, limit = 100, page = 1 }: any) => {
      const all = (db[collection] || []).filter((doc) => matchesClause(doc, where))
      const start = (page - 1) * limit
      const docs = all.slice(start, start + limit)
      return {
        docs,
        totalDocs: all.length,
        totalPages: Math.max(1, Math.ceil(all.length / limit)),
        page,
        limit,
        hasNextPage: start + docs.length < all.length,
        hasPrevPage: page > 1,
        nextPage: start + docs.length < all.length ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
      }
    }),
    findByID: vi.fn(async ({ collection, id }: any) => {
      return (db[collection] || []).find((d) => d.id === String(id)) || null
    }),
    create: vi.fn(async ({ collection, data }: any) => {
      const id = `${collection}-${seq++}`
      const doc: StoreRecord = { id, ...data }
      if (collection === 'categories' && doc.parent) {
        doc.rootSlug = 'newsletter'
      }
      db[collection] = db[collection] || []
      db[collection].push(doc)
      return doc
    }),
    update: vi.fn(async ({ collection, id, data }: any) => {
      const list = db[collection] || []
      const idx = list.findIndex((d) => d.id === String(id))
      if (idx === -1) throw new Error(`Doc ${id} not found`)
      list[idx] = { ...list[idx], ...data }
      return list[idx]
    }),
    _db: db,
    _sentEmails: sentEmails,
  }

  return mockPayload
}

const mockState = {
  payload: createInMemoryPayload(),
}

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers({ host: 'localhost:3030' })),
}))

vi.mock('@payload-config', () => ({
  default: {},
}))

vi.mock('payload', async (importOriginal) => {
  const actual = (await importOriginal()) as any
  return {
    ...actual,
    getPayload: vi.fn(async () => mockState.payload),
  }
})

describe('Marketing Newsletter Categories & Dynamic Unsubscribe', () => {
  beforeEach(() => {
    mockState.payload = createInMemoryPayload()
  })

  it('configures category fields on Newsletters, Subscribers, SubscriptionBlock, and plugin options', async () => {
    const nlCatField = Newsletters.fields.find((f: any) => f.name === 'categories') as any
    expect(nlCatField).toBeDefined()
    expect(nlCatField.type).toBe('relationship')
    expect(nlCatField.relationTo).toBe('categories')
    expect(nlCatField.hasMany).toBe(true)

    const subNameField = Subscribers.fields.find((f: any) => f.name === 'name') as any
    expect(subNameField).toBeDefined()
    expect(subNameField.type).toBe('text')
    expect(subNameField.required).toBeFalsy()

    const subCatField = Subscribers.fields.find((f: any) => f.name === 'categories') as any
    expect(subCatField).toBeDefined()
    expect(subCatField.type).toBe('relationship')
    expect(subCatField.relationTo).toBe('categories')
    expect(subCatField.hasMany).toBe(true)

    const blockFieldNames = (SubscriptionBlockConfig.fields || []).map((f: any) => f.name)
    expect(blockFieldNames).toContain('enableNameField')
    expect(blockFieldNames).toContain('enableCategorySelection')
    expect(blockFieldNames).toContain('categories')

    const noCatNewsletter = createNewslettersCollection({ enableCategories: false })
    expect(noCatNewsletter.fields.some((f: any) => f.name === 'categories')).toBe(false)

    const noCatSubscriber = createSubscribersCollection({ enableCategories: false })
    expect(noCatSubscriber.fields.some((f: any) => f.name === 'categories')).toBe(false)

    const noCatBlock = createSubscriptionBlock({ enableCategories: false })
    expect((noCatBlock.fields || []).some((f: any) => f.name === 'categories')).toBe(false)

    const pluginResult = await asaasMarketingPlugin({ enableCategories: true })({
      collections: [],
    } as any)
    expect(pluginResult.collections?.some((c) => c.slug === 'newsletters')).toBe(true)
    expect(pluginResult.collections?.some((c) => c.slug === 'subscribers')).toBe(true)
  })

  it('treats subscribers as a single unified list when no newsletter categories exist', async () => {
    const payload = mockState.payload

    expect(await fetchNewsletterCategories(payload)).toEqual([])
    expect(await getNewsletterCategories()).toEqual([])

    const subRes = await subscribeToNewsletter({
      email: 'plain@example.com',
      name: 'Plain User',
    })
    expect(subRes.success).toBe(true)
    expect(subRes.status).toBe('success')

    const subDoc = payload._db.subscribers[0]
    expect(subDoc.email).toBe('plain@example.com')
    expect(subDoc.name).toBe('Plain User')
    expect(extractCategoryIds(subDoc.categories)).toEqual([])

    const nlDoc = await payload.create({
      collection: 'newsletters',
      data: {
        title: 'General Update',
        message: {
          root: {
            type: 'root',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', text: 'Hello all!', version: 1 }],
                version: 1,
              },
            ],
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
          },
        },
      },
    })

    const sendRes = await sendNewsletterToSubscribers(nlDoc.id)
    expect(sendRes.success).toBe(true)
    expect(sendRes.sentCount).toBe(1)
    expect(payload._sentEmails).toHaveLength(1)
    expect(payload._sentEmails[0].to).toBe('plain@example.com')
    expect(payload._sentEmails[0].html).toContain('/newsletter/unsubscribe?')

    // Extract token from email link and verify full unsubscribe
    const urlMatch = payload._sentEmails[0].html.match(/q=([a-f0-9]+)/)
    expect(urlMatch).toBeTruthy()
    const token = urlMatch![1]
    expect(verifyUnsubscribeToken(token, subDoc.id, subDoc.email, nlDoc.id)).toBe(true)

    const unsubRes = await unsubscribeFromNewsletter({
      q: token,
      email: subDoc.email,
      newsletterId: nlDoc.id,
      unsubscribeAll: true,
    })
    expect(unsubRes.success).toBe(true)
    expect(unsubRes.status).toBe('unsubscribed_all')
    expect(payload._db.subscribers[0].status).toBe('unsubscribed')
  })

  it('filters newsletter sending by subscriber categories and supports partial category unsubscribe', async () => {
    const payload = mockState.payload

    const rootCat = await payload.create({
      collection: 'categories',
      data: { title: 'Newsletter Categories', slug: 'newsletter', parent: null, rootSlug: 'newsletter' },
    })
    const iphoneCat = await payload.create({
      collection: 'categories',
      data: { title: 'iPhone 16', slug: 'iphone-16', parent: rootCat.id, rootSlug: 'newsletter' },
    })
    const conferencesCat = await payload.create({
      collection: 'categories',
      data: { title: 'Conferences', slug: 'conferences', parent: rootCat.id, rootSlug: 'newsletter' },
    })
    const ipadCat = await payload.create({
      collection: 'categories',
      data: { title: 'iPad', slug: 'ipad', parent: rootCat.id, rootSlug: 'newsletter' },
    })

    const dynamicCats = await getNewsletterCategories()
    expect(dynamicCats.map((c) => c.title)).toEqual(['iPhone 16', 'Conferences', 'iPad'])

    // Alice subscribes to iPhone 16 and Conferences (using slug + ID mix)
    const aliceRes = await subscribeToNewsletter({
      email: 'alice@example.com',
      name: 'Alice',
      categories: [iphoneCat.id, 'conferences'],
    })
    expect(aliceRes.success).toBe(true)
    expect(aliceRes.status).toBe('success')

    // Alice subscribes again via an iPad form -> merges iPad into her categories
    const aliceMergeRes = await subscribeToNewsletter({
      email: 'alice@example.com',
      categories: [ipadCat.id],
    })
    expect(aliceMergeRes.success).toBe(true)
    expect(aliceMergeRes.status).toBe('updated')

    // Bob subscribes to iPad only
    await subscribeToNewsletter({
      email: 'bob@example.com',
      name: 'Bob',
      categories: [ipadCat.id],
    })

    // Charlie subscribes with no categories (default empty interests)
    await subscribeToNewsletter('charlie@example.com')

    const aliceDoc = payload._db.subscribers.find((s: any) => s.email === 'alice@example.com')
    expect(extractCategoryIds(aliceDoc.categories)).toEqual([
      iphoneCat.id,
      conferencesCat.id,
      ipadCat.id,
    ])

    const charlieDoc = payload._db.subscribers.find((s: any) => s.email === 'charlie@example.com')
    expect(extractCategoryIds(charlieDoc.categories)).toEqual([])

    // Send iPhone 16 newsletter -> ONLY Alice receives it
    const iphoneNewsletter = await payload.create({
      collection: 'newsletters',
      data: {
        title: 'iPhone 16 News',
        categories: [iphoneCat.id],
        message: {
          root: {
            type: 'root',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', text: 'iPhone 16 details', version: 1 }],
                version: 1,
              },
            ],
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
          },
        },
      },
    })

    const sendRes = await sendNewsletterToSubscribers(iphoneNewsletter.id)
    expect(sendRes.success).toBe(true)
    expect(sendRes.sentCount).toBe(1)
    expect(payload._sentEmails).toHaveLength(1)
    expect(payload._sentEmails[0].to).toBe('alice@example.com')

    // Security check: reject invalid unsubscribe token
    const badRes = await unsubscribeFromNewsletter({
      q: 'tampered-token',
      email: aliceDoc.email,
      newsletterId: iphoneNewsletter.id,
      categoryIds: [iphoneCat.id],
    })
    expect(badRes.success).toBe(false)
    expect(badRes.status).toBe('invalid_token')

    // Partial unsubscribe: Alice opts out of iPhone 16 only
    const validToken = generateUnsubscribeToken(aliceDoc.id, aliceDoc.email, iphoneNewsletter.id)
    const partialRes = await unsubscribeFromNewsletter({
      q: validToken,
      email: aliceDoc.email,
      newsletterId: iphoneNewsletter.id,
      categoryIds: [iphoneCat.id],
      unsubscribeAll: false,
    })
    expect(partialRes.success).toBe(true)
    expect(partialRes.status).toBe('unsubscribed_categories')
    expect(partialRes.remainingCategoryIds).toEqual([conferencesCat.id, ipadCat.id])
    const aliceAfterPartial = await payload.findByID({
      collection: 'subscribers',
      id: aliceDoc.id,
    })
    expect(aliceAfterPartial.status).toBe('active')
    expect(aliceAfterPartial.categories).toEqual([conferencesCat.id, ipadCat.id])

    // Subsequent iPhone 16 newsletter does NOT go to Alice anymore
    payload._sentEmails.length = 0
    const sendRes2 = await sendNewsletterToSubscribers(iphoneNewsletter.id)
    expect(sendRes2.success).toBe(false)
    expect(payload._sentEmails).toHaveLength(0)

    // Unsubscribing from remaining categories marks subscriber as unsubscribed
    const finalRes = await unsubscribeFromNewsletter({
      q: validToken,
      email: aliceDoc.email,
      newsletterId: iphoneNewsletter.id,
      categoryIds: [conferencesCat.id, ipadCat.id],
      unsubscribeAll: false,
    })
    expect(finalRes.success).toBe(true)
    expect(finalRes.status).toBe('unsubscribed_all')

    const aliceFinal = await payload.findByID({
      collection: 'subscribers',
      id: aliceDoc.id,
    })
    expect(aliceFinal.status).toBe('unsubscribed')
    expect(aliceFinal.categories).toEqual([])
  })
})
