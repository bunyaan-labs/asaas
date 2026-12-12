/**
 * Order Tax Service
 *
 * Functions to calculate and prepare tax data for orders.
 * This service bridges the tax calculation engine with order processing.
 *
 * @example
 * ```ts
 * import { prepareOrderTaxData, calculateOrderTax } from '@bunyaan/asaas/tax'
 *
 * // During checkout
 * const taxData = await prepareOrderTaxData({
 *   items: cartItems,
 *   shippingCost: 500,
 *   currency: 'GBP',
 *   shippingAddress: address,
 *   customer: user,
 *   payload,
 * })
 *
 * // Store taxData on the order
 * await payload.create({
 *   collection: 'orders',
 *   data: { ...orderData, taxData },
 * })
 * ```
 */

import type { Payload } from 'payload'
import type {
  TaxSettings,
  TaxAddress,
  TaxableItem,
  TaxCustomer,
  TaxCalculationContext,
  TaxCalculationResult,
  TaxLineItem,
  OrderTaxData,
  TaxPluginOptions,
} from '../types'
import { getTaxSettings } from './getTaxSettings'
import { calculateTax, checkTaxExemption } from './calculateTax'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Input for preparing order tax data.
 */
export interface PrepareOrderTaxInput {
  /** Cart/order items */
  items: TaxableItem[]
  /** Shipping cost in smallest currency unit */
  shippingCost?: number
  /** Currency code */
  currency: string
  /** Shipping address */
  shippingAddress?: TaxAddress | null
  /** Billing address */
  billingAddress?: TaxAddress | null
  /** Customer information */
  customer?: TaxCustomer | null
  /** Payload instance */
  payload: Payload
  /** Plugin options for custom behavior */
  pluginOptions?: TaxPluginOptions
  /** Pre-fetched tax settings (optional, will be fetched if not provided) */
  settings?: TaxSettings
}

/**
 * Complete order tax data ready to be stored.
 */
export interface OrderTaxSnapshot {
  /** Whether tax was enabled */
  taxEnabled: boolean
  /** Calculation mode used */
  taxCalculationMode: 'inclusive' | 'exclusive'
  /** Total tax amount in smallest currency unit */
  totalTaxAmount: number
  /** Tax on shipping specifically */
  shippingTaxAmount: number
  /** Effective combined tax rate */
  effectiveRate: number
  /** Tax breakdown lines */
  taxBreakdown: Array<{
    name: string
    rate: number
    taxableAmount: number
    taxAmount: number
    isShipping: boolean
  }>
  /** Business tax ID (snapshot) */
  businessTaxId: string | null
  /** Tax ID label */
  taxIdLabel: string | null
  /** Whether customer was exempt */
  customerExempt: boolean
  /** Exemption reason if applicable */
  exemptionReason: string | null
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculate tax for an order and return the full result.
 *
 * @param input - Tax calculation input
 * @returns Tax calculation result
 *
 * @example
 * ```ts
 * const result = await calculateOrderTax({
 *   items: [
 *     { id: '1', name: 'Product', quantity: 2, unitPrice: 1000, totalPrice: 2000 }
 *   ],
 *   shippingCost: 500,
 *   currency: 'GBP',
 *   payload,
 * })
 *
 * console.log(result.totalTaxAmount) // Tax in pence
 * ```
 */
export async function calculateOrderTax(
  input: PrepareOrderTaxInput,
): Promise<TaxCalculationResult> {
  const {
    items,
    shippingCost,
    currency,
    shippingAddress,
    billingAddress,
    customer,
    payload,
    pluginOptions,
    settings: preloadedSettings,
  } = input

  // Get tax settings
  const settings = preloadedSettings ?? (await getTaxSettings(payload))

  // Build calculation context
  const context: TaxCalculationContext = {
    items,
    shippingCost,
    currency,
    shippingAddress,
    billingAddress,
    customer,
    settings,
    payload,
  }

  // Calculate tax
  return calculateTax(context, pluginOptions)
}

/**
 * Prepare complete tax data snapshot for storing on an order.
 *
 * This function calculates tax and formats it for order storage,
 * including business tax ID and exemption information.
 *
 * @param input - Tax calculation input
 * @returns Order tax snapshot ready for storage
 *
 * @example
 * ```ts
 * const taxData = await prepareOrderTaxData({
 *   items: cartItems,
 *   shippingCost: 500,
 *   currency: 'GBP',
 *   shippingAddress,
 *   customer,
 *   payload,
 * })
 *
 * // Store on order
 * order.taxData = taxData
 * ```
 */
export async function prepareOrderTaxData(input: PrepareOrderTaxInput): Promise<OrderTaxSnapshot> {
  const {
    items,
    shippingCost,
    currency,
    shippingAddress,
    billingAddress,
    customer,
    payload,
    pluginOptions,
    settings: preloadedSettings,
  } = input

  // Get tax settings
  const settings = preloadedSettings ?? (await getTaxSettings(payload))

  // If tax is disabled, return minimal data
  if (!settings.taxEnabled) {
    return {
      taxEnabled: false,
      taxCalculationMode: settings.taxCalculationMode ?? 'exclusive',
      totalTaxAmount: 0,
      shippingTaxAmount: 0,
      effectiveRate: 0,
      taxBreakdown: [],
      businessTaxId: null,
      taxIdLabel: null,
      customerExempt: false,
      exemptionReason: null,
    }
  }

  // Build calculation context
  const context: TaxCalculationContext = {
    items,
    shippingCost,
    currency,
    shippingAddress,
    billingAddress,
    customer,
    settings,
    payload,
  }

  // Check exemption status
  const exemption = checkTaxExemption(context)

  // Calculate tax
  const result = await calculateTax(context, pluginOptions)

  // Format tax breakdown for storage
  const taxBreakdown = result.taxLines.map((line) => ({
    name: line.name,
    rate: line.rate,
    taxableAmount: line.taxableAmount,
    taxAmount: line.taxAmount,
    isShipping: line.isShipping ?? false,
  }))

  return {
    taxEnabled: true,
    taxCalculationMode: settings.taxCalculationMode ?? 'exclusive',
    totalTaxAmount: result.totalTaxAmount,
    shippingTaxAmount: result.shippingTaxAmount ?? 0,
    effectiveRate: result.effectiveRate ?? 0,
    taxBreakdown,
    businessTaxId: settings.displayTaxIdOnInvoices ? (settings.businessTaxId ?? null) : null,
    taxIdLabel: settings.displayTaxIdOnInvoices ? (settings.taxIdLabel ?? null) : null,
    customerExempt: exemption.exempt,
    exemptionReason: exemption.exempt ? (exemption.reason ?? null) : null,
  }
}

/**
 * Convert order items to taxable items for calculation.
 *
 * @param orderItems - Order items from the order document
 * @param options - Conversion options
 * @returns Array of taxable items
 *
 * @example
 * ```ts
 * const taxableItems = convertOrderItemsToTaxable(order.items, {
 *   getTaxClass: (item) => item.product?.taxClass ?? 'standard',
 *   getProductType: (item) => item.product?.productType ?? 'physical',
 * })
 * ```
 */
export function convertOrderItemsToTaxable<T extends Record<string, unknown>>(
  orderItems: T[],
  options?: {
    /** Get item ID */
    getId?: (item: T) => string
    /** Get item name */
    getName?: (item: T) => string
    /** Get quantity */
    getQuantity?: (item: T) => number
    /** Get unit price in smallest currency unit */
    getUnitPrice?: (item: T) => number
    /** Get total price in smallest currency unit */
    getTotalPrice?: (item: T) => number
    /** Get tax class */
    getTaxClass?: (item: T) => string | null | undefined
    /** Check if tax exempt */
    getIsTaxExempt?: (item: T) => boolean
    /** Get product type */
    getProductType?: (item: T) => 'physical' | 'digital' | 'service'
    /** Get SKU */
    getSku?: (item: T) => string | null | undefined
  },
): TaxableItem[] {
  const {
    getId = (item: T) => String((item as Record<string, unknown>).id ?? ''),
    getName = (item: T) =>
      String(
        (item as Record<string, unknown>).name ?? (item as Record<string, unknown>).title ?? 'Item',
      ),
    getQuantity = (item: T) => Number((item as Record<string, unknown>).quantity ?? 1),
    getUnitPrice = (item: T) =>
      Number(
        (item as Record<string, unknown>).unitPrice ?? (item as Record<string, unknown>).price ?? 0,
      ),
    getTotalPrice = (item: T) => {
      const qty = getQuantity(item)
      const unitPrice = getUnitPrice(item)
      return Number(
        (item as Record<string, unknown>).totalPrice ??
          (item as Record<string, unknown>).total ??
          unitPrice * qty,
      )
    },
    getTaxClass = (item: T) => {
      const record = item as Record<string, unknown>
      const tax = record.tax as Record<string, unknown> | undefined
      return (record.taxClass as string | null) ?? (tax?.taxClass as string | null) ?? null
    },
    getIsTaxExempt = (item: T) => {
      const record = item as Record<string, unknown>
      const tax = record.tax as Record<string, unknown> | undefined
      if (record.taxExempt) return true
      if (tax?.taxStatus === 'exempt') return true
      return false
    },
    getProductType = (item: T) => {
      const record = item as Record<string, unknown>
      const tax = record.tax as Record<string, unknown> | undefined
      return (
        (record.productType as 'physical' | 'digital' | 'service') ??
        (tax?.productType as 'physical' | 'digital' | 'service') ??
        'physical'
      )
    },
    getSku = (item: T) => ((item as Record<string, unknown>).sku as string | null) ?? null,
  } = options ?? {}

  return orderItems.map((item) => ({
    id: getId(item),
    name: getName(item),
    quantity: getQuantity(item),
    unitPrice: getUnitPrice(item),
    totalPrice: getTotalPrice(item),
    taxClass: getTaxClass(item),
    taxExempt: getIsTaxExempt(item),
    productType: getProductType(item),
    sku: getSku(item),
  }))
}

/**
 * Convert customer data to tax customer format.
 *
 * @param user - User/customer object
 * @param options - Conversion options
 * @returns Tax customer object
 */
export function convertToTaxCustomer<T extends Record<string, unknown>>(
  user: T | null | undefined,
  options?: {
    getId?: (user: T) => string
    getEmail?: (user: T) => string | null
    getIsTaxExempt?: (user: T) => boolean
    getTaxExemptionNumber?: (user: T) => string | null
    getRoles?: (user: T) => string[]
  },
): TaxCustomer | null {
  if (!user) return null

  const {
    getId = (u: T) => String((u as Record<string, unknown>).id ?? ''),
    getEmail = (u: T) => ((u as Record<string, unknown>).email as string | null) ?? null,
    getIsTaxExempt = (u: T) => Boolean((u as Record<string, unknown>).taxExempt),
    getTaxExemptionNumber = (u: T) => {
      const record = u as Record<string, unknown>
      return (
        (record.taxExemptionNumber as string | null) ?? (record.vatNumber as string | null) ?? null
      )
    },
    getRoles = (u: T) => {
      const record = u as Record<string, unknown>
      const role = record.role
      const roles = record.roles
      if (Array.isArray(roles)) return roles as string[]
      if (typeof role === 'string') return [role]
      return []
    },
  } = options ?? {}

  return {
    id: getId(user),
    email: getEmail(user),
    taxExempt: getIsTaxExempt(user),
    taxExemptionNumber: getTaxExemptionNumber(user),
    roles: getRoles(user),
  }
}

/**
 * Convert address data to tax address format.
 *
 * @param address - Address object
 * @returns Tax address object
 */
export function convertToTaxAddress<T extends Record<string, unknown>>(
  address: T | null | undefined,
): TaxAddress | null {
  if (!address) return null

  return {
    country: (address as any).country ?? (address as any).countryCode ?? null,
    state: (address as any).state ?? (address as any).region ?? (address as any).province ?? null,
    city: (address as any).city ?? null,
    postalCode:
      (address as any).postalCode ??
      (address as any).postcode ??
      (address as any).zipCode ??
      (address as any).zip ??
      null,
    line1: (address as any).line1 ?? (address as any).address1 ?? (address as any).street ?? null,
    line2: (address as any).line2 ?? (address as any).address2 ?? null,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Order Hooks
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create a beforeChange hook to calculate tax on order creation/update.
 *
 * @param options - Hook configuration
 * @returns Payload beforeChange hook function
 *
 * @example
 * ```ts
 * // In your orders collection
 * const Orders: CollectionConfig = {
 *   slug: 'orders',
 *   hooks: {
 *     beforeChange: [
 *       createOrderTaxHook({
 *         getItems: (data) => data.items,
 *         getShippingCost: (data) => data.shippingCost,
 *       }),
 *     ],
 *   },
 * }
 * ```
 */
export function createOrderTaxHook<TData extends Record<string, unknown>>(options: {
  /** Extract items from order data */
  getItems: (data: TData) => unknown[]
  /** Extract shipping cost */
  getShippingCost?: (data: TData) => number | undefined
  /** Extract currency */
  getCurrency?: (data: TData) => string
  /** Extract shipping address */
  getShippingAddress?: (data: TData) => unknown | null
  /** Extract billing address */
  getBillingAddress?: (data: TData) => unknown | null
  /** Extract customer */
  getCustomer?: (data: TData, req: { user?: unknown }) => unknown | null
  /** Convert items to taxable format */
  itemConverter?: (items: unknown[]) => TaxableItem[]
  /** Plugin options */
  pluginOptions?: TaxPluginOptions
  /** Field name to store tax data */
  taxDataField?: string
  /** Skip tax calculation if condition is met */
  skipIf?: (data: TData, operation: 'create' | 'update') => boolean
}): (args: {
  data: TData
  req: { payload: Payload; user?: unknown }
  operation: 'create' | 'update'
}) => Promise<TData> {
  const {
    getItems,
    getShippingCost = () => undefined,
    getCurrency = () => 'GBP',
    getShippingAddress = () => null,
    getBillingAddress = () => null,
    getCustomer = (_, req) => req.user ?? null,
    itemConverter = (items) => convertOrderItemsToTaxable(items as Record<string, unknown>[]),
    pluginOptions,
    taxDataField = 'taxData',
    skipIf,
  } = options

  return async ({ data, req, operation }) => {
    // Check skip condition
    if (skipIf?.(data, operation)) {
      return data
    }

    // Extract order data
    const rawItems = getItems(data)
    if (!rawItems?.length) {
      return data
    }

    const items = itemConverter(rawItems)
    const shippingCost = getShippingCost(data)
    const currency = getCurrency(data)
    const shippingAddress = convertToTaxAddress(getShippingAddress(data) as Record<string, unknown>)
    const billingAddress = convertToTaxAddress(getBillingAddress(data) as Record<string, unknown>)
    const customer = convertToTaxCustomer(getCustomer(data, req) as Record<string, unknown>)

    // Calculate tax
    const taxData = await prepareOrderTaxData({
      items,
      shippingCost,
      currency,
      shippingAddress,
      billingAddress,
      customer,
      payload: req.payload,
      pluginOptions,
    })

    // Return data with tax information
    return {
      ...data,
      [taxDataField]: taxData,
    }
  }
}

/**
 * Create an afterRead hook to format tax data for display.
 *
 * @param options - Hook configuration
 * @returns Payload afterRead hook function
 */
export function createOrderTaxDisplayHook(options?: {
  /** Field name containing tax data */
  taxDataField?: string
  /** Currency field name */
  currencyField?: string
  /** Format amounts for display */
  formatAmount?: (amount: number, currency: string) => string
}): (args: { doc: Record<string, unknown> }) => Record<string, unknown> {
  const {
    taxDataField = 'taxData',
    currencyField = 'currency',
    formatAmount = (amount: number, currency: string) =>
      new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount / 100),
  } = options ?? {}

  return ({ doc }) => {
    const taxData = doc[taxDataField] as OrderTaxSnapshot | undefined
    const currency = (doc[currencyField] as string) || 'GBP'

    if (!taxData) return doc

    // Add formatted display values
    return {
      ...doc,
      [taxDataField]: {
        ...taxData,
        // Add display-formatted values
        totalTaxFormatted: formatAmount(taxData.totalTaxAmount, currency),
        shippingTaxFormatted: formatAmount(taxData.shippingTaxAmount, currency),
        taxBreakdownFormatted: taxData.taxBreakdown?.map((line) => ({
          ...line,
          taxableAmountFormatted: formatAmount(line.taxableAmount, currency),
          taxAmountFormatted: formatAmount(line.taxAmount, currency),
        })),
      },
    }
  }
}
