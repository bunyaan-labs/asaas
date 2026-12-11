/**
 * Reusable Query Builder for Payload CMS Collections
 *
 * Translates client search and filter parameters (e.g. from useSearchParams or UI filters)
 * into a valid Payload CMS `where` query object.
 *
 * Works across ANY collection (posts, products, services, events, or custom collections).
 */

export interface BuildCollectionWhereQueryOptions {
  /**
   * Search query string or configuration.
   * If a string is provided, defaults to matching `title: { like: search }`.
   * Can also specify multiple fields: `{ query: 'react', fields: ['title', 'description', 'excerpt'] }`.
   */
  search?: string | { query?: string | null; fields?: string[] }

  /**
   * Top-level shortcut to specify fields for the `search` string.
   * Example: `searchFields: ['title', 'description', 'tags']`
   */
  searchFields?: string[]

  /**
   * Category filter. Can be a single category ID/slug, array of IDs/slugs, or an object.
   * Example: `'tech'`, `['tech', 'gadgets']`, or `{ id: 'tech', field: 'category' }`
   */
  category?: string | string[] | { id?: string | string[] | null; field?: string }

  /**
   * Top-level shortcut to specify the category field name (defaults to 'category').
   * Example: `categoryField: 'category'` or `'categories'`
   */
  categoryField?: string

  /**
   * Key-value field filters.
   * Values of `undefined`, `null`, `""`, or `"all"` are automatically ignored.
   * Example: `{ author: authorId, status: 'published', isFeatured: true, price: { greater_than: 100 } }`
   */
  filters?: Record<string, any>

  /**
   * Base/initial Payload where clause to merge with the constructed filters.
   * Example: `{ tenantId: { equals: 'tenant_123' } }`
   */
  baseWhere?: Record<string, any>

  /**
   * Additional raw Payload where clauses to append to the `and` array.
   */
  extra?: Record<string, any>[]
}

/**
 * Builds a structured Payload CMS `where` query object from search and filter inputs.
 * Returns `undefined` if no active filters or baseWhere are present.
 *
 * Example:
 * ```ts
 * const where = buildCollectionWhereQuery({
 *   search: 'payload',
 *   searchFields: ['title', 'description'],
 *   category: 'frameworks',
 *   filters: { isArchived: false },
 *   baseWhere: { tenantId: { equals: 'tenant_123' } },
 * })
 * ```
 */
export function buildCollectionWhereQuery(
  options: BuildCollectionWhereQueryOptions = {},
): Record<string, any> | undefined {
  const andClauses: Record<string, any>[] = []

  // 0. Base Where (if provided)
  if (
    options.baseWhere &&
    typeof options.baseWhere === 'object' &&
    Object.keys(options.baseWhere).length > 0
  ) {
    // If baseWhere has an 'and' array, flatten it or include as a clause
    andClauses.push(options.baseWhere)
  }

  // 1. Search clause (single field or OR across multiple fields)
  if (options.search) {
    const query =
      typeof options.search === 'string' ? options.search.trim() : options.search.query?.trim()

    const fields =
      options.searchFields && options.searchFields.length > 0
        ? options.searchFields
        : typeof options.search === 'object' &&
            Array.isArray(options.search.fields) &&
            options.search.fields.length > 0
          ? options.search.fields
          : ['title']

    if (query) {
      if (fields.length === 1) {
        andClauses.push({ [fields[0]]: { like: query } })
      } else {
        andClauses.push({
          or: fields.map((f) => ({ [f]: { like: query } })),
        })
      }
    }
  }

  // 2. Category clause
  if (options.category) {
    const rawVal =
      typeof options.category === 'object' && !Array.isArray(options.category)
        ? options.category.id
        : options.category

    const field =
      options.categoryField ||
      (typeof options.category === 'object' &&
      !Array.isArray(options.category) &&
      options.category.field
        ? options.category.field
        : 'category')

    if (Array.isArray(rawVal) && rawVal.length > 0) {
      const validItems = rawVal.filter((v) => v && v !== 'all' && String(v).trim() !== '')
      if (validItems.length > 0) {
        andClauses.push({ [field]: { in: validItems } })
      }
    } else if (typeof rawVal === 'string' && rawVal !== 'all' && rawVal.trim() !== '') {
      andClauses.push({ [field]: { equals: rawVal.trim() } })
    }
  }

  // 3. Direct field-to-value filters
  if (options.filters && typeof options.filters === 'object') {
    for (const [key, value] of Object.entries(options.filters)) {
      if (value !== undefined && value !== null && value !== '' && value !== 'all') {
        if (typeof value === 'object' && !Array.isArray(value)) {
          // Complex operator e.g. { greater_than: 100 }
          andClauses.push({ [key]: value })
        } else {
          andClauses.push({ [key]: { equals: value } })
        }
      }
    }
  }

  // 4. Extra raw clauses
  if (Array.isArray(options.extra)) {
    for (const clause of options.extra) {
      if (clause && typeof clause === 'object' && Object.keys(clause).length > 0) {
        andClauses.push(clause)
      }
    }
  }

  if (andClauses.length === 0) {
    return undefined
  }

  // If only one clause and it's baseWhere, return it directly
  if (andClauses.length === 1 && options.baseWhere && andClauses[0] === options.baseWhere) {
    return options.baseWhere
  }

  // If only one clause (e.g. only search with multiple fields: { or: [...] })
  if (andClauses.length === 1 && !options.baseWhere) {
    return andClauses[0]
  }

  return { and: andClauses }
}
