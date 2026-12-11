import type { CollectionAfterReadHook } from 'payload'
import { resolveItemPrice } from '../../payments/currency/resolveItemPrice'
import { getRequestCurrency } from '../../core/utils/getRequestCurrency'
import { computeParentInventoryFromVariants } from '../utils/inventory'
import { filterActiveVariantsForProduct } from '../utils/variantVisibility'

/**
 * Detects whether a Payload read request originated from the Admin Panel UI
 * (either SSR of `/admin/...` or an Admin client fetch whose `referer` is `/admin/...`).
 *
 * Note: We intentionally do NOT check `req.user` because an admin user browsing the
 * public storefront must still see their selected storefront currency.
 */
export function isAdminPanelRequest(req?: any): boolean {
  if (!req || typeof req !== 'object') return false
  if (req.context?.isAdminPanel === true) return true

  const checkPath = (raw?: unknown): boolean => {
    if (typeof raw !== 'string' || !raw.trim()) return false
    const trimmed = raw.trim()
    let pathname = trimmed
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      try {
        pathname = new URL(trimmed).pathname
      } catch {
        return false
      }
    } else {
      pathname = trimmed.split('?')[0] || ''
    }
    return pathname === '/admin' || pathname.startsWith('/admin/')
  }

  if (checkPath(req.pathname) || checkPath(req.url)) return true

  const referer =
    typeof req.headers?.get === 'function'
      ? req.headers.get('referer')
      : req.headers?.referer
  if (checkPath(referer)) return true

  return false
}

/**
 * Attaches authoritative resolved pricing onto the document (`doc.pricing`)
 * based on current request currency and WebsiteSettings conversion mode (manual vs FX lookup table).
 *
 * Developers querying products, variants, services, or custom payable collections via
 * Payload Local API (`payload.find()`, `payload.findByID()`), GraphQL, or REST API
 * will always have access to the accurate `doc.pricing` without needing to perform manual FX math.
 */
export const populatePricing: CollectionAfterReadHook = async ({ doc, req }) => {
  if (!doc || typeof doc !== 'object') return doc

  try {
    const payload = req?.payload
    if (!payload) return doc

    // Efficiently cache settings lookup on req so batch queries only make 1 global read
    const reqAny = req as any
    if (!reqAny._asaasSettingsPromise) {
      reqAny._asaasSettingsPromise = payload
        .findGlobal({
          slug: 'settings' as any,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)
    }
    const settings = await reqAny._asaasSettingsPromise

    let targetCurrency: string = ''
    if (typeof reqAny.currency === 'string' && reqAny.currency.trim()) {
      targetCurrency = reqAny.currency.trim().toUpperCase()
    } else if (isAdminPanelRequest(req)) {
      // Admin Panel must always resolve prices in the store's configured default currency,
      // never from storefront visitor currency cookies.
      targetCurrency = settings?.defaultCurrency || 'USD'
    } else {
      targetCurrency = (await getRequestCurrency(req)) || settings?.defaultCurrency || 'USD'
    }

    const resolved = resolveItemPrice(doc, {
      targetCurrency,
      settings,
      locale: req?.locale,
    })

    doc.pricing = {
      price: resolved.amount,
      priceSmallest: resolved.amountSmallest,
      currency: resolved.currency,
      formatted: resolved.formatted,
      hasDiscount: resolved.hasDiscount,
      compareAtPrice: resolved.compareAtAmount,
      compareAtPriceSmallest: resolved.compareAtAmountSmallest,
      formattedCompare: resolved.formattedCompare,
      discountPercent: resolved.discountPercent,
      isConverted: resolved.isConverted,
      available: resolved.available,
      resolutionType: resolved.resolutionType,
      rateApplied: resolved.rateApplied,
    }

    // ── Variant price range ────────────────────────────────────────────────
    // When variant documents are already populated on the product (depth >= 1),
    // compute the minimum resolved price across all variants. If variants have
    // divergent prices, `pricing.min` / `pricing.minPrice` are set so that
    // product cards can display "From [lowest price]" instead of a fixed amount.
    // Note: when variants are not populated (depth === 0 / bare IDs) this block
    // is skipped and the "From" pricing feature is dormant for that query.
    const rawVariantDocs: any[] = Array.isArray(doc.variants)
      ? doc.variants
      : Array.isArray(doc.variants?.docs)
        ? doc.variants.docs
        : []

    const populatedVariants = filterActiveVariantsForProduct(
      rawVariantDocs.filter(
        (v: any) => v !== null && v !== undefined && typeof v === 'object',
      ),
      doc.variantTypes,
    )

    if (Boolean(doc.enableVariants) && populatedVariants.length > 0) {
      doc.inventory = computeParentInventoryFromVariants(populatedVariants)
    }

    if (populatedVariants.length > 1) {
      const variantPrices: number[] = populatedVariants
        .map((variant: any) => {
          const vResolved = resolveItemPrice(variant, {
            targetCurrency,
            settings,
            locale: req?.locale,
            parentDoc: doc,
          })
          return vResolved.available ? vResolved.amountSmallest : null
        })
        .filter((p: number | null): p is number => typeof p === 'number')

      if (variantPrices.length > 1) {
        const minVariantPrice = Math.min(...variantPrices)
        const maxVariantPrice = Math.max(...variantPrices)

        // Only expose the floor price when variants actually differ — a uniform
        // price across all variants does not warrant a "From" label on the card.
        if (minVariantPrice !== maxVariantPrice) {
          doc.pricing.min = minVariantPrice
          doc.pricing.minPrice = minVariantPrice
        }
      }
    }
  } catch {
    // Fail safe: preserve doc even if resolution encounters unexpected edge case
  }

  return doc
}
