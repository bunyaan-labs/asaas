import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockGetBulkProductsAction,
  mockGetBulkProductCategoriesAction,
  mockExecuteBulkUpdateProductsAction,
  mockState,
  hookHarness,
} = vi.hoisted(() => ({
  mockGetBulkProductsAction: vi.fn(),
  mockGetBulkProductCategoriesAction: vi.fn(async () => ({ success: true, categories: [] })),
  mockExecuteBulkUpdateProductsAction: vi.fn(),
  mockState: {
    spreadsheetProps: null as any,
    saveConfirmProps: null as any,
    imagePickerProps: null as any,
  },
  hookHarness: {
    active: false,
    index: 0,
    slots: [] as any[],
    effects: [] as Array<() => void>,
  },
}))

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useCallback: (fn: any, deps: any) =>
      hookHarness.active ? fn : actual.useCallback(fn, deps),
    useEffect: (fn: any, deps: any) => {
      if (hookHarness.active) {
        hookHarness.effects.push(fn)
        return
      }
      return actual.useEffect(fn, deps)
    },
    useMemo: (fn: any, deps: any) => (hookHarness.active ? fn() : actual.useMemo(fn, deps)),
    useRef: (initial: any) => {
      if (!hookHarness.active) return actual.useRef(initial)
      const idx = hookHarness.index++
      if (!(idx in hookHarness.slots)) {
        hookHarness.slots[idx] = { current: initial }
      }
      return hookHarness.slots[idx]
    },
    useState: (initial: any) => {
      if (!hookHarness.active) return actual.useState(initial)
      const idx = hookHarness.index++
      if (!(idx in hookHarness.slots)) {
        hookHarness.slots[idx] = typeof initial === 'function' ? initial() : initial
      }
      const setState = (next: any) => {
        hookHarness.slots[idx] =
          typeof next === 'function' ? next(hookHarness.slots[idx]) : next
      }
      return [hookHarness.slots[idx], setState]
    },
  }
})

vi.mock('@payloadcms/ui', () => ({
  useNav: () => ({ navOpen: false, setNavOpen: vi.fn() }),
}))

vi.mock('../../../core/admin/useAdminStoreCurrency', () => ({
  useAdminStoreCurrency: () => ({ defaultCurrency: 'USD', enabledCurrencies: ['USD'] }),
}))

vi.mock('../../actions/bulkProducts.action', () => ({
  getBulkProductsAction: mockGetBulkProductsAction,
  getBulkProductCategoriesAction: mockGetBulkProductCategoriesAction,
  executeBulkUpdateProductsAction: mockExecuteBulkUpdateProductsAction,
  getBulkProductMediaAction: vi.fn(async () => ({ success: true, media: { docs: [] } })),
  uploadBulkProductMediaAction: vi.fn(async () => ({ success: false })),
}))

vi.mock('./BulkEditorToolbar', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./BulkEditorToolbar')>()
  return {
    ...actual,
    BulkEditorToolbar: () => null,
  }
})

vi.mock('./ProductJSpreadsheet', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./ProductJSpreadsheet')>()
  return {
    ...actual,
    ProductJSpreadsheet: (props: any) => {
      mockState.spreadsheetProps = props
      return null
    },
  }
})

vi.mock('./dialogs/SaveConfirmDialog', () => ({
  SaveConfirmDialog: (props: any) => {
    mockState.saveConfirmProps = props
    return null
  },
}))

vi.mock('./dialogs/UnsavedChangesGuardDialog', () => ({
  UnsavedChangesGuardDialog: () => null,
}))

vi.mock('./dialogs/DiscardConfirmDialog', () => ({
  DiscardConfirmDialog: () => null,
}))

vi.mock('./dialogs/ImagePickerModal', () => ({
  ImagePickerModal: (props: any) => {
    mockState.imagePickerProps = props
    return null
  },
}))

import {
  parseGalleryCellValue,
  parseImageCellValue,
  renderGalleryCellHtml,
  renderPrimaryImageCellHtml,
} from './ProductJSpreadsheet'
import { getSpreadsheetColumns } from './BulkEditorToolbar'
import {
  getRowPrimaryMedia,
  resolveSpreadsheetCellField,
  type SpreadsheetProductRow,
} from './types'
import { BulkEditorModal } from './BulkEditorModal'

function walkElements(node: any): void {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    node.forEach(walkElements)
    return
  }
  if (typeof node.type === 'function') {
    const rendered = node.type(node.props)
    walkElements(rendered)
    return
  }
  if (node.props?.children) {
    walkElements(node.props.children)
  }
}

describe('Bulk Editor Product vs Variation Image/Gallery Schema & Drag-Fill', () => {
  beforeEach(() => {
    hookHarness.active = false
    hookHarness.index = 0
    hookHarness.slots = []
    hookHarness.effects = []
    mockState.spreadsheetProps = null
    mockState.saveConfirmProps = null
    mockState.imagePickerProps = null
    mockGetBulkProductsAction.mockReset()
    mockExecuteBulkUpdateProductsAction.mockReset()
  })

  it('recognizes product `thumbnail` + `gallery` vs variation `image` columns and row field mappings', () => {
    const cols = getSpreadsheetColumns('USD')
    expect(cols.map((c) => c.id)).toContain('image')
    expect(cols.map((c) => c.id)).toContain('gallery')

    expect(resolveSpreadsheetCellField('image', false, 'USD')).toBe('thumbnail')
    expect(resolveSpreadsheetCellField('image', true, 'USD')).toBe('image')
    expect(resolveSpreadsheetCellField('gallery', false, 'USD')).toBe('gallery')

    const parentRow = {
      isVariant: false,
      thumbnail: { id: 'media-p', url: '/media/p.jpg' },
      gallery: [{ id: 'media-g1', url: '/media/g1.jpg' }],
      image: null,
    } as unknown as SpreadsheetProductRow

    const variantRow = {
      isVariant: true,
      thumbnail: null,
      gallery: [],
      image: { id: 'media-v', url: '/media/v.jpg' },
    } as unknown as SpreadsheetProductRow

    expect(getRowPrimaryMedia(parentRow)?.id).toBe('media-p')
    expect(getRowPrimaryMedia(variantRow)?.id).toBe('media-v')
  })

  it('preserves exact media IDs when dragging or pasting HTML cells across variations and resolves gallery arrays cleanly', () => {
    const mediaParent = {
      id: 'media-parent-123',
      url: 'https://cdn.example.com/shirt-thumb.jpg',
      thumbnailURL: 'https://cdn.example.com/shirt-thumb.jpg',
    }

    const draggedHtml = renderPrimaryImageCellHtml(mediaParent)
    expect(draggedHtml).toContain('data-media-id="media-parent-123"')

    const parsedFromHtml = parseImageCellValue(draggedHtml, [])
    expect(parsedFromHtml).toEqual({
      id: 'media-parent-123',
      url: 'https://cdn.example.com/shirt-thumb.jpg',
      thumbnailURL: 'https://cdn.example.com/shirt-thumb.jpg',
    })

    // Handles single-quoted attributes cleanly
    const singleQuotedHtml = `<div data-media-id='media-sq-456'><img src='https://cdn.example.com/sq.jpg'></div>`
    expect(parseImageCellValue(singleQuotedHtml, [])?.id).toBe('media-sq-456')

    // When HTML loses data-media-id, recovers exact media ID by URL lookup instead of inventing 'custom'
    const referenceRows = [
      {
        id: 'prod-1',
        productId: 'prod-1',
        isVariant: false,
        thumbnail: mediaParent,
        gallery: [],
        image: null,
      } as unknown as SpreadsheetProductRow,
    ]
    const bareImgHtml = `<img src="https://cdn.example.com/shirt-thumb.jpg" />`
    expect(parseImageCellValue(bareImgHtml, referenceRows)?.id).toBe('media-parent-123')
    expect(parseImageCellValue(`<img src="/media/unknown.jpg" />`, referenceRows)).toBeNull()
    expect(parseImageCellValue(renderPrimaryImageCellHtml(null), referenceRows)).toBeNull()

    // Gallery serialization round-trip preserves exact order
    const galleryHtml = renderGalleryCellHtml([
      { id: 'gal-1', url: '/media/g1.jpg' },
      { id: 'gal-2', url: '/media/g2.jpg' },
    ])
    expect(parseGalleryCellValue(galleryHtml).map((g) => g.id)).toEqual(['gal-1', 'gal-2'])
    expect(parseGalleryCellValue(renderGalleryCellHtml([]))).toEqual([])
  })

  it('tracks dragged photos on empty variations without fake parent fallback and saves `variants.image` + `products.thumbnail`/`gallery` cleanly', async () => {
    const parentMedia = {
      id: 'media-parent-1',
      url: 'https://cdn.example.com/parent.jpg',
      thumbnailURL: 'https://cdn.example.com/parent.jpg',
    }
    const galleryMedia1 = {
      id: 'media-gal-1',
      url: 'https://cdn.example.com/gal1.jpg',
      thumbnailURL: 'https://cdn.example.com/gal1.jpg',
    }
    const galleryMedia2 = {
      id: 'media-gal-2',
      url: 'https://cdn.example.com/gal2.jpg',
      thumbnailURL: 'https://cdn.example.com/gal2.jpg',
    }

    mockGetBulkProductsAction.mockResolvedValue({
      success: true,
      data: {
        defaultCurrency: 'USD',
        enabledCurrencies: ['USD'],
        totalDocs: 1,
        totalPages: 1,
        page: 1,
        limit: 20,
        hasNextPage: false,
        hasPrevPage: false,
        docs: [
          {
            id: 'prod-1',
            title: 'Classic Tee',
            slug: 'classic-tee',
            priceInUSD: 25,
            compareAtPriceInUSD: null,
            prices: { USD: 25 },
            compareAtPrices: { USD: null },
            priceEnabled: { USD: true },
            inventory: 10,
            _status: 'published',
            categories: [],
            thumbnail: parentMedia,
            gallery: [galleryMedia1],
            shippingRule: 'all',
            enableVariants: true,
            variants: [
              {
                id: 'var-1',
                productId: 'prod-1',
                title: 'Classic Tee - Red',
                optionsTitle: 'Red',
                priceInUSD: null,
                compareAtPriceInUSD: null,
                prices: { USD: null },
                compareAtPrices: { USD: null },
                priceEnabled: { USD: true },
                inventory: 5,
                _status: 'published',
                image: null,
                updatedAt: '2026-12-08T00:00:00.000Z',
              },
              {
                id: 'var-2',
                productId: 'prod-1',
                title: 'Classic Tee - Blue',
                optionsTitle: 'Blue',
                priceInUSD: null,
                compareAtPriceInUSD: null,
                prices: { USD: null },
                compareAtPrices: { USD: null },
                priceEnabled: { USD: true },
                inventory: 5,
                _status: 'published',
                image: {
                  id: 'media-var-old',
                  url: 'https://cdn.example.com/old.jpg',
                  thumbnailURL: 'https://cdn.example.com/old.jpg',
                },
                updatedAt: '2026-12-08T00:00:00.000Z',
              },
            ],
            updatedAt: '2026-12-08T00:00:00.000Z',
          },
        ],
      },
    })

    mockExecuteBulkUpdateProductsAction.mockResolvedValue({
      success: true,
      result: { total: 3, updated: 3, failed: 0, errors: [] },
    })

    const renderModal = () => {
      hookHarness.active = true
      hookHarness.index = 0
      hookHarness.effects = []
      try {
        const el = (BulkEditorModal as any).type({
          isOpen: true,
          onClose: vi.fn(),
        })
        walkElements(el)
      } finally {
        hookHarness.active = false
      }
    }

    renderModal()
    for (const effectFn of hookHarness.effects) {
      effectFn()
    }
    // Wait for loadProducts promise resolution
    await Promise.resolve()
    await Promise.resolve()

    renderModal()

    const loadedRows = mockState.spreadsheetProps.rows as SpreadsheetProductRow[]
    expect(loadedRows).toHaveLength(3)
    const loadedParent = loadedRows.find((r) => r.id === 'prod-1')!
    const loadedVar1 = loadedRows.find((r) => r.id === 'var-1')!
    // Variation with image=null must NOT fake-inherit parent's thumbnail!
    expect(loadedVar1.image).toBeNull()
    expect(loadedParent.thumbnail?.id).toBe('media-parent-1')
    expect(loadedParent.gallery.map((g) => g.id)).toEqual(['media-gal-1'])

    // Simulate dragging parent thumbnail photo onto both variations + adding a gallery image to parent
    mockState.spreadsheetProps.onCellChange('var-1', true, 'image', parentMedia)
    mockState.spreadsheetProps.onCellChange('var-2', true, 'image', parentMedia)
    mockState.spreadsheetProps.onCellChange('prod-1', false, 'gallery', [
      galleryMedia1,
      galleryMedia2,
    ])

    renderModal()
    expect(mockState.saveConfirmProps.dirtyRows.map((r: SpreadsheetProductRow) => r.id)).toEqual([
      'prod-1',
      'var-2',
      'var-1',
    ])

    await mockState.saveConfirmProps.onConfirm()

    expect(mockExecuteBulkUpdateProductsAction).toHaveBeenCalledTimes(1)
    const sentUpdates = mockExecuteBulkUpdateProductsAction.mock.calls[0]?.[0]
    expect(sentUpdates).toEqual([
      {
        id: 'prod-1',
        isVariant: false,
        data: { gallery: ['media-gal-1', 'media-gal-2'] },
      },
      {
        id: 'var-2',
        isVariant: true,
        data: { image: 'media-parent-1' },
      },
      {
        id: 'var-1',
        isVariant: true,
        data: { image: 'media-parent-1' },
      },
    ])
  })
})
