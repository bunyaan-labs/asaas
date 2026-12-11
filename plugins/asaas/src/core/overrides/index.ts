/**
 * @bunyaan/asaas — Collection & Global Override System
 *
 * Allows developers to customize built-in Asaas collections and globals
 * without replacing them entirely. Supports partial merging and transformer functions.
 *
 * @packageDocumentation
 */

import type { CollectionConfig, GlobalConfig, Field } from 'payload'
import { deepMergeOptions, DeepPartial } from '../compose'

// ============================================================================
// Types
// ============================================================================

/**
 * Override definition for a collection.
 * Can be a partial config to merge, or a transformer function for full control.
 *
 * @example
 * ```ts
 * // Partial merge
 * collectionOverrides: {
 *   users: {
 *     fields: [{ name: 'department', type: 'text' }],
 *     admin: { defaultColumns: ['email', 'role', 'department'] },
 *   },
 * }
 *
 * // Transformer function
 * collectionOverrides: {
 *   products: (defaultConfig) => ({
 *     ...defaultConfig,
 *     hooks: {
 *       ...defaultConfig.hooks,
 *       beforeChange: [myCustomHook, ...(defaultConfig.hooks?.beforeChange || [])],
 *     },
 *   }),
 * }
 * ```
 */
export type CollectionOverride =
  | DeepPartial<CollectionConfig>
  | ((defaultConfig: CollectionConfig) => CollectionConfig | Promise<CollectionConfig>)

/**
 * Override definition for a global.
 * Can be a partial config to merge, or a transformer function for full control.
 */
export type GlobalOverride =
  | DeepPartial<GlobalConfig>
  | ((defaultConfig: GlobalConfig) => GlobalConfig | Promise<GlobalConfig>)

/**
 * Map of collection slugs to their overrides.
 */
export type CollectionOverridesMap = Record<string, CollectionOverride>

/**
 * Map of global slugs to their overrides.
 */
export type GlobalOverridesMap = Record<string, GlobalOverride>

/**
 * Field-level override definition.
 * Format: "collectionSlug.fieldName" or "globalSlug.fieldName"
 */
export type FieldOverride =
  | DeepPartial<Field>
  | ((defaultField: Field) => Field)

/**
 * Map of "entity.fieldName" to field overrides.
 */
export type FieldOverridesMap = Record<string, FieldOverride>

// ============================================================================
// Collection Override Application
// ============================================================================

/**
 * Apply a single collection override to a collection config.
 *
 * @param collection - The base collection config
 * @param override - The override to apply
 * @returns The modified collection config
 *
 * @internal
 */
async function applyCollectionOverride(
  collection: CollectionConfig,
  override: CollectionOverride,
): Promise<CollectionConfig> {
  // If override is a function, call it with the collection
  if (typeof override === 'function') {
    return override(collection)
  }

  // Otherwise, deep merge the partial override
  const { fields: overrideFields, ...restOverride } = override

  // Merge non-field properties
  let result = deepMergeOptions(
    collection as Record<string, unknown>,
    restOverride as DeepPartial<Record<string, unknown>>,
  ) as CollectionConfig

  // Handle field overrides specially - merge by name, append new fields
  if (overrideFields && Array.isArray(overrideFields)) {
    const existingFields = [...(result.fields || [])]
    const newFields: Field[] = []

    for (const overrideField of overrideFields) {
      if (!overrideField) continue

      // If field has a name, try to find and merge with existing
      if ('name' in overrideField && overrideField.name) {
        const existingIndex = existingFields.findIndex(
          (f) => 'name' in f && f.name === overrideField.name,
        )

        if (existingIndex >= 0) {
          // Merge with existing field
          existingFields[existingIndex] = deepMergeOptions(
            existingFields[existingIndex] as Record<string, unknown>,
            overrideField as DeepPartial<Record<string, unknown>>,
          ) as Field
        } else {
          // New field - add to list
          newFields.push(overrideField as Field)
        }
      } else {
        // Field without name (like row, collapsible) - append
        newFields.push(overrideField as Field)
      }
    }

    result.fields = [...existingFields, ...newFields]
  }

  return result
}

/**
 * Apply collection overrides to an array of collections.
 *
 * @param collections - The base collections array
 * @param overrides - Map of slug to override
 * @returns Modified collections array
 *
 * @example
 * ```ts
 * const modifiedCollections = await applyCollectionOverrides(
 *   asaasCollections,
 *   {
 *     users: {
 *       fields: [{ name: 'company', type: 'text' }],
 *     },
 *     products: (config) => ({
 *       ...config,
 *       admin: { ...config.admin, group: 'Shop' },
 *     }),
 *   },
 * )
 * ```
 */
export async function applyCollectionOverrides(
  collections: CollectionConfig[],
  overrides?: CollectionOverridesMap,
): Promise<CollectionConfig[]> {
  if (!overrides || Object.keys(overrides).length === 0) {
    return collections
  }

  const result: CollectionConfig[] = []

  for (const collection of collections) {
    const override = overrides[collection.slug]

    if (override) {
      const modifiedCollection = await applyCollectionOverride(collection, override)
      result.push(modifiedCollection)
    } else {
      result.push(collection)
    }
  }

  return result
}

// ============================================================================
// Global Override Application
// ============================================================================

/**
 * Apply a single global override to a global config.
 *
 * @param global - The base global config
 * @param override - The override to apply
 * @returns The modified global config
 *
 * @internal
 */
async function applyGlobalOverride(
  global: GlobalConfig,
  override: GlobalOverride,
): Promise<GlobalConfig> {
  // If override is a function, call it with the global
  if (typeof override === 'function') {
    return override(global)
  }

  // Otherwise, deep merge the partial override
  const { fields: overrideFields, ...restOverride } = override

  // Merge non-field properties
  let result = deepMergeOptions(
    global as Record<string, unknown>,
    restOverride as DeepPartial<Record<string, unknown>>,
  ) as GlobalConfig

  // Handle field overrides specially - merge by name, append new fields
  if (overrideFields && Array.isArray(overrideFields)) {
    const existingFields = [...(result.fields || [])]
    const newFields: Field[] = []

    for (const overrideField of overrideFields) {
      if (!overrideField) continue

      if ('name' in overrideField && overrideField.name) {
        const existingIndex = existingFields.findIndex(
          (f) => 'name' in f && f.name === overrideField.name,
        )

        if (existingIndex >= 0) {
          existingFields[existingIndex] = deepMergeOptions(
            existingFields[existingIndex] as Record<string, unknown>,
            overrideField as DeepPartial<Record<string, unknown>>,
          ) as Field
        } else {
          newFields.push(overrideField as Field)
        }
      } else {
        newFields.push(overrideField as Field)
      }
    }

    result.fields = [...existingFields, ...newFields]
  }

  return result
}

/**
 * Apply global overrides to an array of globals.
 *
 * @param globals - The base globals array
 * @param overrides - Map of slug to override
 * @returns Modified globals array
 *
 * @example
 * ```ts
 * const modifiedGlobals = await applyGlobalOverrides(
 *   asaasGlobals,
 *   {
 *     'payment-settings': {
 *       fields: [{ name: 'customGateway', type: 'text' }],
 *     },
 *     header: (config) => ({
 *       ...config,
 *       access: { read: () => true },
 *     }),
 *   },
 * )
 * ```
 */
export async function applyGlobalOverrides(
  globals: GlobalConfig[],
  overrides?: GlobalOverridesMap,
): Promise<GlobalConfig[]> {
  if (!overrides || Object.keys(overrides).length === 0) {
    return globals
  }

  const result: GlobalConfig[] = []

  for (const global of globals) {
    const override = overrides[global.slug]

    if (override) {
      const modifiedGlobal = await applyGlobalOverride(global, override)
      result.push(modifiedGlobal)
    } else {
      result.push(global)
    }
  }

  return result
}

// ============================================================================
// Field-Level Override Application
// ============================================================================

/**
 * Apply field-level overrides to collections and globals.
 *
 * @param collections - Collections to modify
 * @param globals - Globals to modify
 * @param fieldOverrides - Map of "slug.fieldName" to override
 * @returns Modified collections and globals
 *
 * @example
 * ```ts
 * const { collections, globals } = applyFieldOverrides(
 *   asaasCollections,
 *   asaasGlobals,
 *   {
 *     'users.role': { defaultValue: 'member' },
 *     'products.price': (field) => ({ ...field, min: 0 }),
 *     'header.logo': { required: true },
 *   },
 * )
 * ```
 */
export function applyFieldOverrides(
  collections: CollectionConfig[],
  globals: GlobalConfig[],
  fieldOverrides?: FieldOverridesMap,
): { collections: CollectionConfig[]; globals: GlobalConfig[] } {
  if (!fieldOverrides || Object.keys(fieldOverrides).length === 0) {
    return { collections, globals }
  }

  // Group overrides by entity slug
  const collectionFieldOverrides: Record<string, Record<string, FieldOverride>> = {}
  const globalFieldOverrides: Record<string, Record<string, FieldOverride>> = {}

  // Build lookup sets for quick entity type detection
  const collectionSlugs = new Set(collections.map((c) => c.slug))
  const globalSlugs = new Set(globals.map((g) => g.slug))

  for (const [key, override] of Object.entries(fieldOverrides)) {
    const [entitySlug, fieldName] = key.split('.')
    if (!entitySlug || !fieldName) {
      console.warn(`Invalid field override key "${key}". Expected format: "slug.fieldName"`)
      continue
    }

    if (collectionSlugs.has(entitySlug)) {
      if (!collectionFieldOverrides[entitySlug]) {
        collectionFieldOverrides[entitySlug] = {}
      }
      collectionFieldOverrides[entitySlug][fieldName] = override
    } else if (globalSlugs.has(entitySlug)) {
      if (!globalFieldOverrides[entitySlug]) {
        globalFieldOverrides[entitySlug] = {}
      }
      globalFieldOverrides[entitySlug][fieldName] = override
    } else {
      console.warn(
        `Field override for "${key}" references unknown collection/global "${entitySlug}"`,
      )
    }
  }

  // Apply collection field overrides
  const modifiedCollections = collections.map((collection) => {
    const overrides = collectionFieldOverrides[collection.slug]
    if (!overrides) return collection

    const modifiedFields = applyFieldOverridesToFields(collection.fields || [], overrides)
    return { ...collection, fields: modifiedFields }
  })

  // Apply global field overrides
  const modifiedGlobals = globals.map((global) => {
    const overrides = globalFieldOverrides[global.slug]
    if (!overrides) return global

    const modifiedFields = applyFieldOverridesToFields(global.fields || [], overrides)
    return { ...global, fields: modifiedFields }
  })

  return { collections: modifiedCollections, globals: modifiedGlobals }
}

/**
 * Apply field overrides to an array of fields.
 *
 * @internal
 */
function applyFieldOverridesToFields(
  fields: Field[],
  overrides: Record<string, FieldOverride>,
): Field[] {
  return fields.map((field) => {
    if (!('name' in field)) return field

    const override = overrides[field.name]
    if (!override) return field

    if (typeof override === 'function') {
      return override(field)
    }

    return deepMergeOptions(
      field as Record<string, unknown>,
      override as DeepPartial<Record<string, unknown>>,
    ) as Field
  })
}

// ============================================================================
// Utility: Get Available Override Targets
// ============================================================================

/**
 * Get a list of all collection slugs that can be overridden.
 * Useful for TypeScript autocomplete and documentation.
 *
 * @param collections - Collections to list
 * @returns Array of collection slugs
 */
export function getOverridableCollections(collections: CollectionConfig[]): string[] {
  return collections.map((c) => c.slug)
}

/**
 * Get a list of all global slugs that can be overridden.
 *
 * @param globals - Globals to list
 * @returns Array of global slugs
 */
export function getOverridableGlobals(globals: GlobalConfig[]): string[] {
  return globals.map((g) => g.slug)
}

/**
 * Get a list of all field paths that can be overridden.
 * Format: "slug.fieldName"
 *
 * @param collections - Collections to inspect
 * @param globals - Globals to inspect
 * @returns Array of field paths
 */
export function getOverridableFields(
  collections: CollectionConfig[],
  globals: GlobalConfig[],
): string[] {
  const paths: string[] = []

  for (const collection of collections) {
    for (const field of collection.fields || []) {
      if ('name' in field) {
        paths.push(`${collection.slug}.${field.name}`)
      }
    }
  }

  for (const global of globals) {
    for (const field of global.fields || []) {
      if ('name' in field) {
        paths.push(`${global.slug}.${field.name}`)
      }
    }
  }

  return paths
}

// ============================================================================
// Debug Utilities
// ============================================================================

/**
 * Log applied overrides for debugging.
 *
 * @param collections - Collections that were overridden
 * @param globals - Globals that were overridden
 * @param collectionOverrides - Collection overrides that were applied
 * @param globalOverrides - Global overrides that were applied
 */
export function logAppliedOverrides(
  collections: CollectionConfig[],
  globals: GlobalConfig[],
  collectionOverrides?: CollectionOverridesMap,
  globalOverrides?: GlobalOverridesMap,
): void {
  const collectionSlugs = new Set(collections.map((c) => c.slug))
  const globalSlugs = new Set(globals.map((g) => g.slug))

  if (collectionOverrides) {
    const applied: string[] = []
    const notFound: string[] = []

    for (const slug of Object.keys(collectionOverrides)) {
      if (collectionSlugs.has(slug)) {
        applied.push(slug)
      } else {
        notFound.push(slug)
      }
    }

    if (applied.length > 0) {
      console.log(`[asaas] Applied collection overrides: ${applied.join(', ')}`)
    }
    if (notFound.length > 0) {
      console.warn(
        `[asaas] Collection overrides specified for non-existent collections: ${notFound.join(', ')}`,
      )
    }
  }

  if (globalOverrides) {
    const applied: string[] = []
    const notFound: string[] = []

    for (const slug of Object.keys(globalOverrides)) {
      if (globalSlugs.has(slug)) {
        applied.push(slug)
      } else {
        notFound.push(slug)
      }
    }

    if (applied.length > 0) {
      console.log(`[asaas] Applied global overrides: ${applied.join(', ')}`)
    }
    if (notFound.length > 0) {
      console.warn(
        `[asaas] Global overrides specified for non-existent globals: ${notFound.join(', ')}`,
      )
    }
  }
}
