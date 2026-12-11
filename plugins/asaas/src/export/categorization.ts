/**
 * Asaas Categorization Subsystem
 *
 * Provides hierarchical multi-root category trees, category fields,
 * services, REST endpoints, and admin visual hierarchy management.
 *
 * Developers can use this module directly without importing @bunyaan/payload-categorization.
 *
 * @example
 * ```typescript
 * import { categoryField, getCategoryTree } from '@bunyaan/asaas/categorization'
 * ```
 */

// ── 1. Plugin & Core Factory ────────────────────────────────────────────────
export {
  asaasCategorizationPlugin,
  categorizationPlugin,
  default as categorizationPluginDefault,
} from '@bunyaan/payload-categorization'

// ── 2. Custom Payload Schema Fields ─────────────────────────────────────────
export {
  categoryField,
  categoryFieldWithRoot,
  createRootSlugFilter,
  type CategoryFieldArgs,
  tagField,
  type TagFieldArgs,
} from '@bunyaan/payload-categorization'

// ── 3. Collection Definition, Factory & Locales ──────────────────────────────
export {
  Categories,
  categoriesFields,
  categoriesLocales,
  createCategoriesCollection,
  createCategoriesFields,
  Tags,
  tagsFields,
  tagsLocales,
  createTagsCollection,
  createTagsFields,
  type CreateTagsOptions,
} from '@bunyaan/payload-categorization'

// ── 4. Category Services & Hierarchy Helpers ────────────────────────────────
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
} from '@bunyaan/payload-categorization'

// ── 5. Server Actions ───────────────────────────────────────────────────────
export {
  getCategoriesHierarchyAdminAction,
  createCategoryAdminAction,
  updateCategoryAdminAction,
  deleteCategoryAdminAction,
  setAdminActionConfig,
} from '@bunyaan/payload-categorization'

// ── 6. REST API Endpoints ───────────────────────────────────────────────────
export { createCategoryEndpoints, categoryEndpoints } from '@bunyaan/payload-categorization'

// ── 7. Icon & Colour Field Utilities ─────────────────────────────────────────
export {
  iconField,
  colourPickerField,
  resolveIconValue,
  ICON_PRESETS,
  type IconFieldOptions,
  type ColourPickerFieldOptions,
  type ResolvedIcon,
  type IconType,
  type PresetIconName,
} from '@bunyaan/payload-categorization'

// ── 8. Hooks & Collection Lifecycle ─────────────────────────────────────────
export {
  populateRootSlug,
  propagateRootSlugToDescendants,
  validateParentNotCircular,
} from '@bunyaan/payload-categorization'

// ── 9. Plugin State ──────────────────────────────────────────────────────────
export {
  isPluginEnabled,
  isPluginInitialized,
  configureRoleChecks,
  getRoleChecks,
} from '@bunyaan/payload-categorization'

// ── 10. Admin Components ─────────────────────────────────────────────────────
export {
  CategoriesHierarchyView,
  CategorySelectField,
  TagField,
} from '@bunyaan/payload-categorization/client'

// ── 11. Types ────────────────────────────────────────────────────────────────
export type {
  // Plugin configuration
  CategorizationPluginOptions,
  CategoryRestApiOptions,
  // Core data types
  Category,
  CategoryData,
  CategoryTreeItem,
  CategoryAdminData,
  Tag,
  TagData,
  TagItem,
  // Icon
  CategoryIcon,
  // CRUD inputs
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateTagInput,
  UpdateTagInput,
  // Query options & results
  GetCategoriesOptions,
  CategoryPaginationOptions,
  PaginatedCategoryResult,
  // Role checks
  AsaasRoleCheck,
  AsaasRoleUser,
  ResolvedRoleChecks,
} from '@bunyaan/payload-categorization'

// ── Legacy type aliases ──────────────────────────────────────────────────────
export type CategoryTreeNode = import('@bunyaan/payload-categorization').CategoryTreeItem
export type CategoriesHierarchyData = import('@bunyaan/payload-categorization').CategoryAdminData
