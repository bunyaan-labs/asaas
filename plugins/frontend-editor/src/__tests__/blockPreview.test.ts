import { describe, expect, it } from 'vitest'
import {
  applyBlockPreviewOverrides,
  coercePreviewFieldValue,
  findFieldSchemaByName,
  isDebouncedPreviewFieldType,
  setNestedPreviewValue,
} from '../utils/blockPreview'
import type { BlockFieldSchema } from '../types'

describe('blockPreview helpers', () => {
  it('sets top-level and nested dotted paths immutably', () => {
    const base = {
      variant: 'simple',
      style: { columns: '3', spacing: { top: 'md' } },
      items: ['a', 'b'],
    }
    const updated = setNestedPreviewValue(base, 'style.spacing.top', 'lg')

    expect(updated.style.spacing.top).toBe('lg')
    expect(updated.style.columns).toBe('3')
    expect(updated.items).toBe(base.items)
    // Original object and nested branch remain untouched
    expect(base.style.spacing.top).toBe('md')
  })

  it('creates missing intermediate objects safely and blocks prototype pollution keys', () => {
    const base: Record<string, unknown> = { title: 'Hello' }
    const withNested = setNestedPreviewValue(base, 'layout.grid.cols', 4)
    expect(withNested).toEqual({ title: 'Hello', layout: { grid: { cols: 4 } } })
    expect(base).toEqual({ title: 'Hello' })

    expect(setNestedPreviewValue(base, '__proto__.polluted', true)).toBe(base)
    expect(setNestedPreviewValue(base, 'constructor.prototype.x', 1)).toBe(base)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('returns original reference when overrides are missing or empty', () => {
    const base = { columns: '3', alternateBgColor: false }
    expect(applyBlockPreviewOverrides(base, undefined)).toBe(base)
    expect(applyBlockPreviewOverrides(base, {})).toBe(base)
  })

  it('applies multiple dotted overrides immutably', () => {
    const base = {
      variant: 'centered',
      alternateBgColor: false,
      cta: { show: false, style: 'solid' },
    }
    const merged = applyBlockPreviewOverrides(base, {
      alternateBgColor: true,
      'cta.show': true,
      'cta.style': 'outline',
    })

    expect(merged).toEqual({
      variant: 'centered',
      alternateBgColor: true,
      cta: { show: true, style: 'outline' },
    })
    expect(base).toEqual({
      variant: 'centered',
      alternateBgColor: false,
      cta: { show: false, style: 'solid' },
    })
  })

  it('finds top-level and grouped field schemas recursively', () => {
    const fields: BlockFieldSchema[] = [
      { name: 'variant', type: 'select', label: 'Variant' },
      {
        name: 'layout',
        type: 'group',
        label: 'Layout',
        fields: [
          { name: 'layout.columns', type: 'number', label: 'Columns' },
          { name: 'layout.showDivider', type: 'checkbox', label: 'Show Divider' },
        ],
      },
    ]

    expect(findFieldSchemaByName(fields, 'variant')?.type).toBe('select')
    expect(findFieldSchemaByName(fields, 'layout.columns')?.type).toBe('number')
    expect(findFieldSchemaByName(fields, 'missing')).toBeUndefined()
  })

  it('coerces number and checkbox values safely and flags debounced field types', () => {
    expect(coercePreviewFieldValue('number', '')).toBeUndefined()
    expect(coercePreviewFieldValue('number', null)).toBeUndefined()
    expect(coercePreviewFieldValue('number', '42')).toBe(42)
    expect(coercePreviewFieldValue('number', 'not-a-number')).toBeUndefined()
    expect(coercePreviewFieldValue('checkbox', true)).toBe(true)
    expect(coercePreviewFieldValue('checkbox', 0)).toBe(false)
    expect(coercePreviewFieldValue('select', 'grid')).toBe('grid')

    expect(isDebouncedPreviewFieldType('number')).toBe(true)
    expect(isDebouncedPreviewFieldType('text')).toBe(true)
    expect(isDebouncedPreviewFieldType('select')).toBe(false)
    expect(isDebouncedPreviewFieldType('checkbox')).toBe(false)
    expect(isDebouncedPreviewFieldType('radio')).toBe(false)
    expect(isDebouncedPreviewFieldType('date')).toBe(false)
  })
})
