import { describe, expect, it } from 'vitest'
import { asaasEcommerceCurrencies } from '../../core/static/currencies'
import {
  buildCurrencyTriadForceSelect,
  canWriteMoneyField,
  currencyPricingFields,
  moneyFieldAccess,
  payableFields,
} from './payableFields'

function collectNamedFields(fields: any[]): any[] {
  const acc: any[] = []
  for (const f of fields) {
    if (!f || typeof f !== 'object') continue
    if (typeof f.name === 'string') {
      acc.push(f)
    }
    if (Array.isArray(f.fields)) {
      acc.push(...collectNamedFields(f.fields))
    }
    if (Array.isArray(f.tabs)) {
      for (const tab of f.tabs) {
        if (Array.isArray(tab?.fields)) {
          acc.push(...collectNamedFields(tab.fields))
        }
      }
    }
  }
  return acc
}

describe('payableFields & §13.6 money field write guards', () => {
  it('generates storePrice, requiresShipping, taxable, and all 31 currency triads', () => {
    const fields = payableFields({
      defaultRequiresShipping: false,
      defaultTaxable: true,
      hasCompareAtPrice: true,
    })

    const named = collectNamedFields(fields)
    const names = new Set(named.map((f) => f.name))

    expect(names.has('storePrice')).toBe(true)
    expect(names.has('requiresShipping')).toBe(true)
    expect(names.has('taxable')).toBe(true)

    for (const cur of asaasEcommerceCurrencies) {
      const code = cur.code.toUpperCase()
      expect(names.has(`priceIn${code}`)).toBe(true)
      expect(names.has(`compareAtPriceIn${code}`)).toBe(true)
      expect(names.has(`priceIn${code}Enabled`)).toBe(true)
    }

    // 1 storePrice + 3 flags (taxable, requiresShipping, isShippable) + 31 * 3 triad fields = 97 named fields
    expect(named).toHaveLength(1 + 3 + asaasEcommerceCurrencies.length * 3)
  })

  it('omits compareAtPriceIn<CUR> when hasCompareAtPrice is false', () => {
    const fields = currencyPricingFields({ hasCompareAtPrice: false })
    const named = collectNamedFields(fields)
    const names = new Set(named.map((f) => f.name))

    expect(names.has('priceInUSD')).toBe(true)
    expect(names.has('priceInUSDEnabled')).toBe(true)
    expect(names.has('compareAtPriceInUSD')).toBe(false)
    expect(named).toHaveLength(asaasEcommerceCurrencies.length * 2)
  })

  it('builds complete forceSelect map for Admin list-view ProductPriceCell', () => {
    const full = buildCurrencyTriadForceSelect()
    expect(Object.keys(full)).toHaveLength(asaasEcommerceCurrencies.length * 3)
    expect(full.priceInUSD).toBe(true)
    expect(full.compareAtPriceInKWD).toBe(true)
    expect(full.priceInJPYEnabled).toBe(true)

    const withoutCompare = buildCurrencyTriadForceSelect({ hasCompareAtPrice: false })
    expect(Object.keys(withoutCompare)).toHaveLength(asaasEcommerceCurrencies.length * 2)
    expect(withoutCompare.compareAtPriceInUSD).toBeUndefined()
  })

  it('enforces §13.6 D6 write access: blocks anonymous & member users, allows admin & editor', () => {
    expect(canWriteMoneyField({ req: { user: null } } as any)).toBe(false)
    expect(canWriteMoneyField({ req: {} } as any)).toBe(false)
    expect(
      canWriteMoneyField({
        req: { user: { id: 'u_member', role: 'member' } },
      } as any),
    ).toBe(false)

    expect(
      canWriteMoneyField({
        req: { user: { id: 'u_admin', role: 'admin' } },
      } as any),
    ).toBe(true)
    expect(
      canWriteMoneyField({
        req: { user: { id: 'u_editor', role: 'editor' } },
      } as any),
    ).toBe(true)

    // Verify every generated money & fulfillment field carries moneyFieldAccess
    const fields = payableFields()
    const protectedFields = collectNamedFields(fields).filter((f) => f.type !== 'ui')
    expect(protectedFields.length).toBeGreaterThan(90)
    for (const field of protectedFields) {
      expect(field.access).toEqual(moneyFieldAccess)
    }
  })
})

