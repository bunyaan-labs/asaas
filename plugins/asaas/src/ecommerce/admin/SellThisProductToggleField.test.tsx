import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = {
  value: true as boolean | null | undefined,
  showError: false,
  disabled: false,
  language: 'en',
  setValue: vi.fn(),
}

vi.mock('@payloadcms/ui', () => ({
  FieldLabel: ({ label, htmlFor }: any) => (
    <label htmlFor={htmlFor}>
      {typeof label === 'string' ? label : label?.[mockState.language] || label?.en || ''}
    </label>
  ),
  FieldError: ({ path, showError }: any) =>
    showError ? <div data-error-for={path}>Invalid value</div> : null,
  FieldDescription: ({ description }: any) => {
    const text =
      typeof description === 'string'
        ? description
        : description?.[mockState.language] || description?.en || ''
    return text ? <div className="field-description">{text}</div> : null
  },
  RenderCustomComponent: ({ CustomComponent, Fallback }: any) => CustomComponent || Fallback,
  useField: () => ({
    customComponents: {},
    disabled: mockState.disabled,
    path: 'sellThisProduct',
    setValue: mockState.setValue,
    showError: mockState.showError,
    value: mockState.value,
  }),
  useTranslation: () => ({
    i18n: { language: mockState.language },
    t: (k: string) => k,
  }),
  withCondition: (Component: any) => Component,
}))

import { SellThisProductCell, SellThisProductToggleField } from './SellThisProductToggleField'

describe('SellThisProductToggleField & SellThisProductCell', () => {
  beforeEach(() => {
    mockState.value = true
    mockState.showError = false
    mockState.disabled = false
    mockState.language = 'en'
    mockState.setValue.mockReset()
  })

  it('renders an active switch toggle by default and for legacy null/undefined values', () => {
    for (const val of [true, null, undefined]) {
      mockState.value = val
      const html = renderToStaticMarkup(
        <SellThisProductToggleField
          path="sellThisProduct"
          field={{
            name: 'sellThisProduct',
            type: 'checkbox',
            label: { en: 'Sell This Product', ar: 'بيع هذا المنتج' },
            admin: {
              description: { en: 'Toggle product availability', ar: 'التحكم بتوفر المنتج' },
            },
          }}
        />,
      )

      expect(html).toContain('role="switch"')
      expect(html).toContain('aria-checked="true"')
      expect(html).toContain('Active for Sale')
      expect(html).toContain('>ON<')
      expect(html).toContain('Sell This Product')
    }
  })

  it('renders disabled/off state when value is false and supports Arabic localization', () => {
    mockState.value = false
    mockState.language = 'ar'

    const html = renderToStaticMarkup(
      <SellThisProductToggleField
        path="sellThisProduct"
        field={{
          name: 'sellThisProduct',
          type: 'checkbox',
          label: { en: 'Sell This Product', ar: 'بيع هذا المنتج' },
        }}
      />,
    )

    expect(html).toContain('role="switch"')
    expect(html).toContain('aria-checked="false"')
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('متوقف عن البيع (404)')
    expect(html).toContain('>معطّل<')
  })

  it('renders list table cell status badge for selling and disabled states', () => {
    const sellingHtml = renderToStaticMarkup(<SellThisProductCell cellData={true} />)
    expect(sellingHtml).toContain('Selling')

    const legacyHtml = renderToStaticMarkup(<SellThisProductCell cellData={null} />)
    expect(legacyHtml).toContain('Selling')

    const disabledHtml = renderToStaticMarkup(<SellThisProductCell cellData={false} />)
    expect(disabledHtml).toContain('Disabled')
  })
})
