import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = vi.hoisted(() => ({
  fieldValue: [] as string[],
  titleValue: '',
  errorMessage: undefined as string | undefined,
  showError: false,
  docInfoId: undefined as string | undefined,
  docInfoCollectionSlug: 'variants' as string | undefined,
  setValue: vi.fn(),
  setTitleValue: vi.fn(),
  renderedSelects: [] as Array<{
    inputId: string
    options: Array<{ label: string; value: string }>
    value?: { label: string; value: string }
    isClearable?: boolean
  }>,
}))

vi.mock('@payloadcms/ui', () => ({
  FieldError: ({ message, showError }: any) =>
    showError && message ? <div data-testid="payload-field-error">{message}</div> : null,
  FieldLabel: ({ label }: any) => <label>{label}</label>,
  ReactSelect: (props: any) => {
    mockState.renderedSelects.push({
      inputId: props.inputId,
      options: props.options,
      value: props.value,
      isClearable: props.isClearable,
    })
    return (
      <div
        data-testid={`select-${props.value?.value ?? 'empty'}`}
        data-options={props.options.map((o: any) => o.value).join(',')}
      />
    )
  },
  useConfig: () => ({
    config: { routes: { api: '/api' } },
  }),
  useDocumentInfo: () => ({
    id: mockState.docInfoId,
    collectionSlug: mockState.docInfoCollectionSlug,
  }),
  useField: ({ path }: any) => {
    if (path === 'title') {
      return {
        value: mockState.titleValue,
        setValue: mockState.setTitleValue,
      }
    }
    return {
      value: mockState.fieldValue,
      setValue: mockState.setValue,
      errorMessage: mockState.errorMessage,
      showError: mockState.showError,
    }
  },
  useFormModified: () => false,
}))

import {
  fetchSiblingVariants,
  resolveScopedVariantId,
  VariantOptionsSelect,
} from './VariantOptionsSelect'
import { VariantOptionsSelector } from './VariantOptionsSelector'

const shirtVariantTypes = [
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

describe('VariantOptionsSelect & VariantOptionsSelector', () => {
  beforeEach(() => {
    mockState.fieldValue = []
    mockState.titleValue = ''
    mockState.errorMessage = undefined
    mockState.showError = false
    mockState.docInfoId = undefined
    mockState.docInfoCollectionSlug = 'variants'
    mockState.renderedSelects = []
    mockState.setValue = vi.fn()
    mockState.setTitleValue = vi.fn()
  })

  it('omits Small from Size options once Black is selected when Black—Small already exists', () => {
    mockState.fieldValue = ['opt-black']

    renderToStaticMarkup(
      <VariantOptionsSelect
        existingCombos={[['opt-black', 'opt-small']]}
        field={{ label: 'Variant options', required: true }}
        path="options"
        productId="prod-shirt"
        variantTypes={shirtVariantTypes}
      />,
    )

    expect(mockState.renderedSelects).toHaveLength(2)
    // Color selector still offers Black & White and stays clearable to prevent filter deadlock
    expect(mockState.renderedSelects[0].options.map((o) => o.value)).toEqual([
      'opt-black',
      'opt-white',
    ])
    expect(mockState.renderedSelects[0].isClearable).toBe(true)

    // Size selector must NOT list opt-small!
    expect(mockState.renderedSelects[1].options.map((o) => o.value)).toEqual(['opt-medium'])
    expect(mockState.renderedSelects[1].isClearable).toBe(true)
  })

  it('omits Black from Color options once Small is selected when Black—Small already exists', () => {
    mockState.fieldValue = ['opt-small']

    renderToStaticMarkup(
      <VariantOptionsSelect
        existingCombos={[['opt-black', 'opt-small']]}
        field={{ label: 'Variant options', required: true }}
        path="options"
        productId="prod-shirt"
        variantTypes={shirtVariantTypes}
      />,
    )

    expect(mockState.renderedSelects[0].options.map((o) => o.value)).toEqual(['opt-white'])
    expect(mockState.renderedSelects[1].options.map((o) => o.value)).toEqual([
      'opt-small',
      'opt-medium',
    ])
  })

  it('renders a clear duplicate variation alert naming the exact existing combo', () => {
    mockState.fieldValue = ['opt-black', 'opt-small']

    const html = renderToStaticMarkup(
      <VariantOptionsSelect
        existingCombos={[['opt-black', 'opt-small']]}
        field={{ label: 'Variant options', required: true }}
        path="options"
        productId="prod-shirt"
        variantTypes={shirtVariantTypes}
      />,
    )

    expect(html).toContain('data-testid="duplicate-variant-error"')
    expect(html).toContain('This variation (Black — Small) already exists for this product.')
  })

  it('renders an exhausted-combinations notice when every possible variation already exists', () => {
    const html = renderToStaticMarkup(
      <VariantOptionsSelect
        existingCombos={[
          ['opt-black', 'opt-small'],
          ['opt-black', 'opt-medium'],
          ['opt-white', 'opt-small'],
          ['opt-white', 'opt-medium'],
        ]}
        field={{ label: 'Variant options', required: true }}
        path="options"
        productId="prod-shirt"
        variantTypes={shirtVariantTypes}
      />,
    )

    expect(html).toContain('data-testid="all-variant-combos-exhausted"')
  })

  it('VariantOptionsSelector server component queries existing sibling combos excluding current variant id', async () => {
    const findSpy = vi.fn(async () => ({
      docs: [
        {
          id: 'var-existing-1',
          product: 'prod-shirt',
          options: ['opt-black', 'opt-small'],
          _status: 'published',
        },
        {
          id: 'var-editing-self',
          product: 'prod-shirt',
          options: ['opt-white', 'opt-medium'],
          _status: 'draft',
        },
      ],
    }))

    const findByIDSpy = vi.fn(async ({ collection, id }: any) => {
      if (collection === 'products') {
        return { id, title: 'Classic Shirt', variantTypes: ['vt-color', 'vt-size'] }
      }
      if (collection === 'variantTypes' && id === 'vt-color') {
        return {
          id: 'vt-color',
          name: 'color',
          label: 'Color',
          options: {
            docs: [
              { id: 'opt-black', label: 'Black', value: 'black' },
              { id: 'opt-white', label: 'White', value: 'white' },
            ],
          },
        }
      }
      if (collection === 'variantTypes' && id === 'vt-size') {
        return {
          id: 'vt-size',
          name: 'size',
          label: 'Size',
          options: {
            docs: [
              { id: 'opt-small', label: 'Small', value: 'small' },
              { id: 'opt-medium', label: 'Medium', value: 'medium' },
            ],
          },
        }
      }
      return null
    })

    const result = (await VariantOptionsSelector({
      clientField: { label: 'Variant options', required: true },
      collectionSlug: 'variants',
      data: { product: 'prod-shirt', id: 'var-editing-self' },
      field: { custom: { productsSlug: 'products', variantTypesSlug: 'variantTypes' } },
      id: 'var-editing-self',
      path: 'options',
      req: { payload: { find: findSpy, findByID: findByIDSpy } },
      user: { id: 'admin-1' },
    })) as React.ReactElement<any>

    expect(findSpy).toHaveBeenCalledTimes(1)
    // With trash: false (or unset), query omits deletedAt to avoid Payload QueryError
    expect(findSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          and: [{ product: { equals: 'prod-shirt' } }, { id: { not_equals: 'var-editing-self' } }],
        },
        limit: 0,
        pagination: false,
      }),
    )
    expect(result.props.existingCombos).toEqual([['opt-black', 'opt-small']])
    expect(result.props.currentVariantId).toBe('var-editing-self')
    expect(result.props.productId).toBe('prod-shirt')
    expect(result.props.productTitle).toBe('Classic Shirt')
  })

  it('offers the remaining Color and Size options in Add New after 1 of 4 variations is deleted, and shows no duplicate error when editing the repopulated variant', async () => {
    const all4ExceptWhiteSmall = [
      ['opt-black', 'opt-small'],
      ['opt-black', 'opt-medium'],
      ['opt-white', 'opt-medium'],
    ]

    // 1. Add New variation with empty selection: Color offers White, Size offers Small, NO exhausted banner
    const addNewHtml = renderToStaticMarkup(
      <VariantOptionsSelect
        existingCombos={all4ExceptWhiteSmall}
        field={{ label: 'Variant options', required: true }}
        path="options"
        productId="prod-shirt"
        variantTypes={shirtVariantTypes}
      />,
    )
    expect(addNewHtml).not.toContain('data-testid="all-variant-combos-exhausted"')
    expect(mockState.renderedSelects[0].options.map((o) => o.value)).toEqual(['opt-white'])
    expect(mockState.renderedSelects[1].options.map((o) => o.value)).toEqual(['opt-small'])

    // 2. After Populate Variations generates the missing White — Small variant, opening it to Edit excludes its own ID cleanly
    const findSpy = vi.fn(async () => ({
      docs: [
        { id: 'v-bs', product: 'prod-shirt', options: ['opt-black', 'opt-small'] },
        { id: 'v-bm', product: 'prod-shirt', options: ['opt-black', 'opt-medium'] },
        { id: 'v-wm', product: 'prod-shirt', options: ['opt-white', 'opt-medium'] },
        { id: 'v-ws-new', product: 'prod-shirt', options: ['opt-white', 'opt-small'] },
      ],
    }))
    const findByIDSpy = vi.fn(async ({ collection, id }: any) => {
      if (collection === 'products') {
        return { id, title: 'Classic Shirt', variantTypes: ['vt-color', 'vt-size'] }
      }
      if (collection === 'variantTypes' && id === 'vt-color') {
        return {
          id: 'vt-color',
          name: 'color',
          label: 'Color',
          options: {
            docs: [
              { id: 'opt-black', label: 'Black', value: 'black' },
              { id: 'opt-white', label: 'White', value: 'white' },
            ],
          },
        }
      }
      if (collection === 'variantTypes' && id === 'vt-size') {
        return {
          id: 'vt-size',
          name: 'size',
          label: 'Size',
          options: {
            docs: [
              { id: 'opt-small', label: 'Small', value: 'small' },
              { id: 'opt-medium', label: 'Medium', value: 'medium' },
            ],
          },
        }
      }
      return null
    })

    const serverEl = (await VariantOptionsSelector({
      clientField: { label: 'Variant options', required: true },
      collectionSlug: 'variants',
      data: { product: 'prod-shirt', id: 'v-ws-new', options: ['opt-white', 'opt-small'] },
      field: { custom: { productsSlug: 'products', variantTypesSlug: 'variantTypes' } },
      id: 'v-ws-new',
      path: 'options',
      req: {
        payload: {
          collections: { variants: { config: { slug: 'variants', trash: false } } },
          find: findSpy,
          findByID: findByIDSpy,
        },
      },
      user: { id: 'admin-1' },
    })) as React.ReactElement<any>

    expect(serverEl.props.existingCombos).toEqual(all4ExceptWhiteSmall)

    mockState.renderedSelects = []
    mockState.fieldValue = ['opt-white', 'opt-small']
    mockState.docInfoId = 'v-ws-new'
    const editHtml = renderToStaticMarkup(
      <VariantOptionsSelect
        currentVariantId={serverEl.props.currentVariantId}
        existingCombos={serverEl.props.existingCombos}
        field={{ label: 'Variant options', required: true }}
        path="options"
        productId="prod-shirt"
        variantTypes={shirtVariantTypes}
      />,
    )

    expect(editHtml).not.toContain('data-testid="duplicate-variant-error"')
    expect(editHtml).not.toContain('data-testid="all-variant-combos-exhausted"')
    expect(mockState.renderedSelects[0].options.map((o) => o.value)).toEqual(['opt-white'])
    expect(mockState.renderedSelects[1].options.map((o) => o.value)).toEqual(['opt-small'])
  })

  it('fetchSiblingVariants bypasses HTTP cache (cache: no-store), omits deletedAt, excludes currentVariantId on edit, and scopes docInfoId to variants collection', async () => {
    expect(
      resolveScopedVariantId({
        docInfoId: 'prod-1',
        docInfoCollectionSlug: 'products',
        currentVariantId: null,
        variantsSlug: 'variants',
      }),
    ).toBeNull()
    expect(
      resolveScopedVariantId({
        docInfoId: 'var-1',
        docInfoCollectionSlug: 'variants',
        currentVariantId: null,
        variantsSlug: 'variants',
      }),
    ).toBe('var-1')

    const fetchMock = vi.fn<(...args: any[]) => Promise<any>>(async () => ({
      ok: true,
      json: async () => ({ docs: [{ id: 'var-other', options: ['opt-black', 'opt-small'] }] }),
    }))

    await fetchSiblingVariants({
      apiRoute: '/api',
      variantsSlug: 'variants',
      productId: 'prod-shirt',
      currentVariantId: null,
      fetchFn: fetchMock as any,
    })

    const addUrl = String(fetchMock.mock.calls[0]?.[0])
    expect(addUrl).toContain('/api/variants?')
    expect(addUrl).toContain('where%5Bproduct%5D%5Bequals%5D=prod-shirt')
    expect(addUrl).toContain('pagination=false')
    expect(addUrl).toContain('limit=0')
    expect(addUrl).not.toContain('deletedAt')
    expect(addUrl).not.toContain('not_equals')
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ cache: 'no-store' })

    await fetchSiblingVariants({
      apiRoute: '/api',
      variantsSlug: 'variants',
      productId: 'prod-shirt',
      currentVariantId: 'var-ws-new',
      fetchFn: fetchMock as any,
    })

    const editUrl = String(fetchMock.mock.calls[1]?.[0])
    expect(editUrl).toContain('where%5Bid%5D%5Bnot_equals%5D=var-ws-new')
    expect(editUrl).not.toContain('deletedAt')
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ cache: 'no-store' })
  })
})
