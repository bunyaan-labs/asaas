import 'only-server'
import type { Field, Payload } from 'payload'
import { flattenAllFields } from 'payload/shared'
import { ToolUserError } from '../errors'
import type { FieldChange } from './types'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type FieldLookup = Map<string, Field>

// ---------------------------------------------------------------------------
// fieldLookupFor — build a flat name→Field map for a collection
// ---------------------------------------------------------------------------

export function fieldLookupFor(payload: Payload, collection: string): FieldLookup {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- payload.collections keyed by CollectionSlug
  const col = (payload.collections as Record<string, { config: { fields: Field[] } } | undefined>)[
    collection
  ]
  const fields: Field[] = col?.config?.fields ?? []
  const flattened = flattenAllFields({ fields })

  const lookup = new Map<string, Field>()
  for (const f of flattened) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- FlattenedField has name on all named variants
    const name = (f as any).name as string | undefined
    if (name) {
      lookup.set(name, f as unknown as Field)
    }
  }
  return lookup
}

// ---------------------------------------------------------------------------
// flattenPatch — flatten nested objects to dot-path keys (not arrays)
// ---------------------------------------------------------------------------

export function flattenPatch(patch: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(patch)) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      const nested = flattenPatch(val as Record<string, unknown>, fullKey)
      Object.assign(result, nested)
    } else {
      result[fullKey] = val
    }
  }
  return result
}

// ---------------------------------------------------------------------------
// isDeepEqual — deep equality with relationship-array normalisation
// ---------------------------------------------------------------------------

export function isDeepEqual(a: unknown, b: unknown): boolean {
  const normalize = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      // Sort arrays of relationship objects by id so order doesn't matter
      const sorted = [...v].sort((x, y) => {
        const xi = (x as Record<string, unknown>)?.id
        const yi = (y as Record<string, unknown>)?.id
        if (xi != null && yi != null) {
          return String(xi).localeCompare(String(yi))
        }
        return 0
      })
      return sorted.map(normalize)
    }
    return v
  }
  return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b))
}

// ---------------------------------------------------------------------------
// Field label & value formatting helpers
// ---------------------------------------------------------------------------

/**
 * Extracts a human-readable field label from a Payload field config, handling
 * plain string labels, localized label records (`{ en, ar }`), or fallback.
 */
export function resolveFieldLabel(field: Field, fallbackPath: string, locale = 'en'): string {
  const rawLabel = (field as { label?: unknown }).label
  if (typeof rawLabel === 'string' && rawLabel.trim().length > 0) {
    return rawLabel.trim()
  }
  if (rawLabel && typeof rawLabel === 'object' && !Array.isArray(rawLabel)) {
    const rec = rawLabel as Record<string, unknown>
    const localized = rec[locale] ?? rec['en'] ?? rec['ar'] ?? Object.values(rec)[0]
    if (typeof localized === 'string' && localized.trim().length > 0) {
      return localized.trim()
    }
  }
  return fallbackPath
}

function truncateDisplay(text: string, max = 140): string {
  if (text.length <= max) return text
  return `${text.slice(0, max - 1)}…`
}

function extractRichTextPreview(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const rec = node as Record<string, unknown>
  if (typeof rec['text'] === 'string') return rec['text']
  if (Array.isArray(rec['children'])) {
    return rec['children'].map(extractRichTextPreview).filter(Boolean).join(' ')
  }
  if (rec['root']) {
    return extractRichTextPreview(rec['root'])
  }
  return ''
}

function formatComplexValue(val: unknown): string {
  if (Array.isArray(val)) {
    if (val.length === 0) return 'Empty (0 items)'
    const previews = val
      .slice(0, 3)
      .map((item) => {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>
          return String(
            rec['title'] ?? rec['name'] ?? rec['label'] ?? rec['id'] ?? JSON.stringify(item),
          )
        }
        return String(item)
      })
      .join(', ')
    const suffix = val.length > 3 ? ` (+${val.length - 3} more)` : ''
    return truncateDisplay(
      `[${val.length} item${val.length === 1 ? '' : 's'}] ${previews}${suffix}`,
    )
  }

  if (typeof val === 'object' && val !== null) {
    const rec = val as Record<string, unknown>
    // Lexical richText document
    if (rec['root'] && typeof rec['root'] === 'object') {
      const preview = extractRichTextPreview(rec['root']).replace(/\s+/g, ' ').trim()
      return preview ? truncateDisplay(preview) : '(Rich text content)'
    }
    // Populated relationship / upload document
    if ('id' in rec && ('title' in rec || 'name' in rec || 'email' in rec || 'filename' in rec)) {
      const label = rec['title'] ?? rec['name'] ?? rec['email'] ?? rec['filename']
      return `${String(label)} (#${String(rec['id']).slice(0, 8)})`
    }
    try {
      return truncateDisplay(JSON.stringify(val))
    } catch {
      return '(Object)'
    }
  }

  return String(val)
}

export function formatValue(val: unknown, field: Field, locale: string): string {
  if (val === null || val === undefined) return '—'

  switch (field.type) {
    case 'number': {
      const num = Number(val)
      return Number.isFinite(num) ? new Intl.NumberFormat(locale).format(num) : String(val)
    }

    case 'select': {
      const opts =
        (field as { options?: Array<{ label: unknown; value: string } | string> }).options ?? []
      if (Array.isArray(val)) {
        return val
          .map((v) => formatValue(v, { ...field, type: 'select' } as Field, locale))
          .join(', ')
      }
      for (const opt of opts) {
        if (typeof opt === 'object' && opt.value === String(val)) {
          if (typeof opt.label === 'string') return opt.label
          if (opt.label && typeof opt.label === 'object') {
            const rec = opt.label as Record<string, unknown>
            const loc = rec[locale] ?? rec['en'] ?? Object.values(rec)[0]
            if (typeof loc === 'string') return loc
          }
          return opt.value
        }
        if (typeof opt === 'string' && opt === String(val)) return opt
      }
      return String(val)
    }

    case 'checkbox':
      return val ? 'Yes' : 'No'

    case 'date':
      try {
        const d = new Date(String(val))
        return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleDateString(locale)
      } catch {
        return String(val)
      }

    case 'relationship':
    case 'upload':
    case 'richText':
    case 'json':
    case 'array':
    case 'blocks':
      return formatComplexValue(val)

    default:
      if (typeof val === 'object') {
        return formatComplexValue(val)
      }
      return truncateDisplay(String(val), 200)
  }
}

// ---------------------------------------------------------------------------
// getByPath — traverse an object by dot-path
// ---------------------------------------------------------------------------

function getByPath(obj: unknown, path: string): unknown {
  const parts = path.split('.')
  let current: unknown = obj
  for (const part of parts) {
    if (current === null || current === undefined) return undefined
    if (Array.isArray(current)) {
      current = current[Number(part)]
    } else {
      current = (current as Record<string, unknown>)[part]
    }
  }
  return current
}

// ---------------------------------------------------------------------------
// computeItemDiff — produce FieldChange[] from a before snapshot + patch
// ---------------------------------------------------------------------------

const PROTECTED_PATHS = new Set(['id', 'createdAt', 'updatedAt', '_status', '__v'])

/** Field types whose values are opaque blobs — do not recurse into them. */
const OPAQUE_TYPES = new Set(['richText', 'json', 'array', 'blocks', 'upload'])

export function computeItemDiff(args: {
  before: Record<string, unknown> | null
  patch: Record<string, unknown>
  fields: FieldLookup
  locale: string
}): FieldChange[] {
  const { before, patch, fields, locale } = args
  const changes: FieldChange[] = []

  // Walk the patch at the top level first. For opaque field types (richText,
  // json, array, blocks) record the change atomically — do NOT flatten into
  // nested dot-paths, as those don't exist in the Payload field tree.
  // For scalar/group fields, also resolve nested dot-paths via flattenPatch.

  const handled = new Set<string>()

  // Step 1: top-level keys that map directly to a known field
  for (const [key, val] of Object.entries(patch)) {
    if (PROTECTED_PATHS.has(key)) {
      handled.add(key)
      continue
    }
    const field = fields.get(key)
    if (!field) continue

    if (OPAQUE_TYPES.has(field.type)) {
      handled.add(key)
      // Treat as an atomic change — compare with deep equality
      const prevVal = getByPath(before, key)
      if (isDeepEqual(prevVal, val)) continue
      changes.push({
        path: key,
        label: resolveFieldLabel(field, key, locale),
        before: prevVal,
        after: val,
        display: {
          before: formatValue(prevVal, field, locale),
          after: formatValue(val, field, locale),
        },
        kind:
          field.type === 'richText'
            ? 'richText'
            : field.type === 'array'
              ? 'array'
              : field.type === 'upload'
                ? 'upload'
                : 'scalar',
      })
    }
    // Scalar/group/relationship fields are handled in step 2 via flattenPatch
  }

  // Step 2: flatten remaining (non-opaque) keys and resolve dot-paths
  const remainingPatch: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(patch)) {
    if (handled.has(key)) continue
    remainingPatch[key] = val
  }

  const flattened = flattenPatch(remainingPatch)
  for (const [path, nextVal] of Object.entries(flattened)) {
    const leafKey = path.split('.').at(-1) ?? path
    if (PROTECTED_PATHS.has(leafKey)) continue

    const field = fields.get(path) ?? fields.get(leafKey)
    if (!field) {
      // Check if an ancestor path is a known opaque field (already handled above)
      const parts = path.split('.')
      const parentHandled = parts.slice(1).some((_, i) => {
        const ancestor = parts.slice(0, i + 1).join('.')
        const f = fields.get(ancestor)
        return f ? OPAQUE_TYPES.has(f.type) : false
      })
      if (parentHandled) continue
      throw new ToolUserError(`Unknown field path '${path}'`)
    }

    const prevVal = getByPath(before, path)
    if (isDeepEqual(prevVal, nextVal)) continue

    let kind: FieldChange['kind'] = 'scalar'
    if (field.type === 'relationship') kind = 'relationship'
    else if (field.type === 'upload') kind = 'upload'
    else if (field.type === 'richText') kind = 'richText'
    else if (field.type === 'array') kind = 'array'

    changes.push({
      path,
      label: resolveFieldLabel(field, path, locale),
      before: prevVal,
      after: nextVal,
      display: {
        before: formatValue(prevVal, field, locale),
        after: formatValue(nextVal, field, locale),
      },
      kind,
    })
  }

  return changes
}
