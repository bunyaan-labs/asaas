import React from 'react'
import { notFound } from 'next/navigation'
import { SingleProduct, type SingleProductProps } from './SingleProduct'
import { RelatedProducts } from '@/ecommerce/components/RelatedProducts'
import { isDraftDocument } from '@/content/utils/drafts'
import { isProductSellable } from '@/ecommerce/utils/sellable'
import {
  filterActiveVariantsForProduct,
  sortVariantsByVariantTypesOrder,
} from '@/ecommerce/utils/variantVisibility'
import { buildActiveVariantsWhere } from '@/ecommerce/utils/syncVariantVisibility'
import { getPayload } from 'payload'
import { getRequestLocale } from '@/core'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

export interface SingleProductBlockProps {
  id?: string
  blockType?: 'singleProduct'
  product?: SingleProductProps | string | number | any
  document?: any
  reviewsEnabled?: boolean
  showReviews?: boolean
  shippingZones?: any[]
  showRelatedProducts?: boolean
  primaryCategoryId?: string | number | null
  relatedProductsNode?: React.ReactNode
  draft?: boolean
  pageId?: string | number
  blockId?: string
  locale?: string
  disableInnerContainer?: boolean
  variantTypes?: any[]
}

function needsVariantsHydration(rawVariants: any): boolean {
  if (!rawVariants) return true
  if (Boolean(rawVariants?.hasNextPage)) return true
  const docs = Array.isArray(rawVariants)
    ? rawVariants
    : Array.isArray(rawVariants?.docs)
      ? rawVariants.docs
      : null
  if (!docs || docs.length === 0) return true
  return docs.some(
    (v: any) =>
      typeof v === 'string' ||
      typeof v === 'number' ||
      (v && typeof v === 'object' && (typeof v.image === 'string' || typeof v.image === 'number')),
  )
}

export const SingleProductBlock: React.FC<SingleProductBlockProps> = async (props) => {
  const {
    product: propProduct,
    document,
    reviewsEnabled = true,
    showReviews = true,
    shippingZones: propShippingZones,
    showRelatedProducts = true,
    relatedProductsNode,
    primaryCategoryId,
    locale: propLocale,
    variantTypes: propVariantTypes,
  } = props

  const product = document || propProduct

  const locale = propLocale || (await getRequestLocale().catch(() => 'en'))

  let resolvedProduct: any =
    product && typeof product === 'object' && product.title ? product : null
  let resolvedShippingZones = propShippingZones || []
  let resolvedVariantTypes = propVariantTypes || null

  // Only fetch product if an explicit ID/document was provided
  // Don't fetch arbitrary products as fallback - show admin hint instead
  if (!resolvedProduct) {
    const explicitId =
      typeof product === 'string' || typeof product === 'number'
        ? String(product)
        : product && typeof product === 'object' && product.id
          ? String(product.id)
          : null

    // Only proceed if we have an explicit product reference
    if (explicitId) {
      try {
        const payload = await getResolvedPayload()

        resolvedProduct = await payload
          .findByID({
            collection: 'products' as any,
            id: explicitId,
            depth: 3,
            locale: locale as any,
            overrideAccess: true,
          })
          .catch(() => null)

        if (resolvedProduct && needsVariantsHydration(resolvedProduct.variants)) {
          try {
            const variantsResult = await payload.find({
              collection: 'variants' as any,
              where: buildActiveVariantsWhere(
                payload,
                [{ product: { equals: resolvedProduct.id } }, { hiddenByVariantTypes: { not_equals: true } }],
                'variants',
              ),
              depth: 2,
              pagination: false,
              limit: 0,
            })
            if (variantsResult?.docs?.length > 0) {
              resolvedProduct.variants = sortVariantsByVariantTypesOrder(
                filterActiveVariantsForProduct(variantsResult.docs, resolvedProduct.variantTypes),
                resolvedProduct.variantTypes,
              )
            }
          } catch {
            // Continue without variants
          }
        }

        if (resolvedProduct && resolvedShippingZones.length === 0) {
          try {
            const zonesRes = await payload.find({
              collection: 'shipping-zones' as any,
              where: { enabled: { equals: true } },
              limit: 100,
              depth: 0,
            })
            resolvedShippingZones = zonesRes?.docs || []
          } catch {
            // Continue without shipping zones
          }
        }
      } catch {
        resolvedProduct = null
      }
    }
  }

  // Ensure variants array (and variant.image media) is populated even if resolvedProduct was passed at shallow depth
  if (
    resolvedProduct &&
    Boolean(resolvedProduct.enableVariants) &&
    needsVariantsHydration(resolvedProduct.variants)
  ) {
    try {
      const payload = await getResolvedPayload()
      const variantsResult = await payload.find({
        collection: 'variants' as any,
        where: buildActiveVariantsWhere(
          payload,
          [{ product: { equals: resolvedProduct.id } }, { hiddenByVariantTypes: { not_equals: true } }],
          'variants',
        ),
        depth: 2,
        pagination: false,
        limit: 0,
      })
      if (variantsResult?.docs?.length > 0) {
        resolvedProduct.variants = sortVariantsByVariantTypesOrder(
          filterActiveVariantsForProduct(variantsResult.docs, resolvedProduct.variantTypes),
          resolvedProduct.variantTypes,
        )
      }
    } catch {
      // Continue without variants
    }
  }

  // Extract variantTypes from the product if not provided as prop
  if (!resolvedVariantTypes && resolvedProduct) {
    const rawVt = resolvedProduct.variantTypes
    if (Array.isArray(rawVt) && rawVt.length > 0) {
      resolvedVariantTypes = rawVt
    } else if (rawVt && Array.isArray(rawVt.docs) && rawVt.docs.length > 0) {
      resolvedVariantTypes = rawVt.docs
    }
  }

  if (!resolvedProduct) {
    return (
      <div className="container py-12 text-center border border-dashed rounded-xl my-4 bg-muted/30">
        <p className="text-muted-foreground font-medium">No product selected</p>
        <p className="text-sm text-muted-foreground/70 mt-1">
          Select a product in the block settings or ensure this page template is linked to a product
          document.
        </p>
      </div>
    )
  }

  if (!isProductSellable(resolvedProduct) || (!props.draft && isDraftDocument(resolvedProduct))) {
    if (document) {
      notFound()
    }
    return null
  }

  const categoryId =
    primaryCategoryId ??
    (Array.isArray(resolvedProduct.categories) && resolvedProduct.categories[0]
      ? typeof resolvedProduct.categories[0] === 'object'
        ? resolvedProduct.categories[0].id
        : resolvedProduct.categories[0]
      : null)

  return (
    <div className="w-full">
      <SingleProduct
        product={resolvedProduct}
        reviewsEnabled={showReviews !== false && reviewsEnabled !== false}
        shippingZones={resolvedShippingZones}
        variantTypes={resolvedVariantTypes}
      />
      {showRelatedProducts !== false &&
        (relatedProductsNode || (
          <RelatedProducts docId={resolvedProduct.id} categoryId={categoryId} />
        ))}
    </div>
  )
}

export default SingleProductBlock
