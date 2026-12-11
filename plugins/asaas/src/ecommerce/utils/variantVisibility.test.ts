import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'
import {
  buildOptionToVariantTypeMap,
  collectExistingVariantCombos,
  computeRemainingVariantCombinations,
  filterActiveVariantsForProduct,
  findDuplicateVariantCombo,
  formatOrdinalSortLabel,
  formatVariantAutoTitle,
  getAvailableOptionsForVariantType,
  hasAnyAvailableVariantCombo,
  haveSameVariantTypeSet,
  isVariantMatchingProductTypes,
  partitionVariantsByProductTypes,
  reorderVariantTypeIds,
  resolveAutoVariantTitleUpdate,
  sortVariantOptionsByDefinitionOrder,
  sortVariantsByVariantTypesOrder,
} from './variantVisibility'
import {
  buildActiveVariantsWhere,
  buildVariantDuplicateBeforeValidateHook,
  buildVariantTitleBeforeChange,
  collectionHasTrash,
  computeVariantHiddenFlag,
  purgeLegacyTrashedVariants,
  syncProductVariantsVisibilityAndInventory,
  wrapVariantOptionsValidator,
} from './syncVariantVisibility'
import { INFINITE_INVENTORY } from './inventory'
import { populatePricing } from '../hooks/populatePricing'
import { validateCheckoutPricing } from '../services/validateCheckoutPricing.service'
import {
  CUSTOM_PAYABLE_CONFIG_KEY,
  mergePayableCollections,
} from '../../payments/registry/payableRegistry'

const TYPE_LIGHT_COLORS = 'vt-light-colors'
const TYPE_DARK_COLORS = 'vt-dark-colors'
const TYPE_SIZE = 'vt-size'
const TYPE_MATERIAL = 'vt-material'

const OPT_WHITE = { id: 'opt-white', label: 'White', value: 'white', variantType: TYPE_LIGHT_COLORS }
const OPT_BLACK = { id: 'opt-black', label: 'Black', value: 'black', variantType: TYPE_DARK_COLORS }
const OPT_SMALL = { id: 'opt-small', label: 'Small', value: 'small', variantType: TYPE_SIZE }
const OPT_COTTON = { id: 'opt-cotton', label: 'Cotton', value: 'cotton', variantType: TYPE_MATERIAL }

const VARIANT_WHITE_SMALL = {
  id: 'var-white-small',
  title: 'T-Shirt — White — Small',
  product: 'prod-1',
  options: [OPT_WHITE, OPT_SMALL],
  inventory: 10,
  _status: 'published',
  hiddenByVariantTypes: false,
}

const VARIANT_BLACK_SMALL = {
  id: 'var-black-small',
  title: 'T-Shirt — Black — Small',
  product: 'prod-1',
  options: [OPT_BLACK, OPT_SMALL],
  inventory: 4,
  _status: 'published',
  hiddenByVariantTypes: false,
}

const VARIANT_TRASHED = {
  id: 'var-trashed',
  title: 'T-Shirt — White — Large',
  product: 'prod-1',
  options: [OPT_WHITE, OPT_SMALL],
  inventory: 99,
  _status: 'published',
  deletedAt: '2026-01-01T00:00:00.000Z',
}

describe('variantVisibility (non-destructive hiding on Variant Type changes)', () => {
  it('hides White-Small when Light Colors is replaced with Dark Colors, and restores it when Light Colors is brought back', () => {
    const allVariants = [VARIANT_WHITE_SMALL, VARIANT_BLACK_SMALL]

    // Step 1: Product has [Light Colors, Size] -> White-Small is visible, Black-Small is hidden
    const step1 = partitionVariantsByProductTypes(allVariants, [TYPE_LIGHT_COLORS, TYPE_SIZE])
    expect(step1.visible.map((v) => v.id)).toEqual(['var-white-small'])
    expect(step1.hidden.map((v) => v.id)).toEqual(['var-black-small'])

    // Step 2: Admin removes Light Colors and selects Dark Colors -> [Dark Colors, Size]
    // White-Small must be hidden (not deleted), Black-Small is visible
    const step2 = partitionVariantsByProductTypes(allVariants, [TYPE_DARK_COLORS, TYPE_SIZE])
    expect(step2.visible.map((v) => v.id)).toEqual(['var-black-small'])
    expect(step2.hidden.map((v) => v.id)).toEqual(['var-white-small'])

    // Step 3: Admin brings Light Colors back -> [Light Colors, Size]
    // White-Small reappears automatically
    const step3 = partitionVariantsByProductTypes(allVariants, [TYPE_LIGHT_COLORS, TYPE_SIZE])
    expect(step3.visible.map((v) => v.id)).toEqual(['var-white-small'])
    expect(step3.hidden.map((v) => v.id)).toEqual(['var-black-small'])
  })

  it('hides variants when a required attribute is added or removed', () => {
    // Only [Size] left -> White-Small has extraneous Light Colors option -> hidden
    expect(isVariantMatchingProductTypes(VARIANT_WHITE_SMALL, [TYPE_SIZE])).toBe(false)

    // Added 3rd attribute [Light Colors, Size, Material] -> White-Small lacks Material -> hidden
    expect(
      isVariantMatchingProductTypes(VARIANT_WHITE_SMALL, [
        TYPE_LIGHT_COLORS,
        TYPE_SIZE,
        TYPE_MATERIAL,
      ]),
    ).toBe(false)

    // Matching 3-attribute variant -> visible
    const threeAttrVariant = {
      ...VARIANT_WHITE_SMALL,
      id: 'var-white-small-cotton',
      options: [OPT_WHITE, OPT_SMALL, OPT_COTTON],
    }
    expect(
      isVariantMatchingProductTypes(threeAttrVariant, [
        TYPE_LIGHT_COLORS,
        TYPE_SIZE,
        TYPE_MATERIAL,
      ]),
    ).toBe(true)
  })

  it('resolves bare option IDs using populated variantTypes.options lookup map', () => {
    const populatedVariantTypes = [
      {
        id: TYPE_DARK_COLORS,
        label: 'Dark Colors',
        options: { docs: [{ id: 'opt-black', label: 'Black', value: 'black' }] },
      },
      {
        id: TYPE_SIZE,
        label: 'Size',
        options: { docs: [{ id: 'opt-small', label: 'Small', value: 'small' }] },
      },
    ]

    const map = buildOptionToVariantTypeMap(populatedVariantTypes)
    expect(map.get('opt-black')).toBe(TYPE_DARK_COLORS)
    expect(map.get('opt-small')).toBe(TYPE_SIZE)

    const bareBlackSmall = {
      id: 'var-bare-black',
      options: ['opt-black', 'opt-small'],
      hiddenByVariantTypes: false,
    }
    const bareWhiteSmall = {
      id: 'var-bare-white',
      options: ['opt-white', 'opt-small'],
      hiddenByVariantTypes: true,
    }

    expect(isVariantMatchingProductTypes(bareBlackSmall, populatedVariantTypes)).toBe(true)
    expect(isVariantMatchingProductTypes(bareWhiteSmall, populatedVariantTypes)).toBe(false)
  })

  it('always excludes soft-deleted (trashed) variants from both visible and hidden partitions', () => {
    const res = partitionVariantsByProductTypes(
      [VARIANT_WHITE_SMALL, VARIANT_BLACK_SMALL, VARIANT_TRASHED],
      [TYPE_LIGHT_COLORS, TYPE_SIZE],
    )
    expect(res.visible.map((v) => v.id)).toEqual(['var-white-small'])
    expect(res.hidden.map((v) => v.id)).toEqual(['var-black-small'])
  })

  it('falls back to persisted hiddenByVariantTypes flag when variantTypes or options are unpopulated', () => {
    const unpopulatedHidden = {
      id: 'v-hidden',
      options: ['opt-white', 'opt-small'],
      hiddenByVariantTypes: true,
    }
    const unpopulatedVisible = {
      id: 'v-visible',
      options: ['opt-black', 'opt-small'],
      hiddenByVariantTypes: false,
    }

    expect(
      filterActiveVariantsForProduct([unpopulatedHidden, unpopulatedVisible], undefined).map(
        (v) => v.id,
      ),
    ).toEqual(['v-visible'])
  })

  it('compares variantTypes sets order-insensitively', () => {
    expect(haveSameVariantTypeSet([TYPE_LIGHT_COLORS, TYPE_SIZE], [TYPE_SIZE, TYPE_LIGHT_COLORS])).toBe(
      true,
    )
    expect(
      haveSameVariantTypeSet(
        [{ id: TYPE_LIGHT_COLORS }, { id: TYPE_SIZE }],
        [TYPE_DARK_COLORS, TYPE_SIZE],
      ),
    ).toBe(false)
  })

  it('sorts options by values definition order, reorders type priority cleanly, and sorts variants by selected variation type priority', () => {
    const optLarge = {
      id: 'opt-l',
      label: 'Large',
      value: 'large',
      variantType: TYPE_SIZE,
      _variantOptions_options_order: 'a1',
    }
    const optSmall = {
      id: 'opt-s',
      label: 'Small',
      value: 'small',
      variantType: TYPE_SIZE,
      _variantOptions_options_order: 'a0',
    }
    const optMedium = {
      id: 'opt-m',
      label: 'Medium',
      value: 'medium',
      variantType: TYPE_SIZE,
      _variantOptions_options_order: 'a0V',
    }

    const optRed = {
      id: 'opt-red',
      label: 'Red',
      value: 'red',
      variantType: TYPE_DARK_COLORS,
      _variantOptions_options_order: 'b1',
    }
    const optBlack = {
      id: 'opt-black',
      label: 'Black',
      value: 'black',
      variantType: TYPE_DARK_COLORS,
      _variantOptions_options_order: 'b0',
    }

    // 1. Values Definition ordering uses `_variantOptions_options_order`
    expect(
      sortVariantOptionsByDefinitionOrder([optLarge, optMedium, optSmall]).map((o) => o.id),
    ).toEqual(['opt-s', 'opt-m', 'opt-l'])

    // Without `_variantOptions_options_order`, preserves original server order
    expect(
      sortVariantOptionsByDefinitionOrder([OPT_BLACK, OPT_WHITE]).map((o) => o.id),
    ).toEqual(['opt-black', 'opt-white'])

    // 2. Ordinal labels
    expect(formatOrdinalSortLabel(0)).toBe('First Sort by')
    expect(formatOrdinalSortLabel(1)).toBe('Second Sort by')
    expect(formatOrdinalSortLabel(2)).toBe('Third Sort by')
    expect(formatOrdinalSortLabel(5)).toBe('6th Sort by')
    expect(formatOrdinalSortLabel(0, true)).toBe('الترتيب الأول حسب')
    expect(formatOrdinalSortLabel(1, true)).toBe('الترتيب الثاني حسب')

    // 3. Priority reordering handles 2 and 3 types without duplicates
    expect(reorderVariantTypeIds([TYPE_DARK_COLORS, TYPE_SIZE], 0, TYPE_SIZE)).toEqual([
      TYPE_SIZE,
      TYPE_DARK_COLORS,
    ])
    expect(
      reorderVariantTypeIds([TYPE_DARK_COLORS, TYPE_SIZE, TYPE_MATERIAL], 0, TYPE_MATERIAL),
    ).toEqual([TYPE_MATERIAL, TYPE_DARK_COLORS, TYPE_SIZE])
    expect(
      reorderVariantTypeIds([TYPE_DARK_COLORS, TYPE_SIZE, TYPE_MATERIAL], 1, TYPE_MATERIAL),
    ).toEqual([TYPE_DARK_COLORS, TYPE_MATERIAL, TYPE_SIZE])

    const sizeType = {
      id: TYPE_SIZE,
      label: 'Size',
      options: { docs: [optLarge, optSmall, optMedium] },
    }
    const colorType = {
      id: TYPE_DARK_COLORS,
      label: 'Color',
      options: { docs: [optRed, optBlack] },
    }

    const variants = [
      { id: 'v-red-large', options: [optRed, optLarge] },
      { id: 'v-black-large', options: [optBlack, optLarge] },
      { id: 'v-red-small', options: [optRed, optSmall] },
      { id: 'v-black-small', options: [optBlack, optSmall] },
    ]

    // First Sort by: Size, Second Sort by: Color (Small before Large, Black before Red)
    expect(
      sortVariantsByVariantTypesOrder(variants, [sizeType, colorType]).map((v) => v.id),
    ).toEqual(['v-black-small', 'v-red-small', 'v-black-large', 'v-red-large'])

    // First Sort by: Color, Second Sort by: Size (Black before Red, Small before Large)
    expect(
      sortVariantsByVariantTypesOrder(variants, [colorType, sizeType]).map((v) => v.id),
    ).toEqual(['v-black-small', 'v-black-large', 'v-red-small', 'v-red-large'])

    // Single variant type obeys Values Definition order
    expect(
      sortVariantsByVariantTypesOrder(
        [
          { id: 'v-l', options: [optLarge] },
          { id: 'v-s', options: [optSmall] },
          { id: 'v-m', options: [optMedium] },
        ],
        [sizeType],
      ).map((v) => v.id),
    ).toEqual(['v-s', 'v-m', 'v-l'])
  })
})

describe('syncProductVariantsVisibilityAndInventory & wrapVariantOptionsValidator', () => {
  function createMockPayload(initialState: {
    product: Record<string, any>
    variants: Record<string, any>[]
    variantOptions: Record<string, any>[]
  }) {
    const productStore = { ...initialState.product }
    const variantsStore = new Map(initialState.variants.map((v) => [String(v.id), { ...v }]))
    const optionsStore = new Map(initialState.variantOptions.map((o) => [String(o.id), { ...o }]))

    const deleteSpy = vi.fn()
    const updateSpy = vi.fn(async ({ collection, id, data }: any) => {
      if (collection === 'variants') {
        const prev = variantsStore.get(String(id))
        if (!prev) return null
        const next = { ...prev, ...data }
        variantsStore.set(String(id), next)
        return next
      }
      if (collection === 'products') {
        Object.assign(productStore, data)
        return { ...productStore }
      }
      return null
    })

    const findSpy = vi.fn(async ({ collection }: any) => {
      if (collection === 'variants') {
        return {
          docs: Array.from(variantsStore.values()).filter((v) => !v.deletedAt),
        }
      }
      if (collection === 'variantOptions') {
        return { docs: Array.from(optionsStore.values()) }
      }
      return { docs: [] }
    })

    const findByIDSpy = vi.fn(async ({ collection, id }: any) => {
      if (collection === 'products' && String(id) === String(productStore.id)) {
        return { ...productStore }
      }
      if (collection === 'variantOptions') {
        return optionsStore.get(String(id)) ?? null
      }
      return null
    })

    return {
      payload: {
        find: findSpy,
        findByID: findByIDSpy,
        update: updateSpy,
        delete: deleteSpy,
      } as unknown as Payload,
      productStore,
      variantsStore,
      spies: { findSpy, findByIDSpy, updateSpy, deleteSpy },
    }
  }

  it('non-destructively hides mismatched variants, recalculates parent inventory, and restores them when attribute returns', async () => {
    const { payload, productStore, variantsStore, spies } = createMockPayload({
      product: {
        id: 'prod-1',
        enableVariants: true,
        variantTypes: [TYPE_DARK_COLORS, TYPE_SIZE],
        inventory: 10,
      },
      variants: [
        { ...VARIANT_WHITE_SMALL, hiddenByVariantTypes: false },
        { ...VARIANT_BLACK_SMALL, hiddenByVariantTypes: true },
      ],
      variantOptions: [OPT_WHITE, OPT_BLACK, OPT_SMALL],
    })

    // Switch to [Dark Colors, Size]
    const result1 = await syncProductVariantsVisibilityAndInventory({
      payload,
      productDoc: productStore,
    })

    // NEVER calls payload.delete!
    expect(spies.deleteSpy).not.toHaveBeenCalled()
    expect(result1.visibleVariants.map((v) => v.id)).toEqual(['var-black-small'])
    expect(result1.hiddenVariants.map((v) => v.id)).toEqual(['var-white-small'])
    expect(variantsStore.get('var-white-small')?.hiddenByVariantTypes).toBe(true)
    expect(variantsStore.get('var-black-small')?.hiddenByVariantTypes).toBe(false)
    // Parent inventory now reflects ONLY Black-Small (4), excluding hidden White-Small (10)
    expect(result1.parentInventory).toBe(4)
    expect(productStore.inventory).toBe(4)

    // Restore [Light Colors, Size]
    productStore.variantTypes = [TYPE_LIGHT_COLORS, TYPE_SIZE]
    const result2 = await syncProductVariantsVisibilityAndInventory({
      payload,
      productDoc: productStore,
    })

    expect(spies.deleteSpy).not.toHaveBeenCalled()
    expect(result2.visibleVariants.map((v) => v.id)).toEqual(['var-white-small'])
    expect(result2.hiddenVariants.map((v) => v.id)).toEqual(['var-black-small'])
    expect(variantsStore.get('var-white-small')?.hiddenByVariantTypes).toBe(false)
    expect(variantsStore.get('var-black-small')?.hiddenByVariantTypes).toBe(true)
    // Parent inventory restored to White-Small (10)
    expect(result2.parentInventory).toBe(10)
    expect(productStore.inventory).toBe(10)
  })

  it('resets parent inventory cleanly when all visible variants are hidden or deleted', async () => {
    const { payload, productStore } = createMockPayload({
      product: {
        id: 'prod-1',
        enableVariants: true,
        variantTypes: [TYPE_DARK_COLORS, TYPE_SIZE],
        inventory: 10,
      },
      variants: [{ ...VARIANT_WHITE_SMALL, hiddenByVariantTypes: false }],
      variantOptions: [OPT_WHITE, OPT_SMALL],
    })

    const result = await syncProductVariantsVisibilityAndInventory({
      payload,
      productDoc: productStore,
    })

    expect(result.visibleVariants).toHaveLength(0)
    expect(result.hiddenVariants).toHaveLength(1)
    expect(result.parentInventory).toBe(INFINITE_INVENTORY)
    expect(productStore.inventory).toBe(INFINITE_INVENTORY)
  })

  it('computes hiddenByVariantTypes accurately for single variant beforeChange', async () => {
    const { payload } = createMockPayload({
      product: {
        id: 'prod-1',
        enableVariants: true,
        variantTypes: [TYPE_DARK_COLORS, TYPE_SIZE],
      },
      variants: [],
      variantOptions: [OPT_WHITE, OPT_BLACK, OPT_SMALL],
    })

    expect(
      await computeVariantHiddenFlag({
        payload,
        productId: 'prod-1',
        options: ['opt-white', 'opt-small'],
      }),
    ).toBe(true)

    expect(
      await computeVariantHiddenFlag({
        payload,
        productId: 'prod-1',
        options: ['opt-black', 'opt-small'],
      }),
    ).toBe(false)
  })

  it('wrapVariantOptionsValidator skips during visibility sync/soft-delete and rejects mismatched active options', async () => {
    const { payload } = createMockPayload({
      product: {
        id: 'prod-1',
        enableVariants: true,
        variantTypes: [TYPE_DARK_COLORS, TYPE_SIZE],
      },
      variants: [],
      variantOptions: [OPT_WHITE, OPT_BLACK, OPT_SMALL],
    })

    const defaultValidate = vi.fn(async () => true)
    const validator = wrapVariantOptionsValidator(defaultValidate)

    // System visibility sync bypasses option validator
    expect(
      await validator(['opt-white'], {
        data: { product: 'prod-1' },
        req: { payload, context: { syncingVariantVisibility: true } },
      }),
    ).toBe(true)
    expect(defaultValidate).not.toHaveBeenCalled()

    // Soft-delete (trashing) bypasses option validator
    expect(
      await validator(['opt-white'], {
        data: { product: 'prod-1', deletedAt: '2026-01-01T00:00:00.000Z' },
        req: { payload, context: {} },
      }),
    ).toBe(true)

    // Normal save with stale/mismatched Light Colors option is rejected
    const mismatchRes = await validator(['opt-white', 'opt-small'], {
      data: { product: 'prod-1' },
      req: { payload, context: {} },
    })
    expect(typeof mismatchRes).toBe('string')

    // Normal save with matching Dark Colors + Size succeeds
    expect(
      await validator(['opt-black', 'opt-small'], {
        data: { product: 'prod-1' },
        req: { payload, context: {} },
      }),
    ).toBe(true)
  })

  it('wrapVariantOptionsValidator ignores sibling drafts missing options, excludes self via args.id, and rejects real duplicates', async () => {
    const { payload } = createMockPayload({
      product: {
        id: 'prod-1',
        enableVariants: true,
        variantTypes: [TYPE_DARK_COLORS, TYPE_SIZE],
      },
      variants: [
        // Incomplete autosave draft sibling with undefined options (previously caused TypeError: combo.length)
        {
          id: 'var-incomplete-draft',
          product: 'prod-1',
          options: undefined,
          _status: 'draft',
        },
        // Published sibling with null options
        {
          id: 'var-null-options',
          product: 'prod-1',
          options: null,
          _status: 'published',
        },
        // Existing published variant
        {
          id: 'var-black-small',
          product: 'prod-1',
          options: ['opt-black', 'opt-small'],
          _status: 'published',
        },
      ],
      variantOptions: [OPT_WHITE, OPT_BLACK, OPT_SMALL],
    })

    const validator = wrapVariantOptionsValidator()

    // Editing var-black-small via PATCH where data.id is omitted and id comes from args.id succeeds
    expect(
      await validator(['opt-black', 'opt-small'], {
        id: 'var-black-small',
        data: { options: ['opt-black', 'opt-small'] },
        originalDoc: { id: 'var-black-small', product: 'prod-1' },
        req: { payload, context: {} },
      }),
    ).toBe(true)

    // Creating another variant with the exact same [opt-black, opt-small] combo is rejected cleanly
    const dupRes = await validator([{ id: 'opt-small' }, 'opt-black'], {
      data: { product: { id: 'prod-1' } },
      req: { payload, context: {} },
    })
    expect(typeof dupRes).toBe('string')
    expect(dupRes).toContain('Black — Small')
    expect(dupRes).toContain('already exists')

    // Arabic locale returns Arabic message naming the variation
    const dupResAr = await validator(['opt-black', 'opt-small'], {
      data: { product: 'prod-1' },
      req: { payload, context: {}, locale: 'ar' },
    })
    expect(typeof dupResAr).toBe('string')
    expect(dupResAr).toContain('Black — Small')
    expect(dupResAr).toContain('موجود بالفعل')

    // Explicit Save Draft hook rejects complete duplicates, while autosave passes through safely
    const draftHook = buildVariantDuplicateBeforeValidateHook()
    await expect(
      draftHook({
        data: { product: 'prod-1', options: ['opt-black', 'opt-small'], _status: 'draft' },
        req: { payload, context: {}, query: {} },
      }),
    ).rejects.toThrow()

    await expect(
      draftHook({
        data: { product: 'prod-1', options: ['opt-black', 'opt-small'], _status: 'draft' },
        req: { payload, context: { isVariantAutosave: true }, query: { autosave: 'true' } },
      }),
    ).resolves.toBeTruthy()

    // Missing options are cleanly rejected with validation message
    const emptyRes = await validator([], {
      data: { product: 'prod-1' },
      req: { payload, context: {} },
    })
    expect(typeof emptyRes).toBe('string')
  })

  it('buildVariantTitleBeforeChange builds alphabetical variant titles safely and preserves custom titles', async () => {
    const { payload } = createMockPayload({
      product: {
        id: 'prod-1',
        title: 'Vintage T-Shirt',
        enableVariants: true,
        variantTypes: [TYPE_DARK_COLORS, TYPE_SIZE],
      },
      variants: [],
      variantOptions: [OPT_WHITE, OPT_BLACK, OPT_SMALL],
    })

    const hook = buildVariantTitleBeforeChange()
    // Even if options are passed as [Small, Black], title puts alphabetical order: Black - Small
    const nextData = await hook({
      data: {
        product: { id: 'prod-1' },
        options: ['opt-small', { id: 'opt-black' }],
      },
      originalDoc: undefined,
      req: { payload, context: {} },
      context: {},
    })

    expect(nextData.title).toBe('Vintage T-Shirt - Black - Small')

    // Explicit custom title entered by admin is preserved on create
    const customTitleData = await hook({
      data: {
        title: 'Special Promo Tee',
        product: { id: 'prod-1' },
        options: ['opt-small', 'opt-black'],
      },
      originalDoc: undefined,
      req: { payload, context: {} },
      context: {},
    })
    expect(customTitleData.title).toBe('Special Promo Tee')

    // Updating options on an auto-titled variant automatically refreshes the alphabetical title
    const updatedAutoData = await hook({
      data: {
        title: 'Vintage T-Shirt - Black - Small',
        product: { id: 'prod-1' },
        options: ['opt-small', 'opt-white'],
      },
      originalDoc: {
        id: 'var-1',
        product: 'prod-1',
        title: 'Vintage T-Shirt - Black - Small',
        options: ['opt-small', 'opt-black'],
      },
      req: { payload, context: {} },
      context: {},
    })
    expect(updatedAutoData.title).toBe('Vintage T-Shirt - Small - White')
  })

  it('formatVariantAutoTitle and resolveAutoVariantTitleUpdate sort variation labels alphabetically', () => {
    expect(formatVariantAutoTitle('Shirt', [])).toBe('Shirt')
    expect(formatVariantAutoTitle('Shirt', ['Small', 'Black'])).toBe('Shirt - Black - Small')
    expect(formatVariantAutoTitle('Shirt', ['White', 'Large', 'Cotton'])).toBe(
      'Shirt - Cotton - Large - White',
    )

    // Auto-updates when current title matches previous auto-title or product title
    expect(
      resolveAutoVariantTitleUpdate({
        currentTitle: 'Shirt',
        lastAutoTitle: 'Shirt',
        productTitle: 'Shirt',
        nextAutoTitle: 'Shirt - Small',
      }),
    ).toBe('Shirt - Small')

    expect(
      resolveAutoVariantTitleUpdate({
        currentTitle: 'Shirt - Small',
        lastAutoTitle: 'Shirt - Small',
        productTitle: 'Shirt',
        nextAutoTitle: 'Shirt - Black - Small',
      }),
    ).toBe('Shirt - Black - Small')

    // Preserves custom admin title
    expect(
      resolveAutoVariantTitleUpdate({
        currentTitle: 'My Custom SKU Name',
        lastAutoTitle: 'Shirt - Small',
        productTitle: 'Shirt',
        nextAutoTitle: 'Shirt - Black - Small',
      }),
    ).toBeNull()
  })

  it('populatePricing ignores hidden/mismatched variants when computing parent inventory and min price', async () => {
    const mockFindGlobal = vi.fn().mockResolvedValue({
      defaultCurrency: 'USD',
      currencyConversionMode: 'manual',
    })

    const doc: any = {
      id: 'prod-1',
      enableVariants: true,
      variantTypes: [TYPE_DARK_COLORS, TYPE_SIZE],
      priceInUSD: 5000,
      priceInUSDEnabled: true,
      variants: {
        docs: [
          {
            ...VARIANT_WHITE_SMALL,
            inventory: 50,
            priceInUSD: 1000, // Hidden cheaper SKU — must NOT affect min price or stock!
            priceInUSDEnabled: true,
          },
          {
            ...VARIANT_BLACK_SMALL,
            inventory: 4,
            priceInUSD: 4000,
            priceInUSDEnabled: true,
          },
        ],
      },
    }

    const result = await populatePricing({
      doc,
      req: { payload: { findGlobal: mockFindGlobal }, currency: 'USD' } as any,
      collection: { slug: 'products' } as any,
      findMany: false,
      context: {},
    })

    // Only Black-Small (inventory 4) is counted; hidden White-Small (50) is excluded
    expect(result.inventory).toBe(4)
    // Only 1 visible variant -> no bogus "From $10.00" floor from hidden variant
    expect(result.pricing.min).toBeUndefined()
  })

  it('validateCheckoutPricing rejects hidden/mismatched variants and allows restored variants', async () => {
    const productDoc = {
      id: 'prod-1',
      title: 'T-Shirt',
      enableVariants: true,
      variantTypes: [TYPE_DARK_COLORS, TYPE_SIZE],
      priceInUSD: 2500,
      priceInUSDEnabled: true,
      _status: 'published',
    }
    const variantsMap = new Map<string, any>([
      [
        'var-white-small',
        {
          ...VARIANT_WHITE_SMALL,
          priceInUSD: 2500,
          priceInUSDEnabled: true,
          hiddenByVariantTypes: true,
        },
      ],
      [
        'var-black-small',
        {
          ...VARIANT_BLACK_SMALL,
          priceInUSD: 2500,
          priceInUSDEnabled: true,
          hiddenByVariantTypes: false,
        },
      ],
    ])

    const mockPayload = {
      config: {
        custom: {
          [CUSTOM_PAYABLE_CONFIG_KEY]: mergePayableCollections({}),
        },
      },
      findGlobal: vi.fn(async () => ({
        defaultCurrency: 'USD',
        supportedCurrencies: ['USD'],
        currencyConversionMode: 'manual',
      })),
      find: vi.fn(async ({ collection, where }: any) => {
        if (collection === 'products') {
          return { docs: [productDoc] }
        }
        if (collection === 'variants') {
          const ids: string[] = where?.id?.in ?? []
          return {
            docs: ids.map((id) => variantsMap.get(String(id))).filter(Boolean),
          }
        }
        return { docs: [] }
      }),
    } as unknown as Payload

    // Hidden White-Small must be rejected at checkout
    const hiddenRes = await validateCheckoutPricing({
      payload: mockPayload,
      items: [{ collection: 'products', productId: 'prod-1', variantId: 'var-white-small', quantity: 1 }],
      currency: 'USD',
    })
    expect(hiddenRes.isValid).toBe(false)
    expect(hiddenRes.error).toContain('no longer available')

    // Active Black-Small succeeds
    const activeRes = await validateCheckoutPricing({
      payload: mockPayload,
      items: [{ collection: 'products', productId: 'prod-1', variantId: 'var-black-small', quantity: 1 }],
      currency: 'USD',
    })
    expect(activeRes.isValid).toBe(true)
    expect(activeRes.subtotalInSmallestUnit).toBe(2500)
  })

  it('formats variant type admin title with label and slug/key in parentheses', async () => {
    const { formatVariantTypeAdminTitle, rewriteVariantTypeAdminTitleWhere } = await import(
      './variantVisibility'
    )
    expect(formatVariantTypeAdminTitle('Color', 'dark_color')).toBe('Color (dark_color)')
    expect(formatVariantTypeAdminTitle('  Color ', ' light_color ')).toBe('Color (light_color)')
    expect(formatVariantTypeAdminTitle('Color', '')).toBe('Color')
    expect(formatVariantTypeAdminTitle('', 'dark_color')).toBe('dark_color')
    expect(formatVariantTypeAdminTitle(null, undefined)).toBe('')

    expect(
      rewriteVariantTypeAdminTitleWhere({
        and: [{ id: { not_in: ['vt-1'] } }, { adminTitle: { like: 'dark' } }],
      }),
    ).toEqual({
      and: [
        { id: { not_in: ['vt-1'] } },
        {
          or: [
            { adminTitle: { like: 'dark' } },
            { label: { like: 'dark' } },
            { name: { like: 'dark' } },
          ],
        },
      ],
    })
  })

  it('excludes already-created option combinations, detects duplicates, and handles editing safely', () => {
    const shirtTypes = [
      {
        id: 'vt-color',
        name: 'color',
        label: 'Color',
        options: [
          { label: 'Black', value: 'opt-black' },
          { label: 'White', value: 'opt-white' },
        ],
      },
      {
        id: 'vt-size',
        name: 'size',
        label: 'Size',
        options: [
          { label: 'Small', value: 'opt-small' },
          { label: 'Medium', value: 'opt-medium' },
        ],
      },
    ]

    const siblings = [
      // Existing Black + Small (even in reverse option array order and draft status)
      {
        id: 'var-black-small',
        product: 'prod-shirt',
        _status: 'draft',
        options: ['opt-small', 'opt-black'],
      },
      // Trashed duplicate should NOT block recreation
      {
        id: 'var-deleted',
        product: 'prod-shirt',
        deletedAt: '2026-01-01T00:00:00.000Z',
        options: ['opt-white', 'opt-small'],
      },
      // Incomplete autosave draft (only 1 of 2 options) should NOT block
      {
        id: 'var-incomplete-autosave',
        product: 'prod-shirt',
        _status: 'draft',
        options: ['opt-white'],
      },
      // Different product should NOT block
      {
        id: 'var-other-product',
        product: 'prod-pants',
        options: ['opt-white', 'opt-medium'],
      },
    ]

    const combosOnCreate = collectExistingVariantCombos(siblings, shirtTypes, {
      productId: 'prod-shirt',
    })
    expect(combosOnCreate).toEqual([['opt-black', 'opt-small']])
    expect(hasAnyAvailableVariantCombo(shirtTypes, combosOnCreate)).toBe(true)

    // With Color=Black selected, Size must omit Small and only list Medium
    expect(
      getAvailableOptionsForVariantType(1, ['opt-black'], shirtTypes, combosOnCreate).map(
        (o) => o.value,
      ),
    ).toEqual(['opt-medium'])

    // With Size=Small selected first, Color must omit Black and only list White
    expect(
      getAvailableOptionsForVariantType(0, ['opt-small'], shirtTypes, combosOnCreate).map(
        (o) => o.value,
      ),
    ).toEqual(['opt-white'])

    // With Color=White selected, both Small and Medium remain available
    expect(
      getAvailableOptionsForVariantType(1, ['opt-white'], shirtTypes, combosOnCreate).map(
        (o) => o.value,
      ),
    ).toEqual(['opt-small', 'opt-medium'])

    // Duplicate detection returns formatted combo label regardless of input order
    expect(findDuplicateVariantCombo(['opt-small', 'opt-black'], shirtTypes, combosOnCreate)).toEqual(
      {
        optionIds: ['opt-black', 'opt-small'],
        comboLabel: 'Black — Small',
      },
    )
    expect(findDuplicateVariantCombo(['opt-white', 'opt-small'], shirtTypes, combosOnCreate)).toBeNull()

    // Editing var-black-small itself excludes it from sibling combos
    const combosOnEditSelf = collectExistingVariantCombos(siblings, shirtTypes, {
      currentVariantId: 'var-black-small',
      productId: 'prod-shirt',
    })
    expect(combosOnEditSelf).toEqual([])

    // Once Black + Medium is also added, Black has 0 remaining Sizes -> Black is omitted up front!
    const exhaustedBlackCombos = [
      ['opt-black', 'opt-small'],
      ['opt-black', 'opt-medium'],
    ]
    expect(
      getAvailableOptionsForVariantType(0, [], shirtTypes, exhaustedBlackCombos).map((o) => o.value),
    ).toEqual(['opt-white'])

    // All 4 combinations created -> no available combos left
    const allCombos = [
      ['opt-black', 'opt-small'],
      ['opt-black', 'opt-medium'],
      ['opt-white', 'opt-small'],
      ['opt-white', 'opt-medium'],
    ]
    expect(hasAnyAvailableVariantCombo(shirtTypes, allCombos)).toBe(false)
    expect(getAvailableOptionsForVariantType(0, [], shirtTypes, allCombos)).toEqual([])
  })

  it('prunes single-attribute and three-attribute combinations without Cartesian explosion', () => {
    const singleType = [
      {
        name: 'color',
        label: 'Color',
        options: [
          { label: 'Black', value: 'c-black' },
          { label: 'Red', value: 'c-red' },
        ],
      },
    ]
    const singleExisting = [['c-black']]
    expect(getAvailableOptionsForVariantType(0, [], singleType, singleExisting)).toEqual([
      { label: 'Red', value: 'c-red' },
    ])

    const threeTypes = [
      {
        name: 'color',
        options: [
          { label: 'Black', value: 'c-black' },
          { label: 'White', value: 'c-white' },
        ],
      },
      {
        name: 'size',
        options: [
          { label: 'S', value: 's-small' },
          { label: 'M', value: 's-medium' },
        ],
      },
      {
        name: 'fabric',
        options: [
          { label: 'Cotton', value: 'f-cotton' },
          { label: 'Wool', value: 'f-wool' },
        ],
      },
    ]
    const threeExisting = [['c-black', 's-small', 'f-cotton']]
    // Selecting Color=Black & Size=S hides Cotton in Fabric, leaves Wool
    expect(
      getAvailableOptionsForVariantType(2, ['c-black', 's-small'], threeTypes, threeExisting).map(
        (o) => o.value,
      ),
    ).toEqual(['f-wool'])

    // If Wool is also added for Black+S, then picking Color=Black hides Size=S!
    const bothBlackSmall = [...threeExisting, ['c-black', 's-small', 'f-wool']]
    expect(
      getAvailableOptionsForVariantType(1, ['c-black'], threeTypes, bothBlackSmall).map(
        (o) => o.value,
      ),
    ).toEqual(['s-medium'])
  })

  it('computeRemainingVariantCombinations calculates uncreated combos cleanly and respects cap', () => {
    const types = [
      {
        name: 'color',
        options: [
          { label: 'Black', value: 'c-black' },
          { label: 'White', value: 'c-white' },
        ],
      },
      {
        name: 'size',
        options: [
          { label: 'Small', value: 's-small' },
          { label: 'Medium', value: 's-medium' },
        ],
      },
    ]

    const partial = computeRemainingVariantCombinations(types, [['c-black', 's-small']])
    expect(partial.totalPossible).toBe(4)
    expect(partial.existingCount).toBe(1)
    expect(partial.remainingCount).toBe(3)
    expect(partial.truncated).toBe(false)
    expect(partial.combinations).toEqual([
      { optionIds: ['c-black', 's-medium'], optionLabels: ['Black', 'Medium'] },
      { optionIds: ['c-white', 's-small'], optionLabels: ['White', 'Small'] },
      { optionIds: ['c-white', 's-medium'], optionLabels: ['White', 'Medium'] },
    ])

    const capped = computeRemainingVariantCombinations(types, [], { maxCombinations: 2 })
    expect(capped.remainingCount).toBe(4)
    expect(capped.truncated).toBe(true)
    expect(capped.combinations).toHaveLength(2)

    const exhausted = computeRemainingVariantCombinations(types, [
      ['c-black', 's-small'],
      ['c-black', 's-medium'],
      ['c-white', 's-small'],
      ['c-white', 's-medium'],
    ])
    expect(exhausted.remainingCount).toBe(0)
    expect(exhausted.combinations).toEqual([])
  })

  it('collectionHasTrash, buildActiveVariantsWhere, and purgeLegacyTrashedVariants adapt cleanly to trash: false vs trash: true', async () => {
    const mockDeleteMany = vi.fn(async () => ({ deletedCount: 2 }))
    const noTrashPayload = {
      collections: {
        variants: { config: { slug: 'variants', trash: false } },
      },
      db: {
        collections: {
          variants: { deleteMany: mockDeleteMany },
        },
      },
    } as unknown as Payload

    const withTrashPayload = {
      collections: {
        variants: { config: { slug: 'variants', trash: true } },
      },
      db: {
        collections: {
          variants: { deleteMany: mockDeleteMany },
        },
      },
    } as unknown as Payload

    expect(collectionHasTrash(noTrashPayload, 'variants')).toBe(false)
    expect(collectionHasTrash(withTrashPayload, 'variants')).toBe(true)

    expect(
      buildActiveVariantsWhere(noTrashPayload, [{ product: { equals: 'prod-1' } }], 'variants'),
    ).toEqual({
      and: [{ product: { equals: 'prod-1' } }],
    })

    expect(
      buildActiveVariantsWhere(withTrashPayload, [{ product: { equals: 'prod-1' } }], 'variants'),
    ).toEqual({
      and: [
        { product: { equals: 'prod-1' } },
        { or: [{ deletedAt: { exists: false } }, { deletedAt: { equals: null } }] },
      ],
    })

    // When trash: false, purges legacy soft-deleted Mongo records for the product
    const purgedCount = await purgeLegacyTrashedVariants(noTrashPayload, {
      productId: 'prod-1',
      variantsSlug: 'variants',
    })
    expect(purgedCount).toBe(2)
    expect(mockDeleteMany).toHaveBeenCalledWith({
      deletedAt: { $exists: true, $nin: [null, ''] },
      product: 'prod-1',
    })

    // When trash: true, leaves trashed records untouched
    mockDeleteMany.mockClear()
    expect(
      await purgeLegacyTrashedVariants(withTrashPayload, {
        productId: 'prod-1',
        variantsSlug: 'variants',
      }),
    ).toBe(0)
    expect(mockDeleteMany).not.toHaveBeenCalled()
  })
})
