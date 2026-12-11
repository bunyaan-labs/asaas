import 'only-server'

import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { computeParentInventoryFromVariants, isInStockInventory } from '../utils/inventory'
import { isProductSellable } from '../utils/sellable'
import { resolveRenderableMedia } from '../utils/productGallery'
import { filterActiveVariantsForProduct } from '../utils/variantVisibility'

export interface UserFavouritesParams {
  userId: string
  page?: number
  limit?: number
  locale?: string
}

export interface FavouriteProductItem {
  id: string
  title: string
  slug?: string | null
  sellThisProduct?: boolean | null
  price?: number | null
  prices?: any[] | null
  inventory?: number | null
  thumbnail?: any
  shortDescription?: string | null
  categories?: any[] | null
  compareAtPriceInUSD?: number | null
  compareAtPriceInSAR?: number | null
  compareAtPriceInAED?: number | null
  compareAtPriceInEUR?: number | null
  compareAtPriceInGBP?: number | null
  inStock?: boolean
  [key: string]: any
}

export interface UserFavouritesResult {
  success: boolean
  error?: string
  products: FavouriteProductItem[]
  totalDocs: number
  page: number
  totalPages: number
}

/**
 * Service to fetch hydrated product items that have been favorited by the user via @bunyaan/payload-social.
 */
export async function getUserFavouritesService(
  params: UserFavouritesParams,
): Promise<UserFavouritesResult> {
  const { userId, page = 1, limit = 20, locale = 'en' } = params
  const payload = await getResolvedPayload()

  if (!userId) {
    return {
      success: false,
      error: 'User ID is required.',
      products: [],
      totalDocs: 0,
      page: 1,
      totalPages: 0,
    }
  }

  try {
    // ── 1. Query social-favourites collection ──────────────────────────────────
    const favouritesRes = await payload.find({
      collection: 'social-favourites' as any,
      where: {
        and: [{ user: { equals: userId } }, { targetCollection: { equals: 'products' } }],
      },
      depth: 0,
      limit: 500,
      overrideAccess: true,
    })

    const targetDocIds = (favouritesRes.docs || [])
      .map((doc: any) => String(doc.targetDoc))
      .filter(Boolean)

    if (targetDocIds.length === 0) {
      return {
        success: true,
        products: [],
        totalDocs: 0,
        page: 1,
        totalPages: 0,
      }
    }

    // ── 2. Query products collection for matched IDs ──────────────────────────
    const productsRes = await payload.find({
      collection: 'products' as any,
      where: {
        id: { in: targetDocIds },
      },
      depth: 2,
      page,
      limit,
      locale: locale as any,
      overrideAccess: true,
    })

    const hydratedProducts: FavouriteProductItem[] = (productsRes.docs || []).map((doc: any) => {
      const variantDocs: any[] = Array.isArray(doc.variants)
        ? doc.variants
        : Array.isArray(doc.variants?.docs)
          ? doc.variants.docs
          : []
      const populatedVariants = filterActiveVariantsForProduct(
        variantDocs.filter((v) => v && typeof v === 'object'),
        doc.variantTypes,
      )
      const inventory =
        doc.enableVariants && populatedVariants.length > 0
          ? computeParentInventoryFromVariants(populatedVariants)
          : typeof doc.inventory === 'number'
            ? doc.inventory
            : -1
      const isSellable = isProductSellable(doc)
      const inStock = isSellable && isInStockInventory(inventory)

      // Compute primary price from prices array or base price
      let computedPrice: number | null = null
      if (Array.isArray(doc.prices) && doc.prices.length > 0) {
        const firstPrice = doc.prices[0]
        computedPrice =
          typeof firstPrice?.price === 'number' ? firstPrice.price : Number(firstPrice) || null
      } else if (typeof doc.price === 'number') {
        computedPrice = doc.price
      }

      return {
        ...doc,
        id: String(doc.id),
        title: doc.title || 'Untitled Product',
        slug: doc.slug || null,
        sellThisProduct: doc.sellThisProduct ?? true,
        price: computedPrice,
        prices: doc.prices || null,
        inventory,
        inStock,
        thumbnail: resolveRenderableMedia(doc.thumbnail, doc.gallery, doc.images),
        shortDescription: doc.shortDescription || null,
        categories: doc.categories || null,
        compareAtPriceInUSD: doc.compareAtPriceInUSD || null,
        compareAtPriceInSAR: doc.compareAtPriceInSAR || null,
        compareAtPriceInAED: doc.compareAtPriceInAED || null,
        compareAtPriceInEUR: doc.compareAtPriceInEUR || null,
        compareAtPriceInGBP: doc.compareAtPriceInGBP || null,
      }
    })

    return {
      success: true,
      products: hydratedProducts,
      totalDocs: productsRes.totalDocs,
      page: productsRes.page || page,
      totalPages: productsRes.totalPages || 1,
    }
  } catch (err: any) {
    payload.logger.error(`[UserFavourites] Failed to fetch favourites: ${err?.message}`)
    return {
      success: false,
      error: err?.message || 'Failed to fetch favourites.',
      products: [],
      totalDocs: 0,
      page: 1,
      totalPages: 0,
    }
  }
}
