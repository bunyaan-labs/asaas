import type { Field } from 'payload'
import type { VoucherCurrencyBalance, Voucher } from '../types'

/**
 * Supported currencies for voucher per-currency values.
 *
 * This is a subset of the full Asaas currency list, focusing on the most common currencies.
 * The Marketing plugin doesn't depend on Asaas directly, so we maintain our own list.
 */
export const VOUCHER_CURRENCIES = [
  { code: 'USD', label: 'US Dollar', labelAr: 'دولار أمريكي', symbol: '$' },
  { code: 'EUR', label: 'Euro', labelAr: 'يورو', symbol: '€' },
  { code: 'GBP', label: 'British Pound', labelAr: 'جنيه إسترليني', symbol: '£' },
  { code: 'SAR', label: 'Saudi Riyal', labelAr: 'ريال سعودي', symbol: 'ر.س' },
  { code: 'AED', label: 'UAE Dirham', labelAr: 'درهم إماراتي', symbol: 'د.إ' },
  { code: 'KWD', label: 'Kuwaiti Dinar', labelAr: 'دينار كويتي', symbol: 'د.ك' },
  { code: 'QAR', label: 'Qatari Riyal', labelAr: 'ريال قطري', symbol: 'ر.ق' },
  { code: 'BHD', label: 'Bahraini Dinar', labelAr: 'دينار بحريني', symbol: 'د.ب' },
  { code: 'OMR', label: 'Omani Rial', labelAr: 'ريال عماني', symbol: 'ر.ع' },
  { code: 'JOD', label: 'Jordanian Dinar', labelAr: 'دينار أردني', symbol: 'د.أ' },
  { code: 'EGP', label: 'Egyptian Pound', labelAr: 'جنيه مصري', symbol: 'ج.م' },
  { code: 'CAD', label: 'Canadian Dollar', labelAr: 'دولار كندي', symbol: 'CA$' },
  { code: 'AUD', label: 'Australian Dollar', labelAr: 'دولار أسترالي', symbol: 'A$' },
  { code: 'JPY', label: 'Japanese Yen', labelAr: 'ين ياباني', symbol: '¥' },
  { code: 'TRY', label: 'Turkish Lira', labelAr: 'ليرة تركية', symbol: '₺' },
  { code: 'CHF', label: 'Swiss Franc', labelAr: 'فرنك سويسري', symbol: 'CHF' },
  { code: 'CNY', label: 'Chinese Yuan', labelAr: 'يوان صيني', symbol: '¥' },
  { code: 'SEK', label: 'Swedish Krona', labelAr: 'كرونة سويدية', symbol: 'kr' },
  { code: 'NZD', label: 'New Zealand Dollar', labelAr: 'دولار نيوزيلندي', symbol: 'NZ$' },
  { code: 'SGD', label: 'Singapore Dollar', labelAr: 'دولار سنغافوري', symbol: 'S$' },
  { code: 'HKD', label: 'Hong Kong Dollar', labelAr: 'دولار هونغ كونغ', symbol: 'HK$' },
  { code: 'NOK', label: 'Norwegian Krone', labelAr: 'كرونة نرويجية', symbol: 'kr' },
  { code: 'KRW', label: 'South Korean Won', labelAr: 'وون كوري جنوبي', symbol: '₩' },
  { code: 'INR', label: 'Indian Rupee', labelAr: 'روبية هندية', symbol: '₹' },
  { code: 'RUB', label: 'Russian Ruble', labelAr: 'روبل روسي', symbol: '₽' },
  { code: 'ZAR', label: 'South African Rand', labelAr: 'راند جنوب أفريقي', symbol: 'R' },
  { code: 'BRL', label: 'Brazilian Real', labelAr: 'ريال برازيلي', symbol: 'R$' },
  { code: 'MXN', label: 'Mexican Peso', labelAr: 'بيزو مكسيكي', symbol: 'MX$' },
  { code: 'DKK', label: 'Danish Krone', labelAr: 'كرونة دنماركية', symbol: 'kr' },
  { code: 'MYR', label: 'Malaysian Ringgit', labelAr: 'رينغيت ماليزي', symbol: 'RM' },
  { code: 'IDR', label: 'Indonesian Rupiah', labelAr: 'روبية إندونيسية', symbol: 'Rp' },
] as const

export type VoucherCurrency = (typeof VOUCHER_CURRENCIES)[number]['code']

/**
 * Localized labels for the multi-currency voucher fields.
 */
export const voucherCurrencyLocales = {
  guidanceTitle: {
    en: 'Multi-Currency Voucher Configuration',
    ar: 'إعداد القسيمة متعددة العملات',
  },
  guidanceMessage: {
    en: `Select the currencies this voucher should support and enter initial values for each.

• After creation, currencies and initial values cannot be changed
• When redeemed, all currency balances are updated proportionally using current exchange rates
• A currency becomes unavailable when its balance reaches zero or negative
• The voucher is fully exhausted only when ALL currencies have zero or negative balance`,
    ar: `اختر العملات التي يجب أن تدعمها هذه القسيمة وأدخل القيم الأولية لكل منها.

• بعد الإنشاء، لا يمكن تغيير العملات أو القيم الأولية
• عند الاستخدام، يتم تحديث أرصدة جميع العملات بشكل متناسب باستخدام أسعار الصرف الحالية
• تصبح العملة غير متاحة عندما يصل رصيدها إلى صفر أو أقل
• تُستنفد القسيمة بالكامل فقط عندما يكون رصيد جميع العملات صفراً أو سالباً`,
  },
  currenciesLabel: {
    en: 'Supported Currencies',
    ar: 'العملات المدعومة',
  },
  currenciesDescription: {
    en: 'Configure the currencies and values this voucher supports. Each currency has independent balance tracking.',
    ar: 'قم بتكوين العملات والقيم التي تدعمها هذه القسيمة. كل عملة لها تتبع رصيد مستقل.',
  },
  currencyLabel: {
    en: 'Currency',
    ar: 'العملة',
  },
  initialValueLabel: {
    en: 'Initial Value',
    ar: 'القيمة الأولية',
  },
  initialValueDescription: {
    en: 'The starting value for this currency. Cannot be changed after creation.',
    ar: 'القيمة البدائية لهذه العملة. لا يمكن تغييرها بعد الإنشاء.',
  },
  remainingBalanceLabel: {
    en: 'Remaining Balance',
    ar: 'الرصيد المتبقي',
  },
  remainingBalanceDescription: {
    en: 'Current balance. Can become negative due to exchange rate fluctuations.',
    ar: 'الرصيد الحالي. قد يصبح سالباً بسبب تقلبات أسعار الصرف.',
  },
}

export interface VoucherCurrenciesArrayFieldOptions {
  /** Subset of currencies to include. Defaults to all. */
  currencies?: readonly { code: string; label: string; labelAr?: string; symbol: string }[]
}

/**
 * Generates the currencies array field for vouchers.
 *
 * Creates a `currencies` array field where each entry contains:
 * - currency: select field with available currencies
 * - initialValue: number field for starting value
 * - remainingBalance: number field (read-only) for current balance
 *
 * This replaces the old `valueInXXX` field approach with a proper
 * per-currency balance tracking system.
 */
export function voucherCurrenciesArrayField(
  options: VoucherCurrenciesArrayFieldOptions = {},
): Field {
  const { currencies = VOUCHER_CURRENCIES } = options

  const currencyOptions = currencies.map((c) => ({
    label: `${c.label} (${c.code})`,
    value: c.code,
  }))

  return {
    name: 'currencies',
    type: 'array',
    label: voucherCurrencyLocales.currenciesLabel,
    required: true,
    minRows: 1,
    admin: {
      description: voucherCurrencyLocales.currenciesDescription,
      initCollapsed: false,
    },
    validate: (value: unknown) => {
      if (!Array.isArray(value) || value.length === 0) {
        return 'At least one currency must be configured with an initial value.'
      }

      // Check for duplicate currencies
      const currencyCodes = value.map((v: any) => v?.currency).filter(Boolean)
      const uniqueCodes = new Set(currencyCodes)
      if (currencyCodes.length !== uniqueCodes.size) {
        return 'Each currency can only be added once.'
      }

      // Check each entry has valid values
      for (const entry of value as any[]) {
        if (!entry?.currency) {
          return 'Each entry must have a currency selected.'
        }
        if (typeof entry?.initialValue !== 'number' || entry.initialValue <= 0) {
          return 'Each currency must have an initial value greater than zero.'
        }
      }

      return true
    },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'currency',
            type: 'select',
            label: voucherCurrencyLocales.currencyLabel,
            required: true,
            options: currencyOptions,
            admin: {
              width: '33%',
            },
          },
          {
            name: 'initialValue',
            type: 'number',
            label: voucherCurrencyLocales.initialValueLabel,
            required: true,
            min: 0.01,
            admin: {
              width: '33%',
              description: voucherCurrencyLocales.initialValueDescription,
              step: 0.01,
            },
            validate: (value: unknown) => {
              if (typeof value !== 'number' || !Number.isFinite(value)) {
                return 'Initial value is required.'
              }
              if (value <= 0) {
                return 'Initial value must be greater than zero.'
              }
              return true
            },
          },
          {
            name: 'remainingBalance',
            type: 'number',
            label: voucherCurrencyLocales.remainingBalanceLabel,
            admin: {
              width: '33%',
              description: voucherCurrencyLocales.remainingBalanceDescription,
              readOnly: true,
            },
          },
        ],
      },
    ],
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Gets the balance for a specific currency from a voucher's currencies array.
 *
 * @param voucher - The voucher document
 * @param currency - The currency code (e.g., 'USD', 'GBP')
 * @returns The currency balance entry or undefined if not found
 */
export function getVoucherCurrencyBalance(
  voucher: { currencies?: VoucherCurrencyBalance[] },
  currency: string,
): VoucherCurrencyBalance | undefined {
  if (!voucher.currencies || !Array.isArray(voucher.currencies)) {
    return undefined
  }

  const normalizedCurrency = currency.trim().toUpperCase()
  return voucher.currencies.find(
    (c) => c.currency && c.currency.toUpperCase() === normalizedCurrency,
  )
}

/**
 * Checks if a voucher has positive balance for a specific currency.
 *
 * @param voucher - The voucher document
 * @param currency - The currency code
 * @returns True if the currency exists and has remaining balance > 0
 */
export function hasPositiveBalance(
  voucher: { currencies?: VoucherCurrencyBalance[] },
  currency: string,
): boolean {
  const balance = getVoucherCurrencyBalance(voucher, currency)
  return balance !== undefined && balance.remainingBalance > 0
}

/**
 * Checks if a voucher is fully exhausted (all currencies have balance <= 0).
 *
 * @param voucher - The voucher document
 * @returns True if all currencies have balance <= 0
 */
export function isVoucherExhausted(voucher: { currencies?: VoucherCurrencyBalance[] }): boolean {
  if (
    !voucher.currencies ||
    !Array.isArray(voucher.currencies) ||
    voucher.currencies.length === 0
  ) {
    return true
  }

  return voucher.currencies.every((c) => c.remainingBalance <= 0)
}

/**
 * Gets all currencies with positive balance from a voucher.
 *
 * @param voucher - The voucher document
 * @returns Array of currency codes with positive balance
 */
export function getAvailableCurrencies(voucher: {
  currencies?: VoucherCurrencyBalance[]
}): string[] {
  if (!voucher.currencies || !Array.isArray(voucher.currencies)) {
    return []
  }

  return voucher.currencies.filter((c) => c.remainingBalance > 0).map((c) => c.currency)
}

/**
 * Creates a balances snapshot from a voucher's currencies array.
 *
 * @param currencies - The voucher's currencies array
 * @returns A snapshot mapping currency codes to remaining balances
 */
export function createBalancesSnapshot(
  currencies: VoucherCurrencyBalance[],
): Record<string, number> {
  const snapshot: Record<string, number> = {}
  for (const entry of currencies) {
    if (entry.currency) {
      snapshot[entry.currency] = entry.remainingBalance
    }
  }
  return snapshot
}

// ═══════════════════════════════════════════════════════════════════════════
// BACKWARD COMPATIBILITY (DEPRECATED)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @deprecated Use `voucherCurrenciesArrayField()` instead.
 * This function is kept for backward compatibility but will be removed in a future version.
 */
export function voucherCurrencyValueFields(): Field[] {
  console.warn(
    '[DEPRECATED] voucherCurrencyValueFields() is deprecated. Use voucherCurrenciesArrayField() instead.',
  )
  return [voucherCurrenciesArrayField()]
}

/**
 * @deprecated Legacy function - no longer needed with the new currencies array structure.
 */
export function getVoucherValueFieldName(currency: string): string {
  console.warn(
    '[DEPRECATED] getVoucherValueFieldName() is deprecated. Use getVoucherCurrencyBalance() instead.',
  )
  return `valueIn${currency.toUpperCase()}`
}

export interface VoucherCurrencyFieldsOptions {
  wrapInCollapsible?: boolean
  initCollapsed?: boolean
  currencies?: readonly { code: string; label: string; symbol: string }[]
}
