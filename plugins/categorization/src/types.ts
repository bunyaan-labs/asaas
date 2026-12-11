import type { CollectionConfig } from 'payload'
import type { AsaasRoleCheck } from './auth/roleChecks'

export interface CategoryData {
  id: string
  title: string
  slug: string
  parent?: string | CategoryData | null
  /** The slug of the top-level root category this belongs to. Auto-populated. */
  rootSlug?: string | null
  color?: string | null
  icon?: any
  createdAt?: string
  updatedAt?: string
}

export type Category = CategoryData

export interface CreateCategoryInput {
  title: string
  slug?: string
  parentId?: string | null
  color?: string | null
  icon?: any
}

export interface UpdateCategoryInput {
  title?: string
  slug?: string
  parentId?: string | null
  color?: string | null
  icon?: any
}

export interface CategoryTreeItem extends CategoryData {
  children?: CategoryTreeItem[]
  depth?: number
}

/**
 * Pagination options for category queries.
 */
export interface CategoryPaginationOptions {
  /** Page number (1-indexed). @default 1 */
  page?: number
  /** Number of items per page. @default 50 */
  limit?: number
  /** Sort field. @default 'title' */
  sort?: string
}

/**
 * Paginated result wrapper for category queries.
 */
export interface PaginatedCategoryResult {
  docs: Category[]
  totalDocs: number
  totalPages: number
  page: number
  limit: number
  hasNextPage: boolean
  hasPrevPage: boolean
  nextPage: number | null
  prevPage: number | null
}

/**
 * Options for getCategoriesByRootSlug and related functions.
 */
export interface GetCategoriesOptions extends CategoryPaginationOptions {
  /** Depth of relationship population. @default 1 */
  depth?: number
  /** Include the root category itself in results. @default false */
  includeRoot?: boolean
  /** Enable pagination. When false, returns all results. @default false */
  paginate?: boolean
}

export interface CategoryAdminData {
  rootCategories: Array<{
    id: string
    title: string
    slug: string
    color?: string | null
    icon?: any
    descendantCount: number
  }>
  selectedRoot: CategoryData | null
  tree: CategoryTreeItem[]
  allCategories: Array<{
    id: string
    title: string
    slug: string
    parentId: string | null
  }>
}

export interface TagData {
  id: string
  tag: string
  label?: string | null
  slug: string
  color?: string | null
  description?: string | null
  usageCount?: number
  createdAt?: string
  updatedAt?: string
}

export type Tag = TagData

export interface TagItem {
  id?: string
  tag: string | TagData
  tagId?: string
  label: string
}

export interface CreateTagInput {
  tag: string
  label?: string | null
  color?: string | null
  description?: string | null
}

export interface UpdateTagInput {
  tag?: string
  label?: string | null
  color?: string | null
  description?: string | null
}

export interface CategorizationPluginOptions {
  /** Disable the plugin entirely */
  disabled?: boolean
  /** Bunyaan License Key (for Pro features) */
  licenseKey?: string
  /**
   * Returns true when the request user holds admin privileges.
   *
   * Used by the categories collection and the admin server actions instead of
   * the built-in role check. Omit to keep the default single-`role` /
   * `roles`-array check against the `admin` role.
   */
  isAdmin?: AsaasRoleCheck
  /**
   * Returns true when the request user holds editor privileges.
   *
   * Omit to keep the default single-`role` / `roles`-array check against the
   * `editor` role.
   */
  isEditor?: AsaasRoleCheck
  /** Overrides or settings for the collections */
  collections?: {
    categories?: boolean | Partial<CollectionConfig>
    tags?: boolean | Partial<CollectionConfig>
  }
  /** Max character length allowed for tags. @default 50 */
  maxTagLength?: number
  /** Custom admin navigation group */
  adminGroup?: string | Record<string, string>
  /** Root categories to ensure exist in the CMS */
  rootCategories?: Array<{
    slug: string
    title: string
    color?: string
    icon?: CategoryIcon
  }>
  /**
   * Enable icon uploads. Requires a media collection to be configured.
   * @default false
   */
  enableIconUploads?: boolean
  /**
   * The collection slug for media uploads used by icon field.
   * @default 'media'
   */
  mediaCollection?: string
  /**
   * Enable REST API endpoints for category management.
   * Set to `true` for default configuration, or pass options object.
   *
   * When enabled, adds endpoints under `/api/categories` (configurable):
   * - GET    /tree              - Get category tree
   * - GET    /by-root/:slug     - Get categories by root slug
   * - GET    /ancestors/:id     - Get ancestors of a category
   * - POST   /                  - Create a category
   * - PATCH  /:id               - Update a category
   * - DELETE /:id               - Delete a category
   *
   * @default false
   *
   * @example
   * ```typescript
   * // Enable with defaults
   * categorizationPlugin({ enableRestApi: true })
   *
   * // Enable with custom options
   * categorizationPlugin({
   *   enableRestApi: {
   *     basePath: '/custom-categories',
   *     requireAuthForRead: true,
   *   }
   * })
   * ```
   */
  enableRestApi?: boolean | CategoryRestApiOptions
}

/**
 * Category icon data structure.
 * Supports multiple icon types for flexibility.
 */
export interface CategoryIcon {
  /** The type of icon */
  type: 'preset' | 'emoji' | 'url' | 'lucide' | 'upload' | 'name'
  /** Selected preset icon name (when type is 'preset') */
  preset?: string
  /** Emoji character (when type is 'emoji') */
  emoji?: string
  /** External image URL (when type is 'url') */
  url?: string
  /** Lucide icon name (when type is 'lucide') */
  lucide?: string
  /** Uploaded media ID or object (when type is 'upload') */
  upload?: string | { id: string; url?: string }
  /** Legacy field for backward compatibility */
  name?: string
}

/**
 * Configuration options for REST API endpoints.
 */
export interface CategoryRestApiOptions {
  /**
   * Base path for category endpoints.
   * @default '/categories'
   */
  basePath?: string
  /**
   * Require authentication for read operations (GET requests).
   * Write operations always require admin/editor role.
   * @default false
   */
  requireAuthForRead?: boolean
}
