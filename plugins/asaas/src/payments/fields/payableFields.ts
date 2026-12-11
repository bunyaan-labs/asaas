import type { Field, FieldAccess } from 'payload'
import { getRoleChecks } from '../../auth/roleChecks'
import { asaasEcommerceCurrencies, type AsaasCurrency } from '../../core/static/currencies'
import { validateNonNegativeNumber } from '../../core/utils/validations'

/**
 * Field-level write access guard for money & pricing fields (`docs/money-contract.md` & Plan §13.6 D6).
 *
 * - Authenticated **Admin** and **Editor** users may author pricing in Payload Admin / REST / GraphQL.
 * - Server-side Local API calls (`payload.create` / `payload.update`) default to `overrideAccess: true`
 *   and continue to work unimpeded for webhooks, migrations, and seeders.
 * - Anonymous visitors and regular `'member'` customers are strictly blocked from writing or
 *   tampering with money fields when `overrideAccess: false` (REST, GraphQL, or user-scoped actions).
 */
export const canWriteMoneyField: FieldAccess = ({ req }) => {
  const user = req?.user
  if (!user) return false
  const roleChecks = getRoleChecks()
  return Boolean(roleChecks.isAdmin(user) || roleChecks.isEditor(user))
}

export const moneyFieldAccess = {
  create: canWriteMoneyField,
  update: canWriteMoneyField,
}

export interface CurrencyPricingFieldsOptions {
  /** Include `compareAtPriceIn<CUR>` strikethrough price fields alongside `priceIn<CUR>`. Defaults to `true`. */
  hasCompareAtPrice?: boolean
  /** Restrict generated triads to a subset of currencies. Defaults to all 31 `asaasEcommerceCurrencies`. */
  currencies?: readonly AsaasCurrency[]
  /** Wrap the per-currency groups inside a presentational `collapsible` layout block. Defaults to `false`. */
  wrapInCollapsible?: boolean
  /** Custom collapsible label when `wrapInCollapsible` is `true`. */
  collapsibleLabel?: string | Record<string, string>
  /** Whether the collapsible starts collapsed in Payload Admin. Defaults to `false`. */
  initCollapsed?: boolean
  /** Optional Payload admin visibility condition applied to each generated currency group. */
  adminCondition?: (data: any, siblingData: any) => boolean
}

export interface PayableFieldsOptions {
  /** Default value for the `requiresShipping` checkbox. Defaults to `false` (digital / non-physical). */
  defaultRequiresShipping?: boolean
  /** Default value for the `taxable` checkbox. Defaults to `true`. */
  defaultTaxable?: boolean
  /** Include `compareAtPriceIn<CUR>` strikethrough price fields. Defaults to `true`. */
  hasCompareAtPrice?: boolean
  /**
   * Include the `storePrice` UI list-column (`ProductPriceCell`) that dynamically displays the
   * active store currency price in Payload Admin list views. Defaults to `true`.
   */
  includeStorePriceColumn?: boolean
  /**
   * Generate the canonical 31-currency triad (`priceIn<CUR>`, `compareAtPriceIn<CUR>`, `priceIn<CUR>Enabled`).
   * Set to `false` only for Pattern A collections that define their own scalar `price` + `currencyField()`.
   * Defaults to `true`.
   */
  includePricingTriad?: boolean
  /**
   * Wrap the 31 per-currency triad rows in a clean collapsible section in Payload Admin.
   * Because Payload `collapsible` is purely presentational, all `priceIn<CUR>` fields remain top-level.
   * Defaults to `true`.
   */
  wrapPricingInCollapsible?: boolean
  /** Whether the Multi-Currency Pricing collapsible starts collapsed. Defaults to `false`. */
  initCollapsed?: boolean
}

/**
 * Builds the `forceSelect` map for all 31 currency triad fields so Payload Admin list views
 * always fetch `priceIn<CUR>`, `compareAtPriceIn<CUR>`, and `priceIn<CUR>Enabled` for `ProductPriceCell`.
 */
export function buildCurrencyTriadForceSelect(options?: {
  hasCompareAtPrice?: boolean
  currencies?: readonly AsaasCurrency[]
}): Record<string, true> {
  const includeCompareAt = options?.hasCompareAtPrice !== false
  const list = options?.currencies ?? asaasEcommerceCurrencies
  const forceSelect: Record<string, true> = {}

  for (const cur of list) {
    const code = cur.code.toUpperCase()
    forceSelect[`priceIn${code}`] = true
    forceSelect[`priceIn${code}Enabled`] = true
    if (includeCompareAt) {
      forceSelect[`compareAtPriceIn${code}`] = true
    }
  }

  return forceSelect
}

/**
 * Reusable generator producing the canonical Asaas per-currency smallest-unit triad
 * (`priceIn<CUR>`, `compareAtPriceIn<CUR>`, `priceIn<CUR>Enabled`) across all 31 ISO 4217 currencies.
 *
 * Uses `@payloadcms/plugin-ecommerce/rsc#PriceInput` and `@payloadcms/plugin-ecommerce/client#PriceCell`
 * so admins enter human-readable major amounts (e.g. `29.99`) while Payload persists integer smallest
 * units (`2999`) identically to `products` and `variants`.
 */
export function currencyPricingFields(options: CurrencyPricingFieldsOptions = {}): Field[] {
  const {
    hasCompareAtPrice = true,
    currencies = asaasEcommerceCurrencies,
    wrapInCollapsible = false,
    collapsibleLabel = {
      en: 'Multi-Currency Pricing',
      ar: 'التسعير متعدد العملات',
    },
    initCollapsed = false,
    adminCondition,
  } = options

  const defaultCurrency = (
    process.env['ASAAS_DEFAULT_CURRENCY'] ||
    process.env['DEFAULT_CURRENCY'] ||
    'USD'
  ).toUpperCase()

  const currenciesConfig = {
    defaultCurrency,
    supportedCurrencies: [...currencies],
  }

  const triadGroups: Field[] = currencies.map((currency) => {
    const code = currency.code.toUpperCase()
    const enabledFieldName = `priceIn${code}Enabled`
    const priceFieldName = `priceIn${code}`
    const compareAtFieldName = `compareAtPriceIn${code}`

    const rowFields: Field[] = [
      {
        name: enabledFieldName,
        type: 'checkbox',
        defaultValue: false,
        label: `Enable ${code}`,
        access: moneyFieldAccess,
        admin: {
          style: {
            alignSelf: 'center',
            flex: '0 0 auto',
            marginRight: '1rem',
          },
        },
      },
      {
        name: priceFieldName,
        type: 'number',
        min: 0,
        validate: validateNonNegativeNumber(`Selling Price in ${code}`),
        label: `Selling Price in ${code} (${currency.symbol})`,
        access: moneyFieldAccess,
        admin: {
          width: hasCompareAtPrice ? '42%' : '84%',
          description: `Active price charged to customers (${currency.symbol})`,
          condition: (_: any, siblingData: any) => Boolean(siblingData?.[enabledFieldName]),
          components: {
            Cell: {
              clientProps: {
                currenciesConfig,
                currency,
              },
              path: '@payloadcms/plugin-ecommerce/client#PriceCell',
            },
            Field: {
              clientProps: {
                currenciesConfig,
                currency,
              },
              path: '@payloadcms/plugin-ecommerce/rsc#PriceInput',
            },
          },
        },
      },
    ]

    if (hasCompareAtPrice) {
      rowFields.push({
        name: compareAtFieldName,
        type: 'number',
        min: 0,
        validate: validateNonNegativeNumber(`Compare-at Price in ${code}`),
        label: `Original / List Price in ${code} (${currency.symbol})`,
        access: moneyFieldAccess,
        admin: {
          width: '42%',
          description:
            'Original price (before discount). Set higher than selling price for strikethrough badge.',
          condition: (_: any, siblingData: any) => Boolean(siblingData?.[enabledFieldName]),
          components: {
            Cell: {
              clientProps: {
                currenciesConfig,
                currency,
              },
              path: '@payloadcms/plugin-ecommerce/client#PriceCell',
            },
            Field: {
              clientProps: {
                currenciesConfig,
                currency,
              },
              path: '@payloadcms/plugin-ecommerce/rsc#PriceInput',
            },
          },
        },
      })
    }

    return {
      type: 'group',
      admin: {
        description: `${currency.label} (${code}) Pricing`,
        ...(adminCondition ? { condition: adminCondition } : {}),
      },
      fields: [
        {
          type: 'row',
          fields: rowFields,
        },
      ],
    } as Field
  })

  if (!wrapInCollapsible) {
    return triadGroups
  }

  return [
    {
      type: 'collapsible',
      label: collapsibleLabel,
      admin: {
        initCollapsed,
      },
      fields: triadGroups,
    },
  ]
}

/**
 * Drop-in Payload field factory equipping any custom collection (e.g. `courses`, `events`,
 * `memberships`) with Asaas's canonical 31-currency smallest-unit pricing triad, dynamic
 * `storePrice` Admin list column, and checkout fulfillment flags (`requiresShipping`, `taxable`).
 */
export function payableFields(options: PayableFieldsOptions = {}): Field[] {
  const {
    defaultRequiresShipping = false,
    defaultTaxable = true,
    hasCompareAtPrice = true,
    includeStorePriceColumn = true,
    includePricingTriad = true,
    wrapPricingInCollapsible = true,
    initCollapsed = false,
  } = options

  const fields: Field[] = []

  if (includePricingTriad && includeStorePriceColumn) {
    fields.push({
      name: 'storePrice',
      type: 'ui',
      label: { en: 'Price', ar: 'السعر' },
      admin: {
        disableListColumn: false,
        components: {
          Field: '@bunyaan/asaas/admin/ProductPriceCell#ProductPriceSummaryField',
          Cell: '@bunyaan/asaas/admin/ProductPriceCell#ProductPriceCell',
        },
      },
    })
  }

  fields.push({
    type: 'row',
    fields: [
      {
        name: 'shippable',
        type: 'checkbox',
        defaultValue: defaultRequiresShipping,
        access: moneyFieldAccess,
        label: {
          en: 'Shippable Item (Requires Physical Delivery)',
          ar: 'عنصر قابل للشحن (يتطلب توصيلاً فعلياً)',
        },
        admin: {
          width: '50%',
          description: {
            en: 'Enable only if checkout must collect a delivery address and shipping rate for this item.',
            ar: 'فعّل هذا الخيار فقط إذا كان العنصر يتطلب عنوان توصيل وحساب تكلفة الشحن.',
          },
        },
      },
      {
        name: 'requiresShipping',
        type: 'checkbox',
        defaultValue: defaultRequiresShipping,
        access: moneyFieldAccess,
        admin: {
          hidden: true,
        },
        hooks: {
          beforeValidate: [
            ({ value, siblingData }) => {
              if (typeof siblingData?.shippable === 'boolean') {
                return siblingData.shippable
              }
              return value
            },
          ],
        },
      },
      {
        name: 'taxable',
        type: 'checkbox',
        defaultValue: defaultTaxable,
        access: moneyFieldAccess,
        label: {
          en: 'Taxable Item',
          ar: 'خاضع للضريبة',
        },
        admin: {
          width: '50%',
          description: {
            en: 'Apply store tax rules to this item at checkout.',
            ar: 'تطبيق قواعد الضرائب الخاصة بالمتجر على هذا العنصر عند الدفع.',
          },
        },
      },
    ],
  })

  if (includePricingTriad) {
    fields.push(
      ...currencyPricingFields({
        hasCompareAtPrice,
        wrapInCollapsible: wrapPricingInCollapsible,
        initCollapsed,
      }),
    )
  }

  return fields
}

