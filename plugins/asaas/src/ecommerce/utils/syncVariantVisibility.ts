import type { Payload } from 'payload'
import { computeParentInventoryFromVariants } from './inventory'
import {
  extractRefId,
  extractVariantTypeIds,
  formatVariantAutoTitle,
  isVariantDeleted,
  isVariantMatchingProductTypes,
  normalizeDocsList,
} from './variantVisibility'

/**
 * Returns `true` when the target collection has Payload soft-delete (`trash: true`)
 * enabled according to the runtime Payload instance or config.
 */
export function collectionHasTrash(
  payload: Payload | null | undefined,
  collectionSlug = 'variants',
): boolean {
  if (!payload || !collectionSlug) return false
  const target = collectionSlug.trim().toLowerCase()

  const collectionsMap = (payload as any).collections
  if (collectionsMap && typeof collectionsMap === 'object') {
    const direct = collectionsMap[collectionSlug] ?? collectionsMap[target]
    if (direct?.config) {
      return Boolean(direct.config?.trash)
    }
    for (const entry of Object.values(collectionsMap) as any[]) {
      if (entry?.config?.slug && String(entry.config.slug).toLowerCase() === target) {
        return Boolean(entry.config?.trash)
      }
    }
  }

  const configCollections = (payload as any).config?.collections
  if (Array.isArray(configCollections)) {
    const matched = configCollections.find(
      (col: any) => col?.slug && String(col.slug).toLowerCase() === target,
    )
    if (matched) {
      return Boolean(matched?.trash)
    }
  }

  return false
}

/**
 * Builds a `variants` `where` query that only adds a `deletedAt` filter when the
 * target collection actually has `trash: true` enabled (omitting `deletedAt` when
 * `trash: false` prevents Payload `QueryError: The following path cannot be queried: deletedAt`).
 */
export function buildActiveVariantsWhere(
  payload: Payload | null | undefined,
  baseConditions: Record<string, any>[],
  variantsCollectionSlug = 'variants',
): Record<string, any> {
  const conditions = [...baseConditions]
  if (collectionHasTrash(payload, variantsCollectionSlug)) {
    conditions.push({
      or: [{ deletedAt: { exists: false } }, { deletedAt: { equals: null } }],
    })
  }
  return { and: conditions }
}

/**
 * Permanently removes legacy soft-deleted (`deletedAt` set) variant documents from MongoDB
 * once `variants` uses hard deletion (`trash: false`), preventing old trashed rows from
 * resurfacing as active phantom duplicates.
 */
export async function purgeLegacyTrashedVariants(
  payload: Payload | null | undefined,
  options?: {
    productId?: string | number | null
    variantsSlug?: string
  },
): Promise<number> {
  const variantsSlug = options?.variantsSlug || 'variants'
  if (!payload || collectionHasTrash(payload, variantsSlug)) {
    return 0
  }

  try {
    const variantsModel =
      (payload as any)?.db?.collections?.[variantsSlug] ||
      (payload as any)?.db?.models?.[variantsSlug]

    if (!variantsModel || typeof variantsModel.deleteMany !== 'function') {
      return 0
    }

    const filter: Record<string, any> = {
      deletedAt: { $exists: true, $nin: [null, ''] },
    }
    const productId = extractRefId(options?.productId)
    if (productId) {
      filter.product = productId
    }

    const res = await variantsModel.deleteMany(filter)
    return Number(res?.deletedCount) || 0
  } catch {
    return 0
  }
}

/**
 * Batch-fetches `variantType` IDs for a list of variant option references so
 * option->variantType matching works reliably regardless of query depth.
 */
export async function buildOptionToVariantTypeMapFromPayload(
  payload: Payload,
  variantsOrOptions: unknown[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  const missingOptionIds = new Set<string>()

  const inspectOption = (opt: unknown) => {
    if (!opt) return
    if (typeof opt === 'object') {
      const obj = opt as Record<string, unknown>
      const optId = extractRefId(obj)
      const typeId = 'variantType' in obj ? extractRefId(obj.variantType) : null
      if (optId && typeId) {
        map.set(optId, typeId)
      } else if (optId) {
        missingOptionIds.add(optId)
      }
      return
    }
    const optId = extractRefId(opt)
    if (optId && !map.has(optId)) {
      missingOptionIds.add(optId)
    }
  }

  for (const item of variantsOrOptions) {
    if (item && typeof item === 'object' && 'options' in (item as Record<string, unknown>)) {
      const opts = normalizeDocsList((item as Record<string, any>).options)
      for (const opt of opts) inspectOption(opt)
    } else {
      inspectOption(item)
    }
  }

  if (missingOptionIds.size > 0) {
    const ids = Array.from(missingOptionIds)
    const res = await payload
      .find({
        collection: 'variantOptions' as any,
        where: { id: { in: ids } },
        depth: 0,
        limit: ids.length,
        pagination: false,
        overrideAccess: true,
        select: {
          variantType: true,
        } as any,
      })
      .catch(() => null)

    for (const optDoc of res?.docs ?? []) {
      const optId = extractRefId(optDoc)
      const typeId = extractRefId((optDoc as Record<string, any>)?.variantType)
      if (optId && typeId) {
        map.set(optId, typeId)
      }
    }
  }

  return map
}

/**
 * Computes whether a single variant's `options` should be marked
 * `hiddenByVariantTypes: true` against its parent product's `variantTypes`.
 */
export async function computeVariantHiddenFlag({
  payload,
  productId,
  productVariantTypes,
  options,
}: {
  payload: Payload
  productId?: string | number | null
  productVariantTypes?: unknown
  options: unknown
}): Promise<boolean> {
  let effectiveVariantTypes = productVariantTypes

  if (effectiveVariantTypes === undefined && productId) {
    const product = await payload
      .findByID({
        collection: 'products' as any,
        id: String(productId),
        depth: 0,
        draft: true,
        overrideAccess: true,
        select: {
          variantTypes: true,
        } as any,
      })
      .catch(() => null)

    if (!product) return false
    effectiveVariantTypes = (product as Record<string, any>).variantTypes ?? []
  }

  const activeTypeIds = extractVariantTypeIds(effectiveVariantTypes)
  if (activeTypeIds === null) return false

  const optionList = normalizeDocsList(options as any)
  const optionToTypeMap = await buildOptionToVariantTypeMapFromPayload(payload, optionList)
  const matches = isVariantMatchingProductTypes(
    { options: optionList },
    activeTypeIds,
    optionToTypeMap,
  )
  return !matches
}

/**
 * Non-destructively synchronizes `hiddenByVariantTypes` across ALL non-trashed
 * variations of a product whenever the product's `variantTypes` change (or a
 * variation is created/updated/deleted), AND updates the parent product's
 * aggregated `inventory` from ONLY visible variations.
 *
 * - NEVER deletes any variant document.
 * - Variants whose options no longer match `product.variantTypes` are updated
 *   with `hiddenByVariantTypes: true`.
 * - Previously hidden variants whose attributes are restored to
 *   `product.variantTypes` are updated back to `hiddenByVariantTypes: false`.
 */
export async function syncProductVariantsVisibilityAndInventory({
  payload,
  productId: rawProductId,
  productDoc,
  updateParentInventory = true,
  syncVisibilityFlags = true,
}: {
  payload: Payload
  productId?: string | number | null
  productDoc?: Record<string, any> | null
  updateParentInventory?: boolean
  syncVisibilityFlags?: boolean
}): Promise<{
  visibleVariants: Record<string, any>[]
  hiddenVariants: Record<string, any>[]
  updatedVariantCount: number
  parentInventory: number | null
}> {
  const productId = extractRefId(rawProductId ?? productDoc?.id)
  if (!productId) {
    return {
      visibleVariants: [],
      hiddenVariants: [],
      updatedVariantCount: 0,
      parentInventory: null,
    }
  }

  let product = productDoc ?? null
  if (!product) {
    product = (await payload
      .findByID({
        collection: 'products' as any,
        id: productId,
        depth: 0,
        draft: true,
        overrideAccess: true,
        select: {
          enableVariants: true,
          variantTypes: true,
          inventory: true,
        } as any,
      })
      .catch(() => null)) as Record<string, any> | null
  }

  if (!product) {
    return {
      visibleVariants: [],
      hiddenVariants: [],
      updatedVariantCount: 0,
      parentInventory: null,
    }
  }

  const variantsRes = await payload
    .find({
      collection: 'variants' as any,
      where: buildActiveVariantsWhere(payload, [{ product: { equals: productId } }], 'variants'),
      depth: 1,
      draft: true,
      pagination: false,
      limit: 0,
      overrideAccess: true,
    })
    .catch(() => null)

  const allNonTrashedVariants = ((variantsRes?.docs ?? []) as Record<string, any>[]).filter(
    (v) => v && typeof v === 'object' && !isVariantDeleted(v),
  )

  const optionToTypeMap = await buildOptionToVariantTypeMapFromPayload(
    payload,
    allNonTrashedVariants,
  )

  const activeVariantTypes = product.variantTypes ?? []
  const visibleVariants: Record<string, any>[] = []
  const hiddenVariants: Record<string, any>[] = []
  let updatedVariantCount = 0

  for (const variant of allNonTrashedVariants) {
    const matches = isVariantMatchingProductTypes(variant, activeVariantTypes, optionToTypeMap)
    const shouldBeHidden = !matches

    if (matches) {
      visibleVariants.push(variant)
    } else {
      hiddenVariants.push(variant)
    }

    if (syncVisibilityFlags && Boolean(variant.hiddenByVariantTypes) !== shouldBeHidden) {
      const isDraftOnly = variant._status === 'draft'
      await payload
        .update({
          collection: 'variants' as any,
          id: String(variant.id),
          data: { hiddenByVariantTypes: shouldBeHidden } as any,
          draft: isDraftOnly,
          overrideAccess: true,
          context: {
            skipParentInventorySync: true,
            syncingVariantVisibility: true,
          },
        })
        .catch(() => null)
      updatedVariantCount += 1
    }
  }

  let parentInventory: number | null = null
  if (updateParentInventory && Boolean(product.enableVariants)) {
    parentInventory = computeParentInventoryFromVariants(visibleVariants)
    if (product.inventory !== parentInventory) {
      await payload
        .update({
          collection: 'products' as any,
          id: productId,
          data: { inventory: parentInventory } as any,
          overrideAccess: true,
          context: {
            syncingVariantInventory: true,
            skipVariantVisibilitySync: true,
          },
        })
        .catch(() => null)
    }
  }

  return {
    visibleVariants,
    hiddenVariants,
    updatedVariantCount,
    parentInventory,
  }
}

function translateEcommerceValidation(
  req: any,
  key:
    | 'productRequired'
    | 'variantOptionsAlreadyExists'
    | 'variantOptionsRequired'
    | 'variantOptionsRequiredAll',
  fallback: string,
): string {
  if (typeof req?.t === 'function') {
    for (const fullKey of [`plugin-ecommerce:${key}`, `ecommerce:${key}`]) {
      const translated = req.t(fullKey)
      if (typeof translated === 'string' && translated && translated !== fullKey && translated !== key) {
        return translated
      }
    }
  }
  return fallback
}

/**
 * Generates a human-readable administrative title (`Product - Option 1 - Option 2`,
 * with variation values ordered alphabetically) by default while preserving explicit
 * custom admin titles and safely handling draft parent products or object refs.
 */
export function buildVariantTitleBeforeChange(props?: {
  productsSlug?: string
  variantOptionsSlug?: string
}) {
  const productsSlug = props?.productsSlug || 'products'
  const variantOptionsSlug = props?.variantOptionsSlug || 'variantOptions'

  return async ({ data, originalDoc, req, context }: any) => {
    if (!data || typeof data !== 'object') return data
    if (
      context?.syncingVariantVisibility ||
      req?.context?.syncingVariantVisibility
    ) {
      return data
    }

    const rawOptions: unknown[] = Array.isArray(data.options)
      ? data.options
      : Array.isArray(originalDoc?.options)
        ? originalDoc.options
        : []
    const optionIds = rawOptions
      .map((opt: unknown) => extractRefId(opt))
      .filter((id: string | null): id is string => Boolean(id))

    if (optionIds.length > 0 && req?.payload) {
      const productId = extractRefId(data.product ?? originalDoc?.product)
      let cleanProductTitle = ''

      if (productId) {
        const product = await req.payload
          .findByID({
            collection: productsSlug as any,
            id: productId,
            depth: 0,
            draft: true,
            overrideAccess: true,
            select: {
              title: true,
            } as any,
          })
          .catch(() => null)

        const productTitle = (product as Record<string, any> | null)?.title
        if (typeof productTitle === 'string' && productTitle.trim()) {
          cleanProductTitle = productTitle.trim()
        }
      }

      const prevOptionIds: string[] = Array.isArray(originalDoc?.options)
        ? originalDoc.options
            .map((opt: unknown) => extractRefId(opt))
            .filter((id: string | null): id is string => Boolean(id))
        : []

      const idsToFetch = Array.from(new Set([...optionIds, ...prevOptionIds]))
      const optionDocsRes = await req.payload
        .find({
          collection: variantOptionsSlug as any,
          where: { id: { in: idsToFetch } },
          depth: 0,
          limit: idsToFetch.length,
          pagination: false,
          overrideAccess: true,
          select: {
            label: true,
            value: true,
          } as any,
        })
        .catch(() => null)

      const labelById = new Map<string, string>()
      for (const optDoc of optionDocsRes?.docs ?? []) {
        const optObj = optDoc as Record<string, any> | null
        const id = extractRefId(optObj)
        const rawLabel = optObj?.label ?? optObj?.value
        if (id && typeof rawLabel === 'string' && rawLabel.trim()) {
          labelById.set(id, rawLabel.trim())
        }
      }

      const toOptionLabels = (ids: readonly string[]) =>
        ids.map((id) => labelById.get(id) || '').filter(Boolean)

      const optionLabels = toOptionLabels(optionIds)
      const autoTitle = formatVariantAutoTitle(cleanProductTitle, optionLabels)

      if (autoTitle) {
        const incomingTitle = typeof data.title === 'string' ? data.title.trim() : ''
        const prevLabels = toOptionLabels(prevOptionIds)
        const prevAutoTitle = formatVariantAutoTitle(cleanProductTitle, prevLabels)
        const prevLegacyEmDash = cleanProductTitle
          ? [cleanProductTitle, ...prevLabels].join(' — ')
          : prevLabels.join(' — ')

        const shouldAutoPopulate =
          !incomingTitle ||
          incomingTitle === cleanProductTitle ||
          incomingTitle === autoTitle ||
          (prevAutoTitle && incomingTitle === prevAutoTitle) ||
          (prevLegacyEmDash && incomingTitle === prevLegacyEmDash)

        if (shouldAutoPopulate) {
          data.title = autoTitle
        }
      }
    }

    return data
  }
}

function isArabicRequest(req: any): boolean {
  const locale = typeof req?.locale === 'string' ? req.locale.toLowerCase() : ''
  const lang = typeof req?.i18n?.language === 'string' ? req.i18n.language.toLowerCase() : ''
  return locale === 'ar' || locale.startsWith('ar-') || lang === 'ar' || lang.startsWith('ar-')
}

async function resolveDuplicateVariantErrorMessage({
  payload,
  variantOptionsSlug,
  selectedOptionIds,
  optionList,
  activeTypeIds,
  req,
}: {
  payload: Payload
  variantOptionsSlug: string
  selectedOptionIds: string[]
  optionList?: unknown[]
  activeTypeIds?: string[] | null
  req?: any
}): Promise<string> {
  const metaById = new Map<string, { label: string; variantTypeId: string | null }>()

  for (const rawOpt of optionList ?? []) {
    if (!rawOpt || typeof rawOpt !== 'object') continue
    const optObj = rawOpt as Record<string, unknown>
    const optId = extractRefId(optObj)
    if (!optId) continue
    const rawLabel = optObj.label ?? optObj.value
    const label = typeof rawLabel === 'string' && rawLabel.trim() ? rawLabel.trim() : ''
    const vtId = 'variantType' in optObj ? extractRefId(optObj.variantType) : null
    if (label) {
      metaById.set(optId, { label, variantTypeId: vtId })
    }
  }

  const needsFetch = selectedOptionIds.some((id) => !metaById.has(id))
  if (needsFetch && selectedOptionIds.length > 0) {
    const optDocsRes = await payload
      .find({
        collection: variantOptionsSlug as any,
        where: { id: { in: selectedOptionIds } },
        depth: 0,
        limit: selectedOptionIds.length,
        pagination: false,
        overrideAccess: true,
        select: {
          label: true,
          value: true,
          variantType: true,
        } as any,
      })
      .catch(() => null)

    for (const optDoc of optDocsRes?.docs ?? []) {
      const optObj = optDoc as Record<string, unknown>
      const optId = extractRefId(optObj)
      if (!optId) continue
      const rawLabel = optObj.label ?? optObj.value
      const label = typeof rawLabel === 'string' && rawLabel.trim() ? rawLabel.trim() : optId
      const vtId = extractRefId(optObj.variantType)
      metaById.set(optId, { label, variantTypeId: vtId })
    }
  }

  const orderedIds = [...selectedOptionIds]
  if (activeTypeIds && activeTypeIds.length > 0) {
    const typeOrder = new Map(activeTypeIds.map((tId, idx) => [tId, idx]))
    orderedIds.sort((a, b) => {
      const idxA = typeOrder.get(metaById.get(a)?.variantTypeId ?? '') ?? Number.MAX_SAFE_INTEGER
      const idxB = typeOrder.get(metaById.get(b)?.variantTypeId ?? '') ?? Number.MAX_SAFE_INTEGER
      return idxA - idxB
    })
  }

  const comboLabel = orderedIds
    .map((id) => metaById.get(id)?.label)
    .filter((label): label is string => Boolean(label))
    .join(' — ')

  if (isArabicRequest(req)) {
    return comboLabel
      ? `هذا المتغير (${comboLabel}) موجود بالفعل لهذا المنتج. يرجى اختيار خيارات أخرى.`
      : translateEcommerceValidation(
          req,
          'variantOptionsAlreadyExists',
          'هذا المزيج من المتغيرات موجود بالفعل. يرجى اختيار خيارات مختلفة.',
        )
  }

  return comboLabel
    ? `This variation (${comboLabel}) already exists for this product. Please choose different options.`
    : translateEcommerceValidation(
        req,
        'variantOptionsAlreadyExists',
        'This variant combo is already in use by another variant. Please select different options.',
      )
}

/**
 * Checks whether any non-deleted sibling variant on the same product already owns
 * the selected option set, returning a localized descriptive error message if duplicated.
 */
export async function checkDuplicateVariantCombo({
  payload,
  variantsCollectionSlug = 'variants',
  variantOptionsSlug = 'variantOptions',
  productId,
  currentVariantId,
  selectedOptionIds,
  optionList,
  activeTypeIds,
  req,
}: {
  payload: Payload
  variantsCollectionSlug?: string
  variantOptionsSlug?: string
  productId: string
  currentVariantId?: string | null
  selectedOptionIds: string[]
  optionList?: unknown[]
  activeTypeIds?: string[] | null
  req?: any
}): Promise<string | null> {
  if (selectedOptionIds.length === 0) return null

  const hasTrash = collectionHasTrash(payload, variantsCollectionSlug)
  const variantsRes = await payload
    .find({
      collection: variantsCollectionSlug as any,
      where: buildActiveVariantsWhere(
        payload,
        [
          { product: { equals: productId } },
          ...(currentVariantId ? [{ id: { not_equals: currentVariantId } }] : []),
        ],
        variantsCollectionSlug,
      ),
      depth: 0,
      draft: true,
      pagination: false,
      limit: 0,
      overrideAccess: true,
      select: {
        product: true,
        options: true,
        ...(hasTrash ? { deletedAt: true } : {}),
      } as any,
    })
    .catch(() => null)

  const selectedSet = new Set(selectedOptionIds)
  for (const sibling of (variantsRes?.docs ?? []) as Record<string, any>[]) {
    if (!sibling || typeof sibling !== 'object') continue
    if (isVariantDeleted(sibling)) continue

    const siblingId = extractRefId(sibling)
    if (currentVariantId && siblingId === currentVariantId) continue

    const siblingProductId = extractRefId(sibling.product)
    if (sibling.product !== undefined && siblingProductId && siblingProductId !== productId) {
      continue
    }

    const siblingOptionIds = Array.from(
      new Set(
        normalizeDocsList(sibling.options)
          .map((opt) => extractRefId(opt))
          .filter((optId): optId is string => Boolean(optId)),
      ),
    )
    if (siblingOptionIds.length === 0) continue

    if (
      siblingOptionIds.length === selectedSet.size &&
      siblingOptionIds.every((optId) => selectedSet.has(optId))
    ) {
      return resolveDuplicateVariantErrorMessage({
        payload,
        variantOptionsSlug,
        selectedOptionIds,
        optionList,
        activeTypeIds,
        req,
      })
    }
  }

  return null
}

/**
 * Replaces the upstream `@payloadcms/plugin-ecommerce` `variants.options` validator so that:
 * 1. System visibility-sync updates (`req.context.syncingVariantVisibility`) and
 *    soft-deletes (`data.deletedAt`) are never blocked by stale option sets.
 * 2. Draft products (`draft: true`), missing/undefined sibling `variant.options` arrays
 *    (e.g. abandoned autosaved variant drafts), populated objects, and `args.id`
 *    exclusions are handled safely without crashing (`Cannot read properties of
 *    undefined (reading 'length')`).
 * 3. Normal creates/updates enforce required option completeness, active `variantTypes`
 *    membership, and duplicate-combo uniqueness across non-deleted sibling variants.
 */
export function wrapVariantOptionsValidator(
  _defaultValidate?: ((value: any, args: any) => any) | null,
) {
  return async (value: any, args: any): Promise<true | string> => {
    const { data, originalDoc, id: idFromArgs, req, custom, collectionSlug } = args || {}

    if (req?.context?.syncingVariantVisibility) {
      return true
    }

    // Never block trashing/soft-deleting an existing variation
    if (data && isVariantDeleted(data)) {
      return true
    }

    const optionList = normalizeDocsList(value)
    const selectedOptionIds = Array.from(
      new Set(
        optionList
          .map((opt) => extractRefId(opt))
          .filter((optId): optId is string => Boolean(optId)),
      ),
    )

    if (selectedOptionIds.length === 0) {
      return translateEcommerceValidation(
        req,
        'variantOptionsRequired',
        'Variant options are required.',
      )
    }

    const productId = extractRefId(data?.product ?? originalDoc?.product)
    if (!productId) {
      return translateEcommerceValidation(req, 'productRequired', 'A product is required.')
    }

    if (!req?.payload) {
      return true
    }

    const productsCollectionSlug =
      typeof custom?.productsSlug === 'string' && custom.productsSlug
        ? custom.productsSlug
        : 'products'
    const variantsCollectionSlug =
      typeof collectionSlug === 'string' && collectionSlug ? collectionSlug : 'variants'
    const variantOptionsSlug =
      typeof custom?.variantOptionsSlug === 'string' && custom.variantOptionsSlug
        ? custom.variantOptionsSlug
        : 'variantOptions'

    const product = await req.payload
      .findByID({
        collection: productsCollectionSlug as any,
        id: productId,
        depth: 0,
        draft: true,
        overrideAccess: true,
        select: {
          variantTypes: true,
        } as any,
      })
      .catch(() => null)

    const activeTypeIds = extractVariantTypeIds((product as Record<string, any>)?.variantTypes)
    if (activeTypeIds && activeTypeIds.length > 0) {
      if (selectedOptionIds.length < activeTypeIds.length) {
        return translateEcommerceValidation(
          req,
          'variantOptionsRequiredAll',
          'All variant options are required.',
        )
      }

      const optionToTypeMap = await buildOptionToVariantTypeMapFromPayload(req.payload, optionList)
      const matches = isVariantMatchingProductTypes(
        { options: optionList },
        activeTypeIds,
        optionToTypeMap,
      )

      if (!matches) {
        return 'Selected variation options must match the product’s currently active Variant Types.'
      }
    }

    const currentVariantId = extractRefId(
      idFromArgs ?? data?.id ?? originalDoc?.id ?? req?.routeParams?.id,
    )
    const duplicateError = await checkDuplicateVariantCombo({
      payload: req.payload,
      variantsCollectionSlug,
      variantOptionsSlug,
      productId,
      currentVariantId,
      selectedOptionIds,
      optionList,
      activeTypeIds,
      req,
    })

    if (duplicateError) {
      return duplicateError
    }

    return true
  }
}

/**
 * Guards explicit `Save Draft` submissions on `variants` against duplicate complete
 * option combinations (since Payload skips field `validate` functions on drafts),
 * while allowing incomplete autosaves and draft-in-progress edits.
 */
export function buildVariantDuplicateBeforeValidateHook(props?: {
  productsSlug?: string
  variantsSlug?: string
  variantOptionsSlug?: string
}) {
  const productsSlug = props?.productsSlug || 'products'
  const variantsSlug = props?.variantsSlug || 'variants'
  const variantOptionsSlug = props?.variantOptionsSlug || 'variantOptions'

  return async ({ data, originalDoc, req, context }: any) => {
    if (!data || typeof data !== 'object' || !req?.payload) return data
    if (
      context?.syncingVariantVisibility ||
      req?.context?.syncingVariantVisibility
    ) {
      return data
    }
    if (isVariantDeleted(data)) return data

    const isAutosave = Boolean(
      req?.context?.isVariantAutosave ||
        req?.query?.autosave === 'true' ||
        req?.query?.autosave === true,
    )
    if (isAutosave) return data

    // Published mutations already invoke `wrapVariantOptionsValidator` during field validation
    const isDraftSave =
      data._status === 'draft' || req?.query?.draft === 'true' || req?.query?.draft === true
    if (!isDraftSave) return data

    const optionList = normalizeDocsList(data.options ?? originalDoc?.options)
    const selectedOptionIds = Array.from(
      new Set(
        optionList
          .map((opt) => extractRefId(opt))
          .filter((optId): optId is string => Boolean(optId)),
      ),
    )
    if (selectedOptionIds.length === 0) return data

    const productId = extractRefId(data.product ?? originalDoc?.product)
    if (!productId) return data

    const product = await req.payload
      .findByID({
        collection: productsSlug as any,
        id: productId,
        depth: 0,
        draft: true,
        overrideAccess: true,
        select: {
          variantTypes: true,
        } as any,
      })
      .catch(() => null)

    const activeTypeIds = extractVariantTypeIds((product as Record<string, any>)?.variantTypes)
    if (activeTypeIds && activeTypeIds.length > 0 && selectedOptionIds.length < activeTypeIds.length) {
      return data
    }

    const currentVariantId = extractRefId(data.id ?? originalDoc?.id ?? req?.routeParams?.id)
    const duplicateError = await checkDuplicateVariantCombo({
      payload: req.payload,
      variantsCollectionSlug: variantsSlug,
      variantOptionsSlug,
      productId,
      currentVariantId,
      selectedOptionIds,
      optionList,
      activeTypeIds,
      req,
    })

    if (duplicateError) {
      const { ValidationError } = await import('payload')
      throw new ValidationError(
        {
          errors: [
            {
              label: isArabicRequest(req) ? 'خيارات المتغير' : 'Variant options',
              message: duplicateError,
              path: 'options',
            },
          ],
          req,
        },
        req?.t,
      )
    }

    return data
  }
}
