import type { Payload } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  calculateCouponDiscount,
  createCouponsCollection,
  incrementCouponUsage,
  normalizeCouponCode,
  validateCoupon,
} from '@bunyaan/payload-marketing'
import {
  CUSTOM_PAYABLE_CONFIG_KEY,
  mergePayableCollections,
  registerPayable,
} from '../../payments/registry/payableRegistry'
import { createOrderRecord } from '../../payments/services/createOrderRecord'
import { validateCheckoutPricing } from './validateCheckoutPricing.service'

interface Store {
  settings: Record<string, any>
  collections: Record<string, Map<string, Record<string, any>>>
}

function createMockPayload(store: Store) {
  const coursesPayable = {
    courses: {
      itemType: 'course' as const,
      titleField: 'title',
      requiresShipping: false,
    },
  }

  const findSpy = vi.fn(async ({ collection, where }: any) => {
    const colMap = store.collections[collection] ?? new Map()
    let docs = Array.from(colMap.values())

    if (Array.isArray(where?.id?.in)) {
      const idSet = new Set(where.id.in.map(String))
      docs = docs.filter((d) => idSet.has(String(d.id)))
    } else if (where?.code?.equals) {
      docs = docs.filter((d) => String(d.code) === String(where.code.equals))
    } else if (where?.code?.like) {
      const needle = String(where.code.like).toLowerCase()
      docs = docs.filter((d) => String(d.code || '').toLowerCase().includes(needle))
    } else if (where?.transactions?.contains) {
      const txId = String(where.transactions.contains)
      docs = docs.filter((d) => Array.isArray(d.transactions) && d.transactions.includes(txId))
    }

    return { docs, totalDocs: docs.length }
  })

  const findByIDSpy = vi.fn(async ({ collection, id }: any) => {
    return store.collections[collection]?.get(String(id)) ?? null
  })

  const createSpy = vi.fn(async ({ collection, data }: any) => {
    if (!store.collections[collection]) {
      store.collections[collection] = new Map()
    }
    const id = data.id || `${collection}_${store.collections[collection].size + 1}`
    const created = { ...data, id }
    store.collections[collection].set(String(id), created)
    return created
  })

  const updateSpy = vi.fn(async ({ collection, id, data }: any) => {
    const colMap = store.collections[collection]
    const existing = colMap?.get(String(id)) ?? { id }
    const next = { ...existing, ...data }
    colMap?.set(String(id), next)
    return next
  })

  const findGlobalSpy = vi.fn(async ({ slug }: any) => {
    if (slug === 'settings') return store.settings
    return null
  })

  const payload: any = {
    find: findSpy,
    findByID: findByIDSpy,
    create: createSpy,
    update: updateSpy,
    findGlobal: findGlobalSpy,
    config: {
      custom: {
        [CUSTOM_PAYABLE_CONFIG_KEY]: mergePayableCollections(coursesPayable),
      },
    },
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
  }

  registerPayable(payload as Payload, mergePayableCollections(coursesPayable))
  return { payload: payload as Payload, createSpy, updateSpy }
}

describe('Marketing Plugin — Coupons collection, validation, endpoint & usage tracking', () => {
  let store: Store

  beforeEach(() => {
    store = {
      settings: {
        defaultCurrency: 'USD',
        currencies: [{ code: 'USD' }],
      },
      collections: {
        coupons: new Map([
          [
            'cpn_pct',
            {
              id: 'cpn_pct',
              code: 'SAVE20',
              type: 'percentage',
              value: 20,
              isActive: true,
              minOrderAmount: 50,
              maxUses: 5,
              usedCount: 2,
              expiresAt: '2099-12-31T23:59:59.000Z',
            },
          ],
          [
            'cpn_fixed',
            {
              id: 'cpn_fixed',
              code: 'FLAT10',
              type: 'fixed',
              value: 10,
              isActive: true,
              usedCount: 0,
            },
          ],
          [
            'cpn_inactive',
            {
              id: 'cpn_inactive',
              code: 'OFF10',
              type: 'fixed',
              value: 10,
              isActive: false,
              usedCount: 0,
            },
          ],
          [
            'cpn_expired',
            {
              id: 'cpn_expired',
              code: 'OLD20',
              type: 'percentage',
              value: 20,
              isActive: true,
              expiresAt: '2020-01-01T00:00:00.000Z',
              usedCount: 0,
            },
          ],
          [
            'cpn_maxed',
            {
              id: 'cpn_maxed',
              code: 'MAXED',
              type: 'fixed',
              value: 5,
              isActive: true,
              maxUses: 3,
              usedCount: 3,
            },
          ],
          [
            'cpn_scheduled',
            {
              id: 'cpn_scheduled',
              code: 'LAUNCH30',
              type: 'percentage',
              value: 30,
              isActive: true,
              startsAt: '2099-06-01T00:00:00.000Z',
              expiresAt: '2099-12-31T23:59:59.000Z',
              usedCount: 0,
            },
          ],
        ]),
        products: new Map([
          [
            'prod_1',
            {
              id: 'prod_1',
              title: 'Mechanical Keyboard',
              priceInUSD: 10000, // $100.00
              priceInUSDEnabled: true,
              inventory: 10,
              shippable: true,
            },
          ],
        ]),
        services: new Map([
          [
            'svc_1',
            {
              id: 'svc_1',
              name: 'Strategy Consultation',
              priceInUSD: 8000, // $80.00
              priceInUSDEnabled: true,
              paymentRequirement: 'full',
              duration: 60,
            },
          ],
        ]),
        courses: new Map([
          [
            'course_1',
            {
              id: 'course_1',
              title: 'Full-Stack Architecture',
              priceInUSD: 6000, // $60.00
              priceInUSDEnabled: true,
            },
          ],
        ]),
      },
    }
  })

  it('configures the coupons collection with required fields, uppercase normalization, and POST /validate endpoint', () => {
    const col = createCouponsCollection()
    expect(col.slug).toBe('coupons')
    const fieldNames = col.fields.flatMap((f: any) =>
      f.type === 'row' && Array.isArray(f.fields) ? f.fields.map((sf: any) => sf.name) : [f.name],
    )
    expect(fieldNames).toEqual(
      expect.arrayContaining([
        'code',
        'type',
        'value',
        'isActive',
        'startsAt',
        'expiresAt',
        'maxUses',
        'minOrderAmount',
        'usedCount',
      ]),
    )

    const expiresField: any = col.fields.find((f: any) => f.name === 'expiresAt')
    expect(
      expiresField.validate('2026-01-01T00:00:00.000Z', {
        siblingData: { startsAt: '2026-02-01T00:00:00.000Z' },
      }),
    ).toBeTypeOf('string')
    expect(
      expiresField.validate('2026-03-01T00:00:00.000Z', {
        siblingData: { startsAt: '2026-02-01T00:00:00.000Z' },
      }),
    ).toBe(true)

    const usedCountField: any = col.fields.find((f: any) => f.name === 'usedCount')
    expect(usedCountField?.admin?.readOnly).toBe(true)
    expect(usedCountField?.defaultValue).toBe(0)

    const valueField: any = col.fields
      .flatMap((f: any) => (f.type === 'row' ? f.fields : [f]))
      .find((f: any) => f.name === 'value')
    expect(valueField.validate(120, { siblingData: { type: 'percentage' } })).toBeTypeOf('string')
    expect(valueField.validate(100, { siblingData: { type: 'percentage' } })).toBe(true)
    expect(valueField.validate(250, { siblingData: { type: 'fixed' } })).toBe(true)

    const beforeValidate = col.hooks?.beforeValidate?.[0]
    expect(beforeValidate).toBeTypeOf('function')
    const normalized = beforeValidate?.({ data: { code: '  save20  ' } } as any)
    expect((normalized as any).code).toBe('SAVE20')

    const endpoints = Array.isArray(col.endpoints) ? col.endpoints : []
    const validateEndpoint = endpoints.find((ep) => ep.path === '/validate' && ep.method === 'post')
    expect(validateEndpoint).toBeDefined()
  })

  it('normalizes codes and clamps fixed & percentage discounts so totals never go below 0', () => {
    expect(normalizeCouponCode('  summer-10 ')).toBe('SUMMER-10')
    expect(calculateCouponDiscount({ type: 'percentage', value: 20, subtotal: 100 })).toEqual({
      discountAmount: 20,
      newSubtotal: 80,
    })
    expect(calculateCouponDiscount({ type: 'fixed', value: 25, subtotal: 10 })).toEqual({
      discountAmount: 10,
      newSubtotal: 0,
    })
  })

  it('validates all essential coupon rules with clear error messages and case-insensitive lookup', async () => {
    const { payload } = createMockPayload(store)

    const validPct = await validateCoupon({ payload, code: '  save20 ', subtotal: 100 })
    expect(validPct).toMatchObject({
      valid: true,
      code: 'SAVE20',
      type: 'percentage',
      value: 20,
      discountAmount: 20,
      newSubtotal: 80,
    })

    const validFixedClamped = await validateCoupon({ payload, code: 'flat10', subtotal: 6 })
    expect(validFixedClamped).toMatchObject({
      valid: true,
      code: 'FLAT10',
      type: 'fixed',
      value: 10,
      discountAmount: 6,
      newSubtotal: 0,
    })

    expect(await validateCoupon({ payload, code: 'MISSING', subtotal: 100 })).toEqual({
      valid: false,
      error: 'Invalid coupon code.',
    })
    expect(await validateCoupon({ payload, code: 'OFF10', subtotal: 100 })).toEqual({
      valid: false,
      error: 'This coupon code is no longer active.',
    })
    expect(await validateCoupon({ payload, code: 'OLD20', subtotal: 100 })).toEqual({
      valid: false,
      error: 'This coupon code has expired.',
    })
    expect(
      await validateCoupon({
        payload,
        code: 'LAUNCH30',
        subtotal: 100,
        now: new Date('2099-05-31T23:59:59.000Z'),
      }),
    ).toEqual({
      valid: false,
      error: 'This coupon code is not active yet.',
    })
    expect(
      await validateCoupon({
        payload,
        code: 'LAUNCH30',
        subtotal: 100,
        now: new Date('2099-06-01T00:00:00.000Z'),
      }),
    ).toMatchObject({
      valid: true,
      code: 'LAUNCH30',
      discountAmount: 30,
      newSubtotal: 70,
    })
    expect(await validateCoupon({ payload, code: 'MAXED', subtotal: 100 })).toEqual({
      valid: false,
      error: 'This coupon code has reached its usage limit.',
    })
    expect(await validateCoupon({ payload, code: 'SAVE20', subtotal: 40 })).toEqual({
      valid: false,
      error: 'A minimum order amount of 50 is required to use this coupon.',
    })
  })

  it('exposes POST /api/coupons/validate handler with the expected JSON contract', async () => {
    const { payload } = createMockPayload(store)
    const col = createCouponsCollection()
    const endpoints = Array.isArray(col.endpoints) ? col.endpoints : []
    const ep = endpoints.find((e) => e.path === '/validate' && e.method === 'post')!

    const okRes = await ep.handler({
      payload,
      json: async () => ({ code: 'save20', subtotal: 100 }),
    } as any)
    expect(okRes.status).toBe(200)
    expect(await okRes.json()).toEqual({
      valid: true,
      code: 'SAVE20',
      type: 'percentage',
      value: 20,
      discountAmount: 20,
      newSubtotal: 80,
    })

    const badRes = await ep.handler({
      payload,
      json: async () => ({ code: 'OLD20', subtotal: 100 }),
    } as any)
    expect(badRes.status).toBe(200)
    expect(await badRes.json()).toEqual({
      valid: false,
      error: 'This coupon code has expired.',
    })

    const earlyRes = await ep.handler({
      payload,
      json: async () => ({ code: 'LAUNCH30', subtotal: 100 }),
    } as any)
    expect(earlyRes.status).toBe(200)
    expect(await earlyRes.json()).toEqual({
      valid: false,
      error: 'This coupon code is not active yet.',
    })
  })

  it('increments usedCount by 1 via incrementCouponUsage', async () => {
    const { payload } = createMockPayload(store)
    const res = await incrementCouponUsage({ payload, code: 'save20' })
    expect(res).toEqual({ incremented: true, couponId: 'cpn_pct', usedCount: 3 })
    expect(store.collections.coupons.get('cpn_pct')?.usedCount).toBe(3)
  })

  it('re-validates coupons server-side across products, services, and custom courses and applies discount before tax & shipping', async () => {
    const { payload } = createMockPayload(store)

    // 1. Product ($100) + 20% off ($20) = $80 discounted subtotal + $12 tax + $5 shipping = $97 (9700 cents)
    const prodRes = await validateCheckoutPricing({
      payload,
      items: [{ collection: 'products', id: 'prod_1', quantity: 1 }],
      currency: 'USD',
      couponCode: 'save20',
      deliveryFeeInSmallestUnit: 500,
      taxAmountInSmallestUnit: 1200,
      claimedAmountInSmallestUnit: 9700,
    })
    expect(prodRes.isValid).toBe(true)
    expect(prodRes.couponCode).toBe('SAVE20')
    expect(prodRes.discountAmountInSmallestUnit).toBe(2000)
    expect(prodRes.totalInSmallestUnit).toBe(9700)

    // 2. Service booking ($80) + FLAT10 ($10 off) = $70 (7000 cents)
    const svcRes = await validateCheckoutPricing({
      payload,
      items: [{ collection: 'services', id: 'svc_1', quantity: 1 }],
      currency: 'USD',
      couponCode: 'FLAT10',
      claimedAmountInSmallestUnit: 7000,
    })
    expect(svcRes.isValid).toBe(true)
    expect(svcRes.discountAmountInSmallestUnit).toBe(1000)
    expect(svcRes.totalInSmallestUnit).toBe(7000)

    // 3. Custom payable collection (course $60) + SAVE20 ($12 off) = $48 (4800 cents)
    const courseRes = await validateCheckoutPricing({
      payload,
      items: [{ collection: 'courses', id: 'course_1', quantity: 1 }],
      currency: 'USD',
      couponCode: 'SAVE20',
      claimedAmountInSmallestUnit: 4800,
    })
    expect(courseRes.isValid).toBe(true)
    expect(courseRes.discountAmountInSmallestUnit).toBe(1200)
    expect(courseRes.totalInSmallestUnit).toBe(4800)

    // 4. Rejects invalid coupon & rejects tampered client total
    const expiredRes = await validateCheckoutPricing({
      payload,
      items: [{ collection: 'courses', id: 'course_1', quantity: 1 }],
      currency: 'USD',
      couponCode: 'OLD20',
    })
    expect(expiredRes.isValid).toBe(false)
    expect(expiredRes.error).toContain('expired')

    const scheduledRes = await validateCheckoutPricing({
      payload,
      items: [{ collection: 'courses', id: 'course_1', quantity: 1 }],
      currency: 'USD',
      couponCode: 'LAUNCH30',
    })
    expect(scheduledRes.isValid).toBe(false)
    expect(scheduledRes.error).toBe('This coupon code is not active yet.')

    const tamperedRes = await validateCheckoutPricing({
      payload,
      items: [{ collection: 'products', id: 'prod_1', quantity: 1 }],
      currency: 'USD',
      couponCode: 'FLAT10',
      claimedAmountInSmallestUnit: 5000, // client claims $50 instead of authoritative $90
    })
    expect(tamperedRes.isValid).toBe(false)
    expect(tamperedRes.totalInSmallestUnit).toBe(9000)
    expect(tamperedRes.error).toContain('Price mismatch')
  })

  it('persists couponCode and discountAmount on created orders', async () => {
    const { payload } = createMockPayload(store)
    const order = await createOrderRecord({
      payload,
      amount: 8000,
      currency: 'USD',
      items: [{ product: 'prod_1', quantity: 1 }],
      metadata: {
        couponCode: 'save20',
        discountAmount: '2000',
      },
    })

    expect(order.created).toBe(true)
    expect(order.doc?.couponCode).toBe('SAVE20')
    expect(order.doc?.discountAmount).toBe(2000)
  })
})
