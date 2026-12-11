import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = {
  value: 4000 as number | null | undefined,
  depositType: 'fixed' as 'fixed' | 'percentage',
  defaultCurrency: 'USD',
  showError: false,
  disabled: false,
  language: 'en',
  setValue: vi.fn(),
}

const hookHarness = {
  active: false,
  index: 0,
  slots: [] as any[],
  refs: [] as Array<{ current: any }>,
  effects: [] as Array<() => void>,
}

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useId: () => (hookHarness.active ? 'depositAmount-mock-id' : actual.useId()),
    useState: (initial: any) => {
      if (!hookHarness.active) return actual.useState(initial)
      const idx = hookHarness.index++
      if (!(idx in hookHarness.slots)) {
        hookHarness.slots[idx] = typeof initial === 'function' ? initial() : initial
      }
      const setState = (next: any) => {
        hookHarness.slots[idx] = typeof next === 'function' ? next(hookHarness.slots[idx]) : next
      }
      return [hookHarness.slots[idx], setState]
    },
    useRef: (initial: any) => {
      if (!hookHarness.active) return actual.useRef(initial)
      const idx = hookHarness.index++
      if (!(idx in hookHarness.refs)) {
        hookHarness.refs[idx] = { current: initial }
      }
      return hookHarness.refs[idx]
    },
    useEffect: (fn: () => void) => {
      if (hookHarness.active) {
        hookHarness.effects.push(fn)
        return undefined
      }
      return actual.useEffect(fn)
    },
    useCallback: (fn: any) => fn,
    useMemo: (fn: any) => fn(),
  }
})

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
    path: 'depositAmount',
    setValue: mockState.setValue,
    showError: mockState.showError,
    value: mockState.value,
  }),
  useFormFields: (selector: any) =>
    selector([
      {
        depositType: { value: mockState.depositType },
      },
    ]),
  useTranslation: () => ({
    i18n: { language: mockState.language },
    t: (k: string) => k,
  }),
  withCondition: (Component: any) => Component,
}))

vi.mock('../../core/admin/useAdminStoreCurrency', () => ({
  useAdminStoreCurrency: () => ({
    defaultCurrency: mockState.defaultCurrency,
    enabledCurrencies: [mockState.defaultCurrency],
    currencyConversionMode: 'manual',
    isLoaded: true,
  }),
}))

import {
  DepositAmountField,
  formatDepositDisplayValue,
  parseDepositInputToStoredValue,
} from './DepositAmountField'

function findInput(node: unknown): React.ReactElement<any> | null {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const c of node) {
      const found = findInput(c)
      if (found) return found
    }
    return null
  }
  if (!React.isValidElement(node)) return null
  const el = node as React.ReactElement<any>
  if (el.type === 'input') return el
  if (typeof el.type === 'function') {
    return findInput((el.type as any)(el.props))
  }
  return findInput(el.props?.children)
}

describe('DepositAmountField & helpers', () => {
  beforeEach(() => {
    mockState.value = 4000
    mockState.depositType = 'fixed'
    mockState.defaultCurrency = 'USD'
    mockState.showError = false
    mockState.disabled = false
    mockState.language = 'en'
    mockState.setValue.mockReset()
    hookHarness.active = false
    hookHarness.index = 0
    hookHarness.slots = []
    hookHarness.refs = []
    hookHarness.effects = []
  })

  it('converts between stored smallest units and major-unit display values accurately per currency', () => {
    expect(formatDepositDisplayValue(4000, 'fixed', 'USD')).toBe('40.00')
    expect(formatDepositDisplayValue(2550, 'fixed', 'SAR')).toBe('25.50')
    expect(formatDepositDisplayValue(5250, 'fixed', 'KWD')).toBe('5.250')
    expect(formatDepositDisplayValue(3500, 'fixed', 'JPY')).toBe('3500')
    expect(formatDepositDisplayValue(25, 'percentage', 'USD')).toBe('25')
    expect(formatDepositDisplayValue(null, 'fixed', 'USD')).toBe('')

    expect(parseDepositInputToStoredValue('40', 'fixed', 'USD')).toBe(4000)
    expect(parseDepositInputToStoredValue('25.50', 'fixed', 'USD')).toBe(2550)
    expect(parseDepositInputToStoredValue('5.250', 'fixed', 'KWD')).toBe(5250)
    expect(parseDepositInputToStoredValue('3500', 'fixed', 'JPY')).toBe(3500)
    expect(parseDepositInputToStoredValue('25', 'percentage', 'USD')).toBe(25)
    expect(parseDepositInputToStoredValue('', 'fixed', 'USD')).toBeNull()
  })

  it('renders stored fixed smallest units as major amounts with currency symbol across USD, KWD, JPY', () => {
    const usdHtml = renderToStaticMarkup(
      <DepositAmountField
        path="depositAmount"
        field={{ name: 'depositAmount', type: 'number', label: 'Deposit Value' } as any}
      />,
    )
    expect(usdHtml).toContain('>$<')
    expect(usdHtml).toContain('value="40.00"')

    mockState.defaultCurrency = 'KWD'
    mockState.value = 5250
    const kwdHtml = renderToStaticMarkup(
      <DepositAmountField
        path="depositAmount"
        field={{ name: 'depositAmount', type: 'number', label: 'Deposit Value' } as any}
      />,
    )
    expect(kwdHtml).toContain('>د.ك<')
    expect(kwdHtml).toContain('value="5.250"')

    mockState.defaultCurrency = 'JPY'
    mockState.value = 3500
    const jpyHtml = renderToStaticMarkup(
      <DepositAmountField
        path="depositAmount"
        field={{ name: 'depositAmount', type: 'number', label: 'Deposit Value' } as any}
      />,
    )
    expect(jpyHtml).toContain('>¥<')
    expect(jpyHtml).toContain('value="3500"')
  })

  it('renders percentage mode with % affix without dividing by 100', () => {
    mockState.depositType = 'percentage'
    mockState.value = 25

    const html = renderToStaticMarkup(
      <DepositAmountField
        path="depositAmount"
        field={{ name: 'depositAmount', type: 'number', label: 'Deposit Value' } as any}
      />,
    )
    expect(html).toContain('>%</')
    expect(html).toContain('value="25"')
  })

  it('writes smallest units via setValue when typing major fixed amounts, and clears stale value on type switch', () => {
    hookHarness.active = true
    mockState.depositType = 'fixed'
    mockState.defaultCurrency = 'USD'
    mockState.value = 4000

    const props = {
      path: 'depositAmount',
      field: { name: 'depositAmount', type: 'number', label: 'Deposit Value' },
    }
    const tree = (DepositAmountField as any)(props)
    const input = findInput(tree)
    expect(input).not.toBeNull()
    expect(input!.props.value).toBe('40.00')

    // Admin types "25" -> stores 2500 without needing to enter 2500
    input!.props.onFocus()
    input!.props.onChange({ target: { value: '25' } })
    expect(mockState.setValue).toHaveBeenCalledWith(2500)

    input!.props.onChange({ target: { value: '25.75' } })
    expect(mockState.setValue).toHaveBeenCalledWith(2575)

    // Switch depositType to 'percentage' -> effect clears stale fixed value so 4000% is not kept
    mockState.setValue.mockReset()
    mockState.depositType = 'percentage'
    mockState.value = 2575
    hookHarness.index = 0
    hookHarness.effects = []
    ;(DepositAmountField as any)(props)
    for (const eff of hookHarness.effects) eff()
    expect(mockState.setValue).toHaveBeenCalledWith(null)
  })
})
