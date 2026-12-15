/**
 * Variant Visibility & Attribute Matching Utilities
 *
 * Pure, client-and-server-safe helpers that determine whether a product's
 * variation/SKU matches the product's currently active `variantTypes`.
 *
 * Core invariant:
 * - When an admin changes a product's `variantTypes` (e.g., replaces
 *   "Light Colors" with "Dark Colors"), existing variations whose options
 *   belong to removed attributes are NEVER deleted — they are hidden
 *   non-destructively (`hiddenByVariantTypes: true`) and automatically
 *   reappear if their attributes are re-selected on the product.
 * - Soft-deleted / trashed variations (`deletedAt` set) are always excluded.
 */

export const VARIANTS_CHANGED_EVENT = 'asaas:variants-changed'

/**
 * Extracts a canonical string ID from a Payload relationship reference,
 * populated document, or react-select option value.
 */
export function extractRefId(ref: unknown): string | null {
  if (ref === null || ref === undefined) return null
  if (typeof ref === 'string') {
    const trimmed = ref.trim()
    return trimmed.length > 0 ? trimmed : null
  }
  if (typeof ref === 'number' && Number.isFinite(ref)) {
    return String(ref)
  }
  if (typeof ref === 'object') {
    const obj = ref as Record<string, unknown>
    if ('id' in obj && obj.id !== undefined && obj.id !== null) {
      return extractRefId(obj.id)
    }
    if ('_id' in obj && obj._id !== undefined && obj._id !== null) {
      return extractRefId(obj._id)
    }
    if ('value' in obj && obj.value !== undefined && obj.value !== null) {
      return extractRefId(obj.value)
    }
    if (typeof (obj as { toHexString?: unknown }).toHexString === 'function') {
      return extractRefId((obj as { toHexString: () => string }).toHexString())
    }
  }
  return null
}

/**
 * Normalizes a Payload relationship/join list (plain array or `{ docs: [...] }`)
 * into a flat array.
 */
export function normalizeDocsList<T = any>(
  raw: readonly T[] | { docs?: readonly T[] | null } | null | undefined,
): T[] {
  if (Array.isArray(raw)) return [...raw]
  if (raw && typeof raw === 'object' && Array.isArray((raw as { docs?: readonly T[] }).docs)) {
    return [...(raw as { docs: readonly T[] }).docs]
  }
  return []
}

/**
 * Extracts only populated variant option objects from a Payload relationship/join list,
 * discarding unpopulated bare IDs (`string | number`) that appear at shallow query depths.
 */
export function extractPopulatedVariantOptions<T extends Record<string, any> = Record<string, any>>(
  raw: readonly unknown[] | { docs?: readonly unknown[] | null } | null | undefined,
): T[] {
  return normalizeDocsList<unknown>(raw).filter((opt): opt is T =>
    Boolean(opt && typeof opt === 'object' && ('label' in opt || 'value' in opt || 'id' in opt)),
  )
}

/**
 * Extracts deduplicated `variantType` IDs from a product's `variantTypes` field.
 *
 * Returns `null` when `variantTypes` is `undefined` or `null` (meaning the caller
 * did not select/pass `variantTypes`, so callers should fall back to persisted
 * `hiddenByVariantTypes` rather than hiding all variations).
 * Returns `[]` when `variantTypes` was explicitly provided as an empty list.
 */
export function extractVariantTypeIds(variantTypes: unknown): string[] | null {
  if (variantTypes === undefined || variantTypes === null) return null

  const rawList = Array.isArray(variantTypes)
    ? variantTypes
    : typeof variantTypes === 'object' && Array.isArray((variantTypes as { docs?: unknown[] }).docs)
      ? (variantTypes as { docs: unknown[] }).docs
      : null

  if (rawList === null) return null

  const seen = new Set<string>()
  const result: string[] = []
  for (const item of rawList) {
    const id = extractRefId(item)
    if (id && !seen.has(id)) {
      seen.add(id)
      result.push(id)
    }
  }
  return result
}

/**
 * Builds an `optionId -> variantTypeId` lookup map from populated `variantTypes`
 * documents (whose `.options` join is populated).
 */
export function buildOptionToVariantTypeMap(variantTypes: unknown): Map<string, string> {
  const map = new Map<string, string>()
  const typesList = normalizeDocsList<any>(variantTypes as any)

  for (const vt of typesList) {
    if (!vt || typeof vt !== 'object') continue
    const typeId = extractRefId(vt)
    if (!typeId) continue

    const opts = normalizeDocsList<any>(vt.options)
    for (const opt of opts) {
      const optId = extractRefId(opt)
      if (optId) {
        map.set(optId, typeId)
      }
    }
  }

  return map
}

/**
 * Returns `true` when a variant document has been soft-deleted (trashed).
 */
export function isVariantDeleted(variant: unknown): boolean {
  if (!variant || typeof variant !== 'object') return false
  const deletedAt = (variant as Record<string, unknown>).deletedAt
  if (deletedAt instanceof Date) return !Number.isNaN(deletedAt.getTime())
  return typeof deletedAt === 'string' && deletedAt.trim().length > 0
}

/**
 * Resolves the `variantType` IDs covered by a variant's `options`.
 *
 * Returns `{ resolved: true, typeIds }` when every option's parent `variantType`
 * could be determined (either from populated `opt.variantType` or `optionToTypeMap`).
 * Returns `{ resolved: false, typeIds }` when one or more options are unpopulated
 * bare IDs missing from `optionToTypeMap`.
 */
export function resolveVariantOptionTypeIds(
  variant: unknown,
  optionToTypeMap?: ReadonlyMap<string, string>,
): { resolved: boolean; typeIds: string[] } {
  if (!variant || typeof variant !== 'object') {
    return { resolved: false, typeIds: [] }
  }

  const rawOptions = (variant as Record<string, unknown>).options
  if (rawOptions === undefined || rawOptions === null) {
    return { resolved: false, typeIds: [] }
  }

  const optionsList = normalizeDocsList<any>(rawOptions as any)
  if (optionsList.length === 0) {
    return { resolved: true, typeIds: [] }
  }

  const typeIds: string[] = []
  for (const opt of optionsList) {
    let typeId: string | null = null
    if (opt && typeof opt === 'object' && 'variantType' in opt) {
      typeId = extractRefId((opt as Record<string, unknown>).variantType)
    }
    if (!typeId && optionToTypeMap) {
      const optId = extractRefId(opt)
      if (optId) {
        typeId = optionToTypeMap.get(optId) ?? null
      }
    }
    if (!typeId) {
      return { resolved: false, typeIds }
    }
    typeIds.push(typeId)
  }

  return { resolved: true, typeIds }
}

/**
 * Determines whether a variant document is active and matches the product's
 * currently selected `variantTypes`.
 *
 * Matching rules:
 * 1. Trashed variants (`deletedAt` set) are NEVER active.
 * 2. When `productVariantTypes` is provided AND every option on the variant
 *    can be resolved to its `variantType`, the variant matches iff the set of
 *    option `variantType` IDs exactly equals the product's active `variantType`
 *    IDs (and is non-empty).
 *    - Example: product `[Light Colors, Size]` -> variant `White - Small`
 *      (`{Light Colors, Size}`) matches (`true`).
 *    - Replace `Light Colors` with `Dark Colors` -> product `[Dark Colors, Size]`:
 *      `White - Small` has `{Light Colors, Size}` != `{Dark Colors, Size}` -> hidden (`false`).
 *    - Restore `Light Colors` -> product `[Light Colors, Size]`:
 *      `White - Small` matches again (`true`).
 * 3. When option `variantType` metadata is unavailable (e.g. `depth: 0` queries)
 *    or `productVariantTypes` was not loaded, falls back to the persisted
 *    `variant.hiddenByVariantTypes !== true` flag.
 */
export function isVariantMatchingProductTypes(
  variant: unknown,
  productVariantTypes?: unknown,
  optionToTypeMap?: ReadonlyMap<string, string>,
): boolean {
  if (!variant || typeof variant !== 'object') return false
  if (isVariantDeleted(variant)) return false

  const activeTypeIds = extractVariantTypeIds(productVariantTypes)
  const v = variant as Record<string, unknown>

  if (activeTypeIds !== null) {
    if (activeTypeIds.length === 0) {
      return false
    }

    const effectiveMap =
      optionToTypeMap && optionToTypeMap.size > 0
        ? optionToTypeMap
        : buildOptionToVariantTypeMap(productVariantTypes)

    const { resolved, typeIds } = resolveVariantOptionTypeIds(variant, effectiveMap)
    if (resolved) {
      if (typeIds.length === 0) return false
      const activeSet = new Set(activeTypeIds)
      const variantTypeSet = new Set(typeIds)
      if (variantTypeSet.size !== activeSet.size) return false
      for (const tid of variantTypeSet) {
        if (!activeSet.has(tid)) return false
      }
      return true
    }

    // Options are unpopulated bare IDs without a complete option->type lookup;
    // rely on the server-synced `hiddenByVariantTypes` flag.
    return v.hiddenByVariantTypes !== true
  }

  return v.hiddenByVariantTypes !== true
}

export const VARIANT_OPTION_ORDER_FIELD = '_variantOptions_options_order'

function getOptionDefinitionOrderKey(option: unknown): string | null {
  if (!option || typeof option !== 'object') return null
  const raw = (option as Record<string, unknown>)[VARIANT_OPTION_ORDER_FIELD]
  if (typeof raw === 'string' && raw.length > 0) return raw
  return null
}

/**
 * Sorts a Variant Type's options according to its Values Definition orderable key
 * (`_variantOptions_options_order`) when present, preserving original relative
 * order when order keys are absent or identical.
 */
export function sortVariantOptionsByDefinitionOrder<T>(
  options: readonly T[] | { docs?: readonly T[] | null } | null | undefined,
): T[] {
  const list = normalizeDocsList<T>(options as any)
  if (list.length <= 1) return list

  const hasAnyOrderKey = list.some((opt) => getOptionDefinitionOrderKey(opt) !== null)
  if (!hasAnyOrderKey) return list

  return [...list].sort((a, b) => {
    const ka = getOptionDefinitionOrderKey(a)
    const kb = getOptionDefinitionOrderKey(b)
    if (ka !== null && kb !== null) {
      return ka < kb ? -1 : ka > kb ? 1 : 0
    }
    if (ka !== null) return -1
    if (kb !== null) return 1
    return 0
  })
}

/**
 * Moves `chosenTypeId` to `slotIndex` within the deduplicated ordered `currentIds`
 * list (shifting displaced items cleanly while keeping remaining priorities intact).
 */
export function reorderVariantTypeIds(
  currentIds: readonly string[],
  slotIndex: number,
  chosenTypeId: string,
): string[] {
  const next: string[] = []
  const seen = new Set<string>()
  for (const id of currentIds) {
    if (id && !seen.has(id)) {
      seen.add(id)
      next.push(id)
    }
  }

  if (slotIndex < 0 || slotIndex >= next.length) return next
  const existingIdx = next.indexOf(chosenTypeId)
  if (existingIdx === -1 || existingIdx === slotIndex) return next

  next.splice(existingIdx, 1)
  next.splice(slotIndex, 0, chosenTypeId)
  return next
}

/**
 * Formats an ordinal priority sort label for Variation Type sort dropdowns
 * (`"First Sort by"`, `"Second Sort by"`, etc., plus Arabic equivalents).
 */
export function formatOrdinalSortLabel(index: number, isRtl = false): string {
  const oneBased = Math.max(1, Math.floor(index) + 1)

  if (isRtl) {
    const arOrdinals: Record<number, string> = {
      1: 'الأول',
      2: 'الثاني',
      3: 'الثالث',
      4: 'الرابع',
      5: 'الخامس',
    }
    const label = arOrdinals[oneBased]
    return label ? `الترتيب ${label} حسب` : `الترتيب ${oneBased} حسب`
  }

  const enWords: Record<number, string> = {
    1: 'First',
    2: 'Second',
    3: 'Third',
    4: 'Fourth',
    5: 'Fifth',
  }
  const word = enWords[oneBased]
  if (word) return `${word} Sort by`

  const mod100 = oneBased % 100
  const mod10 = oneBased % 10
  const suffix =
    mod100 >= 11 && mod100 <= 13
      ? 'th'
      : mod10 === 1
        ? 'st'
        : mod10 === 2
          ? 'nd'
          : mod10 === 3
            ? 'rd'
            : 'th'
  return `${oneBased}${suffix} Sort by`
}

/**
 * Sorts product variations lexicographically according to:
 * 1. The priority order of the product's `orderedVariantTypes` (`First Sort by` -> `Second Sort by` -> ...),
 * 2. Within each variation type, the order of its option values as defined on the
 *    Variation Type values definition page (`_variantOptions_options_order` / `options.docs` order).
 */
export function sortVariantsByVariantTypesOrder<T>(
  variants: readonly T[],
  orderedVariantTypes: readonly unknown[] | { docs?: readonly unknown[] | null } | null | undefined,
): T[] {
  if (!Array.isArray(variants) || variants.length <= 1) return [...(variants || [])]

  const orderedTypes = normalizeDocsList<any>(orderedVariantTypes as any).filter(
    (vt) => Boolean(extractRefId(vt)),
  )
  if (orderedTypes.length === 0) return [...variants]

  const priorityTypeIds: string[] = []
  const rankMapByTypeId = new Map<string, Map<string, number>>()
  const optionToTypeId = new Map<string, string>()

  for (const vt of orderedTypes) {
    const typeId = extractRefId(vt)
    if (!typeId || rankMapByTypeId.has(typeId)) continue

    priorityTypeIds.push(typeId)
    const optionRankById = new Map<string, number>()
    const rawVtOptions =
      vt && typeof vt === 'object' ? (vt as { options?: unknown }).options : undefined
    const sortedOpts = sortVariantOptionsByDefinitionOrder(
      extractPopulatedVariantOptions(rawVtOptions as any),
    )

    sortedOpts.forEach((opt, rankIdx) => {
      const optId = extractRefId(opt)
      if (optId) {
        if (!optionRankById.has(optId)) {
          optionRankById.set(optId, rankIdx)
        }
        optionToTypeId.set(optId, typeId)
      }
    })

    rankMapByTypeId.set(typeId, optionRankById)
  }

  if (priorityTypeIds.length === 0) return [...variants]

  type SortSlotKey = {
    rank: number
    orderKey: string | null
    label: string
  }

  const slotKeysByVariant = variants.map((variant) => {
    const perSlot = new Map<string, SortSlotKey>()
    const vOpts =
      variant && typeof variant === 'object'
        ? normalizeDocsList<any>((variant as { options?: unknown }).options as any)
        : []

    for (const opt of vOpts) {
      const optId = extractRefId(opt)
      if (!optId) continue

      const directTypeId =
        opt && typeof opt === 'object'
          ? extractRefId((opt as { variantType?: unknown }).variantType)
          : null
      const typeId = optionToTypeId.get(optId) ?? directTypeId
      if (!typeId || perSlot.has(typeId)) continue

      const rankMap = rankMapByTypeId.get(typeId)
      const rank = rankMap?.get(optId) ?? Number.POSITIVE_INFINITY
      const orderKey = getOptionDefinitionOrderKey(opt)
      const rawLabel =
        opt && typeof opt === 'object'
          ? ((opt as Record<string, unknown>).label ?? (opt as Record<string, unknown>).value ?? '')
          : ''
      const label = typeof rawLabel === 'string' ? rawLabel.trim() : ''

      perSlot.set(typeId, { rank, orderKey, label })
    }

    return priorityTypeIds.map(
      (typeId): SortSlotKey =>
        perSlot.get(typeId) ?? {
          rank: Number.POSITIVE_INFINITY,
          orderKey: null,
          label: '',
        },
    )
  })

  const indices = variants.map((_, idx) => idx)
  indices.sort((idxA, idxB) => {
    const keysA = slotKeysByVariant[idxA]
    const keysB = slotKeysByVariant[idxB]

    for (let p = 0; p < priorityTypeIds.length; p++) {
      const a = keysA[p]
      const b = keysB[p]

      if (a.rank !== b.rank) {
        return a.rank - b.rank
      }

      if (a.orderKey !== null && b.orderKey !== null && a.orderKey !== b.orderKey) {
        return a.orderKey < b.orderKey ? -1 : 1
      }
      if (a.orderKey !== null && b.orderKey === null) return -1
      if (a.orderKey === null && b.orderKey !== null) return 1

      if (a.label !== b.label) {
        if (!a.label) return 1
        if (!b.label) return -1
        const cmp = a.label.localeCompare(b.label, undefined, {
          sensitivity: 'base',
          numeric: true,
        })
        if (cmp !== 0) return cmp
      }
    }

    return 0
  })

  return indices.map((idx) => variants[idx])
}

/**
 * Partitions a product's variants into:
 * - `visible`: non-deleted variants matching the product's current `variantTypes`
 * - `hidden`: non-deleted variants hidden because their attributes do not match
 *
 * Soft-deleted (`deletedAt`) variants are excluded from both lists.
 */
export function partitionVariantsByProductTypes<T = any>(
  variants: readonly T[] | { docs?: readonly T[] | null } | null | undefined,
  productVariantTypes?: unknown,
  optionToTypeMap?: ReadonlyMap<string, string>,
): { visible: T[]; hidden: T[] } {
  const list = normalizeDocsList<T>(variants)
  const effectiveMap =
    optionToTypeMap && optionToTypeMap.size > 0
      ? optionToTypeMap
      : buildOptionToVariantTypeMap(productVariantTypes)

  const visible: T[] = []
  const hidden: T[] = []

  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    if (isVariantDeleted(item)) continue

    if (isVariantMatchingProductTypes(item, productVariantTypes, effectiveMap)) {
      visible.push(item)
    } else {
      hidden.push(item)
    }
  }

  return { visible, hidden }
}

/**
 * Filters a product's variants list down to only active, non-deleted variations
 * that match the product's current `variantTypes`.
 */
export function filterActiveVariantsForProduct<T = any>(
  variants: readonly T[] | { docs?: readonly T[] | null } | null | undefined,
  productVariantTypes?: unknown,
  optionToTypeMap?: ReadonlyMap<string, string>,
): T[] {
  return partitionVariantsByProductTypes(variants, productVariantTypes, optionToTypeMap).visible
}

/**
 * Returns `true` when two `variantTypes` selections contain the same set of IDs
 * (order-insensitive).
 */
export function haveSameVariantTypeSet(a: unknown, b: unknown): boolean {
  const idsA = extractVariantTypeIds(a) ?? []
  const idsB = extractVariantTypeIds(b) ?? []
  if (idsA.length !== idsB.length) return false
  const setB = new Set(idsB)
  return idsA.every((id) => setB.has(id))
}

/**
 * Formats a variant type's admin display title as `Label (slug)` (e.g. `Color (dark_color)`)
 * so admins can distinguish variant types with identical labels in relationship dropdowns.
 */
export function formatVariantTypeAdminTitle(label: unknown, name: unknown): string {
  const cleanLabel = typeof label === 'string' ? label.trim() : ''
  const cleanName = typeof name === 'string' ? name.trim() : ''
  if (cleanLabel && cleanName) return `${cleanLabel} (${cleanName})`
  return cleanLabel || cleanName
}

/**
 * Expands `adminTitle` filter predicates in Payload `where` queries to also match
 * `label` and `name` so relationship dropdown search works on existing records
 * created before `adminTitle` was stored in the database.
 */
export function rewriteVariantTypeAdminTitleWhere(where: unknown): unknown {
  if (!where || typeof where !== 'object') return where
  if (Array.isArray(where)) return where.map(rewriteVariantTypeAdminTitleWhere)

  const record = where as Record<string, unknown>
  const entries = Object.entries(record)
  if (entries.length === 0) return where

  const extraAndClauses: Record<string, unknown>[] = []
  const next: Record<string, unknown> = {}

  for (const [key, value] of entries) {
    if (key === 'adminTitle' && value && typeof value === 'object') {
      extraAndClauses.push({
        or: [{ adminTitle: value }, { label: value }, { name: value }],
      })
      continue
    }

    if ((key === 'and' || key === 'or') && Array.isArray(value)) {
      next[key] = value.map(rewriteVariantTypeAdminTitleWhere)
      continue
    }

    next[key] = value
  }

  if (extraAndClauses.length === 0) return next

  const remainingKeys = Object.keys(next)
  if (remainingKeys.length === 0 && extraAndClauses.length === 1) {
    return extraAndClauses[0]
  }

  const combinedAnd: unknown[] = []
  if (Array.isArray(next.and)) {
    combinedAnd.push(...next.and)
    delete next.and
  }
  if (Object.keys(next).length > 0) {
    combinedAnd.push(next)
  }
  combinedAnd.push(...extraAndClauses)

  return { and: combinedAnd }
}

export interface VariantOptionChoice {
  label: string
  value: string
  [key: string]: unknown
}

export interface VariantTypeChoiceGroup {
  id?: string
  name: string
  label?: string
  options: VariantOptionChoice[]
}

export interface DuplicateVariantComboMatch {
  optionIds: string[]
  comboLabel: string
}

interface VariantTypeChoiceIndex {
  numTypes: number
  hasEmptyType: boolean
  optionToTypeIndex: Map<string, number>
  optionLabelById: Map<string, string>
  typeOptionIdSets: Set<string>[]
}

function buildVariantTypeChoiceIndex(
  variantTypes: readonly VariantTypeChoiceGroup[],
): VariantTypeChoiceIndex {
  const numTypes = Array.isArray(variantTypes) ? variantTypes.length : 0
  const optionToTypeIndex = new Map<string, number>()
  const optionLabelById = new Map<string, string>()
  const typeOptionIdSets: Set<string>[] = Array.from({ length: numTypes }, () => new Set<string>())
  let hasEmptyType = false

  for (let i = 0; i < numTypes; i++) {
    const rawOpts = Array.isArray(variantTypes[i]?.options) ? variantTypes[i].options : []
    if (rawOpts.length === 0) {
      hasEmptyType = true
    }
    for (const opt of rawOpts) {
      const optId = extractRefId(opt?.value ?? opt)
      if (!optId) continue
      typeOptionIdSets[i].add(optId)
      if (!optionToTypeIndex.has(optId)) {
        optionToTypeIndex.set(optId, i)
      }
      optionLabelById.set(optId, String(opt?.label || optId))
    }
  }

  return { numTypes, hasEmptyType, optionToTypeIndex, optionLabelById, typeOptionIdSets }
}

function normalizeComboTuples(
  rawCombos: readonly (readonly unknown[])[],
  index: VariantTypeChoiceIndex,
): { tuples: string[][]; tupleKeySet: Set<string> } {
  const tuples: string[][] = []
  const tupleKeySet = new Set<string>()
  if (index.numTypes === 0 || !Array.isArray(rawCombos)) {
    return { tuples, tupleKeySet }
  }

  for (const combo of rawCombos) {
    const byType = new Map<number, string>()
    for (const rawOpt of normalizeDocsList<unknown>(combo as any)) {
      const optId = extractRefId(rawOpt)
      if (!optId) continue
      const tIdx = index.optionToTypeIndex.get(optId)
      if (tIdx === undefined) continue
      byType.set(tIdx, optId)
    }

    if (byType.size !== index.numTypes) continue

    const tuple = Array.from({ length: index.numTypes }, (_, idx) => byType.get(idx)!)
    const key = tuple.join('\0')
    if (!tupleKeySet.has(key)) {
      tupleKeySet.add(key)
      tuples.push(tuple)
    }
  }

  return { tuples, tupleKeySet }
}

function hasFreeCompletionForFixedMap(
  fixedByType: ReadonlyMap<number, string>,
  index: VariantTypeChoiceIndex,
  tuples: readonly string[][],
): boolean {
  if (index.numTypes === 0 || index.hasEmptyType) return true

  let matchingCount = 0
  for (const tuple of tuples) {
    let matches = true
    for (const [tIdx, optId] of fixedByType.entries()) {
      if (tuple[tIdx] !== optId) {
        matches = false
        break
      }
    }
    if (matches) matchingCount++
  }

  const unselectedTypes: number[] = []
  for (let i = 0; i < index.numTypes; i++) {
    if (!fixedByType.has(i)) unselectedTypes.push(i)
  }

  if (unselectedTypes.length === 0) {
    return matchingCount === 0
  }

  // Pigeonhole check: compare product of remaining choices against distinct existing matches,
  // short-circuiting immediately once product > matchingCount to stay O(existingVariants).
  let totalPossible = 1
  for (const u of unselectedTypes) {
    totalPossible *= index.typeOptionIdSets[u].size
    if (totalPossible > matchingCount) return true
  }

  return false
}

/**
 * Extracts normalized, deduplicated existing variation option tuples for a product,
 * excluding soft-deleted variants, incomplete/mismatched drafts, and `currentVariantId`.
 */
export function collectExistingVariantCombos(
  variants: readonly unknown[] | { docs?: readonly unknown[] | null } | null | undefined,
  variantTypes: readonly VariantTypeChoiceGroup[],
  options?: {
    currentVariantId?: string | number | null
    productId?: string | number | null
  },
): string[][] {
  const index = buildVariantTypeChoiceIndex(variantTypes)
  if (index.numTypes === 0) return []

  const currentId = extractRefId(options?.currentVariantId)
  const targetProductId = extractRefId(options?.productId)
  const rawCombos: unknown[][] = []

  for (const v of normalizeDocsList<unknown>(variants)) {
    if (!v || typeof v !== 'object') continue
    if (isVariantDeleted(v)) continue

    const vId = extractRefId(v)
    if (currentId && vId === currentId) continue

    const vObj = v as Record<string, unknown>
    const siblingProductId = extractRefId(vObj.product)
    if (targetProductId && siblingProductId && siblingProductId !== targetProductId) continue

    const vOpts = normalizeDocsList<unknown>(vObj.options as any)
    if (vOpts.length > 0) {
      rawCombos.push(vOpts)
    }
  }

  return normalizeComboTuples(rawCombos, index).tuples
}

/**
 * Filters a single variant type's dropdown options so any choice that can only
 * form already-existing variation combinations (given selections in OTHER types)
 * is omitted from the list.
 */
export function getAvailableOptionsForVariantType<
  T extends VariantOptionChoice = VariantOptionChoice,
>(
  typeIndex: number,
  selectedValues: readonly unknown[] | null | undefined,
  variantTypes: readonly VariantTypeChoiceGroup[],
  existingCombos: readonly (readonly unknown[])[],
): T[] {
  if (!Array.isArray(variantTypes) || typeIndex < 0 || typeIndex >= variantTypes.length) {
    return []
  }

  const targetType = variantTypes[typeIndex]
  const rawOptions = (Array.isArray(targetType?.options) ? targetType.options : []) as T[]
  if (rawOptions.length === 0 || !Array.isArray(existingCombos) || existingCombos.length === 0) {
    return [...rawOptions]
  }

  const index = buildVariantTypeChoiceIndex(variantTypes)
  if (index.numTypes === 0 || index.hasEmptyType) return [...rawOptions]

  const { tuples } = normalizeComboTuples(existingCombos, index)
  if (tuples.length === 0) return [...rawOptions]

  const otherFixed = new Map<number, string>()
  for (const val of normalizeDocsList<unknown>(selectedValues as any)) {
    const optId = extractRefId(val)
    if (!optId) continue
    const tIdx = index.optionToTypeIndex.get(optId)
    if (tIdx !== undefined && tIdx !== typeIndex) {
      otherFixed.set(tIdx, optId)
    }
  }

  return rawOptions.filter((opt) => {
    const optId = extractRefId(opt?.value ?? opt)
    if (!optId) return true
    const fixed = new Map(otherFixed)
    fixed.set(typeIndex, optId)
    return hasFreeCompletionForFixedMap(fixed, index, tuples)
  })
}

/**
 * Returns `true` when at least one uncreated combination still exists across `variantTypes`.
 */
export function hasAnyAvailableVariantCombo(
  variantTypes: readonly VariantTypeChoiceGroup[],
  existingCombos: readonly (readonly unknown[])[],
): boolean {
  const index = buildVariantTypeChoiceIndex(variantTypes)
  if (index.numTypes === 0 || index.hasEmptyType) return true
  if (!Array.isArray(existingCombos) || existingCombos.length === 0) return true

  const { tuples } = normalizeComboTuples(existingCombos, index)
  if (tuples.length === 0) return true

  return hasFreeCompletionForFixedMap(new Map(), index, tuples)
}

/**
 * Checks whether the currently selected option IDs form an already-existing
 * sibling variation combination and returns its display label if matched.
 */
export function findDuplicateVariantCombo(
  selectedValues: readonly unknown[] | null | undefined,
  variantTypes: readonly VariantTypeChoiceGroup[],
  existingCombos: readonly (readonly unknown[])[],
): DuplicateVariantComboMatch | null {
  const index = buildVariantTypeChoiceIndex(variantTypes)
  if (index.numTypes === 0 || !Array.isArray(existingCombos) || existingCombos.length === 0) {
    return null
  }

  const selectedByType = new Map<number, string>()
  for (const val of normalizeDocsList<unknown>(selectedValues as any)) {
    const optId = extractRefId(val)
    if (!optId) continue
    const tIdx = index.optionToTypeIndex.get(optId)
    if (tIdx !== undefined) {
      selectedByType.set(tIdx, optId)
    }
  }

  if (selectedByType.size !== index.numTypes) return null

  const selectedTuple = Array.from({ length: index.numTypes }, (_, idx) => selectedByType.get(idx)!)
  const { tupleKeySet } = normalizeComboTuples(existingCombos, index)
  if (!tupleKeySet.has(selectedTuple.join('\0'))) return null

  const comboLabel = selectedTuple.map((id) => index.optionLabelById.get(id) || id).join(' — ')
  return {
    optionIds: selectedTuple,
    comboLabel,
  }
}

/**
 * Formats the default administrative title for a variation:
 * `Product title - Variation1 Value - Variation2 Value`
 * with variation option values sorted alphabetically (case-insensitive, natural numeric).
 */
export function formatVariantAutoTitle(
  productTitle: unknown,
  optionLabels: readonly unknown[],
): string {
  const cleanProductTitle = typeof productTitle === 'string' ? productTitle.trim() : ''
  const sortedOptionLabels = (Array.isArray(optionLabels) ? optionLabels : [])
    .map((val) => (typeof val === 'string' ? val.trim() : val != null ? String(val).trim() : ''))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }))

  const parts = cleanProductTitle ? [cleanProductTitle, ...sortedOptionLabels] : sortedOptionLabels
  return parts.join(' - ')
}

/**
 * Determines whether the variant `title` input should auto-update after option changes,
 * preserving explicit manual titles entered by the admin.
 */
export function resolveAutoVariantTitleUpdate(args: {
  currentTitle: unknown
  lastAutoTitle: string
  productTitle: unknown
  nextAutoTitle: string
}): string | null {
  const current = typeof args.currentTitle === 'string' ? args.currentTitle.trim() : ''
  const product = typeof args.productTitle === 'string' ? args.productTitle.trim() : ''
  const legacyEmDash = args.lastAutoTitle.replace(/ - /g, ' — ')
  const shouldAutoUpdate =
    !current ||
    current === product ||
    current === args.lastAutoTitle ||
    (legacyEmDash !== args.lastAutoTitle && current === legacyEmDash)

  if (!shouldAutoUpdate || current === args.nextAutoTitle) {
    return null
  }
  return args.nextAutoTitle
}

export interface RemainingVariantCombination {
  optionIds: string[]
  optionLabels: string[]
}

export interface RemainingVariantCombinationsResult {
  totalPossible: number
  existingCount: number
  remainingCount: number
  truncated: boolean
  combinations: RemainingVariantCombination[]
}

/**
 * Computes all remaining uncreated variation combinations across `variantTypes`
 * (ordered by each type's option list), skipping any combinations already present
 * in `existingCombos` and capping enumeration cleanly at `maxCombinations`.
 */
export function computeRemainingVariantCombinations(
  variantTypes: readonly VariantTypeChoiceGroup[],
  existingCombos: readonly (readonly unknown[])[],
  options?: {
    maxCombinations?: number
  },
): RemainingVariantCombinationsResult {
  const index = buildVariantTypeChoiceIndex(variantTypes)
  if (index.numTypes === 0 || index.hasEmptyType) {
    return {
      totalPossible: 0,
      existingCount: 0,
      remainingCount: 0,
      truncated: false,
      combinations: [],
    }
  }

  const perTypeOptions: Array<Array<{ id: string; label: string }>> = []
  let totalPossible = 1

  for (let i = 0; i < variantTypes.length; i++) {
    const rawOpts = Array.isArray(variantTypes[i]?.options) ? variantTypes[i].options : []
    const seenIds = new Set<string>()
    const deduped: Array<{ id: string; label: string }> = []

    for (const opt of rawOpts) {
      const id = extractRefId(opt?.value ?? opt)
      if (!id || seenIds.has(id)) continue
      seenIds.add(id)
      const rawLabel = typeof opt?.label === 'string' && opt.label.trim() ? opt.label.trim() : id
      deduped.push({ id, label: rawLabel })
    }

    if (deduped.length === 0) {
      return {
        totalPossible: 0,
        existingCount: 0,
        remainingCount: 0,
        truncated: false,
        combinations: [],
      }
    }

    perTypeOptions.push(deduped)
    totalPossible = Math.min(Number.MAX_SAFE_INTEGER, totalPossible * deduped.length)
  }

  const { tuples, tupleKeySet } = normalizeComboTuples(existingCombos, index)
  const existingCount = tuples.length
  const remainingCount = Math.max(0, totalPossible - existingCount)

  if (remainingCount === 0) {
    return {
      totalPossible,
      existingCount,
      remainingCount: 0,
      truncated: false,
      combinations: [],
    }
  }

  const maxCombinations =
    typeof options?.maxCombinations === 'number' && options.maxCombinations > 0
      ? Math.floor(options.maxCombinations)
      : 250

  const combinations: RemainingVariantCombination[] = []
  let truncated = false

  const currentIds: string[] = new Array(perTypeOptions.length)
  const currentLabels: string[] = new Array(perTypeOptions.length)

  const dfs = (depth: number): void => {
    if (truncated) return
    if (depth === perTypeOptions.length) {
      const key = currentIds.join('\0')
      if (!tupleKeySet.has(key)) {
        if (combinations.length >= maxCombinations) {
          truncated = true
          return
        }
        combinations.push({
          optionIds: [...currentIds],
          optionLabels: [...currentLabels],
        })
      }
      return
    }

    for (const opt of perTypeOptions[depth]) {
      currentIds[depth] = opt.id
      currentLabels[depth] = opt.label
      dfs(depth + 1)
      if (truncated) return
    }
  }

  dfs(0)

  return {
    totalPossible,
    existingCount,
    remainingCount,
    truncated,
    combinations,
  }
}

export type PrimaryVariantPreviewDisplayType = 'color' | 'size' | 'text' | 'number' | 'image'

export interface PrimaryVariantTypePreview<
  TType extends Record<string, any> = Record<string, any>,
  TOption extends Record<string, any> = Record<string, any>,
> {
  /** The first selected variation type in the product's admin-configured order */
  variantType: TType
  /** All populated options for the first variation type, sorted by Values Definition order */
  options: TOption[]
  /** Sliced options to display in compact card previews */
  visibleOptions: TOption[]
  /** Number of additional options beyond `visibleOptions` */
  extraCount: number
  /** Resolved swatch display type (`dropdown` / unset safely mapped to `'text'` for swatch previews) */
  displayType: PrimaryVariantPreviewDisplayType
}

/**
 * Resolves the FIRST selected variation type on a product (preserving the exact
 * admin priority order stored in `product.variantTypes`) along with its sorted
 * populated options and compact preview slice.
 *
 * Designed for use in built-in and custom storefront product cards.
 */
export function getPrimaryVariantTypePreview<
  TType extends Record<string, any> = Record<string, any>,
  TOption extends Record<string, any> = Record<string, any>,
>(
  variantTypes: readonly TType[] | { docs?: readonly TType[] | null } | null | undefined,
  options?: { maxOptions?: number },
): PrimaryVariantTypePreview<TType, TOption> | null {
  const populatedTypes = normalizeDocsList<unknown>(variantTypes as any).filter(
    (vt): vt is TType => Boolean(vt && typeof vt === 'object'),
  )
  const primaryType = populatedTypes[0]
  if (!primaryType) return null

  const sortedOptions = sortVariantOptionsByDefinitionOrder(
    extractPopulatedVariantOptions<TOption>((primaryType as Record<string, any>).options),
  )

  const maxOptions =
    typeof options?.maxOptions === 'number' && options.maxOptions >= 0
      ? Math.floor(options.maxOptions)
      : 4

  const visibleOptions = sortedOptions.slice(0, maxOptions)
  const extraCount = Math.max(0, sortedOptions.length - visibleOptions.length)

  const rawDisplayType = (primaryType as Record<string, unknown>).displayType
  const displayType: PrimaryVariantPreviewDisplayType =
    rawDisplayType === 'color' ||
    rawDisplayType === 'size' ||
    rawDisplayType === 'text' ||
    rawDisplayType === 'number' ||
    rawDisplayType === 'image'
      ? rawDisplayType
      : 'text'

  return {
    variantType: primaryType,
    options: sortedOptions,
    visibleOptions,
    extraCount,
    displayType,
  }
}
