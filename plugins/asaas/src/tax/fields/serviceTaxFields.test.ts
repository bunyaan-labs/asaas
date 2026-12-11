/**
 * Service Tax Fields Tests
 */

import { describe, it, expect } from 'vitest'
import type { GroupField, SelectField } from 'payload'
import {
  createServiceTaxFields,
  createMinimalServiceTaxFields,
  createB2BServiceTaxFields,
  serviceTaxStatusField,
  serviceTaxClassField,
  serviceTypeField,
  reverseChargeField,
  placeOfSupplyField,
} from './serviceTaxFields'

describe('createServiceTaxFields', () => {
  it('creates default fields wrapped in a group', () => {
    const fields = createServiceTaxFields()

    expect(fields).toHaveLength(1)
    expect(fields[0].type).toBe('group')
    const group = fields[0] as GroupField
    expect('name' in group && group.name).toBe('tax')

    // Check group has expected fields
    expect(group.fields).toHaveLength(3) // taxStatus, taxClass, serviceType
  })

  it('creates fields without group wrapper', () => {
    const fields = createServiceTaxFields({ wrapInGroup: false })

    expect(fields.length).toBeGreaterThan(1)
    expect(fields[0].type).not.toBe('group')
  })

  it('includes B2B fields when specified', () => {
    const fields = createServiceTaxFields({
      includeReverseCharge: true,
      includePlaceOfSupply: true,
      wrapInGroup: false,
    })

    const hasReverseCharge = fields.some((f) => 'name' in f && f.name === 'reverseChargeEligible')
    const hasPlaceOfSupply = fields.some((f) => 'name' in f && f.name === 'placeOfSupply')

    expect(hasReverseCharge).toBe(true)
    expect(hasPlaceOfSupply).toBe(true)
  })

  it('includes custom rate field when specified', () => {
    const fields = createServiceTaxFields({ includeCustomRate: true })

    expect(fields).toHaveLength(1)
    const group = fields[0] as GroupField
    expect(group.fields).toHaveLength(4) // taxStatus, taxClass, serviceType, customRate
    const hasCustomRate = group.fields.some((f) => 'name' in f && f.name === 'customTaxRate')
    expect(hasCustomRate).toBe(true)
  })

  it('excludes fields based on options', () => {
    const fields = createServiceTaxFields({
      includeTaxStatus: false,
      includeTaxClass: false,
      includeServiceType: true,
      wrapInGroup: false,
    })

    expect(fields).toHaveLength(1) // Only serviceType
    expect('name' in fields[0] && fields[0].name).toBe('serviceType')
  })

  it('adds additional tax classes', () => {
    const fields = createServiceTaxFields({
      additionalTaxClasses: [{ label: 'Professional Services', value: 'professional' }],
      wrapInGroup: false,
    })

    const taxClassFieldResult = fields.find((f) => 'name' in f && f.name === 'taxClass') as
      | SelectField
      | undefined
    expect(taxClassFieldResult).toBeDefined()
    expect(taxClassFieldResult?.options).toHaveLength(4) // standard, reduced, zero, professional
  })
})

describe('createMinimalServiceTaxFields', () => {
  it('creates only tax status and class fields', () => {
    const fields = createMinimalServiceTaxFields({ wrapInGroup: false })

    expect(fields).toHaveLength(2)
    expect('name' in fields[0] && fields[0].name).toBe('taxStatus')
    expect('name' in fields[1] && fields[1].name).toBe('taxClass')
  })
})

describe('createB2BServiceTaxFields', () => {
  it('creates fields with B2B options', () => {
    const fields = createB2BServiceTaxFields({ wrapInGroup: false })

    expect(fields).toHaveLength(5) // taxStatus, taxClass, serviceType, reverseCharge, placeOfSupply

    const fieldNames = fields.map((f) => ('name' in f ? f.name : null))
    expect(fieldNames).toContain('taxStatus')
    expect(fieldNames).toContain('taxClass')
    expect(fieldNames).toContain('serviceType')
    expect(fieldNames).toContain('reverseChargeEligible')
    expect(fieldNames).toContain('placeOfSupply')
  })
})

describe('individual field definitions', () => {
  it('serviceTaxStatusField has correct options', () => {
    expect(serviceTaxStatusField.type).toBe('select')
    expect(serviceTaxStatusField.defaultValue).toBe('taxable')
    expect(serviceTaxStatusField.options).toHaveLength(2) // taxable, exempt (no shipping-only for services)
  })

  it('serviceTaxClassField has correct options', () => {
    expect(serviceTaxClassField.type).toBe('select')
    expect(serviceTaxClassField.defaultValue).toBe('standard')
    expect(serviceTaxClassField.options).toHaveLength(3)
  })

  it('serviceTypeField has correct options', () => {
    expect(serviceTypeField.type).toBe('select')
    expect(serviceTypeField.defaultValue).toBe('in-person')
    expect(serviceTypeField.options).toHaveLength(2) // in-person, remote
  })

  it('reverseChargeField is a checkbox', () => {
    expect(reverseChargeField.type).toBe('checkbox')
    expect(reverseChargeField.defaultValue).toBe(false)
  })

  it('placeOfSupplyField has correct options', () => {
    expect(placeOfSupplyField.type).toBe('select')
    expect(placeOfSupplyField.defaultValue).toBe('supplier')
    expect(placeOfSupplyField.options).toHaveLength(2) // supplier, customer
  })
})
