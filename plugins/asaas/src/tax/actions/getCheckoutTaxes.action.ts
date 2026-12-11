'use server'

import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { getTaxSettings, getEnabledTaxes } from '../services/getTaxSettings'
import type { CheckoutTax } from '@/payments'

export interface CheckoutTaxesInput {
  /** Product types in the cart to filter applicable taxes */
  productTypes?: Array<'physical' | 'digital' | 'service'>
  /** Whether the cart includes shippable items */
  includesShipping?: boolean
}

export interface CheckoutTaxesResult {
  /** Whether tax is enabled globally */
  taxEnabled: boolean
  /** Array of taxes applicable to checkout */
  taxes: CheckoutTax[]
  /** Business tax ID for display on invoices */
  businessTaxId?: string | null
  /** Label for the tax ID */
  taxIdLabel?: string | null
  /** Whether to show tax ID on invoices */
  displayTaxIdOnInvoices?: boolean
}

/**
 * Server Action to fetch applicable taxes for checkout.
 * Returns enabled taxes that apply to the cart items.
 */
export async function getCheckoutTaxesAction(input?: CheckoutTaxesInput): Promise<{
  success: boolean
  data?: CheckoutTaxesResult
  error?: string
}> {
  try {
    const payload = await getPayload({ config: configPromise })
    const settings = await getTaxSettings(payload)

    if (!settings.taxEnabled) {
      return {
        success: true,
        data: {
          taxEnabled: false,
          taxes: [],
        },
      }
    }

    const enabledTaxes = await getEnabledTaxes(payload)
    const { productTypes = ['physical', 'digital', 'service'], includesShipping = true } =
      input ?? {}

    // Filter taxes based on what's in the cart
    const applicableTaxes = enabledTaxes.filter((tax) => {
      // Check if tax applies to any of the product types in cart
      const appliesToProductTypes =
        (productTypes.includes('physical') && tax.applyToPhysicalProducts) ||
        (productTypes.includes('digital') && tax.applyToDigitalProducts) ||
        (productTypes.includes('service') && tax.applyToServices)

      // If cart has shipping and tax applies to shipping, it's applicable
      const appliesToShipping = includesShipping && tax.applyToShipping

      return appliesToProductTypes || appliesToShipping
    })

    // Convert to CheckoutTax format
    const checkoutTaxes: CheckoutTax[] = applicableTaxes.map((tax) => ({
      id: tax.slug,
      label: tax.name,
      percent: tax.rate,
      appliesToShipping: tax.applyToShipping,
    }))

    return {
      success: true,
      data: {
        taxEnabled: true,
        taxes: checkoutTaxes,
        businessTaxId: settings.businessTaxId,
        taxIdLabel: settings.taxIdLabel,
        displayTaxIdOnInvoices: settings.displayTaxIdOnInvoices,
      },
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch checkout taxes'
    return {
      success: false,
      error: message,
    }
  }
}

/**
 * Server Action to get all enabled taxes without filtering.
 * Useful for displaying tax info in product cards or other UI.
 */
export async function getAllTaxesAction(): Promise<{
  success: boolean
  data?: CheckoutTax[]
  error?: string
}> {
  try {
    const payload = await getPayload({ config: configPromise })
    const enabledTaxes = await getEnabledTaxes(payload)

    const taxes: CheckoutTax[] = enabledTaxes.map((tax) => ({
      id: tax.slug,
      label: tax.name,
      percent: tax.rate,
    }))

    return {
      success: true,
      data: taxes,
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch taxes'
    return {
      success: false,
      error: message,
    }
  }
}
