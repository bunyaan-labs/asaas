import { describe, expect, it, vi } from 'vitest'
import type { SelectField } from 'payload'
import { currencyField, STORE_CURRENCY_FIELD_COMPONENT } from './currency.field'
import { currencyFieldLocales } from './fields.locales'
import { CURRENCY_OPTIONS, asaasEcommerceCurrencies } from '../static/currencies'

describe('currencyField', () => {
  it('creates default select field with all 31 currencies', () => {
    const field = currencyField() as SelectField
    expect(field.type).toBe('select')
    expect(field.name).toBe('currency')
    expect(field.defaultValue).toBe('USD')
    expect(field.required).toBe(false)
    expect(field.options).toHaveLength(asaasEcommerceCurrencies.length)
    expect(field.options).toEqual(CURRENCY_OPTIONS)
  })

  it('respects custom name and defaultValue', () => {
    const field = currencyField({
      name: 'baseCurrency',
      defaultValue: 'sar',
      required: true,
    }) as SelectField

    expect(field.name).toBe('baseCurrency')
    expect(field.defaultValue).toBe('SAR')
    expect(field.required).toBe(true)
  })

  it('supports explicit array scope', () => {
    const field = currencyField({
      scope: ['USD', 'eur', 'gbp', 'sar'],
    }) as SelectField

    expect(field.options).toHaveLength(4)
    const values = (field.options as Array<{ value: string }>).map((opt) => opt.value)
    expect(values).toEqual(['USD', 'EUR', 'GBP', 'SAR'])
  })

  it('merges custom overrides cleanly', () => {
    const field = currencyField({
      overrides: {
        admin: {
          width: '50%',
        },
      },
    }) as SelectField

    expect(field.admin?.width).toBe('50%')
    expect(field.options).toHaveLength(asaasEcommerceCurrencies.length)
  })

  it('normalizes lowercase and whitespace currency codes in beforeValidate', async () => {
    const field = currencyField() as SelectField
    const hooks = field.hooks?.beforeValidate || []
    expect(hooks.length).toBeGreaterThan(0)

    let value: unknown = '  sar  '
    for (const hook of hooks) {
      value = await hook({ value } as any)
    }
    expect(value).toBe('SAR')
  })

  it('composes beforeValidate normalization before custom override hooks', async () => {
    const seen: unknown[] = []
    const field = currencyField({
      overrides: {
        hooks: {
          beforeValidate: [
            ({ value }: any) => {
              seen.push(value)
              return value
            },
          ],
        },
      },
    }) as SelectField

    let value: unknown = 'eur'
    for (const hook of field.hooks?.beforeValidate || []) {
      value = await hook({ value } as any)
    }
    expect(value).toBe('EUR')
    expect(seen).toEqual(['EUR'])
  })

  it('picks first scoped currency when USD is not in explicit array scope', () => {
    const field = currencyField({
      scope: ['sar', 'aed'],
    })
    expect(field.defaultValue).toBe('SAR')
    expect((field.options as Array<{ value: string }>).map((o) => o.value)).toEqual(['SAR', 'AED'])
  })

  it('derives currencyFieldLocales dynamically for all 31 registry currencies', () => {
    expect(currencyFieldLocales.currency).toEqual({ en: 'Currency', ar: 'العملة' })
    expect(currencyFieldLocales.labelJod.en).toContain('JOD')
    expect(currencyFieldLocales.labelIdr.en).toContain('IDR')
    expect(currencyFieldLocales.labelDkk.en).toContain('DKK')
    expect(currencyFieldLocales.labelMyr.en).toContain('MYR')
  })

  describe("scope: 'store'", () => {
    function createMockReq(settingsDoc: Record<string, unknown>) {
      const findGlobal = vi.fn().mockResolvedValue(settingsDoc)
      return {
        req: {
          context: {},
          payload: {
            config: { globals: [{ slug: 'settings' }] },
            findGlobal,
          },
        } as any,
        findGlobal,
      }
    }

    it('wires StoreCurrencySelectField admin component and dynamic create default', async () => {
      const field = currencyField({ scope: 'store', required: true })
      expect(field.defaultValue).toBeUndefined()
      expect(field.admin?.components?.Field).toBe(STORE_CURRENCY_FIELD_COMPONENT)

      const { req } = createMockReq({
        defaultCurrency: 'SAR',
        supportedCurrencies: ['SAR', 'AED'],
      })

      let value: unknown = undefined
      for (const hook of field.hooks?.beforeValidate || []) {
        value = await hook({ value, operation: 'create', req } as any)
      }
      expect(value).toBe('SAR')
    })

    it('validates against live WebsiteSettings enabled currencies and caches per request', async () => {
      const field = currencyField({
        scope: 'store',
        required: true,
        overrides: {
          validate: ((val: unknown) => (val === 'KWD' ? 'Custom block on KWD' : true)) as any,
        },
      })

      const { req, findGlobal } = createMockReq({
        defaultCurrency: 'GBP',
        supportedCurrencies: ['GBP', 'KWD'],
        currencies: ['sar'],
      })

      // Enabled currencies pass
      expect(await field.validate!('GBP' as any, { req } as any)).toBe(true)
      expect(await field.validate!('sar' as any, { req } as any)).toBe(true)

      // Custom override validate still runs after store check passes
      expect(await field.validate!('KWD' as any, { req } as any)).toBe('Custom block on KWD')

      // Disabled currency is rejected with actionable error
      const rejected = await field.validate!('JPY' as any, { req } as any)
      expect(typeof rejected).toBe('string')
      expect(String(rejected)).toContain('JPY')

      // Legacy saved value (`previousValue`) remains valid on update if unchanged
      expect(
        await field.validate!('JPY' as any, { req, previousValue: 'jpy' } as any),
      ).toBe(true)

      // Unknown ISO code is rejected before hitting store check
      const invalidIso = await field.validate!('ZZZ' as any, { req } as any)
      expect(String(invalidIso)).toContain('Invalid ISO 4217')

      // Request context cache prevented redundant findGlobal queries
      expect(findGlobal).toHaveBeenCalledTimes(1)
    })
  })
})
