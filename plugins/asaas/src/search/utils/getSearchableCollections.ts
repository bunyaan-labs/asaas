/**
 * Recursively checks whether a Payload collection config (or fields array) contains a field by name,
 * including fields nested inside `tabs`, `group`, `row`, `collapsible`, or `array`.
 */
export function collectionHasField(collectionOrFields: any, fieldName: string): boolean {
  const fields = Array.isArray(collectionOrFields)
    ? collectionOrFields
    : Array.isArray(collectionOrFields?.fields)
      ? collectionOrFields.fields
      : []

  for (const field of fields) {
    if (!field || typeof field !== 'object') continue
    if (field.name === fieldName) return true

    if (field.type === 'tabs' && Array.isArray(field.tabs)) {
      for (const tab of field.tabs) {
        if (collectionHasField(tab?.fields, fieldName)) return true
      }
    }

    if (Array.isArray(field.fields) && collectionHasField(field.fields, fieldName)) {
      return true
    }
  }

  return false
}

const NON_CONTENT_COLLECTIONS = new Set([
  'search',
  'users',
  'accounts',
  'orders',
  'carts',
  'reservations',
  'media',
  'page-media',
  'product-media',
  'payload-migrations',
  'payload-preferences',
  'payload-locked-documents',
  'payload-jobs',
])

/**
 * Dynamically resolves all collection slugs configured for search on the Payload instance,
 * including both Asaas collections and any custom collections added by developers via
 * `searchPlugin` overrides.
 */
export function getSearchableCollections(payload: any): string[] {
  const searchConfig = payload?.collections?.search?.config
  const searchFields = Array.isArray(searchConfig?.fields) ? searchConfig.fields : []
  const docField = searchFields.find(
    (f: any) => f && typeof f === 'object' && f.name === 'doc' && f.type === 'relationship',
  )

  if (docField?.relationTo) {
    const raw = Array.isArray(docField.relationTo) ? docField.relationTo : [docField.relationTo]
    const slugs = raw.filter((s: unknown): s is string => typeof s === 'string' && Boolean(s))
    if (slugs.length > 0) return slugs
  }

  const registered = payload?.collections ? Object.keys(payload.collections) : []
  if (registered.length > 0) {
    return registered.filter((slug) => !NON_CONTENT_COLLECTIONS.has(slug))
  }

  return []
}

