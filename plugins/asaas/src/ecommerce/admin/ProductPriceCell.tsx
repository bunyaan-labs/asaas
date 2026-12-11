'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { NumberField, useDocumentInfo, useField, useForm, useFormFields } from '@payloadcms/ui'
import {
  type AdminRoundingMode,
  primeAdminStoreCurrencyCache,
  resetAdminStoreCurrencyCache,
  useAdminStoreCurrency,
} from '../../core/admin/useAdminStoreCurrency'
import { asaasEcommerceCurrencies } from '../../core/static/currencies'
import { applyRounding, fromSmallestUnit, toSmallestUnit } from '../../core/utils/currency'
import { formatAmount } from '../../core/utils/formatPrice'
import { computeParentInventoryFromVariants } from '../utils/inventory'
import {
  filterActiveVariantsForProduct,
  VARIANTS_CHANGED_EVENT,
} from '../utils/variantVisibility'

export interface ProductPriceCellProps {
  cellData?: unknown
  rowData?: Record<string, unknown>
  /** Optional explicit store currency override (e.g. from clientProps or tests) */
  defaultCurrency?: string
}

export type AdminProductPriceDisplay =
  | {
      status: 'priced'
      currency: string
      priceInSmallestUnit: number
      formattedPrice: string
      compareAtInSmallestUnit: number | null
      formattedCompareAt: string | null
      discountPercent: number
    }
  | {
      status: 'converted'
      currency: string
      priceInSmallestUnit: number
      formattedPrice: string
      compareAtInSmallestUnit: number | null
      formattedCompareAt: string | null
      discountPercent: number
      sourceCurrency: string
      formattedSourcePrice: string
    }
  | {
      status: 'fallback'
      currency: string
      fallbackCurrency: string
      fallbackPriceInSmallestUnit: number
      formattedFallbackPrice: string
    }
  | {
      status: 'empty'
      currency: string
    }

export interface ResolveAdminProductPriceDisplayOptions {
  currencyConversionMode?: 'manual' | 'static_rates' | 'live_api'
  rates?: Record<string, number>
  roundingMode?: AdminRoundingMode
  spreadPercent?: number
}

const REGISTRY_CODES = asaasEcommerceCurrencies.map((c) => c.code.toUpperCase())

/**
 * Pure resolver for `ProductPriceCell` obeying `money-contract.md`:
 * - `rowData['priceIn<CUR>']` & `rowData['compareAtPriceIn<CUR>']` are integer smallest units.
 * - Respects `priceIn<CUR>Enabled` when present on `rowData` (must be `true` to treat `<CUR>` as priced).
 * - Prioritizes the active store default currency (`activeCurrency`), converting via automated rates when
 *   direct prices are absent, or falling back clearly without relabelling foreign cents as store currency.
 */
export function resolveAdminProductPriceDisplay(
  rowData: Record<string, unknown> | undefined,
  activeCurrency: string,
  cellData?: unknown,
  options?: ResolveAdminProductPriceDisplayOptions,
): AdminProductPriceDisplay {
  const rowPricing = (rowData as any)?.pricing
  const rowPricingCurrency =
    typeof rowPricing?.currency === 'string' ? rowPricing.currency.trim().toUpperCase() : ''
  const rowPricingEnabledKey = `priceIn${rowPricingCurrency}Enabled`
  const isRowPricingCurrencyEnabled =
    rowPricingCurrency &&
    rowData &&
    Object.prototype.hasOwnProperty.call(rowData, rowPricingEnabledKey)
      ? rowData[rowPricingEnabledKey] === true
      : true

  // If collection has pre-computed doc.pricing matching the target currency (and not explicitly disabled), prioritize it
  if (
    rowPricing &&
    rowPricing.available === true &&
    rowPricing.currency &&
    isRowPricingCurrencyEnabled &&
    (!activeCurrency || activeCurrency.toUpperCase() === rowPricingCurrency) &&
    typeof rowPricing.priceSmallest === 'number' &&
    rowPricing.priceSmallest > 0
  ) {
    const isConverted = Boolean(rowPricing.isConverted)
    const priceInSmallestUnit = Math.round(rowPricing.priceSmallest)
    const formattedPrice =
      typeof rowPricing.formatted === 'string' && rowPricing.formatted.trim()
        ? rowPricing.formatted
        : formatAmount(priceInSmallestUnit, rowPricing.currency)
    const hasDiscount = Boolean(rowPricing.hasDiscount && rowPricing.compareAtPriceSmallest)
    const compareAtInSmallestUnit = hasDiscount ? Math.round(rowPricing.compareAtPriceSmallest) : null
    const formattedCompareAt = hasDiscount
      ? rowPricing.formattedCompare || formatAmount(compareAtInSmallestUnit!, rowPricing.currency)
      : null
    const discountPercent = Number(rowPricing.discountPercent) || 0

    if (isConverted) {
      return {
        status: 'converted',
        currency: rowPricing.currency,
        priceInSmallestUnit,
        formattedPrice,
        compareAtInSmallestUnit,
        formattedCompareAt,
        discountPercent,
        sourceCurrency: 'BASE',
        formattedSourcePrice: formattedPrice,
      }
    }

    return {
      status: 'priced',
      currency: rowPricing.currency,
      priceInSmallestUnit,
      formattedPrice,
      compareAtInSmallestUnit,
      formattedCompareAt,
      discountPercent,
    }
  }

  const rowCurrency =
    typeof rowData?.currency === 'string' && rowData.currency.trim()
      ? rowData.currency.trim().toUpperCase()
      : ''
  // Prioritize active store default currency; fall back to row currency for single-currency items
  const currency = (activeCurrency || rowCurrency || 'USD').trim().toUpperCase() || 'USD'

  const priceKey = `priceIn${currency}`
  const compareKey = `compareAtPriceIn${currency}`
  const enabledKey = `priceIn${currency}Enabled`

  const hasEnabledKey = Boolean(rowData && Object.prototype.hasOwnProperty.call(rowData, enabledKey))
  const isCurrencyEnabled = hasEnabledKey ? rowData?.[enabledKey] === true : true

  // 1. Direct explicit price in target currency
  if (isCurrencyEnabled) {
    const rawCandidate = rowData?.[priceKey] ?? (rowCurrency && !activeCurrency ? rowData?.price : undefined) ?? cellData
    const price = typeof rawCandidate === 'number' ? rawCandidate : Number(rawCandidate)

    if (Number.isFinite(price) && price > 0) {
      const rawCompare = rowData?.[compareKey] ?? (rowCurrency && !activeCurrency ? rowData?.compareAtPrice : undefined)
      const compareNum = typeof rawCompare === 'number' ? rawCompare : Number(rawCompare)
      const hasDiscount = Number.isFinite(compareNum) && compareNum > price
      const discountPercent = hasDiscount
        ? Math.round(((compareNum - price) / compareNum) * 100)
        : 0

      return {
        status: 'priced',
        currency,
        priceInSmallestUnit: Math.round(price),
        formattedPrice: formatAmount(Math.round(price), currency),
        compareAtInSmallestUnit: hasDiscount ? Math.round(compareNum) : null,
        formattedCompareAt: hasDiscount ? formatAmount(Math.round(compareNum), currency) : null,
        discountPercent,
      }
    }
  }

  // 2. Single-currency collection items that only define `price` and `currency` (no multi-currency triads)
  if (rowData && typeof rowData.price === 'number' && Number.isFinite(rowData.price) && rowData.price > 0 && rowCurrency && rowCurrency !== currency) {
    const hasAnyTriad = REGISTRY_CODES.some((c) => Object.prototype.hasOwnProperty.call(rowData, `priceIn${c}`))
    if (!hasAnyTriad) {
      const singlePrice = Math.round(rowData.price)
      const rawCompare = rowData.compareAtPrice
      const compareNum = typeof rawCompare === 'number' ? rawCompare : Number(rawCompare)
      const hasDiscount = Number.isFinite(compareNum) && compareNum > singlePrice
      return {
        status: 'priced',
        currency: rowCurrency,
        priceInSmallestUnit: singlePrice,
        formattedPrice: formatAmount(singlePrice, rowCurrency),
        compareAtInSmallestUnit: hasDiscount ? Math.round(compareNum) : null,
        formattedCompareAt: hasDiscount ? formatAmount(Math.round(compareNum), rowCurrency) : null,
        discountPercent: hasDiscount ? Math.round(((compareNum - singlePrice) / compareNum) * 100) : 0,
      }
    }
  }

  // 3. Multi-currency fallback & automated FX conversion
  if (rowData) {
    const isAutomated =
      options?.currencyConversionMode === 'static_rates' ||
      options?.currencyConversionMode === 'live_api'
    const rates = options?.rates

    for (const altCode of REGISTRY_CODES) {
      if (altCode === currency) continue
      const altEnabledKey = `priceIn${altCode}Enabled`
      const altPriceKey = `priceIn${altCode}`
      const altHasEnabled = Object.prototype.hasOwnProperty.call(rowData, altEnabledKey)
      const altEnabled = altHasEnabled ? rowData[altEnabledKey] === true : false
      const altPrice = rowData[altPriceKey]

      if (altEnabled && typeof altPrice === 'number' && Number.isFinite(altPrice) && altPrice > 0) {
        // If automated conversion mode is active and we have an FX rate for this currency
        if (isAutomated && rates && typeof rates[altCode] === 'number' && rates[altCode] > 0) {
          const rate = rates[altCode]
          const altMajor = fromSmallestUnit(altPrice, altCode)
          const spreadMultiplier = 1 + (Number(options?.spreadPercent) || 0) / 100
          let convertedMajor = (altMajor / rate) * spreadMultiplier

          if (options?.roundingMode && options.roundingMode !== 'none') {
            convertedMajor = applyRounding(convertedMajor, options.roundingMode, currency)
          }

          const convertedSmallest = toSmallestUnit(convertedMajor, currency)

          // Handle compare-at conversion
          let convertedCompareSmallest: number | null = null
          let formattedCompareAt: string | null = null
          let discountPercent = 0
          const altCompare = rowData[`compareAtPriceIn${altCode}`]
          if (typeof altCompare === 'number' && Number.isFinite(altCompare) && altCompare > altPrice) {
            const compMajor = fromSmallestUnit(altCompare, altCode)
            let convertedCompMajor = (compMajor / rate) * spreadMultiplier
            if (options?.roundingMode && options.roundingMode !== 'none') {
              convertedCompMajor = applyRounding(convertedCompMajor, options.roundingMode, currency)
            }
            convertedCompareSmallest = toSmallestUnit(convertedCompMajor, currency)
            formattedCompareAt = formatAmount(convertedCompareSmallest, currency)
            discountPercent = Math.round(((convertedCompareSmallest - convertedSmallest) / convertedCompareSmallest) * 100)
          }

          return {
            status: 'converted',
            currency,
            priceInSmallestUnit: convertedSmallest,
            formattedPrice: formatAmount(convertedSmallest, currency),
            compareAtInSmallestUnit: convertedCompareSmallest,
            formattedCompareAt,
            discountPercent,
            sourceCurrency: altCode,
            formattedSourcePrice: formatAmount(Math.round(altPrice), altCode),
          }
        }
      }
    }
  }

  return {
    status: 'empty',
    currency,
  }
}

export const primeProductPriceCellCache = primeAdminStoreCurrencyCache
export const resetProductPriceCellCache = resetAdminStoreCurrencyCache

/**
 * Custom admin Number field for `products.inventory`.
 * - Defaults to `-1` (infinite inventory), `0` (out of stock), or `> 0` (stock count).
 * - Becomes read-only when `enableVariants` is checked and automatically computes the total
 *   sum of all variant inventories (`-1` if any variant has infinite inventory `-1`).
 */
export const ProductInventoryField: React.FC<any> = (props) => {
  const { field, path = 'inventory', readOnly } = props
  const { defaultCurrency: _ignored, ...rest } = props
  void _ignored
  void rest

  const { isLoaded: _settingsLoaded } = useAdminStoreCurrency()
  void _settingsLoaded

  let docInfo: any
  try {
    docInfo = typeof useDocumentInfo === 'function' ? useDocumentInfo() : undefined
  } catch {
    docInfo = undefined
  }

  const { value, setValue } = useField<number | null>({ path })
  const enableVariants = useFormFields(([fields]) => Boolean(fields?.enableVariants?.value))
  const variantTypesValue = useFormFields(([fields]) => fields?.variantTypes?.value)
  const variantsFieldValue = useFormFields(([fields]) => fields?.variants?.value)
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    if (typeof window === 'undefined' || !docInfo?.id) return
    const handleVariantsChanged = (event: Event) => {
      const detail = (event as CustomEvent)?.detail
      if (!detail?.productId || String(detail.productId) === String(docInfo.id)) {
        setRefreshTick((t) => t + 1)
      }
    }
    window.addEventListener(VARIANTS_CHANGED_EVENT, handleVariantsChanged)
    return () => {
      window.removeEventListener(VARIANTS_CHANGED_EVENT, handleVariantsChanged)
    }
  }, [docInfo?.id])

  useEffect(() => {
    if (!enableVariants || !docInfo?.id) return
    let active = true
    const queryUrl = `/api/variants?where[product][equals]=${encodeURIComponent(
      String(docInfo.id),
    )}&pagination=false&limit=0&depth=1&draft=true`
    fetch(queryUrl, { cache: 'no-store', credentials: 'include', headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.docs)) return
        const activeVariants = filterActiveVariantsForProduct(data.docs, variantTypesValue)
        const computed = computeParentInventoryFromVariants(activeVariants)
        if (value !== computed) {
          setValue(computed, true)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [enableVariants, docInfo?.id, variantTypesValue, variantsFieldValue, refreshTick, value, setValue])

  const isReadOnly = Boolean(readOnly || enableVariants)
  const enhancedField = useMemo(
    () => ({
      ...field,
      admin: {
        ...field?.admin,
        readOnly: isReadOnly,
        description: enableVariants
          ? 'Read-only: automatically calculated as the total sum of all variations (-1 if any variation has infinite stock).'
          : 'Use -1 for infinite stock, 0 for out of stock, or a positive number for available stock.',
      },
    }),
    [field, isReadOnly, enableVariants],
  )

  return <NumberField {...props} path={path} field={enhancedField} readOnly={isReadOnly} />
}

/**
 * Authoritative Price Summary Banner rendered at the top of the Product edit form
 * for the `storePrice` UI field. Clearly communicates the active Store Base Currency,
 * active selling price, discounts, and currency conversion mode.
 */
export interface ProductPriceSummaryFieldProps {
  path?: string
  defaultCurrency?: string
}

export const ProductPriceSummaryField: React.FC<ProductPriceSummaryFieldProps> = ({
  defaultCurrency: explicitCurrency,
}) => {
  const { defaultCurrency, currencyConversionMode, isLoaded } =
    useAdminStoreCurrency(explicitCurrency)

  let form: any
  try {
    form = typeof useForm === 'function' ? useForm() : undefined
  } catch {
    form = undefined
  }

  const [isRtl, setIsRtl] = useState(false)
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const dir = document.documentElement.dir?.toLowerCase()
      const lang = document.documentElement.lang?.toLowerCase()
      setIsRtl(dir === 'rtl' || (Boolean(lang) && lang.startsWith('ar')))
    }
  }, [])

  if (!isLoaded || !defaultCurrency) {
    return null
  }

  const code = defaultCurrency.trim().toUpperCase()
  const enabledField = form?.getField ? form.getField(`priceIn${code}Enabled`) : undefined
  const priceField = form?.getField ? form.getField(`priceIn${code}`) : undefined
  const compareField = form?.getField ? form.getField(`compareAtPriceIn${code}`) : undefined

  const isEnabled = enabledField ? enabledField.value === true : true
  const rawPrice = priceField?.value
  const price = typeof rawPrice === 'number' ? rawPrice : Number(rawPrice) || 0
  const rawCompare = compareField?.value
  const compare = typeof rawCompare === 'number' ? rawCompare : Number(rawCompare) || 0

  const isPriced = isEnabled && Number.isFinite(price) && price > 0
  const hasDiscount = isPriced && Number.isFinite(compare) && compare > price
  const discountPercent = hasDiscount ? Math.round(((compare - price) / compare) * 100) : 0

  const currencyObj = asaasEcommerceCurrencies.find((c) => c.code.toUpperCase() === code)
  const symbol = currencyObj?.symbol || code

  return (
    <div
      style={{
        margin: '0 0 16px 0',
        padding: '16px 20px',
        borderRadius: '8px',
        border: '1px solid var(--theme-elevation-200, #e2e8f0)',
        backgroundColor: 'var(--theme-elevation-50, #f8fafc)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        direction: isRtl ? 'rtl' : 'ltr',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              padding: '2px 8px',
              borderRadius: '4px',
              backgroundColor: 'var(--theme-primary-100, rgba(59, 130, 246, 0.15))',
              color: 'var(--theme-primary-600, #2563eb)',
            }}
          >
            {isRtl ? 'العملة الأساسية للمتجر' : 'Store Base Currency'}: {code} ({symbol})
          </span>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: '4px',
              backgroundColor: 'var(--theme-elevation-150, #e2e8f0)',
              color: 'var(--theme-elevation-700, #475569)',
            }}
          >
            {currencyConversionMode === 'manual'
              ? isRtl ? 'سعر ثابت لكل عملة' : 'Fixed Price Per Currency'
              : currencyConversionMode === 'static_rates'
                ? isRtl ? 'جدول أسعار الصرف الثابتة' : 'Static Exchange Rates'
                : isRtl ? 'ربط حي بأسعار الصرف' : 'Live FX API'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '13px',
              color: 'var(--theme-elevation-600, #64748b)',
              fontWeight: 500,
            }}
          >
            {isRtl ? 'السعر الفعلي في المتجر:' : 'Active Catalog Price:'}
          </span>
          {isPriced ? (
            <span
              style={{
                fontSize: '20px',
                fontWeight: 700,
                color: 'var(--theme-elevation-900, #0f172a)',
              }}
            >
              {formatAmount(price, code)}
            </span>
          ) : (
            <span
              style={{
                fontSize: '14px',
                fontWeight: 600,
                color: 'var(--theme-error-600, #dc2626)',
              }}
            >
              {isRtl ? 'غير محدد' : 'Unpriced'}
            </span>
          )}

          {hasDiscount && (
            <>
              <span
                style={{
                  fontSize: '14px',
                  color: 'var(--theme-elevation-500, #94a3b8)',
                  textDecoration: 'line-through',
                }}
              >
                {formatAmount(compare, code)}
              </span>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--theme-error-100, rgba(239, 68, 68, 0.15))',
                  color: 'var(--theme-error-600, #ef4444)',
                }}
              >
                -{discountPercent}%
              </span>
            </>
          )}
        </div>
      </div>

      {!isPriced && (
        <div
          style={{
            fontSize: '12px',
            color: 'var(--theme-error-700, #b91c1c)',
            backgroundColor: 'var(--theme-error-50, #fef2f2)',
            padding: '8px 12px',
            borderRadius: '6px',
            border: '1px solid var(--theme-error-200, #fecaca)',
            marginTop: '2px',
          }}
        >
          {isRtl
            ? `⚠️ لم يتم تحديد سعر بالعملة الأساسية للمتجر (${code}). لن يتمكن العملاء من شراء هذا المنتج بالعملة الافتراضية حتى يتم تفعيل وإدخال السعر أدناه.`
            : `⚠️ Not priced in the Store Base Currency (${code}). Customers will not be able to purchase this product in the store default currency until priceIn${code} is enabled and set below.`}
        </div>
      )}
    </div>
  )
}

/**
 * Presentational alias for backward compatibility.
 */
export const EmptyPriceSummaryField = ProductPriceSummaryField

/**
 * Dynamic multi-currency list view cell for `products` (and compatible smallest-unit payable items).
 * Formats smallest-unit `priceIn<CUR>` / `compareAtPriceIn<CUR>` strictly via `formatAmount()`.
 */
export const ProductPriceCell: React.FC<ProductPriceCellProps> = ({
  cellData,
  rowData,
  defaultCurrency,
}) => {
  const {
    defaultCurrency: storeDefaultCurrency,
    currencyConversionMode,
    rates,
    roundingMode,
    spreadPercent,
  } = useAdminStoreCurrency(defaultCurrency)

  const effectiveCurrency = defaultCurrency || storeDefaultCurrency || 'USD'

  const display = resolveAdminProductPriceDisplay(
    rowData,
    effectiveCurrency,
    cellData,
    { currencyConversionMode, rates, roundingMode, spreadPercent },
  )

  if (display.status === 'empty' || display.status === 'fallback') {
    return <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
  }

  if (display.status === 'converted') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
        <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--theme-text)' }}>
          {display.formattedPrice}
        </span>
        {display.formattedCompareAt && (
          <>
            <span style={{ fontSize: '11px', textDecoration: 'line-through', color: '#94a3b8' }}>
              {display.formattedCompareAt}
            </span>
            {display.discountPercent > 0 && (
              <span
                style={{
                  fontSize: '10px',
                  padding: '1px 4px',
                  borderRadius: '4px',
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  color: '#ef4444',
                  fontWeight: 700,
                }}
              >
                -{display.discountPercent}%
              </span>
            )}
          </>
        )}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
      <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--theme-text)' }}>
        {display.formattedPrice}
      </span>
      {display.formattedCompareAt && (
        <>
          <span style={{ fontSize: '11px', textDecoration: 'line-through', color: '#94a3b8' }}>
            {display.formattedCompareAt}
          </span>
          {display.discountPercent > 0 && (
            <span
              style={{
                fontSize: '10px',
                padding: '1px 4px',
                borderRadius: '4px',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                color: '#ef4444',
                fontWeight: 700,
              }}
            >
              -{display.discountPercent}%
            </span>
          )}
        </>
      )}
    </div>
  )
}

export default ProductPriceCell

