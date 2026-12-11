import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = {
  value: 'ArrowRight',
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
    path: 'cta.icon.name',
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

import {
  IconNameField,
  normalizePastedIconName,
  readNormalizedIconFromClipboard,
} from './IconNameField'
import { ICON_NAME_FIELD_COMPONENT, iconField } from '../fields/icon.field'
import { iconFieldLocales } from '../fields/fields.locales'

describe('normalizePastedIconName', () => {
  it('trims whitespace and outer quotes while preserving plain kebab-case or PascalCase names', () => {
    expect(normalizePastedIconName('  arrow-right  ')).toBe('arrow-right')
    expect(normalizePastedIconName('  Sparkles\n')).toBe('Sparkles')
    expect(normalizePastedIconName('"chevron-down"')).toBe('chevron-down')
    expect(normalizePastedIconName('`Rocket`')).toBe('Rocket')
    expect(normalizePastedIconName('   ')).toBe('')
  })

  it('extracts the icon name when copying JSX or an import statement from lucide.dev', () => {
    expect(normalizePastedIconName('<ArrowRight />')).toBe('ArrowRight')
    expect(normalizePastedIconName('<Sparkles className="w-4 h-4" strokeWidth={1.5} />')).toBe(
      'Sparkles',
    )
    expect(normalizePastedIconName("import { ClipboardPaste } from 'lucide-react';")).toBe(
      'ClipboardPaste',
    )
    expect(normalizePastedIconName("import { Rocket as MyRocket } from 'lucide-react'")).toBe(
      'Rocket',
    )
  })
})

describe('readNormalizedIconFromClipboard', () => {
  it('returns normalized pasted text when clipboard readText succeeds', async () => {
    const result = await readNormalizedIconFromClipboard({
      readText: async () => '  <ExternalLink size={20} />  ',
    })
    expect(result).toEqual({ status: 'pasted', value: 'ExternalLink' })
  })

  it('reports clipboardEmpty when clipboard contains only whitespace', async () => {
    const result = await readNormalizedIconFromClipboard({
      readText: async () => '   \n  ',
    })
    expect(result).toEqual({ status: 'error', feedbackKey: 'clipboardEmpty' })
  })

  it('reports clipboardUnavailable when Clipboard API is missing or permission is denied', async () => {
    expect(await readNormalizedIconFromClipboard(undefined)).toEqual({
      status: 'error',
      feedbackKey: 'clipboardUnavailable',
    })

    const denied = await readNormalizedIconFromClipboard({
      readText: async () => {
        throw new Error('NotAllowedError')
      },
    })
    expect(denied).toEqual({ status: 'error', feedbackKey: 'clipboardUnavailable' })
  })
})

describe('IconNameField & iconField wiring', () => {
  beforeEach(() => {
    mockState.value = 'ArrowRight'
    mockState.showError = false
    mockState.disabled = false
    mockState.language = 'en'
    mockState.setValue.mockReset()
  })

  it('registers IconNameField as the Payload Field component on iconField().name', () => {
    const group: any = iconField()
    const nameField = group.fields.find((f: any) => f.name === 'name')
    expect(nameField.admin.components.Field).toBe(ICON_NAME_FIELD_COMPONENT)
    expect(ICON_NAME_FIELD_COMPONENT).toBe('@bunyaan/asaas/admin/IconNameField#IconNameField')
  })

  it('renders the text input with a paste icon button at the inline end of the input', () => {
    const html = renderToStaticMarkup(
      <IconNameField
        path="cta.icon.name"
        field={{
          name: 'name',
          type: 'text',
          label: iconFieldLocales.name,
          admin: {
            description: iconFieldLocales.descriptionIconName,
            placeholder: iconFieldLocales.placeholderIconName,
          },
        }}
      />,
    )

    expect(html).toContain('value="ArrowRight"')
    expect(html).toContain('padding-inline-end:2.5rem')
    expect(html).toContain('class="asaas-icon-name-paste-btn"')
    expect(html).toContain('inset-inline-end:0.3125rem')
    expect(html).toContain('aria-label="Paste icon name from clipboard"')
    expect(html).toContain('<svg')
    expect(html).toContain('lucide.dev/icons')
    // Paste button immediately follows the input inside the input wrapper
    expect(html.indexOf('<input')).toBeLessThan(html.indexOf('asaas-icon-name-paste-btn'))
  })

  it('uses Arabic accessible labels in Arabic admin UI and respects readOnly & error state', () => {
    mockState.language = 'ar'
    mockState.showError = true
    mockState.disabled = true

    const html = renderToStaticMarkup(
      <IconNameField
        path="cta.icon.name"
        readOnly
        field={{
          name: 'name',
          type: 'text',
          label: iconFieldLocales.name,
          admin: {
            description: iconFieldLocales.descriptionIconName,
            placeholder: iconFieldLocales.placeholderIconName,
          },
        }}
      />,
    )

    expect(html).toContain('error read-only')
    expect(html).toContain('disabled=""')
    expect(html).toContain(`aria-label="${iconFieldLocales.pasteFromClipboard.ar}"`)
    expect(html).toContain('Invalid value')
  })
})
