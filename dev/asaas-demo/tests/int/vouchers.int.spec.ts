import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  Vouchers,
  createVouchersCollection,
  generateVoucherCode,
  normalizeVoucherCode,
  formatVoucherCodeForDisplay,
  isValidVoucherCodeFormat,
  validateVoucher,
  redeemVoucher,
  getUserVouchers,
  getMarketingSettings,
  MarketingSettings,
  VOUCHERS_COLLECTION_SLUG,
  DEFAULT_VOUCHER_CODE_LENGTH,
  DEFAULT_ANNOUNCEMENT_INTERVAL,
  asaasMarketingPlugin,
} from '../../../../plugins/marketing/src/index'

interface StoreRecord {
  id: string
  [key: string]: any
}

function createInMemoryPayload(marketingSettings: any = {}) {
  let seq = 1
  const db: Record<string, StoreRecord[]> = {
    vouchers: [],
    users: [],
  }

  const globals: Record<string, any> = {
    'marketing-settings': {
      discountRedemptionMode: 'exclusive',
      voucherCodeLength: 8,
      ...marketingSettings,
    },
  }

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
      } else if (cond !== undefined) {
        if (val !== cond) return false
      }
    }
    return true
  }

  const mockPayload: any = {
    collections: {
      vouchers: {},
      users: {},
    },
    config: {
      custom: {
        marketingPlugin: {
          options: {},
          roleChecks: {
            isAdmin: (u: any) => u?.role === 'admin',
            isEditor: (u: any) => u?.role === 'editor',
          },
          usersCollection: 'users',
        },
      },
    },
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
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
    findGlobal: vi.fn(async ({ slug }: any) => {
      return globals[slug] || null
    }),
    create: vi.fn(async ({ collection, data }: any) => {
      const id = `${collection}-${seq++}`
      const doc: StoreRecord = { id, ...data }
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
    updateGlobal: vi.fn(async ({ slug, data }: any) => {
      globals[slug] = { ...globals[slug], ...data }
      return globals[slug]
    }),
    db: {
      // Mock for MongoDB atomic operations
      collections: {
        vouchers: {
          db: {
            collection: () => ({
              findOneAndUpdate: vi.fn(async (filter: any, update: any) => {
                const list = db.vouchers || []
                const doc = list.find((d) => d.id === filter._id || d.code === filter.code)
                if (!doc) return { value: null }
                if (update.$inc) {
                  for (const [key, val] of Object.entries(update.$inc)) {
                    ;(doc as any)[key] = ((doc as any)[key] || 0) + (val as number)
                  }
                }
                if (update.$set) {
                  Object.assign(doc, update.$set)
                }
                if (update.$push) {
                  for (const [key, val] of Object.entries(update.$push)) {
                    if (!Array.isArray((doc as any)[key])) {
                      ;(doc as any)[key] = []
                    }
                    ;(doc as any)[key].push(val)
                  }
                }
                return { value: doc }
              }),
            }),
          },
        },
      },
    },
    _db: db,
    _globals: globals,
  }

  return mockPayload
}

const mockState = {
  payload: createInMemoryPayload(),
}

describe('Vouchers / Gift Cards Feature', () => {
  beforeEach(() => {
    mockState.payload = createInMemoryPayload()
  })

  describe('Code Generation & Validation', () => {
    it('generates cryptographically secure codes of default length', () => {
      const code = generateVoucherCode()
      expect(code).toHaveLength(DEFAULT_VOUCHER_CODE_LENGTH)
      expect(code).toMatch(/^[ACDEFGHJKLMNPQRSTUVWXYZ23456789]+$/)
    })

    it('generates codes of custom length', () => {
      const code6 = generateVoucherCode(6)
      expect(code6).toHaveLength(6)

      const code12 = generateVoucherCode(12)
      expect(code12).toHaveLength(12)

      const code16 = generateVoucherCode(16)
      expect(code16).toHaveLength(16)
    })

    it('clamps code length to valid range (6-16)', () => {
      const tooShort = generateVoucherCode(4)
      expect(tooShort).toHaveLength(6)

      const tooLong = generateVoucherCode(20)
      expect(tooLong).toHaveLength(16)
    })

    it('generates unique codes', () => {
      const codes = new Set<string>()
      for (let i = 0; i < 100; i++) {
        codes.add(generateVoucherCode())
      }
      expect(codes.size).toBe(100)
    })

    it('normalizes voucher codes correctly', () => {
      expect(normalizeVoucherCode('abcd-1234')).toBe('ABCD1234')
      expect(normalizeVoucherCode('  ABCD 1234  ')).toBe('ABCD1234')
      expect(normalizeVoucherCode('abcd1234')).toBe('ABCD1234')
    })

    it('formats codes for display with dash', () => {
      expect(formatVoucherCodeForDisplay('ABCD1234')).toBe('ABCD-1234')
      expect(formatVoucherCodeForDisplay('ABCDEF123456')).toBe('ABCDEF-123456')
      // Short codes (less than 4 chars) don't get a dash
      expect(formatVoucherCodeForDisplay('ABC')).toBe('ABC')
      expect(formatVoucherCodeForDisplay('ABCD')).toBe('AB-CD')
    })

    it('validates code format (characters only)', () => {
      // Valid codes use only ACDEFGHJKLMNPQRSTUVWXYZ23456789
      expect(isValidVoucherCodeFormat('ACDEFGHJ')).toBe(true)
      expect(isValidVoucherCodeFormat('KLMNPQRS')).toBe(true)
      expect(isValidVoucherCodeFormat('23456789')).toBe(true)
      expect(isValidVoucherCodeFormat('ACDE2345')).toBe(true)

      // Invalid characters (O, I, L, B, 0, 1)
      expect(isValidVoucherCodeFormat('ABCD0123')).toBe(false) // Contains 0, 1, B
      expect(isValidVoucherCodeFormat('OILB0000')).toBe(false) // Contains O, I, L, B, 0
      expect(isValidVoucherCodeFormat('')).toBe(false)
    })
  })

  describe('Voucher Validation', () => {
    it('validates a valid voucher', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
        },
      })

      const result = await validateVoucher({
        payload,
        code,
        subtotal: 150,
        targetCurrency: 'USD',
      })

      expect(result.valid).toBe(true)
      if (result.valid) {
        expect(result.applicableAmount).toBe(100)
        expect(result.newBalance).toBe(0)
      }
    })

    it('rejects inactive voucher', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: false,
          isUsed: false,
        },
      })

      const result = await validateVoucher({
        payload,
        code,
        subtotal: 150,
        targetCurrency: 'USD',
      })

      expect(result.valid).toBe(false)
      if (!result.valid) {
        expect(result.error).toContain('no longer active')
      }
    })

    it('rejects fully used voucher', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 0 }],
          isActive: true,
          isUsed: true,
        },
      })

      const result = await validateVoucher({
        payload,
        code,
        subtotal: 150,
        targetCurrency: 'USD',
      })

      expect(result.valid).toBe(false)
      if (!result.valid) {
        expect(result.error).toContain('fully redeemed')
      }
    })

    it('rejects expired voucher', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
          expiresAt: yesterday.toISOString(),
        },
      })

      const result = await validateVoucher({
        payload,
        code,
        subtotal: 150,
        targetCurrency: 'USD',
      })

      expect(result.valid).toBe(false)
      if (!result.valid) {
        expect(result.error).toContain('expired')
      }
    })

    it('rejects voucher not yet active', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
          startsAt: tomorrow.toISOString(),
        },
      })

      const result = await validateVoucher({
        payload,
        code,
        subtotal: 150,
        targetCurrency: 'USD',
      })

      expect(result.valid).toBe(false)
      if (!result.valid) {
        expect(result.error).toContain('not active yet')
      }
    })

    it('rejects user-exclusive voucher for wrong user', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
          user: 'user-alice',
        },
      })

      const result = await validateVoucher({
        payload,
        code,
        subtotal: 150,
        userId: 'user-bob',
        targetCurrency: 'USD',
      })

      expect(result.valid).toBe(false)
      if (!result.valid) {
        expect(result.error).toContain('different user')
      }
    })

    it('accepts user-exclusive voucher for correct user', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
          user: 'user-alice',
        },
      })

      const result = await validateVoucher({
        payload,
        code,
        subtotal: 150,
        userId: 'user-alice',
        targetCurrency: 'USD',
      })

      expect(result.valid).toBe(true)
    })

    it('calculates partial redemption correctly', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
        },
      })

      // Subtotal less than voucher value
      const result = await validateVoucher({
        payload,
        code,
        subtotal: 60,
        targetCurrency: 'USD',
      })

      expect(result.valid).toBe(true)
      if (result.valid) {
        expect(result.applicableAmount).toBe(60)
        expect(result.newBalance).toBe(40)
      }
    })
  })

  describe('Voucher Redemption', () => {
    it('redeems voucher and updates balance', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
          redemptionHistory: [],
        },
      })

      const result = await redeemVoucher({
        payload,
        code,
        amount: 60,
        currency: 'USD',
        userId: 'user-123',
        orderCollection: 'orders',
        orderId: 'order-456',
      })

      expect(result.redeemed).toBe(true)
      expect(result.amountDeducted).toBe(60)
      expect(result.balancesBefore?.USD).toBe(100)
      expect(result.balancesAfter?.USD).toBe(40)
    })

    it('marks voucher as used when fully redeemed', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      const voucher = await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
          redemptionHistory: [],
        },
      })

      await redeemVoucher({
        payload,
        code,
        amount: 100,
        currency: 'USD',
        userId: 'user-123',
      })

      // Check the voucher was marked as used
      const updated = payload._db.vouchers.find((v: any) => v.id === voucher.id)
      expect(updated.isUsed).toBe(true)
      expect(updated.currencies[0].remainingBalance).toBe(0)
    })

    it('supports partial redemption across multiple orders', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
          redemptionHistory: [],
        },
      })

      // First redemption
      const result1 = await redeemVoucher({
        payload,
        code,
        amount: 30,
        currency: 'USD',
        orderId: 'order-1',
      })
      expect(result1.balancesAfter?.USD).toBe(70)

      // Second redemption
      const result2 = await redeemVoucher({
        payload,
        code,
        amount: 40,
        currency: 'USD',
        orderId: 'order-2',
      })
      expect(result2.balancesBefore?.USD).toBe(70)
      expect(result2.balancesAfter?.USD).toBe(30)

      // Third redemption (remaining)
      const result3 = await redeemVoucher({
        payload,
        code,
        amount: 30,
        currency: 'USD',
        orderId: 'order-3',
      })
      expect(result3.balancesAfter?.USD).toBe(0)
    })

    it('caps redemption to available balance', async () => {
      const payload = mockState.payload
      const code = generateVoucherCode()

      await payload.create({
        collection: 'vouchers',
        data: {
          code,
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 50 }],
          isActive: true,
          isUsed: false,
          redemptionHistory: [],
        },
      })

      const result = await redeemVoucher({
        payload,
        code,
        amount: 60, // More than remaining balance
        currency: 'USD',
      })

      // Should redeem up to the remaining balance (50), not reject
      expect(result.redeemed).toBe(true)
      expect(result.balancesBefore?.USD).toBe(50)
      expect(result.balancesAfter?.USD).toBe(0) // Fully redeemed
    })
  })

  describe('Get User Vouchers', () => {
    it('fetches vouchers assigned to user', async () => {
      const payload = mockState.payload

      await payload.create({
        collection: 'vouchers',
        data: {
          code: generateVoucherCode(),
          currencies: [{ currency: 'USD', initialValue: 50, remainingBalance: 50 }],
          isActive: true,
          isUsed: false,
          user: 'user-alice',
        },
      })

      await payload.create({
        collection: 'vouchers',
        data: {
          code: generateVoucherCode(),
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
          user: 'user-bob',
        },
      })

      const result = await getUserVouchers({
        payload,
        userId: 'user-alice',
      })

      expect(result.vouchers).toHaveLength(1)
      expect(result.vouchers[0].currencies[0].initialValue).toBe(50)
    })

    it('includes redeemed vouchers by user', async () => {
      const payload = mockState.payload

      await payload.create({
        collection: 'vouchers',
        data: {
          code: generateVoucherCode(),
          currencies: [{ currency: 'USD', initialValue: 50, remainingBalance: 50 }],
          isActive: true,
          isUsed: false,
          redeemedBy: 'user-alice',
        },
      })

      const result = await getUserVouchers({
        payload,
        userId: 'user-alice',
      })

      expect(result.vouchers).toHaveLength(1)
    })

    it('excludes used vouchers when requested', async () => {
      const payload = mockState.payload

      await payload.create({
        collection: 'vouchers',
        data: {
          code: generateVoucherCode(),
          currencies: [{ currency: 'USD', initialValue: 50, remainingBalance: 0 }],
          isActive: true,
          isUsed: true,
          user: 'user-alice',
        },
      })

      await payload.create({
        collection: 'vouchers',
        data: {
          code: generateVoucherCode(),
          currencies: [{ currency: 'USD', initialValue: 100, remainingBalance: 100 }],
          isActive: true,
          isUsed: false,
          user: 'user-alice',
        },
      })

      const result = await getUserVouchers({
        payload,
        userId: 'user-alice',
        includeFullyRedeemed: false, // Correct parameter name
      })

      expect(result.vouchers).toHaveLength(1)
      expect(result.vouchers[0].currencies[0].initialValue).toBe(100)
    })
  })

  describe('Marketing Settings Integration', () => {
    it('provides default settings', async () => {
      const payload = mockState.payload
      const settings = await getMarketingSettings(payload, true) // bypass cache

      expect(settings.announcementInterval).toBe(DEFAULT_ANNOUNCEMENT_INTERVAL)
      expect(settings.discountRedemptionMode).toBe('exclusive')
      expect(settings.voucherCodeLength).toBe(8)
    })

    it('reads custom voucher code length and announcement interval from settings', async () => {
      const payload = createInMemoryPayload({
        voucherCodeLength: 12,
        announcementInterval: 15,
      })
      const settings = await getMarketingSettings(payload, true) // bypass cache

      expect(settings.voucherCodeLength).toBe(12)
      expect(settings.announcementInterval).toBe(15)
    })

    it('falls back to default announcement interval for invalid values', async () => {
      const payload = createInMemoryPayload({ announcementInterval: 0 })
      const settings = await getMarketingSettings(payload, true)

      expect(settings.announcementInterval).toBe(DEFAULT_ANNOUNCEMENT_INTERVAL)
    })

    it('Marketing Settings global has announcements interval and voucher code length fields', () => {
      const tabs = MarketingSettings.fields.find((f: any) => f.type === 'tabs') as any
      expect(tabs).toBeDefined()

      const announcementsTab = tabs.tabs.find((t: any) =>
        t.fields?.some((f: any) => f.name === 'announcementInterval'),
      )
      expect(announcementsTab).toBeDefined()

      const intervalField = announcementsTab.fields.find(
        (f: any) => f.name === 'announcementInterval',
      )
      expect(intervalField).toBeDefined()
      expect(intervalField.type).toBe('number')
      expect(intervalField.defaultValue).toBe(8)
      expect(intervalField.min).toBe(1)

      const vouchersTab = tabs.tabs.find((t: any) =>
        t.fields?.some((f: any) => f.name === 'voucherCodeLength'),
      )
      expect(vouchersTab).toBeDefined()

      const codeLength = vouchersTab.fields.find((f: any) => f.name === 'voucherCodeLength')
      expect(codeLength).toBeDefined()
      expect(codeLength.type).toBe('number')
      expect(codeLength.defaultValue).toBe(8)
      expect(codeLength.min).toBe(6)
      expect(codeLength.max).toBe(16)
    })
  })

  describe('Collection Configuration', () => {
    it('creates Vouchers collection with correct slug', () => {
      expect(Vouchers.slug).toBe(VOUCHERS_COLLECTION_SLUG)
      expect(Vouchers.slug).toBe('vouchers')
    })

    it('has required fields', () => {
      // Helper to recursively extract field names (handles rows and collapsibles)
      const extractFieldNames = (fields: any[]): string[] => {
        const names: string[] = []
        for (const f of fields) {
          if (f.name) names.push(f.name)
          if (f.fields) names.push(...extractFieldNames(f.fields))
          if (f.tabs) {
            for (const tab of f.tabs) {
              if (tab.fields) names.push(...extractFieldNames(tab.fields))
            }
          }
        }
        return names
      }

      const fieldNames = extractFieldNames(Vouchers.fields)

      expect(fieldNames).toContain('code')
      expect(fieldNames).toContain('initialValue')
      expect(fieldNames).toContain('remainingBalance')
      expect(fieldNames).toContain('isActive')
      expect(fieldNames).toContain('isUsed')
      expect(fieldNames).toContain('startsAt')
      expect(fieldNames).toContain('expiresAt')
    })

    it('configures code field with custom admin component', () => {
      const codeField = Vouchers.fields.find((f: any) => f.name === 'code') as any
      expect(codeField).toBeDefined()
      expect(codeField.unique).toBe(true)
      expect(codeField.index).toBe(true)
      expect(codeField.admin?.components?.Field).toContain('VoucherCodeField')
    })

    it('creates collection with custom users collection', () => {
      const customVouchers = createVouchersCollection({
        usersCollection: 'customers',
      })

      const userField = customVouchers.fields.find((f: any) => f.name === 'user') as any
      expect(userField).toBeDefined()
      expect(userField.relationTo).toBe('customers')
    })

    it('plugin injects Vouchers collection and Marketing Settings global', async () => {
      const pluginResult = await asaasMarketingPlugin({})({
        collections: [],
        globals: [],
      } as any)

      expect(pluginResult.collections?.some((c) => c.slug === 'vouchers')).toBe(true)
      expect(pluginResult.globals?.some((g) => g.slug === 'marketing-settings')).toBe(true)

      // Standalone safety: when pages/posts/categories do not exist, no dangling relationships are added
      const announcements = pluginResult.collections?.find((c) => c.slug === 'announcements')
      expect(announcements).toBeDefined()
      expect(announcements?.fields.some((f: any) => f.name === 'categories')).toBe(false)
      const linkField = announcements?.fields.find((f: any) => f.name === 'link') as any
      expect(linkField?.fields?.some((f: any) => f.name === 'reference')).toBe(false)
      const typeField = linkField?.fields?.find((f: any) => f.name === 'type') as any
      expect(typeField?.defaultValue).toBe('custom')

      // Returns 403 (not 500 TypeError) when unauthenticated user hits GET /api/vouchers/user/:userId
      const vouchers = pluginResult.collections?.find((c) => c.slug === 'vouchers')
      const userEndpoint = vouchers?.endpoints?.find((e) => e.path === '/user/:userId')
      expect(userEndpoint).toBeDefined()
      const res = await userEndpoint!.handler({
        url: 'http://localhost:3000/api/vouchers/user/user-1',
        user: null,
        payload: mockState.payload,
      } as any)
      expect(res.status).toBe(403)
    })
  })
})
