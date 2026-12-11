import type { Field, FilterOptionsProps } from 'payload'
import { deepMerge } from './utils/deepMerge'
import { isPluginEnabled, warnIfNotInitialized } from './pluginState'

export interface CategoryFieldArgs {
  /** The root category slug (e.g. 'products', 'posts', 'services') */
  rootSlug: string
  /** Field name in document schema. @default 'categories' */
  name?: string
  /** Whether multiple categories can be selected. @default true */
  hasMany?: boolean
  /** Whether the field is required. @default false */
  required?: boolean
  /** Field label */
  label?: Record<string, string> | string
  /** Admin options overrides */
  admin?: Record<string, any>
  /** Additional field overrides */
  overrides?: Partial<Field>
  /**
   * Optional custom filterOptions for the relationship field.
   * By default, category selection is scoped visually by the CategorySelectField component.
   * If omitted, backend validation verifies category existence without restricting by rootSlug,
   * preventing false validation errors on legacy or unmigrated categories.
   * Set this if you need strict database-level filtering.
   */
  filterOptions?:
    | ((args: FilterOptionsProps<any>) => Record<string, any> | boolean)
    | Record<string, any>
    | boolean
    | null
  /**
   * Behavior when plugin is disabled. @default 'hidden'
   * - 'hidden': Returns a hidden text field (no-op, won't cause errors)
   * - 'error': Throws an error if plugin is disabled
   * - 'warn': Returns hidden field but logs a warning
   */
  whenDisabled?: 'hidden' | 'error' | 'warn'
}

/**
 * Creates a hidden no-op field when the plugin is disabled.
 * This prevents errors from referencing a non-existent 'categories' collection.
 */
function createDisabledField(name: string): Field {
  return {
    name,
    type: 'text',
    admin: {
      hidden: true,
      description: 'Category field disabled - categorization plugin is not enabled',
    },
  }
}

/**
 * Creates the base relationship field configuration for category selection.
 */
function createCategoryFieldBase(
  name: string,
  normalizedRootSlug: string,
  hasMany: boolean,
  required: boolean,
  label: Record<string, string> | string,
  admin: Record<string, any>,
  filterOptions?: ((args: FilterOptionsProps<any>) => Record<string, any> | boolean) | Record<string, any> | null,
  includeRoot = false,
): Record<string, any> {
  const baseField: Record<string, any> = {
    name,
    type: 'relationship',
    relationTo: 'categories',
    hasMany,
    required,
    label,
    admin: {
      components: {
        Field: {
          path: '@bunyaan/payload-categorization/admin/CategorySelectField#CategorySelectField',
          clientProps: {
            rootSlug: normalizedRootSlug,
            hasMany,
            ...(includeRoot && { includeRoot: true }),
          },
        },
      },
      ...admin,
    },
  }

  if (filterOptions) {
    baseField.filterOptions = filterOptions
  }

  return baseField
}

/**
 * Helper to generate a permissive rootSlug filter query that matches
 * either the given rootSlug or unmigrated/legacy categories where rootSlug is not set.
 */
export function createRootSlugFilter(rootSlug: string) {
  const normalized = rootSlug.toLowerCase()
  return () => ({
    or: [
      { rootSlug: { equals: normalized } },
      { rootSlug: { exists: false } },
      { rootSlug: { equals: null } },
    ],
  })
}

/**
 * categoryField - Reusable Payload field generator that restricts category selection
 * to the descendant sub-categories belonging to a specific root category slug (e.g. 'products').
 *
 * In the Admin panel, it renders a visual hierarchical tree selector with parent/child indentation,
 * color swatches, icons, and live search.
 *
 * @example
 * ```typescript
 * import { categoryField } from '@bunyaan/payload-categorization'
 *
 * const Posts: CollectionConfig = {
 *   slug: 'posts',
 *   fields: [
 *     categoryField({ rootSlug: 'posts' }),
 *   ],
 * }
 * ```
 */
export function categoryField({
  rootSlug,
  name = 'categories',
  hasMany = true,
  required = false,
  label = { en: 'Categories', ar: 'التصنيفات' },
  admin = {},
  overrides = {},
  whenDisabled = 'hidden',
  filterOptions,
}: CategoryFieldArgs): Field {
  // Check plugin state and handle disabled case
  warnIfNotInitialized('categoryField')

  if (!isPluginEnabled()) {
    if (whenDisabled === 'error') {
      throw new Error(
        `[payload-categorization] categoryField('${rootSlug}') was called but the plugin is disabled. ` +
          `Either enable the plugin or remove the categoryField from your collection.`,
      )
    }
    if (whenDisabled === 'warn') {
      console.warn(
        `[payload-categorization] categoryField('${rootSlug}') returning hidden field because plugin is disabled.`,
      )
    }
    return createDisabledField(name)
  }

  const normalizedRootSlug = rootSlug.toLowerCase()

  const resolvedFilterOptions =
    filterOptions === false || filterOptions === null
      ? undefined
      : typeof filterOptions === 'function' || (typeof filterOptions === 'object' && filterOptions !== null)
        ? filterOptions
        : undefined

  const baseField = createCategoryFieldBase(
    name,
    normalizedRootSlug,
    hasMany,
    required,
    label,
    admin,
    resolvedFilterOptions,
    false,
  )

  return deepMerge(baseField, overrides) as Field
}

/**
 * categoryFieldWithRoot - Variant that includes the root category in the selection options.
 * Useful when you want to allow selecting the root category itself, not just its descendants.
 *
 * @example
 * ```typescript
 * import { categoryFieldWithRoot } from '@bunyaan/payload-categorization'
 *
 * const Products: CollectionConfig = {
 *   slug: 'products',
 *   fields: [
 *     categoryFieldWithRoot({ rootSlug: 'products' }),
 *   ],
 * }
 * ```
 */
export function categoryFieldWithRoot({
  rootSlug,
  name = 'categories',
  hasMany = true,
  required = false,
  label = { en: 'Categories', ar: 'التصنيفات' },
  admin = {},
  overrides = {},
  whenDisabled = 'hidden',
  filterOptions,
}: CategoryFieldArgs): Field {
  // Check plugin state and handle disabled case
  warnIfNotInitialized('categoryFieldWithRoot')

  if (!isPluginEnabled()) {
    if (whenDisabled === 'error') {
      throw new Error(
        `[payload-categorization] categoryFieldWithRoot('${rootSlug}') was called but the plugin is disabled. ` +
          `Either enable the plugin or remove the categoryFieldWithRoot from your collection.`,
      )
    }
    if (whenDisabled === 'warn') {
      console.warn(
        `[payload-categorization] categoryFieldWithRoot('${rootSlug}') returning hidden field because plugin is disabled.`,
      )
    }
    return createDisabledField(name)
  }

  const normalizedRootSlug = rootSlug.toLowerCase()

  const resolvedFilterOptions =
    filterOptions === false || filterOptions === null
      ? undefined
      : typeof filterOptions === 'function' || (typeof filterOptions === 'object' && filterOptions !== null)
        ? filterOptions
        : undefined

  const baseField = createCategoryFieldBase(
    name,
    normalizedRootSlug,
    hasMany,
    required,
    label,
    admin,
    resolvedFilterOptions,
    true,
  )

  return deepMerge(baseField, overrides) as Field
}

export default categoryField

