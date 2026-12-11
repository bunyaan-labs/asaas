import 'only-server'
import type { Payload } from 'payload'

/**
 * Builds a Payload `select` exclusion map from a list of dot-separated field paths.
 * Takes only the top-level segment of each path and maps it to `false` (exclude).
 *
 * Example: ['address.pin', 'password'] → { address: false, password: false }
 */
export function buildSelect(excludeFields: string[]): Record<string, false> {
  const result: Record<string, false> = {}
  for (const path of excludeFields) {
    const topLevel = path.split('.')[0]
    if (topLevel) {
      result[topLevel] = false
    }
  }
  return result
}

/**
 * Produces a human-readable schema summary for a collection or global slug,
 * suitable for inclusion in an AI system prompt.
 *
 * Format:
 *   Collection: <slug>
 *   Fields:
 *   <name> (<type>[, required][, hasMany])
 *   ...
 */
export async function buildSchemaSummary(payload: Payload, slug: string): Promise<string> {
  // Check collections
  const col = payload.config.collections.find((c) => c.slug === slug)
  if (col) {
    const lines: string[] = []
    for (const field of col.fields) {
      if ('name' in field && typeof field.name === 'string' && field.name) {
        const required = 'required' in field && Boolean(field.required)
        const hasMany = 'hasMany' in field && Boolean(field.hasMany)
        const extras = [required ? 'required' : null, hasMany ? 'hasMany' : null]
          .filter(Boolean)
          .join(', ')
        lines.push(
          extras
            ? `${field.name} (${field.type}, ${extras})`
            : `${field.name} (${field.type})`,
        )
      }
    }
    if (lines.length === 0) {
      return `Collection: ${slug}\nNo schema information available.`
    }
    return `Collection: ${slug}\nFields:\n${lines.join('\n')}`
  }

  // Check globals
  const global = payload.config.globals?.find((g) => g.slug === slug)
  if (global) {
    const lines: string[] = []
    for (const field of global.fields) {
      if ('name' in field && typeof field.name === 'string' && field.name) {
        const required = 'required' in field && Boolean(field.required)
        const hasMany = 'hasMany' in field && Boolean(field.hasMany)
        const extras = [required ? 'required' : null, hasMany ? 'hasMany' : null]
          .filter(Boolean)
          .join(', ')
        lines.push(
          extras
            ? `${field.name} (${field.type}, ${extras})`
            : `${field.name} (${field.type})`,
        )
      }
    }
    if (lines.length === 0) {
      return `Global: ${slug}\nNo schema information available.`
    }
    return `Global: ${slug}\nFields:\n${lines.join('\n')}`
  }

  return `Collection: ${slug}\nNo schema information available.`
}
