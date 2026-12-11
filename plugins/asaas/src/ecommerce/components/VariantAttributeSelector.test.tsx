import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import {
  computeVariantSelectionState,
  getInStockOptionIdsForType,
  VariantAttributeSelector,
} from './VariantAttributeSelector'
import { SwatchButton } from './variants/SwatchButton'
import { VariantSwatchRow } from './variants/VariantSwatchRow'

describe('VariantAttributeSelector', () => {
  const sizeType = {
    id: 'vt-size',
    label: 'Size',
    name: 'size',
    displayType: 'size' as const,
    options: [
      { id: 's-l', label: 'Large', value: 'l', _variantOptions_options_order: 'a1' },
      { id: 's-s', label: 'Small', value: 's', _variantOptions_options_order: 'a0' },
      { id: 's-m', label: 'Medium', value: 'm', _variantOptions_options_order: 'a0V' },
    ],
  }

  const colorType = {
    id: 'vt-color',
    label: 'Color',
    name: 'color',
    displayType: 'color' as const,
    options: [
      {
        id: 'c-red',
        label: 'Red',
        value: 'red',
        colorValue: '#ff0000',
        _variantOptions_options_order: 'b1',
      },
      {
        id: 'c-black',
        label: 'Black',
        value: 'black',
        colorValue: '#000000',
        _variantOptions_options_order: 'b0',
      },
    ],
  }

  const variants = [
    { id: 'v1', inventory: 5, options: ['c-red', 's-l'] },
    { id: 'v2', inventory: 5, options: ['c-black', 's-s'] },
    { id: 'v3', inventory: 5, options: ['c-black', 's-m'] },
  ]

  it('renders variation types in the product sort priority order', () => {
    // Size first when passed [sizeType, colorType]
    const sizeFirstHtml = renderToStaticMarkup(
      <VariantAttributeSelector
        variantTypes={[sizeType, colorType]}
        variants={variants}
        selectedVariantId={null}
        onVariantSelect={vi.fn()}
      />,
    )
    expect(sizeFirstHtml.indexOf('Size:')).toBeGreaterThan(-1)
    expect(sizeFirstHtml.indexOf('Color:')).toBeGreaterThan(-1)
    expect(sizeFirstHtml.indexOf('Size:')).toBeLessThan(sizeFirstHtml.indexOf('Color:'))

    // Color first when ordered [Color, Size] on the product
    const colorFirstHtml = renderToStaticMarkup(
      <VariantAttributeSelector
        variantTypes={[colorType, sizeType]}
        variants={variants}
        selectedVariantId={null}
        onVariantSelect={vi.fn()}
      />,
    )
    expect(colorFirstHtml.indexOf('Color:')).toBeLessThan(colorFirstHtml.indexOf('Size:'))

    // Option values obey Values Definition order (`_variantOptions_options_order`), unaffected by variant order
    const idxSmall = sizeFirstHtml.indexOf('>Small<')
    const idxMedium = sizeFirstHtml.indexOf('>Medium<')
    const idxLarge = sizeFirstHtml.indexOf('>Large<')
    expect(idxSmall).toBeGreaterThan(-1)
    expect(idxSmall).toBeLessThan(idxMedium)
    expect(idxMedium).toBeLessThan(idxLarge)
  })

  it('renders single variation type options directly in Values Definition order', () => {
    const html = renderToStaticMarkup(
      <VariantAttributeSelector
        variantTypes={[sizeType]}
        variants={[
          { id: 'v-l', inventory: 3, options: ['s-l'] },
          { id: 'v-m', inventory: 3, options: ['s-m'] },
          { id: 'v-s', inventory: 3, options: ['s-s'] },
        ]}
        selectedVariantId={null}
        onVariantSelect={vi.fn()}
      />,
    )

    expect(html.indexOf('>Small<')).toBeLessThan(html.indexOf('>Medium<'))
    expect(html.indexOf('>Medium<')).toBeLessThan(html.indexOf('>Large<'))
  })

  describe('multi-variation stock availability (Shirt Size × Color matrix)', () => {
    const shirtSizeType = {
      id: 'vt-size',
      label: 'Size',
      name: 'size',
      displayType: 'size' as const,
      options: [
        { id: 'sz-s', label: 'Small', value: 's', _variantOptions_options_order: 'a0' },
        { id: 'sz-m', label: 'Medium', value: 'm', _variantOptions_options_order: 'a1' },
        { id: 'sz-l', label: 'Large', value: 'l', _variantOptions_options_order: 'a2' },
      ],
    }

    const shirtColorType = {
      id: 'vt-color',
      label: 'Color',
      name: 'color',
      displayType: 'color' as const,
      options: [
        {
          id: 'clr-red',
          label: 'Red',
          value: 'red',
          colorValue: '#ff0000',
          _variantOptions_options_order: 'b0',
        },
        {
          id: 'clr-green',
          label: 'Green',
          value: 'green',
          colorValue: '#00ff00',
          _variantOptions_options_order: 'b1',
        },
        {
          id: 'clr-blue',
          label: 'Blue',
          value: 'blue',
          colorValue: '#0000ff',
          _variantOptions_options_order: 'b2',
        },
      ],
    }

    const shirtOptionToTypeMap: Record<string, string> = {
      'sz-s': 'vt-size',
      'sz-m': 'vt-size',
      'sz-l': 'vt-size',
      'clr-red': 'vt-color',
      'clr-green': 'vt-color',
      'clr-blue': 'vt-color',
    }

    // Only Small+Red (5), Large+Red (-1 unlimited), and Small+Green (3) are in stock.
    const shirtVariantsAllDocs = [
      { id: 'v-sr', inventory: 5, options: ['sz-s', 'clr-red'] },
      { id: 'v-sg', inventory: 3, options: ['sz-s', 'clr-green'] },
      { id: 'v-sb', inventory: 0, options: ['sz-s', 'clr-blue'] },
      { id: 'v-mr', inventory: 0, options: ['sz-m', 'clr-red'] },
      { id: 'v-mg', inventory: 0, options: ['sz-m', 'clr-green'] },
      { id: 'v-mb', inventory: 0, options: ['sz-m', 'clr-blue'] },
      { id: 'v-lr', inventory: -1, options: ['sz-l', 'clr-red'] },
      { id: 'v-lg', inventory: 0, options: ['sz-l', 'clr-green'] },
      { id: 'v-lb', inventory: 0, options: ['sz-l', 'clr-blue'] },
    ]

    it('marks only per-option out-of-stock values visually while keeping all swatches clickable', () => {
      const html = renderToStaticMarkup(
        <VariantAttributeSelector
          variantTypes={[shirtSizeType, shirtColorType]}
          variants={shirtVariantsAllDocs}
          selectedVariantId={null}
          onVariantSelect={vi.fn()}
        />,
      )

      expect(html).toContain('aria-label="Small"')
      expect(html).not.toContain('aria-label="Small" aria-pressed="false" aria-disabled="true"')
      expect(html).toContain('aria-label="Large"')
      expect(html).toContain('aria-label="Red"')
      expect(html).toContain('aria-label="Green"')
      // Medium and Blue have zero in-stock combinations -> marked data-out-of-stock="true"
      expect(html).toMatch(/aria-label="Medium"[^>]*data-out-of-stock="true"/)
      expect(html).toMatch(/aria-label="Blue"[^>]*data-out-of-stock="true"/)
      // In-stock options must NOT have data-out-of-stock="true" or aria-disabled="true"
      expect(html).not.toMatch(/aria-label="Small"[^>]*data-out-of-stock="true"/)
      expect(html).not.toMatch(/aria-label="Large"[^>]*data-out-of-stock="true"/)
      expect(html).not.toMatch(/aria-label="Red"[^>]*data-out-of-stock="true"/)
      expect(html).not.toMatch(/aria-label="Green"[^>]*data-out-of-stock="true"/)
      expect(html).not.toContain('aria-disabled="true"')
    })

    it('computes cross-filtered in-stock options and exact combination availability for positive, -1 unlimited, OOS, and uncreated combos', () => {
      const types = [shirtSizeType, shirtColorType]

      // Cross-axis in-stock availability
      expect(
        Array.from(
          getInStockOptionIdsForType('vt-color', { 'vt-size': 'sz-s' }, shirtVariantsAllDocs, shirtOptionToTypeMap),
        ).sort(),
      ).toEqual(['clr-green', 'clr-red'])

      expect(
        Array.from(
          getInStockOptionIdsForType('vt-color', { 'vt-size': 'sz-l' }, shirtVariantsAllDocs, shirtOptionToTypeMap),
        ),
      ).toEqual(['clr-red'])

      expect(
        Array.from(
          getInStockOptionIdsForType('vt-size', { 'vt-color': 'clr-red' }, shirtVariantsAllDocs, shirtOptionToTypeMap),
        ).sort(),
      ).toEqual(['sz-l', 'sz-s'])

      expect(
        Array.from(
          getInStockOptionIdsForType('vt-size', { 'vt-color': 'clr-green' }, shirtVariantsAllDocs, shirtOptionToTypeMap),
        ),
      ).toEqual(['sz-s'])

      expect(
        Array.from(
          getInStockOptionIdsForType('vt-color', { 'vt-size': 'sz-m' }, shirtVariantsAllDocs, shirtOptionToTypeMap),
        ),
      ).toEqual([])

      // Combination states
      const srState = computeVariantSelectionState(
        { 'vt-size': 'sz-s', 'vt-color': 'clr-red' },
        types,
        shirtVariantsAllDocs,
        shirtOptionToTypeMap,
      )
      expect(srState).toMatchObject({
        isComplete: true,
        matchedVariantId: 'v-sr',
        hasMatchingInStockVariant: true,
        matchingInventory: 5,
      })

      const lrState = computeVariantSelectionState(
        { 'vt-size': 'sz-l', 'vt-color': 'clr-red' },
        types,
        shirtVariantsAllDocs,
        shirtOptionToTypeMap,
      )
      expect(lrState).toMatchObject({
        isComplete: true,
        matchedVariantId: 'v-lr',
        hasMatchingInStockVariant: true,
        matchingInventory: -1,
      })

      const sgState = computeVariantSelectionState(
        { 'vt-size': 'sz-s', 'vt-color': 'clr-green' },
        types,
        shirtVariantsAllDocs,
        shirtOptionToTypeMap,
      )
      expect(sgState).toMatchObject({
        isComplete: true,
        matchedVariantId: 'v-sg',
        hasMatchingInStockVariant: true,
        matchingInventory: 3,
      })

      for (const oosSel of [
        { 'vt-size': 'sz-l', 'vt-color': 'clr-green' },
        { 'vt-size': 'sz-m', 'vt-color': 'clr-red' },
        { 'vt-size': 'sz-s', 'vt-color': 'clr-blue' },
      ]) {
        const oosState = computeVariantSelectionState(
          oosSel,
          types,
          shirtVariantsAllDocs,
          shirtOptionToTypeMap,
        )
        expect(oosState.isComplete).toBe(true)
        expect(oosState.hasMatchingInStockVariant).toBe(false)
        expect(oosState.matchingInventory).toBe(0)
      }

      // Partial all-OOS selection (Medium alone or Blue alone) -> 0
      const partialMed = computeVariantSelectionState(
        { 'vt-size': 'sz-m' },
        types,
        shirtVariantsAllDocs,
        shirtOptionToTypeMap,
      )
      expect(partialMed).toMatchObject({
        isComplete: false,
        matchedVariantId: null,
        hasMatchingInStockVariant: false,
        matchingInventory: 0,
      })

      // Uncreated combination (only 3 in-stock docs exist, Large + Green omitted)
      const inStockOnlyDocs = shirtVariantsAllDocs.filter((v) => v.inventory !== 0)
      const uncreatedLargeGreen = computeVariantSelectionState(
        { 'vt-size': 'sz-l', 'vt-color': 'clr-green' },
        types,
        inStockOnlyDocs,
        shirtOptionToTypeMap,
      )
      expect(uncreatedLargeGreen).toMatchObject({
        isComplete: true,
        matchedVariantId: null,
        hasMatchingInStockVariant: false,
        matchingInventory: 0,
      })
    })

    it('keeps outOfStock SwatchButton and VariantSwatchRow dropdown options clickable while disabled stays blocked', () => {
      const clickedOos = vi.fn()
      const clickedDisabled = vi.fn()

      const oosBtn = SwatchButton({
        option: { label: 'Large', value: 'l' },
        displayType: 'size',
        selected: false,
        outOfStock: true,
        onClick: clickedOos,
      })
      expect(oosBtn).not.toBeNull()
      ;(oosBtn!.props as { onClick: () => void }).onClick()
      expect(clickedOos).toHaveBeenCalledTimes(1)

      const disabledBtn = SwatchButton({
        option: { label: 'Large', value: 'l' },
        displayType: 'size',
        selected: false,
        disabled: true,
        onClick: clickedDisabled,
      })
      ;(disabledBtn!.props as { onClick: () => void }).onClick()
      expect(clickedDisabled).not.toHaveBeenCalled()

      const dropdownHtml = renderToStaticMarkup(
        <VariantSwatchRow
          variantType={{
            id: 'vt-size',
            label: 'Size',
            displayType: 'dropdown',
            options: [
              { id: 'sz-s', label: 'Small', value: 's' },
              { id: 'sz-m', label: 'Medium', value: 'm' },
              { id: 'sz-l', label: 'Large', value: 'l' },
            ],
          }}
          selectedValue={null}
          outOfStockValues={['m']}
          disabledValues={['l']}
          onSelect={vi.fn()}
        />,
      )

      expect(dropdownHtml).toContain('Medium (Out of Stock)')
      expect(dropdownHtml).not.toMatch(/<option[^>]*value="m"[^>]*disabled/)
      expect(dropdownHtml).toMatch(/<option[^>]*value="l"[^>]*disabled/)
      expect(dropdownHtml).toContain('Large (Unavailable)')
    })
  })
})
