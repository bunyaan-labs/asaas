import type { Payload } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearFxRateCache } from '../../payments/currency/fxSync.service'
import { evaluateCartItemAvailability, syncCartItems } from './syncCart.service'

interface MockStore {
  settings: Record<string, any>
  products: Record<string, any>[]
  variants: Record<string, any>[]
  variantOptions: Record<string, any>[]
  productMedia?: Record<string, any>[]
}

function createMockPayload(store: MockStore): Payload {
  return {
    findGlobal: vi.fn(async ({ slug }: any) => {
      if (slug === 'settings') return store.settings
      return null
    }),
    find: vi.fn(async ({ collection, where }: any) => {
      const idIn: string[] | undefined = where?.id?.in
      const matchesIds = (doc: any) =>
        !Array.isArray(idIn) || idIn.map(String).includes(String(doc.id))

      if (collection === 'products') {
        return { docs: store.products.filter(matchesIds) }
      }
      if (collection === 'variants') {
        return { docs: store.variants.filter(matchesIds) }
      }
      if (collection === 'variantOptions') {
        return { docs: store.variantOptions.filter(matchesIds) }
      }
      return { docs: [] }
    }),
    findByID: vi.fn(async ({ collection, id }: any) => {
      if (collection === 'products') {
        return store.products.find((p) => String(p.id) === String(id)) ?? null
      }
      if (collection === 'variants') {
        return store.variants.find((v) => String(v.id) === String(id)) ?? null
      }
      if (collection === 'variantOptions') {
        return store.variantOptions.find((o) => String(o.id) === String(id)) ?? null
      }
      if (collection === 'product-media') {
        return store.productMedia?.find((m) => String(m.id) === String(id)) ?? null
      }
      return null
    }),
  } as unknown as Payload
}

describe('syncCartItems — -1 infinite inventory & product variations', () => {
  let store: MockStore

  beforeEach(() => {
    store = {
      settings: {
        defaultCurrency: 'USD',
        supportedCurrencies: ['USD', 'SAR', 'EUR'],
        currencyConversionMode: 'manual',
        roundingMode: 'none',
        staticRates: [
          { currency: 'SAR', rate: 3.75 },
          { currency: 'EUR', rate: 0.9 },
        ],
      },
      variantOptions: [
        { id: 'opt_s', label: 'Small', value: 'small', variantType: 'vt_size' },
        { id: 'opt_l', label: 'Large', value: 'large', variantType: 'vt_size' },
      ],
      variants: [
        {
          id: 'var_inf_inherited',
          title: 'Large',
          inventory: -1,
          options: ['opt_l'],
          hiddenByVariantTypes: false,
          priceInUSD: null,
          priceInUSDEnabled: false,
        },
        {
          id: 'var_inf_stale_hidden',
          title: 'Small (bare option ID)',
          inventory: -1,
          options: ['opt_s'],
          hiddenByVariantTypes: true,
          priceInUSD: 3200,
          priceInUSDEnabled: true,
        },
        {
          id: 'var_inf_free',
          title: 'Free Infinite',
          inventory: -1,
          options: ['opt_l'],
          hiddenByVariantTypes: false,
          priceInUSD: 0,
          priceInUSDEnabled: true,
        },
        {
          id: 'var_inf_usd_only',
          title: 'USD-only priced variant',
          inventory: -1,
          options: ['opt_l'],
          hiddenByVariantTypes: false,
          priceInUSD: 4500,
          priceInUSDEnabled: true,
          priceInEUR: null,
          priceInEUREnabled: false,
        },
        {
          id: 'var_zero',
          title: 'Zero Stock',
          inventory: 0,
          options: ['opt_l'],
          hiddenByVariantTypes: false,
          priceInUSD: 2500,
          priceInUSDEnabled: true,
        },
      ],
      products: [
        {
          id: 'prod_var',
          title: 'Infinite Tee',
          slug: 'infinite-tee',
          _status: 'published',
          enableVariants: true,
          inventory: -1,
          priceInUSD: 3000,
          priceInUSDEnabled: true,
          priceInEUR: 2800,
          priceInEUREnabled: true,
          variantTypes: [{ id: 'vt_size', label: 'Size' }],
          variants: {
            docs: [
              {
                id: 'var_inf_inherited',
                title: 'Large',
                inventory: -1,
                options: ['opt_l'],
                hiddenByVariantTypes: false,
                priceInUSD: null,
                priceInUSDEnabled: false,
              },
              {
                id: 'var_inf_stale_hidden',
                title: 'Small (bare option ID)',
                inventory: -1,
                options: ['opt_s'],
                hiddenByVariantTypes: true,
                priceInUSD: 3200,
                priceInUSDEnabled: true,
              },
              {
                id: 'var_inf_free',
                title: 'Free Infinite',
                inventory: -1,
                options: ['opt_l'],
                hiddenByVariantTypes: false,
                priceInUSD: 0,
                priceInUSDEnabled: true,
              },
              {
                id: 'var_inf_usd_only',
                title: 'USD-only priced variant',
                inventory: -1,
                options: ['opt_l'],
                hiddenByVariantTypes: false,
                priceInUSD: 4500,
                priceInUSDEnabled: true,
                priceInEUR: null,
                priceInEUREnabled: false,
              },
              {
                id: 'var_zero',
                title: 'Zero Stock',
                inventory: 0,
                options: ['opt_l'],
                hiddenByVariantTypes: false,
                priceInUSD: 2500,
                priceInUSDEnabled: true,
              },
            ],
          },
        },
        {
          id: 'prod_simple_inf',
          title: 'Infinite Digital Pack',
          slug: 'infinite-pack',
          _status: 'published',
          enableVariants: false,
          inventory: -1,
          priceInUSD: 1500,
          priceInUSDEnabled: true,
        },
      ],
    }
  })

  it('keeps variations with inventory -1 and parent-inherited pricing available in manual and FX modes', async () => {
    const payload = createMockPayload(store)
    clearFxRateCache(payload)

    const manualRes = await syncCartItems({
      payload,
      preferredCurrency: 'USD',
      items: [
        {
          id: 'prod_var_var_inf_inherited',
          productId: 'prod_var',
          variantId: 'var_inf_inherited',
          quantity: 12,
        },
      ],
    })

    expect(manualRes.items).toHaveLength(1)
    expect(manualRes.items[0].exists).toBe(true)
    expect(manualRes.items[0].isAvailable).toBe(true)
    expect(manualRes.items[0].price).toBe(3000)
    expect(manualRes.items[0].maxInventory).toBeNull()

    store.settings.currencyConversionMode = 'static_rates'
    clearFxRateCache(payload)

    const fxRes = await syncCartItems({
      payload,
      preferredCurrency: 'SAR',
      items: [
        {
          id: 'prod_var_var_inf_inherited',
          productId: 'prod_var',
          variantId: 'var_inf_inherited',
          quantity: 5,
        },
      ],
    })

    expect(fxRes.items[0].isAvailable).toBe(true)
    expect(fxRes.items[0].price).toBe(11250) // 30.00 * 3.75 = 112.50 SAR
    expect(fxRes.items[0].maxInventory).toBeNull()
  })

  it('resolves bare option IDs at depth 1 even when variantTypes.options is unpopulated and hiddenByVariantTypes is stale', async () => {
    const payload = createMockPayload(store)
    clearFxRateCache(payload)

    const res = await syncCartItems({
      payload,
      preferredCurrency: 'USD',
      items: [
        {
          id: 'prod_var_var_inf_stale_hidden',
          productId: 'prod_var',
          variantId: 'var_inf_stale_hidden',
          quantity: 3,
        },
      ],
    })

    expect(res.items[0].isAvailable).toBe(true)
    expect(res.items[0].price).toBe(3200)
    expect(res.items[0].maxInventory).toBeNull()
  })

  it('keeps free (0 price) -1 infinite variation and simple -1 product available', async () => {
    const payload = createMockPayload(store)
    clearFxRateCache(payload)

    const res = await syncCartItems({
      payload,
      preferredCurrency: 'USD',
      items: [
        {
          id: 'prod_var_var_inf_free',
          productId: 'prod_var',
          variantId: 'var_inf_free',
          quantity: 2,
        },
        {
          id: 'prod_simple_inf',
          productId: 'prod_simple_inf',
          variantId: null,
          quantity: 10,
        },
      ],
    })

    expect(res.items[0].isAvailable).toBe(true)
    expect(res.items[0].price).toBe(0)
    expect(res.items[0].maxInventory).toBeNull()

    expect(res.items[1].isAvailable).toBe(true)
    expect(res.items[1].price).toBe(1500)
    expect(res.items[1].maxInventory).toBeNull()
  })

  it('still rejects variants with explicit own USD price when EUR fixed price is disabled, and rejects 0 stock', async () => {
    const payload = createMockPayload(store)
    clearFxRateCache(payload)

    const eurRes = await syncCartItems({
      payload,
      preferredCurrency: 'EUR',
      items: [
        {
          id: 'prod_var_var_inf_usd_only',
          productId: 'prod_var',
          variantId: 'var_inf_usd_only',
          quantity: 1,
        },
      ],
    })
    expect(eurRes.items[0].isAvailable).toBe(false)

    const zeroStockRes = await syncCartItems({
      payload,
      preferredCurrency: 'USD',
      items: [
        {
          id: 'prod_var_var_zero',
          productId: 'prod_var',
          variantId: 'var_zero',
          quantity: 1,
        },
      ],
    })
    expect(zeroStockRes.items[0].isAvailable).toBe(false)
    expect(zeroStockRes.items[0].maxInventory).toBe(0)

    expect(
      evaluateCartItemAvailability({
        product: store.products[0],
        variant: store.variants[0],
        resolvedPrice: { available: true, amountSmallest: 3000, currency: 'USD' },
      }).isAvailable,
    ).toBe(true)
  })

  it('marks products with sellThisProduct=false as unavailable even when -1 infinite stock exists', async () => {
    store.products.push({
      id: 'prod_disabled_sale',
      title: 'Hidden Shirt',
      slug: 'hidden-shirt',
      _status: 'published',
      sellThisProduct: false,
      inventory: -1,
      priceInUSD: 2500,
      priceInUSDEnabled: true,
    })

    const payload = createMockPayload(store)
    clearFxRateCache(payload)

    const res = await syncCartItems({
      payload,
      preferredCurrency: 'USD',
      items: [
        {
          id: 'prod_disabled_sale',
          productId: 'prod_disabled_sale',
          variantId: null,
          quantity: 1,
        },
      ],
    })

    expect(res.items[0].exists).toBe(true)
    expect(res.items[0].isAvailable).toBe(false)
    expect(res.items[0].price).toBe(0)

    expect(
      evaluateCartItemAvailability({
        product: { _status: 'published', inventory: -1, sellThisProduct: false },
        resolvedPrice: { available: true, amountSmallest: 2500, currency: 'USD' },
      }),
    ).toEqual({
      isAvailable: false,
      price: 0,
      currency: 'USD',
    })
  })

  it('hydrates unpopulated variant.image IDs and falls back to product thumbnail or gallery instead of returning raw IDs', async () => {
    const mediaVar1 = {
      id: '67abc123def4560000111222',
      url: '/api/product-media/file/red-tee.jpg',
      filename: 'red-tee.jpg',
    }
    const mediaParentThumb = {
      id: '67abc123def4560000333444',
      url: '/api/product-media/file/tee-main.jpg',
      filename: 'tee-main.jpg',
    }

    store.productMedia = [mediaVar1, mediaParentThumb]
    store.products.push({
      id: 'prod_media',
      title: 'Cotton Tee',
      slug: 'cotton-tee',
      _status: 'published',
      enableVariants: true,
      priceInUSD: 2000,
      priceInUSDEnabled: true,
      thumbnail: mediaParentThumb,
      variantTypes: [{ id: 'vt_size', label: 'Size' }],
      variants: {
        docs: [
          {
            id: 'var_with_raw_media_id',
            title: 'Red / Large',
            inventory: 10,
            options: ['opt_l'],
            image: '67abc123def4560000111222',
          },
          {
            id: 'var_with_missing_media',
            title: 'Blue / Large',
            inventory: 10,
            options: ['opt_l'],
            image: '67abc123def4560000999999',
          },
        ],
      },
    })

    const payload = createMockPayload(store)
    clearFxRateCache(payload)

    const res = await syncCartItems({
      payload,
      preferredCurrency: 'USD',
      items: [
        {
          id: 'prod_media_var_with_raw_media_id',
          productId: 'prod_media',
          variantId: 'var_with_raw_media_id',
          quantity: 1,
        },
        {
          id: 'prod_media_var_with_missing_media',
          productId: 'prod_media',
          variantId: 'var_with_missing_media',
          quantity: 1,
        },
      ],
    })

    expect(res.items[0].thumbnail).toEqual(mediaVar1)
    expect(res.items[1].thumbnail).toEqual(mediaParentThumb)
  })
})
