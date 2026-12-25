import type { BlockFieldSchema } from '../types'

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * Immutably sets a dotted field path on a block props object.
 * Clones only objects along the modified path and ignores unsafe keys.
 */
export function setNestedPreviewValue<T extends Record<string, unknown>>(
  base: T,
  path: string,
  value: unknown,
): T {
  const parts = path.split('.').filter(Boolean)
  if (parts.length === 0 || parts.some((part) => UNSAFE_KEYS.has(part))) {
    return base
  }

  const clone: Record<string, unknown> = { ...base }
  let curr: Record<string, unknown> = clone

  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]
    const existing = curr[key]
    const nextObj =
      existing && typeof existing === 'object' && !Array.isArray(existing)
        ? { ...(existing as Record<string, unknown>) }
        : {}
    curr[key] = nextObj
    curr = nextObj
  }

  curr[parts[parts.length - 1]] = value
  return clone as T
}

/**
 * Applies flat dotted preview overrides onto a block's base props without
 * mutating the original object. Returns `baseProps` unchanged when no
 * overrides are present.
 */
export function applyBlockPreviewOverrides<T extends Record<string, unknown>>(
  baseProps: T,
  overrides: Record<string, unknown> | undefined,
): T {
  if (!overrides) return baseProps
  const entries = Object.entries(overrides)
  if (entries.length === 0) return baseProps

  let merged: T = baseProps
  for (const [path, value] of entries) {
    merged = setNestedPreviewValue(merged, path, value)
  }
  return merged
}

/**
 * Recursively locates a field schema inside a block settings schema tree.
 */
export function findFieldSchemaByName(
  fields: BlockFieldSchema[] | undefined,
  fieldName: string,
): BlockFieldSchema | undefined {
  if (!fields) return undefined
  for (const field of fields) {
    if (field.name === fieldName) return field
    if (field.type === 'group' && field.fields) {
      const nested = findFieldSchemaByName(field.fields, fieldName)
      if (nested) return nested
    }
  }
  return undefined
}

/**
 * Normalizes raw popup field values before passing them into live preview
 * so incomplete edits do not send invalid types to block components.
 */
export function coercePreviewFieldValue(
  fieldType: BlockFieldSchema['type'] | undefined,
  rawValue: unknown,
): unknown {
  if (fieldType === 'number') {
    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      return undefined
    }
    const num = Number(rawValue)
    return Number.isFinite(num) ? num : undefined
  }

  if (fieldType === 'checkbox') {
    return Boolean(rawValue)
  }

  return rawValue
}

/**
 * Free-typing field types are debounced during live preview to avoid spamming
 * re-renders or client data refetches on every keystroke.
 */
export function isDebouncedPreviewFieldType(
  fieldType: BlockFieldSchema['type'] | undefined,
): boolean {
  return fieldType === 'number' || fieldType === 'text'
}
