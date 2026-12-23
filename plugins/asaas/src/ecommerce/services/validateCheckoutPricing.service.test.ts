import type { Payload } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearFxRateCache } from '../../payments/currency/fxSync.service'
import {
  CUSTOM_PAYABLE_CONFIG_KEY,
  getPayableRegistry,
  mergePayableCollections,
  registerPayable,
} from '../../payments/registry/payableRegistry'
import {
  dispatchPayablePaymentRefunded,
  dispatchPayablePaymentSuccess,
} from '../../payments/services/payableLifecycle.service'
import { validateCheckoutPricing } from './validateCheckoutPricing.service'

interface InMemoryStore {
  settings: Record<string, any>
  collections: Record<string, Map<string, Record<string, any>>>
}

function createMockPayload(store: InMemoryStore, seedViaCustomConfig = true) {
  const coursesPayable = {
    courses: {
      itemType: 'course',
      titleField: 'title',
      requiresShipping: false,
      validateAvailability: (doc: any, quantity: number) => {
        if (doc.status && doc.status !== 'published') {
          return { ok: false, reason: `Course "${doc.title}" is not open for enrollment.` }
        }
        if (
          typeof doc.maxSeats === 'number' &&
          (doc.enrolledCount || 0) + quantity > doc.maxSeats
        ) {
          return {
            ok: false,
            reason: `Course "${doc.title}" has reached its maximum seat capacity.`,
          }
        }
        return { ok: true }
      },
      onPaymentSuccess: async ({ payload, doc, item, transactionId, user }: any) => {
        await payload.create({
          collection: 'course-enrollments',
          data: {
            id: `enr_${doc.id}_${transactionId}`,
            course: doc.id,
            student: user?.id ?? null,
            status: 'active',
            transaction: transactionId,
            amountPaid: item.unitAmount * item.quantity,
            currency: item.currency,
          },
        })
        await payload.update({
          collection: 'courses',
          id: doc.id,
          data: { enrolledCount: (doc.enrolledCount || 0) + item.quantity },
        })
      },
      onPaymentRefunded: async ({
        payload,
        doc,
        item,
        transactionId,
        refundId,
        isFullRefund,
      }: any) => {
        if (!isFullRefund) return
        const found = await payload.find({
          collection: 'course-enrollments',
          where: { transaction: { equals: transactionId } },
        })
        for (const enr of found.docs) {
          if (enr.course === doc.id && enr.status === 'active') {
            await payload.update({
              collection: 'course-enrollments',
              id: enr.id,
              data: { status: 'revoked', refundId },
            })
          }
        }
        await payload.update({
          collection: 'courses',
          id: doc.id,
          data: { enrolledCount: Math.max(0, (doc.enrolledCount || 0) - item.quantity) },
        })
      },
    },
  }

  const findSpy = vi.fn(async ({ collection, where }: any) => {
    const colMap = store.collections[collection] ?? new Map()
    let docs = Array.from(colMap.values())

    const inIds: string[] | undefined = where?.id?.in
    if (Array.isArray(inIds)) {
      const idSet = new Set(inIds.map(String))
      docs = docs.filter((d) => idSet.has(String(d.id)))
    } else if (where?.transaction?.equals) {
      docs = docs.filter((d) => String(d.transaction) === String(where.transaction.equals))
    }

    return { docs, totalDocs: docs.length }
  })

  const findByIDSpy = vi.fn(async ({ collection, id }: any) => {
    const colMap = store.collections[collection]
    return colMap?.get(String(id)) ?? null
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

  const payload = {
    config: {
      custom: seedViaCustomConfig
        ? {
            [CUSTOM_PAYABLE_CONFIG_KEY]: mergePayableCollections(coursesPayable),
          }
        : {},
    },
    find: findSpy,
    findByID: findByIDSpy,
    create: createSpy,
    update: updateSpy,
    findGlobal: findGlobalSpy,
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
  } as unknown as Payload

  return { payload, spies: { findSpy, findByIDSpy, createSpy, updateSpy, findGlobalSpy } }
}

describe('Phase 5: Polymorphic PayableRegistry, validateCheckoutPricing & Courses lifecycle', () => {
  let store: InMemoryStore

  beforeEach(() => {
    store = {
      settings: {
        defaultCurrency: 'USD',
        supportedCurrencies: ['USD', 'SAR', 'KWD', 'JPY'],
        currencyConversionMode: 'static_rates',
        roundingMode: 'none',
        staticRates: [
          { currency: 'SAR', rate: 3.75 },
          { currency: 'KWD', rate: 0.308 },
          { currency: 'JPY', rate: 150 },
        ],
      },
      collections: {
        courses: new Map([
          [
            'course_ts',
            {
              id: 'course_ts',
              title: 'Full-Stack Payload CMS v3',
              status: 'published',
              maxSeats: 50,
              enrolledCount: 10,
              requiresShipping: false,
              taxable: true,
              priceInUSD: 4999,
              compareAtPriceInUSD: 7999,
              priceInUSDEnabled: true,
              priceInSAR: 17900,
              priceInSAREnabled: true,
            },
          ],
          [
            'course_ai',
            {
              id: 'course_ai',
              title: 'Agentic Engineering Masterclass',
              status: 'published',
              maxSeats: 2,
              enrolledCount: 2, // Full capacity
              requiresShipping: false,
              taxable: true,
              priceInUSD: 9900,
              priceInUSDEnabled: true,
            },
          ],
          [
            'course_fx',
            {
              id: 'course_fx',
              title: 'Next.js 16 Architecture',
              status: 'published',
              requiresShipping: false,
              taxable: true,
              priceInUSD: 10000, // $100.00
              priceInUSDEnabled: true,
              priceInSAR: 50000,
              priceInSAREnabled: false, // Disabled override -> must FX convert $100 * 3.75 = 375.00 SAR
            },
          ],
        ]),
        products: new Map([
          [
            'prod_book',
            {
              id: 'prod_book',
              title: 'Printed Architecture Handbook',
              inventory: 5,
              shippingRule: 'standard',
              priceInUSD: 3500,
              priceInUSDEnabled: true,
            },
          ],
          [
            'prod_shirt',
            {
              id: 'prod_shirt',
              title: 'Developer Tee',
              enableVariants: true,
              shippingRule: 'standard',
              priceInUSD: 2500,
              priceInUSDEnabled: true,
            },
          ],
        ]),
        variants: new Map([
          [
            'var_shirt_l',
            {
              id: 'var_shirt_l',
              title: 'Large',
              inventory: 4,
              priceInUSD: 2800,
              priceInUSDEnabled: true,
            },
          ],
        ]),
        services: new Map([
          [
            'svc_mentor',
            {
              id: 'svc_mentor',
              name: '1-on-1 Code Review',
              priceInUSD: 12000,
              priceInUSDEnabled: true,
              paymentRequirement: 'deposit',
              depositType: 'percentage',
              depositAmount: 25, // 25% = $30.00 = 3000 cents
            },
          ],
        ]),
        'course-enrollments': new Map(),
      },
    }
  })

  it('isolates payable registries per Payload instance via WeakMap and throws when uninitialised (§13.1)', () => {
    const { payload: uninitPayload } = createMockPayload(store, false)
    expect(() => getPayableRegistry(uninitPayload)).toThrow(/Payable registry is not initialised/i)

    const { payload: tenantA } = createMockPayload(store, false)
    const { payload: tenantB } = createMockPayload(store, false)

    registerPayable(tenantA, mergePayableCollections({ courses: { itemType: 'course' } }))
    registerPayable(tenantB, mergePayableCollections())

    expect(Object.keys(getPayableRegistry(tenantA))).toContain('courses')
    expect(Object.keys(getPayableRegistry(tenantB))).not.toContain('courses')
  })

  it('routes digital courses through checkout with zero shipping, explicit overrides, FX conversion, and tamper rejection', async () => {
    const { payload, spies } = createMockPayload(store)
    clearFxRateCache(payload)

    // 1. Purchase 2 digital courses in SAR under static_rates automated conversion mode:
    // - In static_rates mode, FX conversion overrides explicit manual prices:
    //   - course_ts ($49.99 = 4999 cents) * 3.75 = 18746 halalah
    //   - course_fx ($100.00 = 10000 cents) * 3.75 = 37500 halalah
    // Expected subtotal = 18746 + 37500 = 56246 halalah; requiresAnyShipping = false -> delivery fee forced to 0!
    const validRes = await validateCheckoutPricing({
      payload,
      currency: 'SAR',
      items: [
        { collection: 'courses', id: 'course_ts', quantity: 1 },
        { collection: 'courses', id: 'course_fx', quantity: 1 },
      ],
      deliveryFeeInSmallestUnit: 2500, // Ignored because digital-only cart requires no shipping
      claimedAmountInSmallestUnit: 56246,
    })

    expect(validRes.isValid).toBe(true)
    expect(validRes.requiresAnyShipping).toBe(false)
    expect(validRes.deliveryFeeInSmallestUnit).toBe(0)
    expect(validRes.subtotalInSmallestUnit).toBe(56246)
    expect(validRes.totalInSmallestUnit).toBe(56246)
    expect(validRes.totalInBaseUnit).toBe(562.46)
    expect(validRes.payableItems).toHaveLength(2)

    // Verify batched DB query: exactly 1 `payload.find` call on `courses` and 0 `findByID` calls!
    const courseFindCalls = spies.findSpy.mock.calls.filter(
      ([arg]) => arg?.collection === 'courses',
    )
    expect(courseFindCalls).toHaveLength(1)
    expect(spies.findByIDSpy).not.toHaveBeenCalled()

    // 1b. In Fixed Price Per Currency (manual) mode, explicit per-currency price (17900) is used:
    store.settings.currencyConversionMode = 'manual'
    clearFxRateCache(payload)
    const manualRes = await validateCheckoutPricing({
      payload,
      currency: 'SAR',
      items: [{ collection: 'courses', id: 'course_ts', quantity: 1 }],
      claimedAmountInSmallestUnit: 17900,
    })
    expect(manualRes.isValid).toBe(true)
    expect(manualRes.subtotalInSmallestUnit).toBe(17900)

    // Restore mode for subsequent assertions
    store.settings.currencyConversionMode = 'static_rates'
    clearFxRateCache(payload)

    // 2. Reject tampered client amount
    const tamperedRes = await validateCheckoutPricing({
      payload,
      currency: 'SAR',
      items: [{ collection: 'courses', id: 'course_ts', quantity: 1 }],
      claimedAmountInSmallestUnit: 100, // Claiming 1.00 SAR instead of 179.00 SAR
    })
    expect(tamperedRes.isValid).toBe(false)
    expect(tamperedRes.error).toMatch(/Price mismatch/i)
  })

  it('batches mixed polymorphic carts (courses + variant products + deposit services) without N+1 queries', async () => {
    const { payload, spies } = createMockPayload(store)
    clearFxRateCache(payload)

    // course_ts ($49.99 = 4999) + prod_book ($35.00 * 2 = 7000) + prod_shirt/var_shirt_l ($28.00 = 2800) + svc_mentor deposit ($30.00 = 3000)
    // Subtotal = 4999 + 7000 + 2800 + 3000 = 17799 cents + 500 shipping = 18299 cents
    const res = await validateCheckoutPricing({
      payload,
      currency: 'USD',
      items: [
        { collection: 'courses', id: 'course_ts', quantity: 1 },
        { collection: 'products', id: 'prod_book', quantity: 2 },
        { collection: 'products', id: 'prod_shirt', variantId: 'var_shirt_l', quantity: 1 },
        { collection: 'services', id: 'svc_mentor', quantity: 1, payDeposit: true },
      ],
      deliveryFeeInSmallestUnit: 500,
      claimedAmountInSmallestUnit: 18299,
    })

    expect(res.isValid).toBe(true)
    expect(res.requiresAnyShipping).toBe(true)
    expect(res.subtotalInSmallestUnit).toBe(17799)
    expect(res.deliveryFeeInSmallestUnit).toBe(500)
    expect(res.totalInSmallestUnit).toBe(18299)

    // 1 batch query per collection (courses, products, services, variants, variant-options) — zero findByID calls
    expect(spies.findByIDSpy).not.toHaveBeenCalled()
    expect(spies.findSpy).toHaveBeenCalledTimes(5)
  })

  it('enforces custom validateAvailability, rate pinning (§5.6), and rejects unknown payable collections', async () => {
    const { payload } = createMockPayload(store)
    clearFxRateCache(payload)

    // Seat capacity full on course_ai
    const fullSeats = await validateCheckoutPricing({
      payload,
      currency: 'USD',
      items: [{ collection: 'courses', id: 'course_ai', quantity: 1 }],
    })
    expect(fullSeats.isValid).toBe(false)
    expect(fullSeats.error).toMatch(/maximum seat capacity/i)

    // Unknown payable collection fails explicitly
    const unknownCol = await validateCheckoutPricing({
      payload,
      currency: 'USD',
      items: [{ collection: 'spaceships', id: 'ship_1', quantity: 1 }],
    })
    expect(unknownCol.isValid).toBe(false)
    expect(unknownCol.error).toMatch(/Collection "spaceships" is not registered/i)

    // Pinned FX rate snapshot overrides live/static rate changes during checkout
    store.settings.staticRates = [{ currency: 'SAR', rate: 3.9 }]
    clearFxRateCache(payload)

    const pinned = await validateCheckoutPricing({
      payload,
      currency: 'SAR',
      items: [{ collection: 'courses', id: 'course_fx', quantity: 1 }],
      ratesSnapshot: { SAR: 3.75 },
      claimedAmountInSmallestUnit: 37500,
    })
    expect(pinned.isValid).toBe(true)
    expect(pinned.totalInSmallestUnit).toBe(37500)
  })

  it('executes onPaymentSuccess enrollment fulfillment and onPaymentRefunded revocation end-to-end', async () => {
    const { payload } = createMockPayload(store)

    const checkout = await validateCheckoutPricing({
      payload,
      currency: 'USD',
      items: [
        { collection: 'courses', id: 'course_ts', quantity: 1 },
        { collection: 'products', id: 'prod_book', quantity: 2 },
      ],
    })
    expect(checkout.isValid).toBe(true)

    // 1. Payment succeeds -> enrolls student + increments enrolledCount + decrements book inventory
    const successDispatch = await dispatchPayablePaymentSuccess({
      payload,
      transactionId: 'tx_101',
      currency: 'USD',
      payableItems: checkout.payableItems,
      user: { id: 'student_42', email: 'student@example.com' },
    })
    expect(successDispatch.dispatched).toBe(2)
    expect(successDispatch.errors).toHaveLength(0)

    const updatedCourse = store.collections.courses.get('course_ts')!
    expect(updatedCourse.enrolledCount).toBe(11)

    const enrollment = store.collections['course-enrollments'].get('enr_course_ts_tx_101')!
    expect(enrollment).toBeDefined()
    expect(enrollment.status).toBe('active')
    expect(enrollment.student).toBe('student_42')
    expect(enrollment.amountPaid).toBe(4999)
    expect(enrollment.currency).toBe('USD')

    const updatedBook = store.collections.products.get('prod_book')!
    expect(updatedBook.inventory).toBe(3) // 5 - 2

    // 2. Full refund -> revokes enrollment + decrements enrolledCount + restores book inventory
    const refundDispatch = await dispatchPayablePaymentRefunded({
      payload,
      refundId: 'ref_202',
      transactionId: 'tx_101',
      isFullRefund: true,
      refundAmountInSmallestUnit: checkout.totalInSmallestUnit,
      currency: 'USD',
      payableItems: checkout.payableItems,
      user: { id: 'student_42' },
    })
    expect(refundDispatch.dispatched).toBe(2)
    expect(refundDispatch.errors).toHaveLength(0)

    expect(store.collections.courses.get('course_ts')!.enrolledCount).toBe(10)
    expect(store.collections['course-enrollments'].get('enr_course_ts_tx_101')!.status).toBe(
      'revoked',
    )
    expect(store.collections['course-enrollments'].get('enr_course_ts_tx_101')!.refundId).toBe(
      'ref_202',
    )
    expect(store.collections.products.get('prod_book')!.inventory).toBe(5)
  })

  it('rejects variable parent product without selected variant and handles -1 infinite inventory without decrementing', async () => {
    store.collections.products.set('prod_infinite', {
      id: 'prod_infinite',
      title: 'Infinite Digital Asset',
      inventory: -1,
      shippingRule: 'digital',
      priceInUSD: 1500,
      priceInUSDEnabled: true,
    })

    store.collections.variants.set('var_inf', {
      id: 'var_inf',
      title: 'Infinite Size',
      inventory: -1,
      priceInUSD: 2500,
      priceInUSDEnabled: true,
    })

    const { payload } = createMockPayload(store)
    clearFxRateCache(payload)

    // 1. Variable parent product without variantId MUST fail validation
    const missingVariant = await validateCheckoutPricing({
      payload,
      currency: 'USD',
      items: [{ collection: 'products', id: 'prod_shirt', quantity: 1 }],
    })
    expect(missingVariant.isValid).toBe(false)
    expect(missingVariant.error).toMatch(/select a variation/i)

    // 2. Simple product & variant with -1 (infinite stock) pass for arbitrary large quantity
    const infiniteCheckout = await validateCheckoutPricing({
      payload,
      currency: 'USD',
      items: [
        { collection: 'products', id: 'prod_infinite', quantity: 50 },
        { collection: 'products', id: 'prod_shirt', variantId: 'var_inf', quantity: 25 },
      ],
    })
    expect(infiniteCheckout.isValid).toBe(true)

    // 3. Payment & refund lifecycle MUST keep -1 untouched
    await dispatchPayablePaymentSuccess({
      payload,
      transactionId: 'tx_inf',
      currency: 'USD',
      payableItems: infiniteCheckout.payableItems,
    })
    expect(store.collections.products.get('prod_infinite')!.inventory).toBe(-1)
    expect(store.collections.variants.get('var_inf')!.inventory).toBe(-1)

    await dispatchPayablePaymentRefunded({
      payload,
      refundId: 'ref_inf',
      transactionId: 'tx_inf',
      isFullRefund: true,
      refundAmountInSmallestUnit: infiniteCheckout.totalInSmallestUnit,
      currency: 'USD',
      payableItems: infiniteCheckout.payableItems,
    })
    expect(store.collections.products.get('prod_infinite')!.inventory).toBe(-1)
    expect(store.collections.variants.get('var_inf')!.inventory).toBe(-1)
  })

  it('validates -1 infinite variation with parent-inherited pricing and bare options even if parent inventory is 0', async () => {
    store.collections.products.set('prod_var_inherited', {
      id: 'prod_var_inherited',
      title: 'Inherited Price Shirt',
      enableVariants: false, // Even if parent enableVariants flag is false/stale
      inventory: 0, // Stale parent inventory must not block selected -1 variant
      variantTypes: [{ id: 'vt_size', label: 'Size' }],
      shippingRule: 'standard',
      priceInUSD: 2500,
      priceInUSDEnabled: true,
    })

    store.collections.variants.set('var_inf_inherited', {
      id: 'var_inf_inherited',
      title: 'Unlimited XL',
      inventory: -1,
      options: ['opt_xl'],
      hiddenByVariantTypes: true, // Stale hidden flag overridden by variantOptions lookup
      priceInUSD: null,
      priceInUSDEnabled: false,
    })

    store.collections.variantOptions = new Map([
      ['opt_xl', { id: 'opt_xl', label: 'XL', variantType: 'vt_size' }],
    ])

    store.settings.currencyConversionMode = 'manual'
    const { payload } = createMockPayload(store)
    clearFxRateCache(payload)

    const res = await validateCheckoutPricing({
      payload,
      currency: 'USD',
      items: [
        {
          collection: 'products',
          id: 'prod_var_inherited',
          variantId: 'var_inf_inherited',
          quantity: 30,
        },
      ],
      claimedAmountInSmallestUnit: 75000,
    })

    expect(res.isValid).toBe(true)
    expect(res.subtotalInSmallestUnit).toBe(75000)
  })

  it('rejects checkout for products with sellThisProduct=false even with -1 infinite stock or valid variants', async () => {
    store.collections.products.set('prod_disabled_simple', {
      id: 'prod_disabled_simple',
      title: 'Disabled Simple Product',
      _status: 'published',
      sellThisProduct: false,
      inventory: -1,
      priceInUSD: 2500,
      priceInUSDEnabled: true,
    })

    store.collections.products.set('prod_disabled_var', {
      id: 'prod_disabled_var',
      title: 'Disabled Variable Product',
      _status: 'published',
      sellThisProduct: false,
      enableVariants: true,
      variantTypes: [{ id: 'vt_size', label: 'Size' }],
      priceInUSD: 2500,
      priceInUSDEnabled: true,
    })

    store.collections.variants.set('var_for_disabled', {
      id: 'var_for_disabled',
      title: 'Medium',
      inventory: 10,
      options: ['opt_m_disabled'],
      hiddenByVariantTypes: false,
      priceInUSD: 2500,
      priceInUSDEnabled: true,
    })

    store.collections.variantOptions = new Map([
      ['opt_m_disabled', { id: 'opt_m_disabled', label: 'M', variantType: 'vt_size' }],
    ])

    const { payload } = createMockPayload(store)
    clearFxRateCache(payload)

    const simpleRes = await validateCheckoutPricing({
      payload,
      currency: 'USD',
      items: [{ collection: 'products', id: 'prod_disabled_simple', quantity: 1 }],
    })
    expect(simpleRes.isValid).toBe(false)
    expect(simpleRes.error).toMatch(/not currently available for sale/i)

    const varRes = await validateCheckoutPricing({
      payload,
      currency: 'USD',
      items: [
        {
          collection: 'products',
          id: 'prod_disabled_var',
          variantId: 'var_for_disabled',
          quantity: 1,
        },
      ],
    })
    expect(varRes.isValid).toBe(false)
    expect(varRes.error).toMatch(/not currently available for sale/i)
  })
})
