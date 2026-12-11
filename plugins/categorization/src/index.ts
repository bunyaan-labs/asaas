import type { Config, Plugin } from 'payload'
import { Categories, createCategoriesCollection } from './categories'
import { Tags, createTagsCollection } from './tags'
import type { CategorizationPluginOptions } from './types'
import { deepMerge } from './utils/deepMerge'
import { ensureRootCategory } from './category.service'
import { configureRoleChecks } from './auth/roleChecks'
import { setPluginEnabled, setAdminActionConfig } from './pluginState'
import { createCategoryEndpoints } from './category.endpoints'
import { categorizationAITools } from './ai/tools'

/**
 * categorizationPlugin - Payload CMS Plugin for nested hierarchical category management,
 * custom tree relationship fields, tags collection and autocomplete tag fields,
 * and interactive admin hierarchy viewer.
 *
 * This plugin works with any Payload CMS 3.x project regardless of other plugins.
 */
export const categorizationPlugin =
  (options: CategorizationPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    // Track plugin state for dependent functions like categoryField() and tagField()
    if (options.disabled) {
      setPluginEnabled(false)
      return incomingConfig
    }

    setPluginEnabled(true)

    // Resolve host-provided role predicates (isAdmin / isEditor) with built-in defaults
    configureRoleChecks({
      isAdmin: options.isAdmin,
      isEditor: options.isEditor,
    })

    const config = { ...incomingConfig }
    if (!config.collections) config.collections = []

    if (options.collections?.categories !== false) {
      // Create collection with icon upload options
      let categoriesCollection = createCategoriesCollection({
        enableIconUploads: options.enableIconUploads,
        mediaCollection: options.mediaCollection,
      })

      if (options.adminGroup) {
        categoriesCollection = {
          ...categoriesCollection,
          admin: {
            ...categoriesCollection.admin,
            group: options.adminGroup,
          },
        }
      }

      if (
        typeof options.collections?.categories === 'object' &&
        options.collections.categories !== null
      ) {
        categoriesCollection = deepMerge(
          categoriesCollection,
          options.collections.categories,
        ) as typeof Categories
      }

      if (!config.collections.some((c) => c.slug === categoriesCollection.slug)) {
        config.collections.push(categoriesCollection)
      }
    }

    if (options.collections?.tags !== false) {
      let tagsCollection = createTagsCollection({
        maxTagLength: options.maxTagLength,
        adminGroup: options.adminGroup,
      })

      if (options.adminGroup) {
        tagsCollection = {
          ...tagsCollection,
          admin: {
            ...tagsCollection.admin,
            group: options.adminGroup,
          },
        }
      }

      if (typeof options.collections?.tags === 'object' && options.collections.tags !== null) {
        tagsCollection = deepMerge(tagsCollection, options.collections.tags) as typeof Tags
      }

      if (!config.collections.some((c) => c.slug === tagsCollection.slug)) {
        config.collections.push(tagsCollection)
      }
    }

    // Store a reference to the config for admin actions
    // This allows admin server actions to get a Payload client without hardcoding @payload-config
    const configPromise = Promise.resolve(config)
    setAdminActionConfig(configPromise)

    // Add REST API endpoints if enabled
    if (options.enableRestApi !== false && options.enableRestApi) {
      if (!config.endpoints) config.endpoints = []
      const endpointOptions = typeof options.enableRestApi === 'object' ? options.enableRestApi : {}
      const endpoints = createCategoryEndpoints(endpointOptions)
      config.endpoints.push(...endpoints)
    }

    if (options.rootCategories && options.rootCategories.length > 0) {
      const prevOnInit = config.onInit
      config.onInit = async (payload) => {
        if (prevOnInit) await prevOnInit(payload)
        try {
          for (const root of options.rootCategories || []) {
            await ensureRootCategory(root.slug, root.title, payload)
          }
        } catch (err) {
          payload.logger.error({
            msg: 'Failed to auto-seed root categories in categorizationPlugin',
            err,
          })
        }
      }
    }

    if ((options as any)?.ai !== false) {
      config.custom = {
        ...config.custom,
        aiTools: [...((config.custom as any)?.aiTools ?? []), ...categorizationAITools],
      }
    }

    return config
  }

/**
 * @deprecated Use `categorizationPlugin` instead. This alias will be removed in v2.0.
 *
 * Migration:
 * ```typescript
 * // Before
 * import { asaasCategorizationPlugin } from '@bunyaan/payload-categorization'
 *
 * // After
 * import { categorizationPlugin } from '@bunyaan/payload-categorization'
 * ```
 */
export const asaasCategorizationPlugin = categorizationPlugin

export default categorizationPlugin

// ── Re-exports ───────────────────────────────────────────────────────────────
export {
  Categories,
  categoriesFields,
  createCategoriesCollection,
  createCategoriesFields,
} from './categories'
export { categoriesLocales } from './categories.locales'
export {
  categoryField,
  categoryFieldWithRoot,
  createRootSlugFilter,
  type CategoryFieldArgs,
} from './category.field'
export {
  Tags,
  tagsFields,
  createTagsCollection,
  createTagsFields,
  type CreateTagsOptions,
} from './tags'
export { tagsLocales } from './tags.locales'
export { tagField, type TagFieldArgs } from './tag.field'
export { sanitizeTag, tagToSlug, DEFAULT_MAX_TAG_LENGTH } from './utils/tagSanitizer'
export {
  searchTags,
  createTag,
  getTagById,
  getTagBySlug,
  type SearchTagsOptions,
} from './tag.service'
export { searchTagsAdminAction, createTagAdminAction } from './tagAdmin.action'
export {
  populateRootSlug,
  propagateRootSlugToDescendants,
  validateParentNotCircular,
} from './categories.hooks'
export {
  colourPickerField,
  iconField,
  resolveIconValue,
  ICON_PRESETS,
  type IconFieldOptions,
  type ColourPickerFieldOptions,
  type ResolvedIcon,
  type IconType,
  type PresetIconName,
} from './utils/fields'
export {
  getRootCategory,
  ensureRootCategory,
  getCategoriesByRootSlug,
  getCategoriesByRootSlugPaginated,
  getCategoriesByRootId,
  getAllDescendantCategoryIds,
  getCategoryTree,
  getCategoryAncestors,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryById,
  getCategoryBySlug,
  getParentId,
} from './category.service'
export {
  getCategoriesHierarchyAdminAction,
  createCategoryAdminAction,
  updateCategoryAdminAction,
  deleteCategoryAdminAction,
} from './categoryAdmin.action'
export { createCategoryEndpoints, categoryEndpoints } from './category.endpoints'
export * from './types'
export type { AsaasRoleCheck, AsaasRoleUser, ResolvedRoleChecks } from './auth/roleChecks'
export { getRoleChecks, configureRoleChecks } from './auth/roleChecks'
export {
  isPluginEnabled,
  isPluginInitialized,
  setAdminActionConfig,
  getAdminActionConfig,
} from './pluginState'
