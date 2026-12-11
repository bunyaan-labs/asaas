import 'only-server'

import type { Payload } from 'payload'
import { docToPayableItem } from '../adapters/docToPayableItem'
import { getActiveRates } from '../currency/fxSync.service'
import { getPayableRegistry } from '../registry/payableRegistry'
import type { PayableItem } from '../types/payable'

export interface NormalizedCheckoutLineInput {
  collection: string
  id: string
  variantId?: string | null
  quantity: number
  payDeposit?: boolean
  isDeposit?: boolean
  reservationId?: string
  slotStart?: string
  raw: Record<string, any>
}

function splitLegacyCompositeCartKey(
  value: string,
): { productId: string; variantId: string | null } | null {
  if (value.endsWith('_default') && value.length > '_default'.length) {
    return {
      productId: value.slice(0, -'_default'.length),
      variantId: null,
    }
  }
  const mongoComposite = /^([0-9a-f]{24})_([0-9a-f]{24})$/i.exec(value)
  if (mongoComposite) {
    return {
      productId: mongoComposite[1],
      variantId: mongoComposite[2],
    }
  }
  return null
}

/**
 * Normalizes any polymorphic, legacy cart, order-item, or composite string checkout item
 * into a canonical `{ collection, id, variantId, quantity, ... }` reference.
 */
export function normalizeCheckoutItemInput(rawItem: unknown): NormalizedCheckoutLineInput | null {
  if (!rawItem) return null

  if (typeof rawItem === 'string') {
    const trimmed = rawItem.trim()
    if (!trimmed) return null
    const split = splitLegacyCompositeCartKey(trimmed)
    if (split) {
      return {
        collection: 'products',
        id: split.productId,
        variantId: split.variantId,
        quantity: 1,
        raw: { id: trimmed },
      }
    }
    return {
      collection: 'products',
      id: trimmed,
      variantId: null,
      quantity: 1,
      raw: { id: trimmed },
    }
  }

  if (typeof rawItem !== 'object') return null
  const item = rawItem as Record<string, any>

  const payableRel =
    item.payableItem && typeof item.payableItem === 'object' ? item.payableItem : null

  const collection = String(
    item.collection || payableRel?.relationTo || (item.serviceId ? 'services' : 'products'),
  ).trim()

  const explicitProductId =
    item.productId ??
    (typeof item.product === 'object' && item.product !== null ? item.product.id : item.product)

  const explicitPayableValue =
    payableRel?.value && typeof payableRel.value === 'object'
      ? payableRel.value.id
      : payableRel?.value

  let idCandidate =
    explicitPayableValue ?? explicitProductId ?? item.serviceId ?? item.docId ?? item.id

  let inferredVariantId: string | null = null
  if (
    collection === 'products' &&
    !item.collection &&
    !explicitProductId &&
    !explicitPayableValue &&
    typeof idCandidate === 'string'
  ) {
    const split = splitLegacyCompositeCartKey(idCandidate.trim())
    if (split) {
      idCandidate = split.productId
      inferredVariantId = split.variantId
    }
  }

  const resolvedId = idCandidate != null ? String(idCandidate).trim() : ''
  if (!resolvedId) return null

  const explicitVariant =
    item.variantId ??
    (typeof item.variant === 'object' && item.variant !== null ? item.variant.id : item.variant) ??
    inferredVariantId

  const quantity = Math.max(1, Math.floor(Number(item.quantity ?? 1) || 1))

  return {
    collection,
    id: resolvedId,
    variantId: explicitVariant ? String(explicitVariant) : null,
    quantity,
    payDeposit:
      typeof item.payDeposit === 'boolean'
        ? item.payDeposit
        : typeof item.isDeposit === 'boolean'
          ? item.isDeposit
          : undefined,
    isDeposit: typeof item.isDeposit === 'boolean' ? item.isDeposit : undefined,
    reservationId: item.reservationId ? String(item.reservationId) : undefined,
    slotStart: item.slotStart ? String(item.slotStart) : undefined,
    raw: item,
  }
}

export function parseCheckoutItemReferences(rawItems: unknown): NormalizedCheckoutLineInput[] {
  if (!rawItems) return []
  let parsed: unknown = rawItems
  if (typeof rawItems === 'string') {
    const trimmed = rawItems.trim()
    if (!trimmed) return []
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      return []
    }
  }
  if (!Array.isArray(parsed)) return []

  const results: NormalizedCheckoutLineInput[] = []
  for (const entry of parsed) {
    const normalized = normalizeCheckoutItemInput(entry)
    if (normalized) {
      results.push(normalized)
    }
  }
  return results
}

export interface PayableLifecycleDispatchResult {
  dispatched: number
  errors: Array<{ collection: string; id: string; error: string }>
}

async function resolveDocsAndPayableItems(params: {
  payload: Payload
  rawItems?: unknown
  payableItems?: PayableItem[]
  currency: string
}): Promise<
  Array<{
    collection: string
    doc: Record<string, any>
    item: PayableItem
  }>
> {
  const { payload, rawItems, payableItems, currency } = params
  const registry = getPayableRegistry(payload)
  const targetCurrency = (currency || 'USD').trim().toUpperCase()

  if (Array.isArray(payableItems) && payableItems.length > 0) {
    const grouped = new Map<string, Set<string>>()
    for (const pi of payableItems) {
      if (!registry[pi.collection]) continue
      if (!grouped.has(pi.collection)) grouped.set(pi.collection, new Set())
      grouped.get(pi.collection)!.add(String(pi.id))
    }

    const docsByCollection = new Map<string, Map<string, Record<string, any>>>()
    await Promise.all(
      Array.from(grouped.entries()).map(async ([slug, idSet]) => {
        const ids = Array.from(idSet)
        const found = await payload
          .find({
            collection: slug as any,
            where: { id: { in: ids } },
            limit: ids.length,
            pagination: false,
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null)
        const map = new Map<string, Record<string, any>>()
        for (const doc of found?.docs ?? []) {
          map.set(String((doc as any).id), doc as Record<string, any>)
        }
        docsByCollection.set(slug, map)
      }),
    )

    const pairs: Array<{ collection: string; doc: Record<string, any>; item: PayableItem }> = []
    for (const pi of payableItems) {
      const doc = docsByCollection.get(pi.collection)?.get(String(pi.id))
      if (doc) {
        pairs.push({ collection: pi.collection, doc, item: pi })
      }
    }
    return pairs
  }

  const refs = parseCheckoutItemReferences(rawItems)
  if (refs.length === 0) return []

  const groupedIds = new Map<string, Set<string>>()
  const variantIds = new Set<string>()
  for (const ref of refs) {
    if (!registry[ref.collection]) continue
    if (!groupedIds.has(ref.collection)) groupedIds.set(ref.collection, new Set())
    groupedIds.get(ref.collection)!.add(ref.id)
    if (ref.collection === 'products' && ref.variantId) {
      variantIds.add(ref.variantId)
    }
  }

  const [fxState, variantsResult, ...collectionResults] = await Promise.all([
    typeof payload.findGlobal === 'function'
      ? getActiveRates(payload).catch(() => ({
          base: 'USD',
          rates: {} as Record<string, number>,
          fetchedAt: null,
          isStale: false,
          mode: 'manual' as const,
          spreadPercent: 0,
          roundingMode: 'none' as const,
        }))
      : Promise.resolve({
          base: 'USD',
          rates: {} as Record<string, number>,
          fetchedAt: null,
          isStale: false,
          mode: 'manual' as const,
          spreadPercent: 0,
          roundingMode: 'none' as const,
        }),
    variantIds.size > 0
      ? payload
          .find({
            collection: 'variants' as any,
            where: { id: { in: Array.from(variantIds) } },
            limit: variantIds.size,
            pagination: false,
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null)
      : Promise.resolve(null),
    ...Array.from(groupedIds.entries()).map(async ([slug, idSet]) => {
      const ids = Array.from(idSet)
      const res = await payload
        .find({
          collection: slug as any,
          where: { id: { in: ids } },
          limit: ids.length,
          pagination: false,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)
      return [slug, res?.docs ?? []] as const
    }),
  ])

  const variantsMap = new Map<string, Record<string, any>>()
  for (const v of variantsResult?.docs ?? []) {
    variantsMap.set(String((v as any).id), v as Record<string, any>)
  }

  const docsByCollection = new Map<string, Map<string, Record<string, any>>>()
  for (const [slug, docs] of collectionResults) {
    const map = new Map<string, Record<string, any>>()
    for (const d of docs) {
      map.set(String((d as any).id), d as Record<string, any>)
    }
    docsByCollection.set(slug, map)
  }

  const pairs: Array<{ collection: string; doc: Record<string, any>; item: PayableItem }> = []
  for (const ref of refs) {
    const cfg = registry[ref.collection]
    const doc = docsByCollection.get(ref.collection)?.get(ref.id)
    if (!cfg || !doc) continue

    const variant =
      ref.collection === 'products' && ref.variantId
        ? (variantsMap.get(ref.variantId) ?? null)
        : null

    try {
      const item = await docToPayableItem(cfg, {
        doc,
        collectionSlug: ref.collection,
        quantity: ref.quantity,
        targetCurrency,
        storeCurrency: fxState.base,
        conversionMode: fxState.mode,
        rates: fxState.rates,
        spreadPercent: fxState.spreadPercent,
        roundingMode: fxState.roundingMode,
        variant,
        itemInput: ref,
      })
      pairs.push({ collection: ref.collection, doc, item })
    } catch {
      // Fallback lightweight PayableItem snapshot if historical FX rate changed post-charge
      const fallbackUnitAmount = Number(ref.raw?.unitAmount ?? ref.raw?.price ?? 0)
      pairs.push({
        collection: ref.collection,
        doc,
        item: {
          id: String(doc.id),
          collection: ref.collection,
          type: cfg.itemType,
          title: String(doc[cfg.titleField || 'title'] ?? doc.title ?? doc.name ?? doc.id),
          unitAmount: Number.isFinite(fallbackUnitAmount) ? Math.round(fallbackUnitAmount) : 0,
          currency: targetCurrency,
          quantity: ref.quantity,
          shippable: false,
          requiresShipping: false,
          taxable: true,
          variantId: ref.variantId ?? null,
          metadata: {
            reservationId: ref.reservationId ?? null,
          },
        },
      })
    }
  }

  return pairs
}

async function resolveUserObject(
  payload: Payload,
  userOrId?: Record<string, any> | string | null,
): Promise<Record<string, any> | null> {
  if (!userOrId) return null
  if (typeof userOrId === 'object') return userOrId
  const userDoc = await payload
    .findByID({
      collection: 'users' as any,
      id: String(userOrId),
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => null)
  return (userDoc as Record<string, any> | null) ?? { id: String(userOrId) }
}

/**
 * Dispatches `onPaymentSuccess` hooks for every registered payable item referenced in
 * a completed payment transaction or order.
 */
export async function dispatchPayablePaymentSuccess(params: {
  payload: Payload
  transactionId: string
  currency: string
  orderId?: string
  rawItems?: unknown
  payableItems?: PayableItem[]
  user?: Record<string, any> | string | null
}): Promise<PayableLifecycleDispatchResult> {
  const { payload, transactionId, currency, orderId, rawItems, payableItems } = params
  const registry = getPayableRegistry(payload)
  const pairs = await resolveDocsAndPayableItems({
    payload,
    rawItems,
    payableItems,
    currency,
  })

  if (pairs.length === 0) {
    return { dispatched: 0, errors: [] }
  }

  const user = await resolveUserObject(payload, params.user)
  let dispatched = 0
  const errors: Array<{ collection: string; id: string; error: string }> = []

  for (const { collection, doc, item } of pairs) {
    const cfg = registry[collection]
    if (!cfg || typeof cfg.onPaymentSuccess !== 'function') continue
    try {
      await cfg.onPaymentSuccess({
        payload,
        doc,
        item,
        orderId,
        transactionId: String(transactionId),
        user,
      })
      dispatched += 1
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      errors.push({ collection, id: String(doc.id), error: msg })
      payload.logger?.error?.(
        `[payableLifecycle] onPaymentSuccess failed for ${collection}:${doc.id} (tx ${transactionId}): ${msg}`,
      )
    }
  }

  return { dispatched, errors }
}

/**
 * Dispatches `onPaymentRefunded` hooks for every registered payable item referenced in
 * a refunded payment transaction or order.
 */
export async function dispatchPayablePaymentRefunded(params: {
  payload: Payload
  refundId: string
  transactionId?: string
  orderId?: string
  isFullRefund: boolean
  refundAmountInSmallestUnit: number
  currency: string
  rawItems?: unknown
  payableItems?: PayableItem[]
  user?: Record<string, any> | string | null
}): Promise<PayableLifecycleDispatchResult> {
  const {
    payload,
    refundId,
    transactionId,
    orderId,
    isFullRefund,
    refundAmountInSmallestUnit,
    currency,
    rawItems,
    payableItems,
  } = params
  const registry = getPayableRegistry(payload)
  const pairs = await resolveDocsAndPayableItems({
    payload,
    rawItems,
    payableItems,
    currency,
  })

  if (pairs.length === 0) {
    return { dispatched: 0, errors: [] }
  }

  const user = await resolveUserObject(payload, params.user)
  const currUpper = (currency || 'USD').trim().toUpperCase()
  let dispatched = 0
  const errors: Array<{ collection: string; id: string; error: string }> = []

  for (const { collection, doc, item } of pairs) {
    const cfg = registry[collection]
    if (!cfg || typeof cfg.onPaymentRefunded !== 'function') continue
    try {
      await cfg.onPaymentRefunded({
        payload,
        doc,
        item,
        orderId,
        refundId: String(refundId),
        transactionId: transactionId ? String(transactionId) : undefined,
        isFullRefund,
        refundAmountInSmallestUnit: Math.round(refundAmountInSmallestUnit),
        currency: currUpper,
        user,
      })
      dispatched += 1
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      errors.push({ collection, id: String(doc.id), error: msg })
      payload.logger?.error?.(
        `[payableLifecycle] onPaymentRefunded failed for ${collection}:${doc.id} (refund ${refundId}): ${msg}`,
      )
    }
  }

  return { dispatched, errors }
}
