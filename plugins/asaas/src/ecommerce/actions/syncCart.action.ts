'use server'

import {
  syncCartItems,
  type CartSyncItemInput,
  type CartSyncResult,
} from '@/ecommerce/services/syncCart.service'
import { getActiveCurrency } from '@/essentials/actions/getAppSettings'

/**
 * Server Action to revalidate and synchronize client cart items against current database records.
 * Ensures any admin price updates, inventory changes, or product modifications reflect in real-time.
 */
export async function syncCartAction(params: {
  items: CartSyncItemInput[]
  preferredCurrency?: string
}): Promise<{
  success: boolean
  data?: CartSyncResult
  error?: string
}> {
  try {
    const { items = [], preferredCurrency } = params
    // If the client did not pass a preferred currency, resolve from the settings global
    const resolvedCurrency = preferredCurrency || (await getActiveCurrency())

    if (!Array.isArray(items) || items.length === 0) {
      return {
        success: true,
        data: { items: [] },
      }
    }

    // Sanitize input
    const sanitizedItems: CartSyncItemInput[] = items.map((item) => ({
      id: String(item.id),
      productId: String(item.productId || item.id),
      variantId: item.variantId ? String(item.variantId) : null,
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
      currency: typeof item.currency === 'string' ? item.currency : undefined,
    }))

    const result = await syncCartItems({
      items: sanitizedItems,
      preferredCurrency: resolvedCurrency,
    })

    return {
      success: true,
      data: result,
    }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to sync cart items',
    }
  }
}
