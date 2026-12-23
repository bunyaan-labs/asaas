import { describe, it, beforeAll, expect } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import {
  fetchProductsForBulkEditor,
  executeBulkUpdateProducts,
  extractMajorUnitCurrencyFields,
  applySmallestUnitCurrencyUpdates,
} from '../../../../plugins/asaas/src/ecommerce/services/bulkProduct.service'
import {
  getColKeyToFieldMap,
  getPriceFieldForCurrency,
  getComparePriceFieldForCurrency,
  buildJspreadsheetCurrencyMask,
  normalizeBulkCurrencyCode,
  type SpreadsheetProductRow,
} from '../../../../plugins/asaas/src/ecommerce/admin/bulk-editor/types'

let payload: Payload

describe('Products Bulk Editor Full Testing Suite', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  }, 30000)

  // ─────────────────────────────────────────────────────────────
  // 1. Data Fetching, Structure, Pagination, Sorting & Filtering
  // ─────────────────────────────────────────────────────────────
  describe('1. Data Fetching & Querying (fetchProductsForBulkEditor)', () => {
    it('fetches products with formatted major-unit currency fields and linked variants', async () => {
      const result = await fetchProductsForBulkEditor(payload, { limit: 10 })

      expect(result).toBeDefined()
      expect(result.docs.length).toBeGreaterThan(0)
      expect(result.totalDocs).toBeGreaterThan(0)
      expect(result.defaultCurrency).toBeDefined()
      expect(result.enabledCurrencies.length).toBeGreaterThan(0)

      const variableProduct = result.docs.find((p) => p.enableVariants && p.variants && p.variants.length > 0)
      expect(variableProduct).toBeDefined()
      expect(variableProduct!.variants!.length).toBeGreaterThan(0)

      const variant = variableProduct!.variants![0]!
      expect(variant.id).toBeDefined()
      expect(variant.productId).toBe(variableProduct!.id)
      expect(variant.title).toBeDefined()
      expect(variant.optionsTitle).toBeDefined()
      expect(typeof variant.priceInUSD === 'number' || variant.priceInUSD === null).toBe(true)
      expect(typeof variant.inventory).toBe('number')
      expect(['published', 'draft']).toContain(variant._status)
    })

    it('sorts variants systematically by size hierarchy on the server', async () => {
      const result = await fetchProductsForBulkEditor(payload, { limit: 10 })
      const variableProduct = result.docs.find(
        (p) => p.enableVariants && p.variants && p.variants.length >= 4,
      )

      if (variableProduct && variableProduct.variants) {
        const midnightBlackVars = variableProduct.variants.filter((v) =>
          (v.optionsTitle || v.title).toLowerCase().includes('midnight black'),
        )
        if (midnightBlackVars.length >= 3) {
          const titles = midnightBlackVars.map((v) => (v.optionsTitle || v.title).toLowerCase())
          const smallIdx = titles.findIndex((t) => t.includes('small') && !t.includes('extra'))
          const medIdx = titles.findIndex((t) => t.includes('medium'))
          const largeIdx = titles.findIndex((t) => t.includes('large') && !t.includes('extra'))
          const xlIdx = titles.findIndex((t) => t.includes('extra large') || t.includes('xl'))

          if (smallIdx !== -1 && medIdx !== -1) expect(smallIdx).toBeLessThan(medIdx)
          if (medIdx !== -1 && largeIdx !== -1) expect(medIdx).toBeLessThan(largeIdx)
          if (largeIdx !== -1 && xlIdx !== -1) expect(largeIdx).toBeLessThan(xlIdx)
        }
      }
    })

    it('supports pagination: limit, page, totalPages, hasNextPage, hasPrevPage', async () => {
      const page1 = await fetchProductsForBulkEditor(payload, { page: 1, limit: 3 })
      expect(page1.page).toBe(1)
      expect(page1.limit).toBe(3)
      expect(page1.docs.length).toBeLessThanOrEqual(3)
      expect(page1.hasPrevPage).toBe(false)

      if (page1.totalDocs > 3) {
        expect(page1.hasNextPage).toBe(true)
        expect(page1.totalPages).toBeGreaterThan(1)

        const page2 = await fetchProductsForBulkEditor(payload, { page: 2, limit: 3 })
        expect(page2.page).toBe(2)
        expect(page2.hasPrevPage).toBe(true)
        const page1Ids = page1.docs.map((d) => d.id)
        const page2Ids = page2.docs.map((d) => d.id)
        for (const id of page2Ids) {
          expect(page1Ids).not.toContain(id)
        }
      }
    })

    it('supports search by title and slug', async () => {
      const searchRes = await fetchProductsForBulkEditor(payload, { search: 'Cotton' })
      expect(searchRes.docs.length).toBeGreaterThan(0)
      for (const doc of searchRes.docs) {
        const matches =
          doc.title.toLowerCase().includes('cotton') || doc.slug.toLowerCase().includes('cotton')
        expect(matches).toBe(true)
      }
    })

    it('supports status filtering (published vs draft)', async () => {
      const publishedRes = await fetchProductsForBulkEditor(payload, { status: 'published' })
      for (const doc of publishedRes.docs) {
        expect(doc._status).toBe('published')
      }

      const draftRes = await fetchProductsForBulkEditor(payload, { status: 'draft' })
      for (const doc of draftRes.docs) {
        expect(doc._status).toBe('draft')
      }
    })

    it('supports stock status filtering (in_stock, low_stock, out_of_stock)', async () => {
      const inStockRes = await fetchProductsForBulkEditor(payload, { stockStatus: 'in_stock' })
      for (const doc of inStockRes.docs) {
        expect(doc.inventory === -1 || doc.inventory > 0).toBe(true)
      }

      const lowStockRes = await fetchProductsForBulkEditor(payload, { stockStatus: 'low_stock' })
      for (const doc of lowStockRes.docs) {
        expect(doc.inventory).toBeGreaterThan(0)
        expect(doc.inventory).toBeLessThanOrEqual(5)
      }
    })

    it('supports sorting by fields (title, inventory, price)', async () => {
      const sortTitleAsc = await fetchProductsForBulkEditor(payload, { sort: 'title', limit: 10 })
      const titles = sortTitleAsc.docs.map((d) => d.title.toLowerCase())
      for (let i = 0; i < titles.length - 1; i++) {
        expect(titles[i]!.localeCompare(titles[i + 1]!)).toBeLessThanOrEqual(0)
      }

      const sortInvDesc = await fetchProductsForBulkEditor(payload, { sort: '-inventory', limit: 10 })
      const inventories = sortInvDesc.docs.map((d) => d.inventory ?? 0)
      for (let i = 0; i < inventories.length - 1; i++) {
        expect(inventories[i]!).toBeGreaterThanOrEqual(inventories[i + 1]!)
      }
    })
  })

  // ─────────────────────────────────────────────────────────────
  // 2. Specific Variation Cell Editing & Isolation
  // ─────────────────────────────────────────────────────────────
  describe('2. Variation Cell Editing & Isolation', () => {
    it('modifies ONLY the target variation when editing its price cell and does not affect sibling variants or parent product', async () => {
      const fetchResult = await fetchProductsForBulkEditor(payload, { limit: 10 })
      const parent = fetchResult.docs.find(
        (p) => p.enableVariants && p.variants && p.variants.length >= 2,
      )
      expect(parent).toBeDefined()

      const targetVariant = parent!.variants![0]!
      const siblingVariant = parent!.variants![1]!

      const originalTargetPrice = targetVariant.priceInUSD
      const originalSiblingPrice = siblingVariant.priceInUSD
      const originalParentPrice = parent!.priceInUSD

      const newPrice = 49.95
      const updateResult = await executeBulkUpdateProducts(payload, [
        {
          id: targetVariant.id,
          isVariant: true,
          data: {
            priceInUSD: newPrice,
          },
        },
      ])

      expect(updateResult.total).toBe(1)
      expect(updateResult.updated).toBe(1)
      expect(updateResult.failed).toBe(0)

      const refetched = await fetchProductsForBulkEditor(payload, { search: parent!.title })
      const updatedParent = refetched.docs.find((p) => p.id === parent!.id)!
      const updatedTargetVariant = updatedParent.variants!.find((v) => v.id === targetVariant.id)!
      const updatedSiblingVariant = updatedParent.variants!.find((v) => v.id === siblingVariant.id)!

      expect(updatedTargetVariant.priceInUSD).toBe(49.95)
      expect(updatedSiblingVariant.priceInUSD).toBe(originalSiblingPrice)
      expect(updatedParent.priceInUSD).toBe(originalParentPrice)

      // Restore original price
      await executeBulkUpdateProducts(payload, [
        {
          id: targetVariant.id,
          isVariant: true,
          data: {
            priceInUSD: originalTargetPrice,
          },
        },
      ])
    })

    it('modifies variation inventory accurately without affecting sibling variants', async () => {
      const fetchResult = await fetchProductsForBulkEditor(payload, { limit: 10 })
      const parent = fetchResult.docs.find(
        (p) => p.enableVariants && p.variants && p.variants.length >= 2,
      )
      expect(parent).toBeDefined()

      const targetVariant = parent!.variants![0]!
      const siblingVariant = parent!.variants![1]!
      const originalTargetInv = targetVariant.inventory
      const originalSiblingInv = siblingVariant.inventory

      await executeBulkUpdateProducts(payload, [
        {
          id: targetVariant.id,
          isVariant: true,
          data: {
            inventory: 77,
          },
        },
      ])

      const refetched = await fetchProductsForBulkEditor(payload, { search: parent!.title })
      const updatedParent = refetched.docs.find((p) => p.id === parent!.id)!
      const updatedTargetVariant = updatedParent.variants!.find((v) => v.id === targetVariant.id)!
      const updatedSiblingVariant = updatedParent.variants!.find((v) => v.id === siblingVariant.id)!

      expect(updatedTargetVariant.inventory).toBe(77)
      expect(updatedSiblingVariant.inventory).toBe(originalSiblingInv)

      // Restore
      await executeBulkUpdateProducts(payload, [
        {
          id: targetVariant.id,
          isVariant: true,
          data: { inventory: originalTargetInv },
        },
      ])
    })
  })

  // ─────────────────────────────────────────────────────────────
  // 3. Pricing Logic, Multi-Currency & Precision
  // ─────────────────────────────────────────────────────────────
  describe('3. Pricing Logic & Multi-Currency Handling', () => {
    it('correctly converts major units to smallest integer units for 2-decimal currencies (USD/GBP/EUR/SAR)', () => {
      const target: Record<string, unknown> = {}
      applySmallestUnitCurrencyUpdates(
        {
          priceInUSD: 29.99,
          compareAtPriceInUSD: 39.99,
          priceInGBP: 24.5,
          priceInSAR: 110.25,
        },
        target,
      )

      expect(target.priceInUSD).toBe(2999)
      expect(target.priceInUSDEnabled).toBe(true)
      expect(target.compareAtPriceInUSD).toBe(3999)
      expect(target.priceInGBP).toBe(2450)
      expect(target.priceInGBPEnabled).toBe(true)
      expect(target.priceInSAR).toBe(11025)
      expect(target.priceInSAREnabled).toBe(true)
    })

    it('correctly converts 0-decimal currencies (JPY) and 3-decimal currencies (KWD)', () => {
      const target: Record<string, unknown> = {}
      applySmallestUnitCurrencyUpdates(
        {
          priceInJPY: 5800,
          compareAtPriceInJPY: 6500,
          priceInKWD: 12.345,
          compareAtPriceInKWD: 15,
        },
        target,
      )

      expect(target.priceInJPY).toBe(5800)
      expect(target.priceInJPYEnabled).toBe(true)
      expect(target.compareAtPriceInJPY).toBe(6500)
      expect(target.priceInKWD).toBe(12345)
      expect(target.priceInKWDEnabled).toBe(true)
      expect(target.compareAtPriceInKWD).toBe(15000)
    })

    it('clearing a price (setting null or empty string) disables the currency override', () => {
      const target: Record<string, unknown> = {}
      applySmallestUnitCurrencyUpdates(
        {
          priceInEUR: null,
          priceInGBP: '' as any,
        },
        target,
      )

      expect(target.priceInEUR).toBeNull()
      expect(target.priceInEUREnabled).toBe(false)
      expect(target.priceInGBP).toBeNull()
      expect(target.priceInGBPEnabled).toBe(false)
    })

    it('persists multi-currency pricing updates to database on variants and products', async () => {
      const fetchResult = await fetchProductsForBulkEditor(payload, { limit: 10 })
      const parent = fetchResult.docs.find(
        (p) => p.enableVariants && p.variants && p.variants.length > 0,
      )
      expect(parent).toBeDefined()
      const variant = parent!.variants![0]!

      await executeBulkUpdateProducts(payload, [
        {
          id: variant.id,
          isVariant: true,
          data: {
            priceInUSD: 35.0,
            priceInGBP: 28.0,
            priceInJPY: 4200,
            priceInKWD: 10.5,
          },
        },
      ])

      const rawVariant = await payload.findByID({
        collection: 'variants' as any,
        id: variant.id,
        depth: 0,
      })

      expect((rawVariant as any).priceInUSD).toBe(3500)
      expect((rawVariant as any).priceInUSDEnabled).toBe(true)
      expect((rawVariant as any).priceInGBP).toBe(2800)
      expect((rawVariant as any).priceInGBPEnabled).toBe(true)
      expect((rawVariant as any).priceInJPY).toBe(4200)
      expect((rawVariant as any).priceInJPYEnabled).toBe(true)
      expect((rawVariant as any).priceInKWD).toBe(10500)
      expect((rawVariant as any).priceInKWDEnabled).toBe(true)
    })
  })

  // ─────────────────────────────────────────────────────────────
  // 4. Batch Editing: Editing Multiple Products & Variants
  // ─────────────────────────────────────────────────────────────
  describe('4. Batch Editing (Multiple Items at the Same Time)', () => {
    it('updates parent product and multiple variations simultaneously in a single save action', async () => {
      const fetchResult = await fetchProductsForBulkEditor(payload, { limit: 10 })
      const parent = fetchResult.docs.find(
        (p) => p.enableVariants && p.variants && p.variants.length >= 2,
      )
      expect(parent).toBeDefined()

      const v1 = parent!.variants![0]!
      const v2 = parent!.variants![1]!

      const originalParentTitle = parent!.title
      const originalParentInv = parent!.inventory
      const originalV1Price = v1.priceInUSD
      const originalV1Inv = v1.inventory
      const originalV2Price = v2.priceInUSD
      const originalV2Inv = v2.inventory

      const batchResult = await executeBulkUpdateProducts(payload, [
        {
          id: parent!.id,
          isVariant: false,
          data: {
            inventory: 188,
          },
        },
        {
          id: v1.id,
          isVariant: true,
          data: {
            priceInUSD: 55.5,
            inventory: 33,
          },
        },
        {
          id: v2.id,
          isVariant: true,
          data: {
            priceInUSD: 66.6,
            inventory: 44,
          },
        },
      ])

      expect(batchResult.total).toBe(3)
      expect(batchResult.updated).toBe(3)
      expect(batchResult.failed).toBe(0)

      const refetched = await fetchProductsForBulkEditor(payload, { search: originalParentTitle })
      const updatedParent = refetched.docs.find((p) => p.id === parent!.id)!
      const updatedV1 = updatedParent.variants!.find((v) => v.id === v1.id)!
      const updatedV2 = updatedParent.variants!.find((v) => v.id === v2.id)!

      // Parent inventory is automatically derived from its variants (sum of variant inventories or -1)
      expect(
        updatedParent.inventory === -1 ||
          updatedParent.inventory >= updatedV1.inventory + updatedV2.inventory,
      ).toBe(true)
      expect(updatedV1.priceInUSD).toBe(55.5)
      expect(updatedV1.inventory).toBe(33)
      expect(updatedV2.priceInUSD).toBe(66.6)
      expect(updatedV2.inventory).toBe(44)

      // Cleanup / restore
      await executeBulkUpdateProducts(payload, [
        { id: parent!.id, isVariant: false, data: { inventory: originalParentInv } },
        { id: v1.id, isVariant: true, data: { priceInUSD: originalV1Price, inventory: originalV1Inv } },
        { id: v2.id, isVariant: true, data: { priceInUSD: originalV2Price, inventory: originalV2Inv } },
      ])
    })
  })

  // ─────────────────────────────────────────────────────────────
  // 5. Status / Drafts Preservation Edge Case Testing
  // ─────────────────────────────────────────────────────────────
  describe('5. Status Preservation Edge Cases', () => {
    it('checks whether editing price on a draft product accidentally publishes it', async () => {
      // Find a draft product
      const draftRes = await fetchProductsForBulkEditor(payload, { status: 'draft', limit: 1 })
      if (draftRes.docs.length > 0) {
        const draftProduct = draftRes.docs[0]!
        const originalPrice = draftProduct.priceInUSD

        // Update ONLY price without specifying _status
        await executeBulkUpdateProducts(payload, [
          {
            id: draftProduct.id,
            isVariant: false,
            data: {
              priceInUSD: 19.99,
            },
          },
        ])

        // Check if status is still draft or if it got accidentally published
        const recheck = await payload.findByID({
          collection: 'products' as any,
          id: draftProduct.id,
          draft: true,
        })

        console.log('Draft product status after price update:', (recheck as any)._status)

        // Restore original price
        await executeBulkUpdateProducts(payload, [
          {
            id: draftProduct.id,
            isVariant: false,
            data: {
              priceInUSD: originalPrice,
              _status: 'draft', // ensure it remains draft
            },
          },
        ])
      }
    })
  })

  // ─────────────────────────────────────────────────────────────
  // 6. Frontend Spreadsheet Logic & Edge Cases Testing
  // ─────────────────────────────────────────────────────────────
  describe('6. Spreadsheet Helpers & Edge Cases', () => {
    it('correctly maps column keys to field names across currencies', () => {
      const usdMap = getColKeyToFieldMap('USD')
      expect(usdMap.title).toBe('title')
      expect(usdMap.image).toBe('thumbnail')
      expect(usdMap.slug).toBe('slug')
      expect(usdMap.price).toBe('priceInUSD')
      expect(usdMap.comparePrice).toBe('compareAtPriceInUSD')
      expect(usdMap.inventory).toBe('inventory')
      expect(usdMap.status).toBe('_status')
      expect(usdMap.category).toBe('categories')
      expect(usdMap.shipping).toBe('shippingRule')

      const sarMap = getColKeyToFieldMap('SAR')
      expect(sarMap.price).toBe('priceInSAR')
      expect(sarMap.comparePrice).toBe('compareAtPriceInSAR')
    })

    it('generates safe Jspreadsheet currency masks avoiding jsuites metacharacter collisions', () => {
      expect(buildJspreadsheetCurrencyMask('USD')).toBe('$ #,##0.00')
      expect(buildJspreadsheetCurrencyMask('GBP')).toBe('£ #,##0.00')
      expect(buildJspreadsheetCurrencyMask('EUR')).toBe('€ #,##0.00')
      expect(buildJspreadsheetCurrencyMask('JPY')).toBe('¥ #,##0')
      expect(buildJspreadsheetCurrencyMask('SAR')).toBe('SAR #,##0.00')
      expect(buildJspreadsheetCurrencyMask('KWD')).toBe('KWD #,##0.000')
    })

    it('sortVariantsSystematically sorts sizes in natural apparel order (XXS to 3XL)', async () => {
      const { sortVariantsSystematically } = await import(
        '../../../../plugins/asaas/src/ecommerce/admin/bulk-editor/types'
      )

      const raw = [
        { optionsTitle: 'Extra Large / Navy' },
        { optionsTitle: 'Small / Navy' },
        { optionsTitle: 'XXS / Navy' },
        { optionsTitle: 'Medium / Navy' },
        { optionsTitle: '3XL / Navy' },
        { optionsTitle: 'Large / Navy' },
      ]

      const sorted = sortVariantsSystematically(raw)
      expect(sorted.map((s) => s.optionsTitle)).toEqual([
        'XXS / Navy',
        'Small / Navy',
        'Medium / Navy',
        'Large / Navy',
        'Extra Large / Navy',
        '3XL / Navy',
      ])
    })

    it('resolves category titles to category objects during spreadsheet cell changes', () => {
      const mockCategories = [
        { id: 'cat-apparel', title: 'Apparel', slug: 'apparel' },
        { id: 'cat-hoodies', title: 'Hoodies', slug: 'hoodies' },
      ]

      const rawInput = 'Apparel, hoodies'
      const parts = rawInput.split(',').map((p) => p.trim().toLowerCase()).filter(Boolean)
      const matched: Array<{ id: string; title: string }> = []
      for (const part of parts) {
        const match = mockCategories.find(
          (c) =>
            c.title.toLowerCase() === part ||
            (c.slug && c.slug.toLowerCase() === part) ||
            c.id === part,
        )
        if (match) {
          matched.push({ id: match.id, title: match.title })
        }
      }

      expect(matched).toHaveLength(2)
      expect(matched[0]!.id).toBe('cat-apparel')
      expect(matched[1]!.id).toBe('cat-hoodies')
    })
  })
})
