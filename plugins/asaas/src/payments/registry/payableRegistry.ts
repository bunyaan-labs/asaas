import 'only-server'

import type { Payload } from 'payload'
import { productToPayableItem } from '../../ecommerce/adapters/productToPayableItem'
import { serviceToPayableItem } from '../../reservations/adapters/serviceToPayableItem'
import type { PayableCollectionConfig } from '../types/payable'
import { isInStockInventory, isInfiniteInventory } from '../../ecommerce/utils/inventory'
import { isProductSellable } from '../../ecommerce/utils/sellable'
import { isProductShippable } from '../../ecommerce/utils/shippable'

export type PayableRegistryMap = Record<string, PayableCollectionConfig<any>>

/**
 * Key under `payload.config.custom` storing resolved payable collection definitions
 * built during `asaasPlugin()` initialization.
 */
export const CUSTOM_PAYABLE_CONFIG_KEY = 'asaasPayableCollections' as const

/**
 * Per-Payload-instance registry (`WeakMap<Payload, PayableRegistryMap>`).
 *
 * Prevents cross-tenant state leakage in multi-tenant / serverless Next.js deployments
 * and allows GC when isolated test Payload instances are torn down (Plan §13.1).
 */
const registries = new WeakMap<Payload, PayableRegistryMap>()

/**
 * Built-in payable collection registrations for Asaas `products` and `services`.
 */
export function createDefaultBuiltinPayable(): PayableRegistryMap {
  return {
    products: {
      itemType: 'product',
      titleField: 'title',
      shippable: (doc) => isProductShippable(doc),
      requiresShipping: (doc) => isProductShippable(doc),
      taxable: (doc) => doc?.taxable !== false,
      validateAvailability: (doc, quantity, _user, context) => {
        const title = doc?.title || doc?.id || 'Product'
        if (!isProductSellable(doc)) {
          return {
            ok: false,
            reason: `Product "${title}" is not currently available for sale.`,
          }
        }
        if (doc?._status === 'draft') {
          return {
            ok: false,
            reason: `Product "${title}" is currently unavailable.`,
          }
        }
        const hasVariants =
          Boolean(context?.variant) ||
          Boolean(doc?.enableVariants) ||
          (Array.isArray(doc?.variants) && doc.variants.length > 0) ||
          (Array.isArray(doc?.variants?.docs) && doc.variants.docs.length > 0)

        if (
          !hasVariants &&
          typeof doc?.inventory === 'number' &&
          !isInfiniteInventory(doc.inventory) &&
          (!isInStockInventory(doc.inventory) || doc.inventory < quantity)
        ) {
          return {
            ok: false,
            reason:
              doc.inventory <= 0
                ? `Product "${title}" is out of stock.`
                : `Only ${doc.inventory} left in stock for "${title}".`,
          }
        }
        return { ok: true }
      },
      resolvePayableItem: (args) =>
        productToPayableItem(args.doc, {
          variantId: args.itemInput?.variantId ?? null,
          variant: args.variant ?? null,
          quantity: args.quantity,
          targetCurrency: args.targetCurrency,
          storeCurrency: args.storeCurrency,
          conversionMode: args.conversionMode,
          rates: args.rates,
          spreadPercent: args.spreadPercent,
          roundingMode: args.roundingMode,
          enabledCurrencies: args.enabledCurrencies,
          collectionSlug: args.collectionSlug,
        }),
      onPaymentSuccess: async ({ payload, doc, item }) => {
        if (item.variantId) {
          const variant = await payload
            .findByID({
              collection: 'variants' as any,
              id: String(item.variantId),
              depth: 0,
              overrideAccess: true,
            })
            .catch(() => null)

          if (
            variant &&
            typeof (variant as any).inventory === 'number' &&
            (variant as any).inventory >= 0
          ) {
            await payload.update({
              collection: 'variants' as any,
              id: String(item.variantId),
              data: {
                inventory: Math.max(0, (variant as any).inventory - item.quantity),
              } as any,
              overrideAccess: true,
            })
          }
          return
        }

        if (typeof doc?.inventory === 'number' && doc.inventory >= 0) {
          await payload.update({
            collection: (item.collection || 'products') as any,
            id: String(doc.id),
            data: {
              inventory: Math.max(0, doc.inventory - item.quantity),
            } as any,
            overrideAccess: true,
          })
        }
      },
      onPaymentRefunded: async ({ payload, doc, item, isFullRefund }) => {
        if (!isFullRefund) return

        if (item.variantId) {
          const variant = await payload
            .findByID({
              collection: 'variants' as any,
              id: String(item.variantId),
              depth: 0,
              overrideAccess: true,
            })
            .catch(() => null)

          if (
            variant &&
            typeof (variant as any).inventory === 'number' &&
            (variant as any).inventory >= 0
          ) {
            await payload.update({
              collection: 'variants' as any,
              id: String(item.variantId),
              data: {
                inventory: (variant as any).inventory + item.quantity,
              } as any,
              overrideAccess: true,
            })
          }
          return
        }

        if (typeof doc?.inventory === 'number' && doc.inventory >= 0) {
          await payload.update({
            collection: (item.collection || 'products') as any,
            id: String(doc.id),
            data: {
              inventory: doc.inventory + item.quantity,
            } as any,
            overrideAccess: true,
          })
        }
      },
    },

    services: {
      itemType: 'service',
      titleField: 'name',
      shippable: (doc) =>
        typeof doc?.shippable === 'boolean'
          ? doc.shippable
          : typeof doc?.requiresShipping === 'boolean'
            ? doc.requiresShipping
            : false,
      requiresShipping: (doc) =>
        typeof doc?.shippable === 'boolean'
          ? doc.shippable
          : typeof doc?.requiresShipping === 'boolean'
            ? doc.requiresShipping
            : false,
      taxable: (doc) => doc?.taxable !== false,
      validateAvailability: (doc) => {
        const title = doc?.name || doc?.title || doc?.id || 'Service'
        if (doc?.active === false || doc?._status === 'draft') {
          return {
            ok: false,
            reason: `Service "${title}" is currently unavailable.`,
          }
        }
        return { ok: true }
      },
      resolvePayableItem: (args) =>
        serviceToPayableItem(args.doc, {
          targetCurrency: args.targetCurrency,
          storeCurrency: args.storeCurrency,
          quantity: args.quantity,
          payDeposit:
            typeof args.itemInput?.payDeposit === 'boolean'
              ? args.itemInput.payDeposit
              : typeof args.itemInput?.isDeposit === 'boolean'
                ? args.itemInput.isDeposit
                : undefined,
          reservationId: args.itemInput?.reservationId,
          slotStart: args.itemInput?.slotStart,
          conversionMode: args.conversionMode,
          rates: args.rates,
          spreadPercent: args.spreadPercent,
          roundingMode: args.roundingMode,
          enabledCurrencies: args.enabledCurrencies,
          collectionSlug: args.collectionSlug,
        }),
      onPaymentSuccess: async ({ payload, item }) => {
        const reservationId = item.metadata?.reservationId
        if (!reservationId) return
        await payload
          .update({
            collection: 'reservations' as any,
            id: String(reservationId),
            data: { status: 'confirmed' } as any,
            overrideAccess: true,
          })
          .catch(() => null)
      },
      onPaymentRefunded: async ({ payload, item, isFullRefund }) => {
        const reservationId = item.metadata?.reservationId
        if (!isFullRefund || !reservationId) return
        await payload
          .update({
            collection: 'reservations' as any,
            id: String(reservationId),
            data: { status: 'cancelled' } as any,
            overrideAccess: true,
          })
          .catch(() => null)
      },
    },
  }
}

/**
 * Merges built-in `products` and `services` payable definitions with developer-registered
 * collections from `asaasPlugin({ payable: { collections: { ... } } })`.
 */
export function mergePayableCollections(
  custom?: Record<string, PayableCollectionConfig<any>>,
): PayableRegistryMap {
  const builtins = createDefaultBuiltinPayable()
  if (!custom) return builtins

  const merged: PayableRegistryMap = { ...builtins }
  for (const [slug, cfg] of Object.entries(custom)) {
    if (!cfg) continue
    merged[slug] = merged[slug] ? { ...merged[slug], ...cfg } : { ...cfg }
  }
  return merged
}

/**
 * Registers or merges payable collections onto a specific {@link Payload} runtime instance.
 */
export function registerPayable(
  payload: Payload,
  collections: Record<string, PayableCollectionConfig<any>>,
): void {
  if (!payload || typeof payload !== 'object') {
    throw new Error('[payments] registerPayable requires a valid Payload instance.')
  }
  const current = registries.get(payload) ?? {}
  const next: PayableRegistryMap = { ...current }
  for (const [slug, cfg] of Object.entries(collections)) {
    if (!cfg) continue
    next[slug] = next[slug] ? { ...next[slug], ...cfg } : { ...cfg }
  }
  registries.set(payload, next)
}

/**
 * Retrieves the resolved payable collection registry for `payload`.
 *
 * Hydrates lazily from `payload.config.custom.asaasPayableCollections` if `config.onInit`
 * has not yet executed on cold start, and throws an explicit configuration error if
 * neither `asaasPlugin()` nor `registerPayable()` initialized the registry.
 */
export function getPayableRegistry(payload: Payload): Readonly<PayableRegistryMap> {
  if (!payload || typeof payload !== 'object') {
    throw new Error(
      '[payments] Payable registry is not initialised. Mount asaasPlugin() with payable options before using checkout.',
    )
  }

  const existing = registries.get(payload)
  if (existing) {
    return existing
  }

  const customSeed = (payload.config?.custom as Record<string, any> | undefined)?.[
    CUSTOM_PAYABLE_CONFIG_KEY
  ]
  if (customSeed && typeof customSeed === 'object') {
    const hydrated: PayableRegistryMap = { ...customSeed }
    registries.set(payload, hydrated)
    return hydrated
  }

  throw new Error(
    '[payments] Payable registry is not initialised. Mount asaasPlugin() with payable options before using checkout.',
  )
}

export function hasPayableCollection(payload: Payload, slug: string): boolean {
  const registry = getPayableRegistry(payload)
  return Boolean(slug && Object.prototype.hasOwnProperty.call(registry, slug))
}

export function getPayableCollectionConfig(
  payload: Payload,
  slug: string,
): PayableCollectionConfig<any> {
  const registry = getPayableRegistry(payload)
  const config = slug ? registry[slug] : undefined
  if (!config) {
    throw new Error(`[payments] Collection "${slug}" is not registered as a payable collection.`)
  }
  return config
}
