// Pure computation — no server-only imports needed.

/**
 * Recursively unsets a dot-separated path on a plain object.
 * Supports '*' wildcard segment to iterate all elements of an array.
 *
 * Examples:
 *   unsetByPath(doc, 'password')           // delete top-level field
 *   unsetByPath(doc, 'address.pin')        // delete nested field
 *   unsetByPath(doc, 'items.*.secret')     // delete field from every array element
 */
export function unsetByPath(obj: Record<string, unknown>, path: string): void {
  const segments = path.split('.')
  const [head, ...rest] = segments

  if (rest.length === 0) {
    // Single segment: delete directly from this object
    delete obj[head!]
    return
  }

  const remaining = rest.join('.')

  if (head === '*') {
    // Wildcard: iterate each element of the array
    if (Array.isArray(obj)) {
      for (const item of obj) {
        if (item !== null && typeof item === 'object') {
          unsetByPath(item as Record<string, unknown>, remaining)
        }
      }
    }
    return
  }

  const next = obj[head!]
  if (next !== null && typeof next === 'object') {
    unsetByPath(next as Record<string, unknown>, remaining)
  }
}

/**
 * Deep-clones a document and removes every path in excludeFields from the clone.
 * Does not mutate the original document.
 */
export function redactDocument(
  doc: Record<string, unknown>,
  excludeFields: string[],
): Record<string, unknown> {
  const clone = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>
  for (const path of excludeFields) {
    unsetByPath(clone, path)
  }
  return clone
}
