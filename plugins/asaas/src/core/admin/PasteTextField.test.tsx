import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = {
  value: 'https://instagram.com/asaas',
  showError: false,
  disabled: false,
  language: 'en',
  setValue: vi.fn(),
}

vi.mock('@payloadcms/ui', () => ({
  FieldLabel: ({ label, path, required }: any) => (
    <label htmlFor={`field-${String(path || '').replace(/\./g, '__')}`}>
      {typeof label === 'string' ? label : label?.[mockState.language] || label?.en || ''}
      {required ? ' *' : ''}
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
  toast: {
    info: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    success: vi.fn(),
  },
  useField: () => ({
    customComponents: {},
    disabled: mockState.disabled,
    path: 'socialLinks.0.url',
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

import { PasteTextField, PasteTextInput, readTextFromClipboard } from './PasteTextField'
import { PASTE_TEXT_FIELD_COMPONENT, pasteTextField } from '../fields/pasteText.field'
import { pasteTextFieldLocales } from '../fields/fields.locales'

describe('readTextFromClipboard', () => {
  it('trims clipboard text by default or applies a custom transform', async () => {
    expect(
      await readTextFromClipboard({
        readText: async () => '   https://github.com/bunyaan   \n',
      }),
    ).toEqual({ status: 'pasted', value: 'https://github.com/bunyaan' })

    expect(
      await readTextFromClipboard({ readText: async () => '  hello world  ' }, (raw) =>
        raw.trim().toUpperCase(),
      ),
    ).toEqual({ status: 'pasted', value: 'HELLO WORLD' })
  })

  it('reports clipboardEmpty and clipboardUnavailable cleanly', async () => {
    expect(await readTextFromClipboard({ readText: async () => '   \n\t  ' })).toEqual({
      status: 'error',
      feedbackKey: 'clipboardEmpty',
    })
    expect(await readTextFromClipboard(undefined)).toEqual({
      status: 'error',
      feedbackKey: 'clipboardUnavailable',
    })
  })
})

describe('PasteTextInput, PasteTextField & pasteTextField', () => {
  beforeEach(() => {
    mockState.value = 'https://instagram.com/asaas'
    mockState.showError = false
    mockState.disabled = false
    mockState.language = 'en'
    mockState.setValue.mockReset()
  })

  it('wires PasteTextField as the admin component in pasteTextField()', () => {
    const field: any = pasteTextField({
      name: 'url',
      required: true,
    })

    expect(field.name).toBe('url')
    expect(field.type).toBe('text')
    expect(field.required).toBe(true)
    expect(field.admin.components.Field).toBe(PASTE_TEXT_FIELD_COMPONENT)
    expect(PASTE_TEXT_FIELD_COMPONENT).toBe('@bunyaan/asaas/admin/PasteTextField#PasteTextField')
  })

  it('renders standalone PasteTextInput with inline paste icon button', () => {
    const html = renderToStaticMarkup(
      <PasteTextInput
        id="social-url"
        value="https://x.com/asaas"
        onChange={() => {}}
        placeholder="https://..."
      />,
    )

    expect(html).toContain('value="https://x.com/asaas"')
    expect(html).toContain('padding-inline-end:2.5rem')
    expect(html).toContain('class="asaas-paste-text-btn"')
    expect(html).toContain('aria-label="Paste from clipboard"')
    expect(html.indexOf('<input')).toBeLessThan(html.indexOf('asaas-paste-text-btn'))
  })

  it('renders PasteTextField with localized Arabic labels and respects readOnly & error state', () => {
    mockState.language = 'ar'
    mockState.showError = true
    mockState.disabled = true

    const html = renderToStaticMarkup(
      <PasteTextField
        path="socialLinks.0.url"
        readOnly
        field={{
          name: 'url',
          type: 'text',
          label: { en: 'Link URL', ar: 'رابط الحساب' },
        }}
      />,
    )

    expect(html).toContain('error read-only')
    expect(html).toContain('disabled=""')
    expect(html).toContain(`aria-label="${pasteTextFieldLocales.pasteFromClipboard.ar}"`)
    expect(html).toContain('Invalid value')
  })
})
