import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'
import { hasVariantOwnPricing } from '../../payments/currency/resolveItemPrice'
import {
  populateProductVariants,
  populateProductVariantsEndpoint,
  withPopulateProductVariantsEndpoint,
} from './populateProductVariants.service'

function createMockPayload(options?: {
  product?: Record<string, any> | null
  variantTypes?: Record<string, any>[]
  variants?: Record<string, any>[]
}) {
  const createdDocs: Record<string, any>[] = []
  let seq = 1

  const product = options?.product !== undefined ? options.product : null
  const vtMap = new Map((options?.variantTypes ?? []).map((vt) => [String(vt.id), vt]))
  const existingVariants = [...(options?.variants ?? [])]

  const createSpy = vi.fn(async ({ collection, data }: any) => {
    if (collection === 'variants') {
      const doc = {
        id: `gen-var-${seq++}`,
        ...data,
      }
      createdDocs.push(doc)
      existingVariants.push(doc)
      return doc
    }
    return { id: `doc-${seq++}`, ...data }
  })

  const updateSpy = vi.fn(async ({ id, data }: any) => ({ id, ...data }))

  const findByIDSpy = vi.fn(async ({ collection, id }: any) => {
    if (collection === 'products') {
      return product && String(product.id) === String(id) ? product : null
    }
    if (collection === 'variantTypes') {
      return vtMap.get(String(id)) ?? null
    }
    return null
  })

  const findSpy = vi.fn(async ({ collection }: any) => {
    if (collection === 'variants') {
      return { docs: existingVariants }
    }
    return { docs: [] }
  })

  const payload = {
    findByID: findByIDSpy,
    find: findSpy,
    create: createSpy,
    update: updateSpy,
  } as unknown as Payload

  return { payload, spies: { createSpy, updateSpy, findByIDSpy, findSpy }, createdDocs }
}

describe('populateProductVariants service & endpoint', () => {
  it('generates only remaining variations with 0 stock, parent-inherited price, and alphabetical titles', async () => {
    const { payload, createdDocs, spies } = createMockPayload({
      product: {
        id: 'prod-shirt',
        title: 'Classic Shirt',
        enableVariants: true,
        variantTypes: ['vt-color', 'vt-size'],
        inventory: 5,
      },
      variantTypes: [
        {
          id: 'vt-color',
          name: 'color',
          label: 'Color',
          options: {
            docs: [
              { id: 'opt-black', label: 'Black', value: 'black' },
              { id: 'opt-white', label: 'White', value: 'white' },
            ],
          },
        },
        {
          id: 'vt-size',
          name: 'size',
          label: 'Size',
          options: {
            docs: [
              { id: 'opt-small', label: 'Small', value: 'small' },
              { id: 'opt-large', label: 'Large', value: 'large' },
            ],
          },
        },
      ],
      variants: [
        // Existing variation Black + Small with inventory 5
        {
          id: 'var-existing-1',
          product: 'prod-shirt',
          options: ['opt-black', 'opt-small'],
          inventory: 5,
        },
      ],
    })

    const res = await populateProductVariants({
      payload,
      productId: 'prod-shirt',
      user: { id: 'admin-1', role: 'admin' },
    })

    expect(res.ok).toBe(true)
    expect(res.status).toBe(201)
    expect(res.existingCount).toBe(1)
    expect(res.totalPossible).toBe(4)
    expect(res.createdCount).toBe(3)
    expect(res.createdVariantIds).toHaveLength(3)

    // Verify every generated variant has stock 0, inherits parent price, and uses sorted title
    expect(
      createdDocs.map((d) => ({
        title: d.title,
        inventory: d.inventory,
        options: d.options,
        ownPrice: hasVariantOwnPricing(d, 'USD'),
      })),
    ).toEqual([
      {
        title: 'Classic Shirt - Black - Large',
        inventory: 0,
        options: ['opt-black', 'opt-large'],
        ownPrice: false,
      },
      {
        title: 'Classic Shirt - Small - White',
        inventory: 0,
        options: ['opt-white', 'opt-small'],
        ownPrice: false,
      },
      {
        title: 'Classic Shirt - Large - White',
        inventory: 0,
        options: ['opt-white', 'opt-large'],
        ownPrice: false,
      },
    ])

    // Does not clobber pricing triad flags on generated variations
    for (const doc of createdDocs) {
      expect(doc.priceInUSD).toBeUndefined()
      expect(doc.priceInUSDEnabled).toBeUndefined()
    }

    expect(spies.createSpy).toHaveBeenCalledTimes(3)
    const variantUpdateCalls = spies.updateSpy.mock.calls.filter(
      (call) => call[0]?.collection === 'variants',
    )
    expect(variantUpdateCalls).toHaveLength(0)
  })

  it('never edits or overrides existing variations (including custom title/price/stock, reversed option order, or deletedAt: null)', async () => {
    const existingCustomVariant = {
      id: 'var-custom-1',
      product: 'prod-shirt',
      title: 'Handcrafted Special Edition',
      // Reversed order relative to [vt-color, vt-size] + explicit deletedAt: null
      options: ['opt-small', 'opt-black'],
      inventory: 12,
      priceInUSD: 7500,
      priceInUSDEnabled: true,
      deletedAt: null,
    }

    const { payload, createdDocs, spies } = createMockPayload({
      product: {
        id: 'prod-shirt',
        title: 'Classic Shirt',
        enableVariants: true,
        variantTypes: ['vt-color', 'vt-size'],
        inventory: 12,
      },
      variantTypes: [
        {
          id: 'vt-color',
          name: 'color',
          label: 'Color',
          options: {
            docs: [
              { id: 'opt-black', label: 'Black', value: 'black' },
              { id: 'opt-white', label: 'White', value: 'white' },
            ],
          },
        },
        {
          id: 'vt-size',
          name: 'size',
          label: 'Size',
          options: {
            docs: [
              { id: 'opt-small', label: 'Small', value: 'small' },
              { id: 'opt-large', label: 'Large', value: 'large' },
            ],
          },
        },
      ],
      variants: [existingCustomVariant],
    })

    const res = await populateProductVariants({
      payload,
      productId: 'prod-shirt',
      user: { id: 'admin-1', role: 'admin' },
    })

    expect(res.ok).toBe(true)
    expect(res.status).toBe(201)
    expect(res.existingCount).toBe(1)
    expect(res.createdCount).toBe(3)
    expect(spies.createSpy).toHaveBeenCalledTimes(3)
    expect(
      spies.updateSpy.mock.calls.filter((call) => call[0]?.collection === 'variants'),
    ).toHaveLength(0)
    // Existing variation object remains completely untouched
    expect(existingCustomVariant).toEqual({
      id: 'var-custom-1',
      product: 'prod-shirt',
      title: 'Handcrafted Special Edition',
      options: ['opt-small', 'opt-black'],
      inventory: 12,
      priceInUSD: 7500,
      priceInUSDEnabled: true,
      deletedAt: null,
    })
    // None of the newly created variations duplicate [opt-black, opt-small]
    expect(
      createdDocs.some(
        (d) => d.options.includes('opt-black') && d.options.includes('opt-small'),
      ),
    ).toBe(false)
  })

  it('fails closed without creating variants when loading existing variations fails', async () => {
    const { payload, spies } = createMockPayload({
      product: {
        id: 'prod-1',
        title: 'Hat',
        enableVariants: true,
        variantTypes: ['vt-size'],
      },
      variantTypes: [
        {
          id: 'vt-size',
          name: 'size',
          label: 'Size',
          options: { docs: [{ id: 'opt-one', label: 'One Size', value: 'one' }] },
        },
      ],
    })
    ;(payload.find as any).mockRejectedValueOnce(new Error('DB connection error'))

    const res = await populateProductVariants({
      payload,
      productId: 'prod-1',
      user: { id: 'admin-1', role: 'admin' },
    })

    expect(res.ok).toBe(false)
    expect(res.status).toBe(500)
    expect(res.createdCount).toBe(0)
    expect(spies.createSpy).not.toHaveBeenCalled()
  })

  it('is idempotent when all variation combinations already exist', async () => {
    const { payload, spies } = createMockPayload({
      product: {
        id: 'prod-1',
        title: 'Hat',
        enableVariants: true,
        variantTypes: ['vt-size'],
      },
      variantTypes: [
        {
          id: 'vt-size',
          name: 'size',
          label: 'Size',
          options: { docs: [{ id: 'opt-one', label: 'One Size', value: 'one' }] },
        },
      ],
      variants: [{ id: 'v-1', product: 'prod-1', options: ['opt-one'], inventory: 3 }],
    })

    const res = await populateProductVariants({
      payload,
      productId: 'prod-1',
      user: { id: 'admin-1', role: 'admin' },
    })

    expect(res.ok).toBe(true)
    expect(res.status).toBe(200)
    expect(res.createdCount).toBe(0)
    expect(res.message).toMatch(/already exist/i)
    expect(spies.createSpy).not.toHaveBeenCalled()
  })

  it('returns clear validation error when selected variantType has no options configured', async () => {
    const { payload, spies } = createMockPayload({
      product: {
        id: 'prod-1',
        title: 'Shirt',
        enableVariants: true,
        variantTypes: ['vt-empty'],
      },
      variantTypes: [
        {
          id: 'vt-empty',
          name: 'color',
          label: 'Color',
          options: { docs: [] },
        },
      ],
    })

    const res = await populateProductVariants({
      payload,
      productId: 'prod-1',
      user: { id: 'admin-1', role: 'admin' },
    })

    expect(res.ok).toBe(false)
    expect(res.status).toBe(400)
    expect(res.error).toContain('Color')
    expect(spies.createSpy).not.toHaveBeenCalled()
  })

  it('populateProductVariantsEndpoint enforces admin/editor authorization and returns JSON result', async () => {
    const { payload } = createMockPayload({
      product: {
        id: 'prod-1',
        title: 'Bottle',
        enableVariants: true,
        variantTypes: ['vt-cap'],
      },
      variantTypes: [
        {
          id: 'vt-cap',
          name: 'cap',
          label: 'Capacity',
          options: { docs: [{ id: 'opt-500', label: '500ml', value: '500ml' }] },
        },
      ],
    })

    const unauth = await populateProductVariantsEndpoint.handler({
      payload,
      user: null,
    } as any)
    expect(unauth.status).toBe(401)

    const customer = await populateProductVariantsEndpoint.handler({
      payload,
      user: { id: 'cust-1', role: 'customer' },
    } as any)
    expect(customer.status).toBe(403)

    const okRes = await populateProductVariantsEndpoint.handler({
      payload,
      user: { id: 'admin-1', role: 'admin' },
      routeParams: { collection: 'products' },
      json: async () => ({ productId: 'prod-1' }),
    } as any)
    expect(okRes.status).toBe(201)
    const body = await okRes.json()
    expect(body.ok).toBe(true)
    expect(body.createdCount).toBe(1)
  })

  it('withPopulateProductVariantsEndpoint attaches POST /populate-variants idempotently onto products collection', () => {
    expect(populateProductVariantsEndpoint.path).toBe('/populate-variants')
    expect(populateProductVariantsEndpoint.method).toBe('post')

    const enhanced = withPopulateProductVariantsEndpoint({
      slug: 'products',
      endpoints: [{ path: '/existing', method: 'get', handler: async () => Response.json({}) }],
    })
    expect(enhanced.endpoints).toHaveLength(2)
    expect(enhanced.endpoints?.[1]).toBe(populateProductVariantsEndpoint)

    // Idempotent when called a second time
    const twice = withPopulateProductVariantsEndpoint(enhanced)
    expect(twice.endpoints).toHaveLength(2)

    // Respects `endpoints: false`
    expect(withPopulateProductVariantsEndpoint({ endpoints: false }).endpoints).toBe(false)
  })

  it('permanently purges legacy trashed variants, omits deletedAt query when trash is disabled, and populates only the single deleted Color x Size combination', async () => {
    const deleteManySpy = vi.fn(async () => ({ deletedCount: 1 }))
    const { payload, createdDocs, spies } = createMockPayload({
      product: {
        id: 'prod-shirt',
        title: 'Classic Shirt',
        enableVariants: true,
        variantTypes: ['vt-color', 'vt-size'],
        inventory: 0,
      },
      variantTypes: [
        {
          id: 'vt-color',
          name: 'color',
          label: 'Color',
          options: {
            docs: [
              { id: 'opt-red', label: 'Red', value: 'red' },
              { id: 'opt-blue', label: 'Blue', value: 'blue' },
            ],
          },
        },
        {
          id: 'vt-size',
          name: 'size',
          label: 'Size',
          options: {
            docs: [
              { id: 'opt-small', label: 'Small', value: 'small' },
              { id: 'opt-medium', label: 'Medium', value: 'medium' },
            ],
          },
        },
      ],
      // Only 3 of 4 remain active after deleting Blue - Small
      variants: [
        { id: 'v-1', product: 'prod-shirt', options: ['opt-red', 'opt-small'], inventory: 2 },
        { id: 'v-2', product: 'prod-shirt', options: ['opt-red', 'opt-medium'], inventory: 3 },
        { id: 'v-3', product: 'prod-shirt', options: ['opt-blue', 'opt-medium'], inventory: 4 },
      ],
    })

    ;(payload as any).collections = {
      variants: { config: { slug: 'variants', trash: false } },
    }
    ;(payload as any).db = {
      collections: {
        variants: { deleteMany: deleteManySpy },
      },
    }

    const res = await populateProductVariants({
      payload,
      productId: 'prod-shirt',
      user: { id: 'admin-1', role: 'admin' },
    })

    expect(deleteManySpy).toHaveBeenCalledWith({
      deletedAt: { $exists: true, $nin: [null, ''] },
      product: 'prod-shirt',
    })
    expect(spies.findSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'variants',
        where: { and: [{ product: { equals: 'prod-shirt' } }] },
      }),
    )
    const findSelect = spies.findSpy.mock.calls[0]?.[0]?.select
    expect(findSelect?.deletedAt).toBeUndefined()

    expect(res.ok).toBe(true)
    expect(res.existingCount).toBe(3)
    expect(res.totalPossible).toBe(4)
    expect(res.createdCount).toBe(1)
    expect(createdDocs).toHaveLength(1)
    expect(createdDocs[0]?.options).toEqual(['opt-blue', 'opt-small'])
    expect(createdDocs[0]?.title).toBe('Classic Shirt - Blue - Small')
  })
})
