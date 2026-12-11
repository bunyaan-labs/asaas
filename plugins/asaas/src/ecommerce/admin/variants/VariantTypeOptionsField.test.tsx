import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = {
  docID: undefined as string | number | undefined,
  language: 'en',
  passesCondition: true,
}

vi.mock('@payloadcms/ui', () => ({
  FieldLabel: ({ label }: any) => (
    <label data-testid="field-label">{typeof label === 'string' ? label : label?.en || ''}</label>
  ),
  FieldDescription: ({ description }: any) => (
    <div data-testid="field-description">
      {typeof description === 'string' ? description : description?.en || ''}
    </div>
  ),
  JoinField: (props: any) => (
    <div data-testid="payload-join-field" data-path={props.path}>
      Native JoinField
    </div>
  ),
  useDocumentInfo: () => ({
    id: mockState.docID,
  }),
  useTranslation: () => ({
    i18n: { language: mockState.language },
  }),
  withCondition: (Component: any) => {
    return (props: any) => (mockState.passesCondition ? <Component {...props} /> : null)
  },
}))

import { VariantTypeOptionsField } from './VariantTypeOptionsField'

describe('VariantTypeOptionsField', () => {
  beforeEach(() => {
    mockState.docID = undefined
    mockState.language = 'en'
    mockState.passesCondition = true
  })

  it('shows a save-first notice before creating options on unsaved variant type documents', () => {
    const html = renderToStaticMarkup(
      <VariantTypeOptionsField
        path="options"
        field={{
          name: 'options',
          label: 'Attribute Options',
          collection: 'variantOptions',
          on: 'variantType',
          admin: {
            description: 'Available values for this attribute.',
          },
        } as any}
      />,
    )

    expect(html).toContain('data-testid="variant-type-save-first-notice"')
    expect(html).toContain(
      'Save this Variation Type first before creating and ordering its Variation Options.',
    )
    expect(html).toContain('Attribute Options')
    expect(html).toContain('Available values for this attribute.')
    expect(html).not.toContain('data-testid="payload-join-field"')
  })

  it('renders localized Arabic save-first message when language is ar', () => {
    mockState.language = 'ar'

    const html = renderToStaticMarkup(
      <VariantTypeOptionsField
        path="options"
        field={{
          name: 'options',
          label: 'Attribute Options',
          collection: 'variantOptions',
          on: 'variantType',
        } as any}
      />,
    )

    expect(html).toContain('data-testid="variant-type-save-first-notice"')
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('احفظ نوع المتغير أولاً')
    expect(html).not.toContain('data-testid="payload-join-field"')
  })

  it('delegates to Payload native JoinField once the variant type document has an id', () => {
    mockState.docID = 'vt-123'

    const html = renderToStaticMarkup(
      <VariantTypeOptionsField
        path="options"
        field={{
          name: 'options',
          label: 'Attribute Options',
          collection: 'variantOptions',
          on: 'variantType',
        } as any}
      />,
    )

    expect(html).toContain('data-testid="payload-join-field"')
    expect(html).toContain('data-path="options"')
    expect(html).not.toContain('data-testid="variant-type-save-first-notice"')
  })
})
