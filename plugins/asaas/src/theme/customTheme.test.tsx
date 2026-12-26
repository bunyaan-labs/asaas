import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const fieldState = vi.hoisted(() => ({
  value: '' as unknown,
  showError: false,
  disabled: false,
  language: 'en',
  setValue: vi.fn(),
}))

vi.mock('@payloadcms/ui', () => ({
  FieldLabel: ({ label, path, required }: any) => (
    <label htmlFor={path}>
      {typeof label === 'string' ? label : label?.en || ''}
      {required ? ' *' : ''}
    </label>
  ),
  FieldDescription: ({ description }: any) =>
    description ? (
      <div data-testid="field-desc">
        {typeof description === 'string' ? description : description?.en || ''}
      </div>
    ) : null,
  FieldError: ({ showError }: any) =>
    showError ? <div data-testid="field-error">Invalid</div> : null,
  RenderCustomComponent: ({ CustomComponent, Fallback }: any) => CustomComponent || Fallback,
  useField: () => ({
    customComponents: {},
    disabled: fieldState.disabled,
    path: 'colors.custom.primary',
    setValue: fieldState.setValue,
    showError: fieldState.showError,
    value: fieldState.value,
  }),
  useTranslation: () => ({ i18n: { language: fieldState.language } }),
  withCondition: (Component: any) => Component,
}))

import { ColorValueField, expandHexForColorInput } from '../admin/components/ColorValueField'
import { colourPickerField, validateHexColor } from '../core/fields/colourPicker.field'
import { Theme, buildThemeGlobal } from './globals/config'
import { resolveThemeData } from './resolveThemeData'

function collectFields(fields: any[]): any[] {
  const result: any[] = []
  for (const field of fields) {
    if (!field || typeof field !== 'object') continue
    result.push(field)
    if (Array.isArray(field.fields)) {
      result.push(...collectFields(field.fields))
    }
    if (Array.isArray(field.tabs)) {
      for (const tab of field.tabs) {
        if (Array.isArray(tab?.fields)) {
          result.push(...collectFields(tab.fields))
        }
      }
    }
  }
  return result
}

describe('colourPickerField & ColorValueField', () => {
  beforeEach(() => {
    fieldState.value = ''
    fieldState.showError = false
    fieldState.disabled = false
    fieldState.language = 'en'
    fieldState.setValue.mockReset()
  })

  it('wires ColorValueField, preserves options.admin, validates hex, and normalizes bare hex strings', () => {
    const field = colourPickerField({
      name: 'primary',
      label: { en: 'Primary Color', ar: 'اللون الأساسي' },
      required: true,
      defaultValue: '#2563eb',
      admin: {
        width: '50%',
        placeholder: '#2563EB',
        description: { en: 'Used for primary buttons', ar: 'يستخدم للأزرار الرئيسية' },
      },
    }) as any

    expect(field.type).toBe('text')
    expect(field.required).toBe(true)
    expect(field.defaultValue).toBe('#2563eb')
    expect(field.admin.components.Field).toBe('@bunyaan/asaas/admin/ColorValueField')
    expect(field.admin.width).toBe('50%')
    expect(field.admin.placeholder).toBe('#2563EB')
    expect(field.admin.description.en).toBe('Used for primary buttons')

    expect(validateHexColor('#2563EB', { required: true })).toBe(true)
    expect(validateHexColor('abc', { required: true })).toBe(true)
    expect(validateHexColor('', { required: false })).toBe(true)
    expect(validateHexColor('', { required: true })).toBeTypeOf('string')
    expect(validateHexColor('#12345', { required: false })).toBeTypeOf('string')
    expect(validateHexColor('not-a-color', { required: false })).toBeTypeOf('string')

    const beforeValidate = field.hooks.beforeValidate[0]
    expect(beforeValidate({ value: ' 2563eb ' })).toBe('#2563eb')
    expect(beforeValidate({ value: 'f0a' })).toBe('#f0a')
    expect(beforeValidate({ value: '   ' })).toBe('')
  })

  it('expands 3- and 6-digit hex strings safely for native color input', () => {
    expect(expandHexForColorInput('#abc')).toBe('#aabbcc')
    expect(expandHexForColorInput('F0A')).toBe('#ff00aa')
    expect(expandHexForColorInput('#2563EB')).toBe('#2563eb')
    expect(expandHexForColorInput('')).toBeNull()
    expect(expandHexForColorInput('xyz')).toBeNull()
  })

  it('renders label, description, swatch picker, hex input, Auto badge when empty, and Clear button when set', () => {
    const fieldProps: any = {
      path: 'colors.custom.primary',
      field: {
        name: 'primary',
        label: { en: 'Primary Color (Brand)', ar: 'اللون الأساسي' },
        required: true,
        admin: {
          width: '50%',
          placeholder: '#1D4ED8',
          description: { en: 'Used for main buttons and highlights.' },
        },
      },
    }

    // Empty state seeds native picker from placeholder hex and displays Auto pill
    fieldState.value = ''
    const emptyHtml = renderToStaticMarkup(React.createElement(ColorValueField, fieldProps))
    expect(emptyHtml).toContain('Primary Color (Brand) *')
    expect(emptyHtml).toContain('Used for main buttons and highlights.')
    expect(emptyHtml).toContain('type="color"')
    expect(emptyHtml).toContain('value="#1d4ed8"')
    expect(emptyHtml).toContain('Auto')
    expect(emptyHtml).not.toContain('Clear color value')
    expect(emptyHtml).toContain('width:50%')

    // Populated 3-digit hex expands picker value and displays Clear button
    fieldState.value = '#0af'
    const populatedHtml = renderToStaticMarkup(React.createElement(ColorValueField, fieldProps))
    expect(populatedHtml).toContain('value="#00aaff"')
    expect(populatedHtml).toContain('Clear color value')
    expect(populatedHtml).not.toContain('Enter a valid hex code')

    // Invalid hex shows inline validation message
    fieldState.value = '#zzzzzz'
    const invalidHtml = renderToStaticMarkup(React.createElement(ColorValueField, fieldProps))
    expect(invalidHtml).toContain('Enter a valid hex code, e.g. #FF5733 or #F53')
  })
})

describe('Theme global Custom Light & Dark tabs', () => {
  it('exposes all 12 Light and 12 Dark color fields with semantic labels, usage descriptions, and ColorValueField', () => {
    const built = buildThemeGlobal()
    for (const globalCfg of [Theme, built]) {
      const colorsGroup = (globalCfg.fields as any[]).find((f) => f.name === 'colors')
      const customGroup = colorsGroup.fields.find((f: any) => f.name === 'custom')
      expect(customGroup).toBeDefined()
      expect(customGroup.admin.condition({}, { mode: 'custom' })).toBe(true)
      expect(customGroup.admin.condition({}, { mode: 'preset' })).toBe(false)

      const tabsField = customGroup.fields.find((f: any) => f.type === 'tabs')
      expect(tabsField).toBeDefined()
      expect(tabsField.tabs).toHaveLength(2)
      expect(tabsField.tabs[0].label.en).toContain('Light Theme')
      expect(tabsField.tabs[1].label.en).toContain('Dark Theme')
      expect(tabsField.tabs[0].description.en).toBeTruthy()
      expect(tabsField.tabs[1].description.en).toBeTruthy()

      const lightNames = [
        'primary',
        'secondary',
        'accent',
        'background',
        'surface',
        'textPrimary',
        'textSecondary',
        'border',
        'headerBg',
        'headerText',
        'footerBg',
        'footerText',
      ]
      const darkNames = [
        'darkPrimary',
        'darkSecondary',
        'darkAccent',
        'darkBackground',
        'darkSurface',
        'darkTextPrimary',
        'darkTextSecondary',
        'darkBorder',
        'darkHeaderBg',
        'darkHeaderText',
        'darkFooterBg',
        'darkFooterText',
      ]

      const lightFields = collectFields(tabsField.tabs[0].fields).filter((f) => f.name)
      const darkFields = collectFields(tabsField.tabs[1].fields).filter((f) => f.name)

      expect(lightFields.map((f) => f.name)).toEqual(lightNames)
      expect(darkFields.map((f) => f.name)).toEqual(darkNames)

      for (const f of [...lightFields, ...darkFields]) {
        expect(f.label?.en, `${f.name} en label`).toBeTruthy()
        expect(f.label?.ar, `${f.name} ar label`).toBeTruthy()
        expect(f.admin?.description?.en, `${f.name} en description`).toBeTruthy()
        expect(f.admin?.description?.ar, `${f.name} ar description`).toBeTruthy()
        expect(f.admin?.components?.Field, `${f.name} picker`).toBe(
          '@bunyaan/asaas/admin/ColorValueField',
        )
      }
    }
  })
})

describe('resolveThemeData() custom Light & Dark mode resolution', () => {
  it('resolves explicit custom Light and Dark colors plus button styles accurately', () => {
    const resolved = resolveThemeData({
      colors: {
        mode: 'custom',
        custom: {
          primary: '#1d4ed8',
          secondary: '#475569',
          accent: '#06b6d4',
          background: '#f8fafc',
          surface: '#eff6ff',
          textPrimary: '#0f172a',
          textSecondary: '#475569',
          border: '#cbd5e1',
          headerBg: '#ffffff',
          headerText: '#0f172a',
          footerBg: '#0f172a',
          footerText: '#f8fafc',
          darkPrimary: '#60a5fa',
          darkSecondary: '#334155',
          darkAccent: '#22d3ee',
          darkBackground: '#020617',
          darkSurface: '#0f172a',
          darkTextPrimary: '#f1f5f9',
          darkTextSecondary: '#94a3b8',
          darkBorder: '#1e293b',
          darkHeaderBg: '#0b1120',
          darkHeaderText: '#f8fafc',
          darkFooterBg: '#0b1120',
          darkFooterText: '#e2e8f0',
        },
      },
    } as any)

    expect(resolved.light.palette.primary).toBe('#1d4ed8')
    expect(resolved.light.palette.headerBg).toBe('#ffffff')
    expect(resolved.light.palette.footerBg).toBe('#0f172a')

    expect(resolved.dark.palette.primary).toBe('#60a5fa')
    expect(resolved.dark.palette.secondary).toBe('#334155')
    expect(resolved.dark.palette.accent).toBe('#22d3ee')
    expect(resolved.dark.palette.background).toBe('#020617')
    expect(resolved.dark.palette.surface).toBe('#0f172a')
    expect(resolved.dark.palette.textPrimary).toBe('#f1f5f9')
    expect(resolved.dark.palette.textSecondary).toBe('#94a3b8')
    expect(resolved.dark.palette.border).toBe('#1e293b')
    expect(resolved.dark.palette.headerBg).toBe('#0b1120')
    expect(resolved.dark.palette.headerText).toBe('#f8fafc')
    expect(resolved.dark.palette.footerBg).toBe('#0b1120')
    expect(resolved.dark.palette.footerText).toBe('#e2e8f0')

    expect(resolved.dark.buttons.primary.backgroundColor).toBe('#60a5fa')
    expect(resolved.dark.buttons.secondary.backgroundColor).toBe('#334155')
    expect(resolved.dark.buttons.link.color).toBe('#22d3ee')
  })

  it('merges partial dark overrides with smart dark defaults and does not leak Light headerBg into Dark Mode', () => {
    const resolved = resolveThemeData({
      colors: {
        mode: 'custom',
        custom: {
          primary: '#0f766e',
          secondary: '#14b8a6',
          accent: '#f59e0b',
          background: '#ffffff',
          surface: '#f1f5f9',
          textPrimary: '#0f172a',
          textSecondary: '#475569',
          border: '#cbd5e1',
          headerBg: '#ffffff',
          darkPrimary: '#2dd4bf',
          darkBackground: '#042f2e',
        },
      },
    } as any)

    expect(resolved.light.palette.headerBg).toBe('#ffffff')
    expect(resolved.dark.palette.primary).toBe('#2dd4bf')
    expect(resolved.dark.palette.background).toBe('#042f2e')
    expect(resolved.dark.palette.surface).toBe('#18181b')
    expect(resolved.dark.palette.accent).toBe('#f59e0b')
    expect(resolved.dark.palette.headerBg.toLowerCase()).not.toBe('#ffffff')
  })

  it('ignores stale colors.custom values when mode is preset', () => {
    const resolved = resolveThemeData({
      colors: {
        mode: 'preset',
        preset: 'lavender_dusk',
        custom: {
          primary: '#ff0000',
          headerBg: '#ff0000',
          darkHeaderBg: '#ff0000',
        },
      },
    } as any)

    expect(resolved.light.palette.primary.toLowerCase()).toBe('#6d28d9')
    expect(resolved.light.palette.headerBg.toLowerCase()).toBe('#6d28d9')
    expect(resolved.dark.palette.headerBg.toLowerCase()).not.toBe('#ff0000')
  })
})
