import 'only-server'

import type { Endpoint, Payload, PayloadRequest } from 'payload'
import { isAdmin, isEditor } from '../../auth/roleChecks'
import {
  buildActiveVariantsWhere,
  collectionHasTrash,
  purgeLegacyTrashedVariants,
  syncProductVariantsVisibilityAndInventory,
} from '../utils/syncVariantVisibility'
import {
  collectExistingVariantCombos,
  computeRemainingVariantCombinations,
  extractRefId,
  extractVariantTypeIds,
  formatVariantAutoTitle,
  isVariantDeleted,
  type VariantTypeChoiceGroup,
} from '../utils/variantVisibility'

export const MAX_POPULATE_VARIANTS = 250

export interface PopulateProductVariantsParams {
  payload: Payload
  productId: string | number
  user?: any
  locale?: string
  productsSlug?: string
  variantsSlug?: string
  variantTypesSlug?: string
}

export interface PopulateProductVariantsResult {
  ok: boolean
  status: number
  createdCount: number
  existingCount: number
  totalPossible: number
  createdVariantIds: string[]
  message: string
  error?: string
}

function isArabicLocale(locale?: string): boolean {
  const normalized = typeof locale === 'string' ? locale.trim().toLowerCase() : ''
  return normalized === 'ar' || normalized.startsWith('ar-')
}

/**
 * Pure server service that generates all missing variation combinations for a product:
 * - Sets default `inventory` to `0`
 * - Leaves explicit per-variant currency pricing unset so each variation follows the parent price
 * - Formats default `title` as `Product title - Variation1 - Variation2` in alphabetical option order
 */
export async function populateProductVariants({
  payload,
  productId: rawProductId,
  user,
  locale,
  productsSlug = 'products',
  variantsSlug = 'variants',
  variantTypesSlug = 'variantTypes',
}: PopulateProductVariantsParams): Promise<PopulateProductVariantsResult> {
  const isAr = isArabicLocale(locale)
  const productId = extractRefId(rawProductId)

  if (!productId) {
    const error = isAr ? 'معرّف المنتج مطلوب.' : 'A valid product ID is required.'
    return {
      ok: false,
      status: 400,
      createdCount: 0,
      existingCount: 0,
      totalPossible: 0,
      createdVariantIds: [],
      message: error,
      error,
    }
  }

  const accessOpts = user ? { user, overrideAccess: false } : { overrideAccess: true }

  const product = (await payload
    .findByID({
      collection: productsSlug as any,
      id: productId,
      depth: 0,
      draft: true,
      select: {
        title: true,
        enableVariants: true,
        variantTypes: true,
      } as any,
      ...accessOpts,
    })
    .catch(() => null)) as Record<string, any> | null

  if (!product) {
    const error = isAr ? 'لم يتم العثور على المنتج.' : 'Product not found.'
    return {
      ok: false,
      status: 404,
      createdCount: 0,
      existingCount: 0,
      totalPossible: 0,
      createdVariantIds: [],
      message: error,
      error,
    }
  }

  if (!product.enableVariants) {
    const error = isAr
      ? 'المتغيرات غير مفعّلة لهذا المنتج.'
      : 'Variations are not enabled for this product.'
    return {
      ok: false,
      status: 400,
      createdCount: 0,
      existingCount: 0,
      totalPossible: 0,
      createdVariantIds: [],
      message: error,
      error,
    }
  }

  const variantTypeIds = extractVariantTypeIds(product.variantTypes) ?? []
  if (variantTypeIds.length === 0) {
    const error = isAr
      ? 'يرجى تحديد وحفظ أنواع المتغيرات على المنتج أولاً.'
      : 'Please select and save Variant Types on the product before populating variations.'
    return {
      ok: false,
      status: 400,
      createdCount: 0,
      existingCount: 0,
      totalPossible: 0,
      createdVariantIds: [],
      message: error,
      error,
    }
  }

  const variantTypes: VariantTypeChoiceGroup[] = []
  for (const typeId of variantTypeIds) {
    const vt = (await payload
      .findByID({
        collection: variantTypesSlug as any,
        id: typeId,
        depth: 1,
        joins: {
          options: {
            sort: '_variantOptions_options_order',
            limit: 500,
          },
        } as any,
        ...accessOpts,
      })
      .catch(() => null)) as Record<string, any> | null

    if (!vt) continue

    const rawOptions: any[] = Array.isArray(vt.options?.docs)
      ? vt.options.docs
      : Array.isArray(vt.options)
        ? vt.options
        : []

    variantTypes.push({
      id: String(vt.id ?? typeId),
      name: String(vt.name || typeId),
      label: String(vt.label || vt.name || typeId),
      options: rawOptions
        .filter((opt) => opt && typeof opt === 'object' && opt.id != null && !isVariantDeleted(opt))
        .map((opt) => ({
          label: String(opt.label || opt.value || opt.id),
          value: String(opt.id),
        })),
    })
  }

  const emptyType = variantTypes.find((vt) => vt.options.length === 0)
  if (variantTypes.length !== variantTypeIds.length || emptyType) {
    const typeName = emptyType?.label || emptyType?.name || ''
    const error = isAr
      ? `يجب إضافة خيار واحد على الأقل لكل نوع متغير محدد${typeName ? ` (${typeName})` : ''}.`
      : `Every selected Variant Type must have at least one option${typeName ? ` (${typeName})` : ''} before populating variations.`
    return {
      ok: false,
      status: 400,
      createdCount: 0,
      existingCount: 0,
      totalPossible: 0,
      createdVariantIds: [],
      message: error,
      error,
    }
  }

  await purgeLegacyTrashedVariants(payload, { productId, variantsSlug })

  const hasTrash = collectionHasTrash(payload, variantsSlug)
  const existingRes = await payload
    .find({
      collection: variantsSlug as any,
      where: buildActiveVariantsWhere(payload, [{ product: { equals: productId } }], variantsSlug),
      depth: 0,
      draft: true,
      pagination: false,
      limit: 0,
      select: {
        product: true,
        options: true,
        ...(hasTrash ? { deletedAt: true } : {}),
      } as any,
      overrideAccess: true,
    })
    .catch(() => null)

  if (!existingRes) {
    const error = isAr
      ? 'تعذر قراءة المتغيرات الحالية للمنتج.'
      : 'Failed to load existing product variations.'
    return {
      ok: false,
      status: 500,
      createdCount: 0,
      existingCount: 0,
      totalPossible: 0,
      createdVariantIds: [],
      message: error,
      error,
    }
  }

  const existingCombos = collectExistingVariantCombos(existingRes.docs ?? [], variantTypes, {
    productId,
  })
  const existingComboKeySet = new Set(existingCombos.map((tuple) => tuple.join('\0')))
  const plan = computeRemainingVariantCombinations(variantTypes, existingCombos, {
    maxCombinations: MAX_POPULATE_VARIANTS,
  })

  if (plan.remainingCount === 0) {
    const message = isAr
      ? 'جميع تركيبات المتغيرات الممكنة موجودة بالفعل.'
      : 'All possible variation combinations already exist.'
    return {
      ok: true,
      status: 200,
      createdCount: 0,
      existingCount: plan.existingCount,
      totalPossible: plan.totalPossible,
      createdVariantIds: [],
      message,
    }
  }

  if (plan.truncated || plan.remainingCount > MAX_POPULATE_VARIANTS) {
    const error = isAr
      ? `لا يمكن توليد ${plan.remainingCount} متغيراً دفعة واحدة (الحد الأقصى ${MAX_POPULATE_VARIANTS}).`
      : `Cannot populate ${plan.remainingCount} variations at once (limit is ${MAX_POPULATE_VARIANTS}). Please reduce Variant Types or create them selectively.`
    return {
      ok: false,
      status: 400,
      createdCount: 0,
      existingCount: plan.existingCount,
      totalPossible: plan.totalPossible,
      createdVariantIds: [],
      message: error,
      error,
    }
  }

  // Only create missing combinations; never update or override any existing variant document.
  const createdVariantIds: string[] = []
  for (const combo of plan.combinations) {
    const comboKey = combo.optionIds.join('\0')
    if (existingComboKeySet.has(comboKey)) {
      continue
    }
    existingComboKeySet.add(comboKey)

    const title = formatVariantAutoTitle(product.title, combo.optionLabels)
    // Create sequentially with deterministic option combination ordering
    const created = await payload.create({
      collection: variantsSlug as any,
      data: {
        product: product.id ?? productId,
        title,
        options: combo.optionIds,
        inventory: 0,
      } as any,
      ...accessOpts,
      context: {
        skipParentInventorySync: true,
      },
    })
    if (created?.id !== undefined && created?.id !== null) {
      createdVariantIds.push(String(created.id))
    }
  }

  await syncProductVariantsVisibilityAndInventory({
    payload,
    productId: product.id,
    productDoc: product,
    updateParentInventory: true,
    syncVisibilityFlags: false,
  })

  const message = isAr
    ? `تم توليد ${createdVariantIds.length} متغيراً متبقياً بمخزون 0 (ترث سعر المنتج).`
    : `Generated ${createdVariantIds.length} remaining ${
        createdVariantIds.length === 1 ? 'variation' : 'variations'
      } with 0 stock (following parent price).`

  return {
    ok: true,
    status: 201,
    createdCount: createdVariantIds.length,
    existingCount: plan.existingCount,
    totalPossible: plan.totalPossible,
    createdVariantIds,
    message,
  }
}

/**
 * Request handler shared by `populateProductVariantsEndpoint` (`POST /api/products/populate-variants`).
 */
export async function populateProductVariantsHandler(req: PayloadRequest): Promise<Response> {
  try {
    const user = req.user
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!isAdmin(user) && !isEditor(user)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    let body: Record<string, any> = (req.data as Record<string, any>) || {}
    if ((!body || Object.keys(body).length === 0) && typeof req.json === 'function') {
      body = (await req.json().catch(() => ({}))) || {}
    }

    const productId = body?.productId ?? req.query?.productId
    const productsSlug =
      typeof req.routeParams?.collection === 'string' && req.routeParams.collection
        ? req.routeParams.collection
        : undefined
    const result = await populateProductVariants({
      payload: req.payload,
      productId: productId as string | number,
      user,
      locale: typeof req.locale === 'string' ? req.locale : undefined,
      ...(productsSlug ? { productsSlug } : {}),
    })

    return Response.json(result, { status: result.status })
  } catch (err: any) {
    return Response.json(
      { ok: false, error: err?.message || 'Failed to populate variations.' },
      { status: 500 },
    )
  }
}

/**
 * Collection endpoint on `products` (`POST /api/products/populate-variants`).
 *
 * Must be registered on the `products` collection rather than root `config.endpoints`
 * because Payload's REST dispatcher routes `/api/products/*` exclusively to
 * `products.config.endpoints` without falling back to root `config.endpoints`.
 */
export const populateProductVariantsEndpoint: Omit<Endpoint, 'root'> = {
  path: '/populate-variants',
  method: 'post',
  handler: populateProductVariantsHandler,
}

/**
 * Idempotently attaches `populateProductVariantsEndpoint` (`POST /populate-variants`)
 * onto a `products` collection configuration.
 */
export function withPopulateProductVariantsEndpoint<
  T extends { endpoints?: Omit<Endpoint, 'root'>[] | false },
>(collection: T): T {
  if (collection.endpoints === false) return collection
  const existing = Array.isArray(collection.endpoints) ? collection.endpoints : []
  const alreadyRegistered = existing.some(
    (ep) =>
      ep?.path === populateProductVariantsEndpoint.path &&
      (ep?.method || 'get').toLowerCase() === populateProductVariantsEndpoint.method,
  )
  if (alreadyRegistered) return collection
  return {
    ...collection,
    endpoints: [...existing, populateProductVariantsEndpoint],
  }
}
