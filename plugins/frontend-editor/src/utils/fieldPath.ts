/**
 * Field path utilities shared by inline-edit endpoints.
 *
 * Validates that a dot-notation field path is safe to use before applying
 * it to a document block. Guards against:
 *   - Prototype pollution  (__proto__, constructor, prototype)
 *   - Unexpected characters that could indicate injection attempts
 *   - Empty segments (e.g. "a..b")
 */

/** Segments that must never appear in a field path. */
const DANGEROUS_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * Regex for a single segment: must start with a letter or underscore and
 * contain only alphanumeric characters, underscores, or hyphens.
 * Arrays (e.g. "items.0.title") are allowed by accepting numeric segments.
 */
const SEGMENT_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_-]*$|^\d+$/

/**
 * Validates that `fieldPath` is safe to use with `setNestedField`.
 *
 * @returns `true` when the path is safe, `false` otherwise.
 *
 * @example
 * isValidFieldPath('title')           // true
 * isValidFieldPath('hero.subtitle')   // true
 * isValidFieldPath('items.0.label')   // true
 * isValidFieldPath('__proto__.x')     // false
 * isValidFieldPath('constructor')     // false
 * isValidFieldPath('a..b')            // false  (empty segment)
 * isValidFieldPath('')                // false
 */
export function isValidFieldPath(fieldPath: string): boolean {
  if (!fieldPath || typeof fieldPath !== 'string') return false

  const segments = fieldPath.split('.')

  for (const segment of segments) {
    if (!segment) return false // empty segment — double dot or leading/trailing dot
    if (DANGEROUS_SEGMENTS.has(segment)) return false
    if (!SEGMENT_PATTERN.test(segment)) return false
  }

  return true
}

/**
 * Sets a nested field on `target` using a dot-notation `fieldPath`.
 *
 * ⚠️  Always call `isValidFieldPath(fieldPath)` before this function.
 * This function itself does NOT re-validate the path.
 */
export function setNestedField(
  target: Record<string, unknown>,
  fieldPath: string,
  value: unknown,
): void {
  const parts = fieldPath.split('.')
  let current: any = target

  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i]!
    const nextPart = parts[i + 1]!
    const nextIsIndex = /^\d+$/.test(nextPart)

    if (Array.isArray(current)) {
      const idx = Number(part)
      if (!current[idx] || typeof current[idx] !== 'object') {
        current[idx] = nextIsIndex ? [] : {}
      } else {
        current[idx] = Array.isArray(current[idx]) ? [...current[idx]] : { ...current[idx] }
      }
      current = current[idx]
    } else {
      if (!current[part] || typeof current[part] !== 'object') {
        current[part] = nextIsIndex ? [] : {}
      } else {
        current[part] = Array.isArray(current[part])
          ? [...(current[part] as unknown[])]
          : { ...(current[part] as Record<string, unknown>) }
      }
      current = current[part]
    }
  }

  const lastPart = parts[parts.length - 1]!
  if (Array.isArray(current)) {
    current[Number(lastPart)] = value
  } else {
    current[lastPart] = value
  }
}

/**
 * Retrieves a nested value from `target` using a dot-notation `fieldPath`.
 */
export function getNestedField(target: unknown, fieldPath: string): unknown {
  if (!target || typeof target !== 'object' || !fieldPath) return undefined
  const parts = fieldPath.split('.')
  let current: any = target

  for (const part of parts) {
    if (current == null || typeof current !== 'object') return undefined
    current = current[part]
  }

  return current
}

