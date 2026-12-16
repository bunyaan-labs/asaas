import { describe, expect, it, vi } from 'vitest'

vi.mock('@payload-config', () => ({ default: {} }))

import { createAsaasClient } from '../client/createAsaasClient'
import { AsaasRestError, serializeQueryParams } from '../client/restTransport'

function makeJsonResponse(data: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(data),
    json: async () => data,
  } as unknown as Response
}

describe('serializeQueryParams', () => {
  it('serializes nested where objects, arrays, and skips undefined values', () => {
    const qs = serializeQueryParams({
      locale: 'ar',
      limit: 12,
      page: undefined,
      where: {
        and: [{ active: { equals: true } }, { slug: { equals: 'facial' } }],
      },
    })

    const decoded = decodeURIComponent(qs)
    expect(decoded).toContain('locale=ar')
    expect(decoded).toContain('limit=12')
    expect(decoded).not.toContain('page=')
    expect(decoded).toContain('where[and][0][active][equals]=true')
    expect(decoded).toContain('where[and][1][slug][equals]=facial')
  })
})

describe('createAsaasClient', () => {
  it('routes collections CRUD and globals queries through REST transport', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = (init?.method || 'GET').toUpperCase()
      if (method === 'GET' && url.includes('/api/products?')) {
        return makeJsonResponse({
          docs: [{ id: 'p1', slug: 'serum', title: 'Glow Serum' }],
          totalDocs: 1,
          limit: 10,
          totalPages: 1,
          page: 1,
          hasPrevPage: false,
          hasNextPage: false,
        })
      }
      if (method === 'GET' && url.endsWith('/api/products/p1?locale=en&depth=2')) {
        return makeJsonResponse({ id: 'p1', slug: 'serum' })
      }
      if (method === 'POST' && url.includes('/api/products')) {
        return makeJsonResponse({ doc: { id: 'p2', title: 'Oil' } }, 201)
      }
      if (method === 'PATCH' && url.includes('/api/products/p1')) {
        return makeJsonResponse({ doc: { id: 'p1', title: 'Updated Serum' } })
      }
      if (method === 'DELETE' && url.includes('/api/products/p1')) {
        return makeJsonResponse({ doc: { id: 'p1' } })
      }
      if (method === 'GET' && url.includes('/api/globals/header')) {
        return makeJsonResponse({ navItems: [{ id: 'n1' }] })
      }
      return makeJsonResponse({})
    })

    const client = createAsaasClient({
      baseUrl: 'https://example.com',
      fetchFn: fetchMock as unknown as typeof fetch,
      defaultLocale: 'en',
    })

    const list = await client.collections.find('products', { limit: 10 })
    expect(list.docs).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.com/api/products?locale=en&limit=10',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    )

    const byId = await client.collections.findById('products', 'p1', { depth: 2 })
    expect(byId.id).toBe('p1')

    const bySlug = await client.collections.findBySlug('products', 'serum')
    expect(bySlug?.id).toBe('p1')

    const created = await client.collections.create('products', { title: 'Oil' })
    expect(created.doc.id).toBe('p2')

    const updated = await client.collections.update('products', 'p1', { title: 'Updated Serum' })
    expect(updated.doc.title).toBe('Updated Serum')

    const removed = await client.collections.remove('products', 'p1')
    expect(removed.doc.id).toBe('p1')

    const header = await client.globals.get('header', { depth: 1 })
    expect(header.navItems).toHaveLength(1)
  })

  it('handles booking resources, monthly availability, holds & releaseHold', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/resources')) {
        return makeJsonResponse({ docs: [{ id: 'r1', name: 'Dr. Noor' }], totalDocs: 1, limit: 100, totalPages: 1, page: 1, hasNextPage: false, hasPrevPage: false })
      }
      if (url.includes('/api/availability/monthly')) {
        return makeJsonResponse({
          success: true,
          month: '2026-11',
          serviceId: 's1',
          resourceId: null,
          days: { '2026-11-29': { available: true } },
        })
      }
      if (url.endsWith('/api/reserve/hold')) {
        return makeJsonResponse({ token: 'hold-uuid-123', expiresAt: '2026-11-29T12:05:00Z' })
      }
      if (url.endsWith('/api/reserve/hold/release')) {
        return makeJsonResponse({ released: true })
      }
      return makeJsonResponse({})
    })

    const client = createAsaasClient({ fetchFn: fetchMock as unknown as typeof fetch })

    const resList = await client.bookings.listResources({ serviceId: 's1' })
    expect(resList.docs[0].id).toBe('r1')

    const month = await client.bookings.getMonthlyAvailability({ serviceId: 's1', month: '2026-11' })
    expect(month.days['2026-11-29']?.available).toBe(true)

    const hold = await client.bookings.holdSlot({
      serviceId: 's1',
      startTime: '2026-11-29T12:00:00.000Z',
      endTime: '2026-11-29T13:00:00.000Z',
    })
    expect(hold.success).toBe(true)
    expect(hold.token).toBe('hold-uuid-123')

    const released = await client.bookings.releaseHold('hold-uuid-123')
    expect(released).toBe(true)
  })

  it('translates /api/reserve/hold errors into localized messages', async () => {
    const fetchMock = vi.fn(async () =>
      makeJsonResponse({ error: 'slot_taken' }, 409),
    )
    const client = createAsaasClient({ fetchFn: fetchMock as unknown as typeof fetch })

    const hold = await client.bookings.holdSlot({
      serviceId: 's1',
      startTime: '2026-11-29T12:00:00.000Z',
      endTime: '2026-11-29T13:00:00.000Z',
      locale: 'ar',
    })
    expect(hold.success).toBe(false)
    expect(hold.error).toContain('لم يعد متاحاً')
  })

  it('routes commerce coupons/vouchers, forms, social, account 2FA, and gamification', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/coupons/validate') return makeJsonResponse({ valid: true, code: 'SAVE10', discountAmount: 10 })
      if (url === '/api/vouchers/validate') return makeJsonResponse({ valid: true, code: 'GIFT50', appliedAmount: 50 })
      if (url === '/api/form-submissions') {
        const parsed = JSON.parse(String(init?.body))
        expect(parsed.form).toBe('form_contact')
        expect(parsed.submissionData).toEqual([{ field: 'email', value: 'a@b.com' }])
        return makeJsonResponse({ doc: { id: 'sub_1' } }, 201)
      }
      if (url.startsWith('/api/social/status')) return makeJsonResponse({ liked: true, likesCount: 5 })
      if (url === '/api/social/like') return makeJsonResponse({ liked: false, likesCount: 4 })
      if (url === '/api/social/favourite') return makeJsonResponse({ favourited: true, favouritesCount: 2 })
      if (url === '/api/social/review' && init?.method === 'DELETE') {
        expect(JSON.parse(String(init.body))).toEqual({ reviewId: 'rev_1' })
        return makeJsonResponse({ deleted: true, reviewsCount: 0 })
      }
      if (url === '/api/social/review') return makeJsonResponse({ doc: { id: 'rev_1' } })
      if (url === '/api/social/share') return makeJsonResponse({ sharesCount: 3 })
      if (url === '/api/two-factor-status') return makeJsonResponse({ signedIn: true, twoFactorEnabled: true })
      if (url === '/api/gamification/user/u1') return makeJsonResponse({ xp: 120 })
      return makeJsonResponse({})
    })

    const client = createAsaasClient({ fetchFn: fetchMock as unknown as typeof fetch })

    const coupon = await client.commerce.validateCoupon({ code: 'SAVE10', subtotal: 100 })
    expect(coupon.valid).toBe(true)

    const voucher = await client.commerce.validateVoucher({ code: 'GIFT50', subtotal: 90, currency: 'USD' })
    expect(voucher.valid).toBe(true)

    const submission = await client.content.submitForm('form_contact', { email: 'a@b.com' })
    expect(submission.doc?.id).toBe('sub_1')

    const status = await client.social.getStatus({ collection: 'products', id: 'p1' })
    expect(status.likesCount).toBe(5)

    const liked = await client.social.toggleLike({ collection: 'products', id: 'p1' })
    expect(liked.likesCount).toBe(4)

    const fav = await client.social.toggleFavourite({ collection: 'products', id: 'p1' })
    expect(fav.favourited).toBe(true)

    await client.social.submitReview({ collection: 'products', id: 'p1', score: 5, body: 'Great!' })
    const del = await client.social.deleteReview('rev_1')
    expect(del.deleted).toBe(true)

    const share = await client.social.recordShare({ collection: 'products', id: 'p1', platform: 'web' })
    expect(share.sharesCount).toBe(3)

    const tfa = await client.account.getTwoFactorStatus()
    expect(tfa.twoFactorEnabled).toBe(true)

    const gami = await client.gamification.getUserProgress('u1')
    expect(gami.xp).toBe(120)
  })

  it('throws AsaasRestError when a REST call fails', async () => {
    const fetchMock = vi.fn(async () =>
      makeJsonResponse({ message: 'Forbidden resource' }, 403),
    )
    const client = createAsaasClient({ fetchFn: fetchMock as unknown as typeof fetch })

    await expect(client.collections.findById('orders', 'o1')).rejects.toMatchObject({
      name: 'AsaasRestError',
      status: 403,
      message: 'Forbidden resource',
    })
  })
})
