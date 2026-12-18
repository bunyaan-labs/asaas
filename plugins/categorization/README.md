# @bunyaan/payload-categorization

[![npm version](https://img.shields.io/npm/v/@bunyaan/payload-categorization.svg)](https://www.npmjs.com/package/@bunyaan/payload-categorization)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Payload CMS 3.x](https://img.shields.io/badge/Payload%20CMS-3.x-blue.svg)](https://payloadcms.com)

A hierarchical, multi-root taxonomy, tagging, and category management plugin for **Payload CMS 3.x** and **Next.js 16**. Installable in any Payload CMS project.

Instead of creating separate collections for "Post Categories", "Product Categories", and "Service Categories", this plugin provides a **single unified `categories` collection** with root-scoped tree isolation and a reusable `categoryField({ rootSlug })` relationship builder.

---

## Features

- 🌲 **Root-Scoped Tree Hierarchy** — segment categories under top-level root slugs (`posts`, `products`, `services`). Subcategories only ever see their own subtree.
- 🧩 **`categoryField()` Builder** — drop-in relationship field that auto-filters candidates to descendants of the chosen root.
- 🏷️ **Centralized Tags Collection & `tagField()`** — multi-tag assignment with debounced autocomplete, keyboard navigation, inline tag creation on Enter, pill badges with one-click deletion, max tag limits, and persistence as structured object arrays.
- 🎨 **Visual Admin Tree Picker** — interactive tree selector with search, indentation, colour badges, and icon previews.
- 🖥️ **Interactive Hierarchy Manager** — dedicated admin view with live tree explorer and instant category creation.
- ⚡ **O(1) Queries** — indexed `rootSlug` field means no tree traversal on every lookup.
- 📄 **Pagination** — paginated queries with `page`, `limit`, `sort`, and `hasNextPage`.
- 🖼️ **Flexible Icons** — preset, emoji, URL, Lucide, and optional uploaded-image icon types.
- 🌐 **REST API** — optional HTTP endpoints for non-Next.js consumers.
- 🌐 **Multilingual** — built-in EN/AR labels; localise any field.
- 🛡️ **Configurable RBAC** — pass custom `isAdmin` / `isEditor` predicates.

---

## Installation

```bash
pnpm add @bunyaan/payload-categorization
# or
npm install @bunyaan/payload-categorization
```

### Peer Dependencies

- `payload@^3.97.0`, `@payloadcms/ui@^3.97.0`, `react@^19.3.1`, `react-dom@^19.3.1`
- `next@^16.5.3` _(optional)_

### Provided Collections, Views, Fields & Exports

| Primitive                 | Slug / Subpath                                                                       | Description                                                                                                |
| :------------------------ | :----------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| **Collections**           | `categories`, `tags`                                                                 | Hierarchical `categories` collection (`parent`, `rootSlug`, `icon`, `color`) and central `tags` collection |
| **Admin View & Fields**   | `./admin/CategoriesHierarchyView`, `./admin/CategorySelectField`, `./admin/TagField` | Interactive hierarchy manager, visual tree picker, and multi-tag autocomplete UI                           |
| **Server / Client Entry** | `@bunyaan/payload-categorization`, `./client`                                        | `categorizationPlugin`, `categoryField()`, `categoryFieldWithRoot()`, `tagField()`, query & tag helpers    |

---

## Quick Start

### 1. Register the Plugin

```typescript
import { buildConfig } from 'payload'
import { categorizationPlugin } from '@bunyaan/payload-categorization'

export default buildConfig({
  plugins: [
    categorizationPlugin({
      // Auto-seed root namespaces on first boot
      rootCategories: [
        { slug: 'posts', title: 'Blog Categories' },
        { slug: 'products', title: 'Product Categories' },
        { slug: 'services', title: 'Service Categories' },
      ],
      adminGroup: 'Content & Layout',
      maxTagLength: 50, // Max length for tag text
      isAdmin: ({ req }) => req.user?.role === 'admin',
      isEditor: ({ req }) => ['admin', 'editor'].includes(req.user?.role),
    }),
  ],
})
```

### 2. Attach Categories and Tags to Collections

```typescript
// collections/Posts.ts
import type { CollectionConfig } from 'payload'
import { categoryField, tagField } from '@bunyaan/payload-categorization'

export const Posts: CollectionConfig = {
  slug: 'posts',
  fields: [
    { name: 'title', type: 'text', required: true },
    // Only shows subcategories of the 'posts' root:
    categoryField({ rootSlug: 'posts', hasMany: true }),
    // Autocomplete tag input with inline tag creation and pill badges:
    tagField({ name: 'tags', maxTags: 10 }),
  ],
}

// collections/Products.ts
import { categoryField, tagField } from '@bunyaan/payload-categorization'

export const Products: CollectionConfig = {
  slug: 'products',
  fields: [
    { name: 'title', type: 'text', required: true },
    categoryField({ rootSlug: 'products', hasMany: true, admin: { position: 'sidebar' } }),
    tagField({ name: 'tags', admin: { position: 'sidebar' } }),
  ],
}
```

---

## Plugin Options

| Option                   | Type                                    | Default                      | Description                                                                  |
| :----------------------- | :-------------------------------------- | :--------------------------- | :--------------------------------------------------------------------------- |
| `rootCategories`         | `Array<{ slug, title, color?, icon? }>` | `[]`                         | Root namespaces auto-seeded on init.                                         |
| `adminGroup`             | `string \| Record<string, string>`      | `undefined`                  | Sidebar group label in the Payload admin panel.                              |
| `isAdmin`                | `(args: { req }) => boolean`            | Role === `'admin'`           | Custom admin role predicate.                                                 |
| `isEditor`               | `(args: { req }) => boolean`            | Role in `['admin','editor']` | Custom editor role predicate.                                                |
| `collections.categories` | `boolean \| Partial<CollectionConfig>`  | `true`                       | `false` to skip category collection injection; or a partial config to merge. |
| `collections.tags`       | `boolean \| Partial<CollectionConfig>`  | `true`                       | `false` to skip tags collection injection; or a partial config to merge.     |
| `maxTagLength`           | `number`                                | `50`                         | Maximum character length allowed for tag text in the tags collection.        |
| `enableIconUploads`      | `boolean`                               | `false`                      | Enable uploaded-image icons. Requires a media collection.                    |
| `mediaCollection`        | `string`                                | `'media'`                    | Media collection slug for icon uploads.                                      |
| `enableRestApi`          | `boolean \| CategoryRestApiOptions`     | `false`                      | Adds REST endpoints under `/api/categories` (configurable).                  |
| `disabled`               | `boolean`                               | `false`                      | Completely disable the plugin.                                               |

### `CategoryRestApiOptions`

| Option               | Type      | Default         | Description                                                                              |
| :------------------- | :-------- | :-------------- | :--------------------------------------------------------------------------------------- |
| `basePath`           | `string`  | `'/categories'` | Base path for all category endpoints.                                                    |
| `requireAuthForRead` | `boolean` | `false`         | Require authentication for GET operations. Write operations always require admin/editor. |

---

## `categoryField()` API

```typescript
categoryField({
  rootSlug:      string,                           // required
  name?:         string,                           // default: 'categories'
  hasMany?:      boolean,                          // default: true
  required?:     boolean,                          // default: false
  label?:        Record<string, string> | string,  // default: { en: 'Categories', ar: 'التصنيفات' }
  admin?:        Record<string, any>,              // Payload admin overrides
  overrides?:    Partial<Field>,                   // deep-merged onto the final field
  whenDisabled?: 'hidden' | 'error' | 'warn',      // behaviour if plugin is disabled (default: 'hidden')
}): Field
```

`categoryFieldWithRoot()` has the same signature but includes the root category node in the picker.

---

## Tags System & `tagField()` API

The plugin includes a dedicated `tags` collection and a reusable `tagField()` builder for multi-tagging documents across collections.

### Features

- 🔍 **Debounced Autocomplete Search**: Type in the input to search the central `tags` collection via server actions.
- ⚡ **On-the-Fly Tag Creation**: If the entered tag does not exist, hitting **Enter** or clicking the create option instantly saves it to the `tags` collection and assigns it to the document.
- 🏷️ **Pill Badges with Removal (`x`)**: Selected tags are rendered as pill badges directly above the input box, complete with a remove button.
- 🔢 **Tag Limits & Live Counter**: Configure `maxTags` to restrict the maximum number of tags allowed. A counter (`3 / 5 tags`) dynamically tracks remaining capacity.
- 💾 **Structured Array Storage**: Persists in the database as an array of objects:
  ```json
  [
    {
      "id": "67a1b2c3d4e5f67890123456",
      "tag": "67a1b2c3d4e5f67890123456",
      "tagId": "67a1b2c3d4e5f67890123456",
      "label": "React"
    }
  ]
  ```

### `tagField()` Signature

```typescript
tagField({
  name?:         string,                           // default: 'tags'
  label?:        Record<string, string> | string,  // default: { en: 'Tags', ar: 'الوسوم' }
  required?:     boolean,                          // default: false
  maxTags?:      number,                           // optional maximum tags constraint
  admin?:        Record<string, any>,              // Payload admin options (e.g. position: 'sidebar')
  overrides?:    Partial<Field>,                   // deep-merged onto the final field
  whenDisabled?: 'hidden' | 'error' | 'warn',      // behaviour if plugin is disabled (default: 'hidden')
}): Field
```

### Server Actions & Tag Helpers

```typescript
import {
  searchTagsAdminAction,
  createTagAdminAction,
  searchTags,
  createTag,
  findTagByText,
  incrementTagUsage,
  sanitizeTag,
  tagToSlug,
} from '@bunyaan/payload-categorization'

// Search tags by query
const results = await searchTags('react', 10, payload)

// Create a new sanitized tag document
const newTag = await createTag({ tag: 'Payload CMS' }, payload)

// Sanitization & slug utilities
const clean = sanitizeTag('   <b>Next.js</b>   ') // 'Next.js'
const slug = tagToSlug('Next.js 16') // 'next-js-16'
```

---

## Server Utilities

```typescript
import {
  getCategoriesByRootSlug,
  getCategoriesByRootSlugPaginated,
  getCategoryTree,
  getCategoryAncestors,
  getAllDescendantCategoryIds,
  ensureRootCategory,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryById,
  getCategoryBySlug,
  getRootCategory,
  getParentId,
} from '@bunyaan/payload-categorization'
import { getPayload } from 'payload'
import config from '@payload-config'

const payload = await getPayload({ config })

// 1. Full nested tree
const tree = await getCategoryTree('products', payload)
// CategoryTreeItem[] — each node has .children and .depth

// 2. Flat list of all descendants (no pagination)
const all = await getCategoriesByRootSlug('posts', {}, payload)

// 3. Paginated list
const page1 = await getCategoriesByRootSlugPaginated(
  'products',
  { page: 1, limit: 20, sort: 'title' },
  payload,
)
// { docs, totalDocs, totalPages, hasNextPage, hasPrevPage, … }

// 4. All descendant IDs (for collection `where` queries)
const ids = await getAllDescendantCategoryIds('apparel', payload)

// 5. Breadcrumb trail (ancestor chain, top-down)
const ancestors = await getCategoryAncestors('cat-id-123', payload)
```

### Full API table

| Function                                                       | Returns                                          | Description                                           |
| :------------------------------------------------------------- | :----------------------------------------------- | :---------------------------------------------------- |
| `getRootCategory(rootSlug, payload)`                           | `Promise<Category \| null>`                      | Find the root category document.                      |
| `ensureRootCategory(rootSlug, title?, payload)`                | `Promise<Category>`                              | Find or create a root category.                       |
| `getCategoriesByRootSlug(rootSlug, options, payload)`          | `Promise<Category[] \| PaginatedCategoryResult>` | All descendants. Add `paginate: true` for pagination. |
| `getCategoriesByRootSlugPaginated(rootSlug, options, payload)` | `Promise<PaginatedCategoryResult>`               | Always returns paginated result.                      |
| `getCategoriesByRootId(rootId, options, payload)`              | `Promise<Category[] \| PaginatedCategoryResult>` | Same as above, keyed by ID.                           |
| `getAllDescendantCategoryIds(rootSlug, payload)`               | `Promise<string[]>`                              | All descendant IDs — use in `where: { in: ids }`.     |
| `getCategoryTree(rootSlugOrId?, payload, options?)`            | `Promise<CategoryTreeItem[]>`                    | Nested tree. Pass `maxDepth` to truncate.             |
| `getCategoryAncestors(categoryId, payload)`                    | `Promise<Category[]>`                            | Ancestor chain (breadcrumbs).                         |
| `createCategory(input, payload)`                               | `Promise<Category>`                              | Create a category or sub-category.                    |
| `updateCategory(id, input, payload)`                           | `Promise<Category>`                              | Update — circular parent check included.              |
| `deleteCategory(id, { cascade? }, payload)`                    | `Promise<{ deletedCount }>`                      | Delete. `cascade: true` removes all descendants.      |
| `getCategoryById(id, depth, payload)`                          | `Promise<Category \| null>`                      | Fetch by ID.                                          |
| `getCategoryBySlug(slug, depth, payload)`                      | `Promise<Category \| null>`                      | Fetch by slug.                                        |
| `getParentId(category)`                                        | `string \| null`                                 | Normalise a parent reference to a plain ID.           |

---

## Category Icons

Categories support five icon types:

| Type     | Key used | Example                 | Description                                         |
| :------- | :------- | :---------------------- | :-------------------------------------------------- |
| `preset` | `preset` | `'folder'`              | One of 20 built-in Lucide icons (`ICON_PRESETS`)    |
| `lucide` | `lucide` | `'ShoppingCart'`        | Any Lucide icon by name                             |
| `emoji`  | `emoji`  | `'🛍️'`                  | Unicode emoji character                             |
| `url`    | `url`    | `'https://…/icon.svg'`  | External image URL                                  |
| `upload` | `upload` | `{ id: '…', url: '…' }` | Uploaded media (requires `enableIconUploads: true`) |

### Rendering on the frontend

```typescript
import { resolveIconValue, ICON_PRESETS } from '@bunyaan/payload-categorization'

const resolved = resolveIconValue(category.icon)
// { type: 'emoji', value: '🛍️' } | { type: 'lucide', value: 'ShoppingCart' } | null

if (resolved?.type === 'emoji') return <span>{resolved.value}</span>
if (resolved?.type === 'url')   return <img src={resolved.value} alt="" />
if (resolved?.type === 'lucide' || resolved?.type === 'preset') {
  return <LucideIcon name={resolved.value} />
}
```

---

## REST API Endpoints

Enable with `enableRestApi: true` (or an options object):

```typescript
categorizationPlugin({ enableRestApi: { basePath: '/categories', requireAuthForRead: false } })
```

| Method | Path                       | Description                                                |
| :----- | :------------------------- | :--------------------------------------------------------- |
| GET    | `/tree`                    | Full category tree. `?root=<slug>&maxDepth=<n>`            |
| GET    | `/by-root/:slug`           | Flat list of descendants.                                  |
| GET    | `/by-root/:slug/paginated` | Paginated descendants. `?page=1&limit=20`                  |
| GET    | `/ancestors/:id`           | Ancestor chain for a category.                             |
| GET    | `/descendants/:slug`       | All descendant IDs for a root.                             |
| GET    | `/slug/:slug`              | Single category by slug.                                   |
| GET    | `/:id`                     | Single category by ID.                                     |
| POST   | `/`                        | Create. Body: `{ title, slug?, parentId?, color?, icon? }` |
| PATCH  | `/:id`                     | Update.                                                    |
| DELETE | `/:id`                     | Delete. `?cascade=true` to remove descendants.             |

You can also register endpoints manually:

```typescript
import { createCategoryEndpoints } from '@bunyaan/payload-categorization'

export default buildConfig({
  endpoints: createCategoryEndpoints({ basePath: '/my-cats', requireAuthForRead: true }),
})
```

---

## Subpath Exports

| Import Path                                                     | Contents                                                                                                                                                          |
| :-------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@bunyaan/payload-categorization`                               | `categorizationPlugin`, collection builders, `categoryField()`, `categoryFieldWithRoot()`, `tagField()`, server query & tag helpers, endpoint builders, and types |
| `@bunyaan/payload-categorization/client`                        | Client field components and interactive tree/tag helpers                                                                                                          |
| `@bunyaan/payload-categorization/admin/CategoriesHierarchyView` | Admin hierarchy management view                                                                                                                                   |
| `@bunyaan/payload-categorization/admin/CategorySelectField`     | Scoped category tree selector field component                                                                                                                     |
| `@bunyaan/payload-categorization/admin/TagField`                | Multi-tag autocomplete field component                                                                                                                            |

---

## TypeScript Types

```typescript
import type {
  // Plugin config
  CategorizationPluginOptions,
  CategoryRestApiOptions,
  // Category data types
  Category,
  CategoryData,
  CategoryTreeItem,
  CategoryAdminData,
  CategoryIcon,
  // Tag data types
  Tag,
  TagData,
  TagItem,
  // CRUD
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateTagInput,
  UpdateTagInput,
  // Query helpers
  GetCategoriesOptions,
  CategoryPaginationOptions,
  PaginatedCategoryResult,
  // Fields
  CategoryFieldArgs,
  TagFieldArgs,
} from '@bunyaan/payload-categorization'
```

---

## Documentation

Full documentation for the taxonomy and category engine is available in the central documentation repository:

- 📖 **[Master Documentation Index](../../packages/create-asaas-app/template/docs/index.md)**
- 🗂️ **[5.0 Categories & Tags System Guide](../../packages/create-asaas-app/template/docs/5.0-categories-and-tags.md)**
- 🏛️ **[1.1 Platform Architecture Overview](../../packages/create-asaas-app/template/docs/1.1-architecture.md)**

---

## License

MIT © [Bunyaan](https://github.com/levantX)
