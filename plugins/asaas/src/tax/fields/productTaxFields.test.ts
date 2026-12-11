/**
 * Product Tax Fields Tests
 */

import { describe, it, expect } from 'vitest'
import type { GroupField, SelectField } from 'payload'
import {
  createProductTaxFields,
  createMinimalProductTaxFields,
  createTaxExemptField,
  taxStatusField,
  taxClassField,
  productTypeField,
} from './productTaxFields'

describe('createProductTaxFields', () => {
  it('creates default fields wrapped in a group', () => {
    const fields = createProductTaxFields()

    expect(fields).toHaveLength(1)
    expect(fields[0].type).toBe('group')
    const group = fields[0] as GroupField
    expect('name' in group && group.name).toBe('tax')

    // Check group has expected fields
    expect(group.fields).toHaveLength(3) // taxStatus, taxClass, productType
  })

  it('creates fields without group wrapper', () => {
    const fields = createProductTaxFields({ wrapInGroup: false })

    expect(fields.length).toBeGreaterThan(1)
    expect(fields[0].type).not.toBe('group')
  })

  it('includes custom rate field when specified', () => {
    const fields = createProductTaxFields({ includeCustomRate: true })

    expect(fields).toHaveLength(1)
    const group = fields[0] as GroupField
    expect(group.fields).toHaveLength(4) // taxStatus, taxClass, productType, customRate
    const hasCustomRate = group.fields.some((f) => 'name' in f && f.name === 'customTaxRate')
    expect(hasCustomRate).toBe(true)
  })

  it('excludes fields based on options', () => {
    const fields = createProductTaxFields({
      includeTaxStatus: false,
      includeTaxClass: false,
      includeProductType: true,
      wrapInGroup: false,
    })

    expect(fields).toHaveLength(1) // Only productType
    expect('name' in fields[0] && fields[0].name).toBe('productType')
  })

  it('adds additional tax classes', () => {
    const fields = createProductTaxFields({
      additionalTaxClasses: [{ label: 'Luxury Rate', value: 'luxury' }],
      wrapInGroup: false,
    })

    const taxClassFieldResult = fields.find((f) => 'name' in f && f.name === 'taxClass') as
      | SelectField
      | undefined
    expect(taxClassFieldResult).toBeDefined()
    expect(taxClassFieldResult?.options).toHaveLength(4) // standard, reduced, zero, luxury
  })

  it('allows custom group label', () => {
    const fields = createProductTaxFields({
      groupLabel: 'Product Tax Configuration',
    })

    const group = fields[0] as GroupField
    expect(group.label).toBe('Product Tax Configuration')
  })
})

describe('createMinimalProductTaxFields', () => {
  it('creates only tax status and class fields', () => {
    const fields = createMinimalProductTaxFields({ wrapInGroup: false })

    expect(fields).toHaveLength(2)
    expect('name' in fields[0] && fields[0].name).toBe('taxStatus')
    expect('name' in fields[1] && fields[1].name).toBe('taxClass')
  })
})

describe('createTaxExemptField', () => {
  it('creates a checkbox field', () => {
    const field = createTaxExemptField()

    expect(field.type).toBe('checkbox')
    expect(field.name).toBe('taxExempt')
    expect(field.defaultValue).toBe(false)
  })
})

describe('individual field definitions', () => {
  it('taxStatusField has correct options', () => {
    expect(taxStatusField.type).toBe('select')
    expect(taxStatusField.defaultValue).toBe('taxable')
    expect(taxStatusField.options).toHaveLength(3)
  })

  it('taxClassField has correct options', () => {
    expect(taxClassField.type).toBe('select')
    expect(taxClassField.defaultValue).toBe('standard')
    expect(taxClassField.options).toHaveLength(3)
  })

  it('productTypeField has correct options', () => {
    expect(productTypeField.type).toBe('select')
    expect(productTypeField.defaultValue).toBe('physical')
    expect(productTypeField.options).toHaveLength(2)
  })
})
