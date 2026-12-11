import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mockState = {
  docID: 'prod-1' as string | undefined,
  productTitle: 'Cotton Shirt' as string | undefined,
  savedVariantTypes: ['vt-light-colors', 'vt-size'] as any[],
  savedEnableVariants: undefined as boolean | undefined,
  enableVariants: true,
  liveVariantTypes: ['vt-light-colors', 'vt-size'] as any[],
  canCreate: true,
  canDelete: true,
  canUpdate: true,
  capturedDrawerInitialData: undefined as any,
  capturedDrawerOnDelete: undefined as ((args?: { id?: string | number }) => void) | undefined,
  setVariantTypesValue: vi.fn(),
}

const hookHarness = vi.hoisted(() => ({
  active: false,
  index: 0,
  slots: [] as any[],
}))

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useCallback: (fn: any, deps: any) =>
      hookHarness.active ? fn : actual.useCallback(fn, deps),
    useEffect: (fn: any, deps: any) => (hookHarness.active ? undefined : actual.useEffect(fn, deps)),
    useMemo: (fn: any, deps: any) => (hookHarness.active ? fn() : actual.useMemo(fn, deps)),
    useRef: (initial: any) =>
      hookHarness.active ? { current: initial } : actual.useRef(initial),
    useState: (initial: any) => {
      if (!hookHarness.active) {
        return actual.useState(initial)
      }
      const idx = hookHarness.index++
      if (!(idx in hookHarness.slots)) {
        hookHarness.slots[idx] = typeof initial === 'function' ? initial() : initial
      }
      const setState = (next: any) => {
        hookHarness.slots[idx] = typeof next === 'function' ? next(hookHarness.slots[idx]) : next
      }
      return [hookHarness.slots[idx], setState]
    },
  }
})

vi.mock('@payloadcms/ui', () => ({
  FieldLabel: ({ label }: any) => <span>{label}</span>,
  FieldDescription: ({ description }: any) => <p>{description}</p>,
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
  useAuth: () => ({
    permissions: {
      collections: {
        variants: {
          create: mockState.canCreate,
          update: mockState.canUpdate,
          delete: mockState.canDelete,
        },
      },
    },
  }),
  useConfig: () => ({
    config: { routes: { api: '/api' } },
  }),
  useDocumentDrawer: () => [
    ({ initialData, onDelete }: any) => {
      mockState.capturedDrawerInitialData = initialData
      mockState.capturedDrawerOnDelete = onDelete
      return null
    },
    () => null,
    { openDrawer: vi.fn(), closeDrawer: vi.fn(), isDrawerOpen: false },
  ],
  useDocumentInfo: () => ({
    id: mockState.docID,
    collectionSlug: 'products',
    initialData: {
      title: mockState.productTitle,
      variantTypes: mockState.savedVariantTypes,
      ...(mockState.savedEnableVariants !== undefined
        ? { enableVariants: mockState.savedEnableVariants }
        : {}),
    },
    savedDocumentData: {
      title: mockState.productTitle,
      variantTypes: mockState.savedVariantTypes,
      ...(mockState.savedEnableVariants !== undefined
        ? { enableVariants: mockState.savedEnableVariants }
        : {}),
    },
  }),
  useField: () => ({
    value: mockState.liveVariantTypes,
    setValue: mockState.setVariantTypesValue,
  }),
  useFormFields: (selector: any) =>
    selector([
      {
        title: { value: mockState.productTitle },
        enableVariants: { value: mockState.enableVariants },
        variantTypes: { value: mockState.liveVariantTypes },
      },
    ]),
  withCondition: (Comp: any) => Comp,
}))

vi.mock('../../../core/admin/useAdminStoreCurrency', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../core/admin/useAdminStoreCurrency')>()
  return {
    ...actual,
    useAdminStoreCurrency: () => ({ defaultCurrency: 'USD', enabledCurrencies: ['USD'] }),
  }
})

vi.mock('../bulk-editor/BulkEditorModal', () => ({
  BulkEditorModal: (props: any) => (
    <div
      data-testid="mock-bulk-editor-modal"
      data-product-id={props.initialProductId}
      data-product-title={props.initialProductTitle}
      data-reload-on-save={String(Boolean(props.reloadOnSaveClose))}
    />
  ),
}))

import {
  bulkDeleteVariants,
  populateRemainingVariations,
  ProductVariantsField,
  resolveVariantAdminThumbnail,
} from './ProductVariantsField'

function findReactElementsByTestId(node: any, testId: string, results: any[] = []): any[] {
  if (!node || typeof node !== 'object') return results
  if (Array.isArray(node)) {
    for (const child of node) findReactElementsByTestId(child, testId, results)
    return results
  }
  if (node.props?.['data-testid'] === testId) {
    results.push(node)
  }
  if (node.props?.children) {
    findReactElementsByTestId(node.props.children, testId, results)
  }
  return results
}

function findReactElementsWhere(
  node: any,
  predicate: (el: any) => boolean,
  results: any[] = [],
): any[] {
  if (!node || typeof node !== 'object') return results
  if (Array.isArray(node)) {
    for (const child of node) findReactElementsWhere(child, predicate, results)
    return results
  }
  if (predicate(node)) {
    results.push(node)
  }
  if (node.props?.children) {
    findReactElementsWhere(node.props.children, predicate, results)
  }
  return results
}

describe('ProductVariantsField', () => {
  afterEach(() => {
    hookHarness.active = false
    mockState.setVariantTypesValue.mockReset()
    vi.restoreAllMocks()
  })

  it('returns empty output when enableVariants is false or no variantTypes selected', () => {
    mockState.enableVariants = false
    const htmlOff = renderToStaticMarkup(
      <ProductVariantsField field={{ label: 'Product Variations & SKUs' }} path="variants" />,
    )
    expect(htmlOff).toBe('')

    mockState.enableVariants = true
    mockState.liveVariantTypes = []
    const htmlEmpty = renderToStaticMarkup(
      <ProductVariantsField field={{ label: 'Product Variations & SKUs' }} path="variants" />,
    )
    expect(htmlEmpty).toBe('')
  })

  it('prompts admin to save a new product before adding variations', () => {
    mockState.docID = undefined
    mockState.enableVariants = true
    mockState.liveVariantTypes = ['vt-light-colors', 'vt-size']

    const html = renderToStaticMarkup(
      <ProductVariantsField field={{ label: 'Product Variations & SKUs' }} path="variants" />,
    )
    expect(html).toContain('Product Variations &amp; SKUs')
    expect(html).toContain('Save this product first')
  })

  it('renders unsaved Variant Types warning and disables Add New until product is saved', () => {
    mockState.docID = 'prod-1'
    mockState.enableVariants = true
    mockState.savedVariantTypes = ['vt-light-colors', 'vt-size']
    mockState.liveVariantTypes = ['vt-dark-colors', 'vt-size']

    const html = renderToStaticMarkup(
      <ProductVariantsField
        field={{
          label: 'Product Variations & SKUs',
          admin: { description: 'Manage SKUs.' },
        }}
        path="variants"
      />,
    )

    expect(html).toContain('Save the product to apply these attribute changes')
    expect(html).toContain('disabled=""')
    expect(html).toContain('Manage SKUs.')
  })

  it('renders Populate Variations and Add New enabled when saved and live variantTypes match', () => {
    mockState.docID = 'prod-1'
    mockState.enableVariants = true
    mockState.savedVariantTypes = ['vt-dark-colors', 'vt-size']
    mockState.liveVariantTypes = ['vt-dark-colors', 'vt-size']

    // Slot order inside ProductVariantsFieldComponent:
    // 0: isRtl, 1: allVariants, 2: variantTypesById, 3: isLoading, 4: loadError,
    // 5: confirmDeleteId, 6: deletingId, 7: currentDrawerID, 8: isPopulating,
    // 9: selectedVariantIds, 10: isConfirmingBulkDelete, 11: isBulkDeleting, 12: isBulkEditorOpen
    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [false, [], {}, false, null, null, null, undefined, false, [], false, false, false]
    let element: React.ReactElement
    try {
      element = (ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
    }

    const html = renderToStaticMarkup(element)

    expect(html).toContain('data-testid="populate-variants-btn"')
    expect(html).toContain('Populate Variations')
    expect(html).toContain('Add New')
    expect(html).not.toContain('Save the product to apply these attribute changes')
    expect(html).not.toContain('disabled=""')
  })

  it('disables Populate Variations with save-first notice when enableVariants is toggled on before saving', () => {
    mockState.docID = 'prod-1'
    mockState.savedEnableVariants = false
    mockState.enableVariants = true
    mockState.savedVariantTypes = ['vt-dark-colors', 'vt-size']
    mockState.liveVariantTypes = ['vt-dark-colors', 'vt-size']

    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [false, [], {}, false, null, null, null, undefined, false, [], false, false, false]
    let element: React.ReactElement
    try {
      element = (ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
      mockState.savedEnableVariants = undefined
    }

    const html = renderToStaticMarkup(element)

    expect(html).toContain('data-testid="populate-variants-btn"')
    expect(html).toContain('You enabled Product Variants. Save the product to apply this change before adding or populating variations.')
    expect(html).toContain('disabled=""')
  })

  it('hides sort dropdowns for 1 variant type and sorts rows by Values Definition order without drag-and-drop', () => {
    mockState.docID = 'prod-1'
    mockState.enableVariants = true
    mockState.canUpdate = true
    const singleType = {
      id: 'vt-light-colors',
      label: 'Color',
      name: 'color',
      options: {
        docs: [
          { id: 'opt-olive', label: 'Olive', _variantOptions_options_order: 'a0' },
          { id: 'opt-white', label: 'White', _variantOptions_options_order: 'a1' },
          { id: 'opt-black', label: 'Black', _variantOptions_options_order: 'a2' },
        ],
      },
    }
    mockState.savedVariantTypes = [singleType]
    mockState.liveVariantTypes = [singleType]

    const loadedVariants = [
      {
        id: 'var-1',
        title: 'Shirt - Black',
        image: {
          id: 'm-1',
          sizes: { thumbnail: { url: 'https://cloud.bunyaan.co.uk/var1-image-thumb.jpg' } },
          alt: 'Black image',
        },
        options: [
          {
            id: 'opt-black',
            label: 'Black',
            variantType: 'vt-light-colors',
            _variantOptions_options_order: 'a2',
          },
        ],
        inventory: 5,
      },
      {
        id: 'var-2',
        title: 'Shirt - White',
        image: { id: 'm-3', url: 'https://cloud.bunyaan.co.uk/var2-image.jpg', alt: 'White main' },
        options: [
          {
            id: 'opt-white',
            label: 'White',
            variantType: 'vt-light-colors',
            _variantOptions_options_order: 'a1',
          },
        ],
        inventory: 8,
      },
      {
        id: 'var-3',
        title: 'Shirt - Olive',
        options: [
          {
            id: 'opt-olive',
            label: 'Olive',
            variantType: 'vt-light-colors',
            _variantOptions_options_order: 'a0',
          },
        ],
        inventory: 2,
      },
    ]

    // Slot order inside ProductVariantsFieldComponent:
    // 0: isRtl, 1: allVariants, 2: variantTypesById, 3: isLoading, 4: loadError,
    // 5: confirmDeleteId, 6: deletingId, 7: currentDrawerID, 8: isPopulating,
    // 9: selectedVariantIds, 10: isConfirmingBulkDelete, 11: isBulkDeleting, 12: isBulkEditorOpen
    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [
      false,
      loadedVariants,
      {},
      false,
      null,
      null,
      null,
      undefined,
      false,
      [],
      false,
      false,
      false,
    ]
    let element: React.ReactElement
    try {
      element = (ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
    }

    const html = renderToStaticMarkup(element)

    // No drag-and-drop UI or sort dropdowns for a single variation type
    expect(html).not.toContain('data-testid="variants-order-prompt"')
    expect(html).not.toContain('data-testid="draggable-sortable"')
    expect(html).not.toContain('data-testid="drag-variant-')
    expect(html).not.toContain('data-testid="variant-sort-controls"')
    expect(html).not.toContain('data-testid="variant-values-order-note"')
    expect(html).toContain('data-testid="variant-thumb-var-1"')
    expect(html).toContain('src="https://cloud.bunyaan.co.uk/var1-image-thumb.jpg"')
    expect(html).toContain('data-testid="variant-thumb-var-2"')
    expect(html).toContain('src="https://cloud.bunyaan.co.uk/var2-image.jpg"')
    expect(html).toContain('data-testid="variant-thumb-placeholder-var-3"')
    expect(html).not.toContain('Published')

    // Sorted by Olive (a0) -> White (a1) -> Black (a2)
    const idx3 = html.indexOf('data-testid="variant-row-var-3"')
    const idx2 = html.indexOf('data-testid="variant-row-var-2"')
    const idx1 = html.indexOf('data-testid="variant-row-var-1"')
    expect(idx3).toBeGreaterThan(-1)
    expect(idx3).toBeLessThan(idx2)
    expect(idx2).toBeLessThan(idx1)

    expect(mockState.capturedDrawerInitialData).toEqual({
      product: 'prod-1',
      title: 'Cotton Shirt',
    })
  })

  it('renders N sort-by dropdowns and values-definition message for 2+ variation types, sorts rows, and updates variantTypes order', () => {
    mockState.docID = 'prod-1'
    mockState.enableVariants = true
    mockState.canUpdate = true

    const colorType = {
      id: 'vt-color',
      label: 'Color',
      name: 'color',
      options: {
        docs: [
          { id: 'c-black', label: 'Black', _variantOptions_options_order: 'a0' },
          { id: 'c-white', label: 'White', _variantOptions_options_order: 'a1' },
        ],
      },
    }
    const sizeType = {
      id: 'vt-size',
      label: 'Size',
      name: 'size',
      options: {
        docs: [
          { id: 's-small', label: 'Small', _variantOptions_options_order: 'b0' },
          { id: 's-large', label: 'Large', _variantOptions_options_order: 'b1' },
        ],
      },
    }
    const materialType = {
      id: 'vt-mat',
      label: 'Material',
      name: 'material',
      options: {
        docs: [{ id: 'm-cotton', label: 'Cotton', _variantOptions_options_order: 'c0' }],
      },
    }

    // 2 variant types: [Size, Color]
    mockState.savedVariantTypes = ['vt-size', 'vt-color']
    mockState.liveVariantTypes = ['vt-size', 'vt-color']

    const variants = [
      {
        id: 'v-wl',
        title: 'Shirt - Large - White',
        options: [
          { id: 'c-white', label: 'White', variantType: 'vt-color' },
          { id: 's-large', label: 'Large', variantType: 'vt-size' },
        ],
      },
      {
        id: 'v-ws',
        title: 'Shirt - Small - White',
        options: [
          { id: 'c-white', label: 'White', variantType: 'vt-color' },
          { id: 's-small', label: 'Small', variantType: 'vt-size' },
        ],
      },
      {
        id: 'v-bs',
        title: 'Shirt - Black - Small',
        options: [
          { id: 'c-black', label: 'Black', variantType: 'vt-color' },
          { id: 's-small', label: 'Small', variantType: 'vt-size' },
        ],
      },
    ]

    const vtById = {
      'vt-color': {
        id: 'vt-color',
        label: 'Color',
        name: 'color',
        options: colorType.options.docs,
      },
      'vt-size': {
        id: 'vt-size',
        label: 'Size',
        name: 'size',
        options: sizeType.options.docs,
      },
      'vt-mat': {
        id: 'vt-mat',
        label: 'Material',
        name: 'material',
        options: materialType.options.docs,
      },
    }

    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [
      false,
      variants,
      vtById,
      false,
      null,
      null,
      null,
      undefined,
      false,
      [],
      false,
      false,
      false,
    ]
    let element: React.ReactElement
    try {
      element = (ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
    }

    const html = renderToStaticMarkup(element)
    expect(html).toContain('data-testid="variant-sort-controls"')
    expect(html).toContain('First Sort by')
    expect(html).toContain('Second Sort by')
    expect(html).not.toContain('Third Sort by')
    expect(html).toContain('data-testid="variant-values-order-note"')
    expect(html).toContain(
      'The order of each variation&#x27;s values is based on how you sorted them in their values definition page.',
    )

    // With [Size, Color]: Black Small -> White Small -> White Large
    expect(html.indexOf('variant-row-v-bs')).toBeLessThan(html.indexOf('variant-row-v-ws'))
    expect(html.indexOf('variant-row-v-ws')).toBeLessThan(html.indexOf('variant-row-v-wl'))

    // Selecting Color as "First Sort by" reorders product.variantTypes -> ['vt-color', 'vt-size']
    const [firstSelect] = findReactElementsByTestId(element, 'variant-sort-select-0')
    expect(firstSelect).toBeDefined()
    firstSelect.props.onChange({ target: { value: 'vt-color' } })
    expect(mockState.setVariantTypesValue).toHaveBeenCalledWith(['vt-color', 'vt-size'])

    // 3 variant types renders First Sort by, Second Sort by, Third Sort by
    mockState.savedVariantTypes = ['vt-size', 'vt-color', 'vt-mat']
    mockState.liveVariantTypes = ['vt-size', 'vt-color', 'vt-mat']
    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [false, [], vtById, false, null, null, null, undefined, false, [], false, false, false]
    let threeEl: React.ReactElement
    try {
      threeEl = (ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
    }
    const threeHtml = renderToStaticMarkup(threeEl)
    expect(threeHtml).toContain('First Sort by')
    expect(threeHtml).toContain('Second Sort by')
    expect(threeHtml).toContain('Third Sort by')
    expect(threeHtml).toContain('data-testid="variant-values-order-note"')
  })

  it('renders select-all & row checkboxes, bulk delete bar/confirmation, and Bulk Products Editor button', () => {
    mockState.docID = 'prod-1'
    mockState.productTitle = 'Cotton Shirt'
    mockState.enableVariants = true
    mockState.canCreate = true
    mockState.canUpdate = true
    mockState.canDelete = true
    const colorType = {
      id: 'vt-color',
      label: 'Color',
      name: 'color',
      options: {
        docs: [
          { id: 'c-1', label: 'Black', _variantOptions_options_order: 'a0' },
          { id: 'c-2', label: 'White', _variantOptions_options_order: 'a1' },
        ],
      },
    }
    mockState.savedVariantTypes = [colorType]
    mockState.liveVariantTypes = [colorType]

    const loadedVariants = [
      { id: 'var-1', title: 'Cotton Shirt - Black', options: [{ id: 'c-1', label: 'Black', variantType: 'vt-color' }] },
      { id: 'var-2', title: 'Cotton Shirt - White', options: [{ id: 'c-2', label: 'White', variantType: 'vt-color' }] },
    ]

    // 1. Checkboxes & Bulk Products Editor button render with no selection bar yet
    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [
      false,
      loadedVariants,
      {},
      false,
      null,
      null,
      null,
      undefined,
      false,
      [],
      false,
      false,
      false,
    ]
    let element: React.ReactElement
    try {
      element = (ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
    }

    const htmlUnselected = renderToStaticMarkup(element)
    expect(htmlUnselected).toContain('data-testid="open-bulk-editor-btn"')
    expect(htmlUnselected).toContain('Bulk Products Editor')
    expect(htmlUnselected).toContain('data-testid="select-all-variants-checkbox"')
    expect(htmlUnselected).toContain('data-testid="select-variant-var-1"')
    expect(htmlUnselected).toContain('data-testid="select-variant-var-2"')
    expect(htmlUnselected).not.toContain('data-testid="variant-bulk-actions-bar"')

    // Clicking select-all selects all visible variant IDs
    const [selectAllInput] = findReactElementsByTestId(element, 'select-all-variants-checkbox')
    selectAllInput.props.onChange()
    expect(hookHarness.slots[9]).toEqual(['var-1', 'var-2'])

    // Clicking Bulk Products Editor opens scoped BulkEditorModal
    const [openEditorBtn] = findReactElementsByTestId(element, 'open-bulk-editor-btn')
    openEditorBtn.props.onClick()
    expect(hookHarness.slots[12]).toBe(true)

    // 2. When 2 items selected & isConfirmingBulkDelete=false -> shows Delete Selected (2)
    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [
      false,
      loadedVariants,
      {},
      false,
      null,
      null,
      null,
      undefined,
      false,
      ['var-1', 'var-2'],
      false,
      false,
      true,
    ]
    let selectedEl: React.ReactElement
    try {
      selectedEl = (ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
    }

    const selectedHtml = renderToStaticMarkup(selectedEl)
    expect(selectedHtml).toContain('data-testid="variant-bulk-actions-bar"')
    expect(selectedHtml).toContain('2 selected')
    expect(selectedHtml).toContain('data-testid="bulk-delete-variants-btn"')
    expect(selectedHtml).toContain('Delete Selected (2)')

    // Verify BulkEditorModal receives exact scoped product props and reloadOnSaveClose={false}
    const [modalEl] = findReactElementsWhere(
      selectedEl,
      (el) => el?.props?.initialProductId === 'prod-1',
    )
    expect(modalEl).toBeDefined()
    expect(modalEl.props.initialProductTitle).toBe('Cotton Shirt')
    expect(modalEl.props.reloadOnSaveClose).toBe(false)
    modalEl.props.onClose({ hasSavedChanges: false, savedParentProduct: false })
    expect(hookHarness.slots[12]).toBe(false)

    // Clicking select-all when all selected clears selection
    const [selectAllChecked] = findReactElementsByTestId(selectedEl, 'select-all-variants-checkbox')
    selectAllChecked.props.onChange()
    expect(hookHarness.slots[9]).toEqual([])

    // 3. Inline bulk delete confirm buttons render when isConfirmingBulkDelete=true
    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [
      false,
      loadedVariants,
      {},
      false,
      null,
      null,
      null,
      undefined,
      false,
      ['var-1'],
      true,
      false,
      false,
    ]
    let confirmEl: React.ReactElement
    try {
      confirmEl = (ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
    }
    const confirmHtml = renderToStaticMarkup(confirmEl)
    expect(confirmHtml).toContain('data-testid="confirm-bulk-delete-variants-btn"')
    expect(confirmHtml).toContain('Confirm Delete (1)')
    expect(confirmHtml).toContain('data-testid="cancel-bulk-delete-variants-btn"')

    // 4. Hides checkboxes and bulk bar when canDelete=false
    mockState.canDelete = false
    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [false, loadedVariants, {}, false, null, null, null, undefined, false, [], false, false, false]
    let noDeleteEl: React.ReactElement
    try {
      noDeleteEl = (ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
    }
    const noDeleteHtml = renderToStaticMarkup(noDeleteEl)
    expect(noDeleteHtml).not.toContain('data-testid="select-all-variants-checkbox"')
    expect(noDeleteHtml).not.toContain('data-testid="select-variant-var-1"')
    mockState.canDelete = true
  })

  it('bulkDeleteVariants chunks IDs into batched DELETE requests scoped by product and aggregates results', async () => {
    const ids = Array.from({ length: 30 }, (_, i) => `var-${i + 1}`)
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          docs: ids.slice(0, 25).map((id) => ({ id })),
          errors: [],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          docs: ids.slice(25, 29).map((id) => ({ id })),
          errors: [{ id: 'var-30', message: 'Cannot delete locked variant' }],
        }),
      })

    const res = await bulkDeleteVariants({
      apiRoute: '/api',
      docID: 'prod-1',
      variantIds: [...ids, 'var-1'], // duplicate ignored
      fetchFn: fetchMock as any,
    })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const firstUrl = String(fetchMock.mock.calls[0][0])
    expect(firstUrl).toContain('/api/variants?')
    expect(firstUrl).toContain('where%5Bproduct%5D%5Bequals%5D=prod-1')
    expect(firstUrl).toContain('where%5Bid%5D%5Bin%5D%5B0%5D=var-1')
    expect(firstUrl).toContain('where%5Bid%5D%5Bin%5D%5B24%5D=var-25')
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'DELETE' })

    const secondUrl = String(fetchMock.mock.calls[1][0])
    expect(secondUrl).toContain('where%5Bid%5D%5Bin%5D%5B0%5D=var-26')
    expect(secondUrl).toContain('where%5Bid%5D%5Bin%5D%5B4%5D=var-30')

    expect(res.deletedIds).toHaveLength(29)
    expect(res.failedCount).toBe(1)
    expect(res.errorMessage).toBe('Cannot delete locked variant')
  })

  it('calls /api/products/populate-variants and surfaces server response or error', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          createdCount: 4,
          message: 'Generated 4 remaining variations with 0 stock (following parent price).',
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'Every selected Variant Type must have at least one option.' }),
      })

    const success = await populateRemainingVariations({
      apiRoute: '/api',
      docID: 'prod-1',
      fetchFn: fetchMock as any,
    })

    expect(success.createdCount).toBe(4)
    expect(success.message).toContain('Generated 4 remaining variations')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/products/populate-variants',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ productId: 'prod-1' }),
      }),
    )

    await expect(
      populateRemainingVariations({
        apiRoute: '/api',
        docID: 'prod-1',
        fetchFn: fetchMock as any,
      }),
    ).rejects.toThrow('Every selected Variant Type must have at least one option.')
  })

  it('resolveVariantAdminThumbnail resolves preview strictly from variation image', () => {
    expect(
      resolveVariantAdminThumbnail({
        id: 'v1',
        title: 'Shirt - Black',
        thumbnail: { url: 'https://cloud.bunyaan.co.uk/ignored-legacy-thumb.jpg' },
        image: { sizes: { thumbnail: { url: 'https://cloud.bunyaan.co.uk/image-thumb.jpg' } } },
      }),
    ).toEqual({ url: 'https://cloud.bunyaan.co.uk/image-thumb.jpg', alt: 'Shirt - Black' })

    expect(
      resolveVariantAdminThumbnail({
        id: 'v2',
        title: 'Shirt - White',
        image: { thumbnailURL: 'https://cloud.bunyaan.co.uk/img-thumb.jpg', alt: 'White Tee' },
      }),
    ).toEqual({ url: 'https://cloud.bunyaan.co.uk/img-thumb.jpg', alt: 'White Tee' })

    expect(
      resolveVariantAdminThumbnail({
        id: 'v3',
        title: 'Shirt - Red',
        thumbnail: { url: 'https://cloud.bunyaan.co.uk/ignored-legacy-thumb.jpg' },
      }),
    ).toEqual({
      url: null,
      alt: 'Shirt - Red',
    })
  })

  it('handleDrawerDelete optimistically removes the deleted variant, notifies listeners, and refetches with cache: no-store and no deletedAt filter', async () => {
    mockState.docID = 'prod-1'
    mockState.enableVariants = true
    mockState.liveVariantTypes = ['vt-color']
    mockState.savedVariantTypes = ['vt-color']

    const fetchSpy = vi.fn<(...args: any[]) => Promise<any>>(async () => ({
      ok: true,
      json: async () => ({ docs: [{ id: 'var-2', title: 'Shirt - Blue' }] }),
    }))
    vi.stubGlobal('fetch', fetchSpy)

    const initialVariants = [
      { id: 'var-1', title: 'Shirt - Red', options: [] },
      { id: 'var-2', title: 'Shirt - Blue', options: [] },
    ]

    hookHarness.active = true
    hookHarness.index = 0
    hookHarness.slots = [
      false,
      initialVariants,
      {},
      false,
      null,
      null,
      null,
      'var-1',
      false,
      ['var-1', 'var-2'],
      false,
      false,
      false,
    ]
    try {
      ;(ProductVariantsField as any)({
        field: { label: 'Product Variations & SKUs' },
        path: 'variants',
      })
    } finally {
      hookHarness.active = false
    }

    expect(typeof mockState.capturedDrawerOnDelete).toBe('function')
    mockState.capturedDrawerOnDelete?.({ id: 'var-1' })

    // Optimistic state removal from both table list and bulk selection
    expect(hookHarness.slots[1]).toEqual([{ id: 'var-2', title: 'Shirt - Blue', options: [] }])
    expect(hookHarness.slots[9]).toEqual(['var-2'])
    expect(hookHarness.slots[7]).toBeUndefined()

    await Promise.resolve()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const fetchUrl = String(fetchSpy.mock.calls[0]?.[0])
    expect(fetchUrl).toContain('/api/variants?')
    expect(fetchUrl).toContain('pagination=false&limit=0')
    expect(fetchUrl).not.toContain('deletedAt')
    expect(fetchSpy.mock.calls[0]?.[1]).toMatchObject({ cache: 'no-store' })

    vi.unstubAllGlobals()
  })
})
