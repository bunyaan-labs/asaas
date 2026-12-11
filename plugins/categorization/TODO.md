# Engineering Backlog & Implementation Roadmap — `@bunyaan/payload-categorization`

> **Last updated:** December 2026 · **Ecosystem Roadmap:** [`plugins/asaas/TODO.md`](../asaas/TODO.md)
>
> **Current state:** `@bunyaan/payload-categorization` (`v1.0.0`) is production-ready for single-parent hierarchical taxonomies (`categories`) and normalized tags (`tags`) with root-scoped isolation. Includes `categoryField()`, `categoryFieldWithRoot()`, `tagField()`, interactive hierarchy tree & tag picker admin UI (`CategoriesHierarchyView`, `CategorySelectField`, `TagField`), cycle & root-slug hooks, optional REST API endpoints, icon uploads, AI suggestion tools (`categorizationAITools`), and `@bunyaan/asaas` integration (`isAdmin`/`isEditor` propagation and root category seeding).

---

## Roadmap Overview

| Milestone | Scope & Domain | Status | Priority |
| :--- | :--- | :--- | :--- |
| **Build & Distribution** | `tsup`, `package.json` (`src` dev / `dist` publish exports), `.npmignore` | ✅ **Done** | P0 |
| **Single-Parent Hierarchy (`categories`)** | Tree view, root isolation, `validateParentNotCircular`, `categoryField` / `categoryFieldWithRoot` | ✅ **Done** | P0 |
| **Tags System (`tags`)** | `tags` collection, `tagField`, `TagField`, `tagSanitizer`, `tagAdmin.action` | ✅ **Done** | P0 |
| **REST API, Actions & Icon Uploads** | Paginated & tree endpoints (`enableRestApi`), server actions, icon presets/uploads | ✅ **Done** | P1 |
| **AI Tools & Asaas Integration** | `categorizationAITools`, `isAdmin`/`isEditor`, `rootCategories` seeding | ✅ **Done** | P1 |
| **P1 — Poly-Hierarchical DAG** | Multi-parent support, `parents` field, `hierarchyMode` option | 🔲 **Next** | P1 |
| **P1 — Multi-Parent Cycle Detection** | DFS graph validation across `parents[]`, root-slug boundary check | 🔲 **Next** | P1 |
| **P2 — Materialized Path Cache** | Ancestor/descendant denormalization (`_ancestorIds` / `_descendantIds`) | 🔲 Todo | P2 |
| **P2 — Admin Visualizer 2.0** | Multi-parent graph rendering, breadcrumb path switcher, root tabs | 🔲 Todo | P2 |
| **P3 — Taxonomy Import/Export** | String path resolver, JSON/CSV bulk import/export | 🔲 Todo | P3 |
| **P3 — Testing & Docs Hygiene** | Vitest suite + fix stale `README.md` (`findTagByText` / `incrementTagUsage`) | 🔲 Todo | P3 |

---

## ✅ Completed Work

### Build & Distribution (P0)

- `tsup.config.ts` with server/client split builds
- `package.json`: root `exports` point to `./src/...` for monorepo DX; `publishConfig.exports` map all entry points (`.`, `./client`, `./admin/*`) to `./dist/...`
- `.npmignore` and clean `tsup` / `tsc --noEmit` build verified

### Hierarchical Categories (`categories` — `src/categories.ts`, `src/category.service.ts`) (P0/P1)

- `categories` collection (`createCategoriesCollection`, `createCategoriesFields`, `Categories`): `title`, `slug`, `parent` (single relationship to `categories`), `rootSlug`, `color` (`colourPickerField`), `icon` (`iconField` supporting presets, emoji, URL, Lucide icons, and optional `enableIconUploads` / `mediaCollection`)
- Hooks (`src/categories.hooks.ts`): `validateParentNotCircular` (single-parent loop detection), `populateRootSlug`, `propagateRootSlugToDescendants`
- Root-scoped isolation: categories in distinct root namespaces (`posts`, `products`, `services`, `faqs`, `newsletter`, etc.) remain isolated via `createRootSlugFilter`, `categoryField()`, and `categoryFieldWithRoot()`
- Services (`src/category.service.ts`) & admin actions (`src/categoryAdmin.action.ts`): tree queries, ancestor lookups, `getAllDescendantCategoryIds`, `getCategoriesByRootSlugPaginated`, CRUD actions
- Admin UI (`src/admin/`): `CategoriesHierarchyView.tsx`, `CategorySelectField.tsx`, `categories-admin.css`

### Tags Subsystem (`tags` — `src/tags.ts`, `src/tag.service.ts`, `src/tag.field.ts`) (P0)

- `tags` collection (`createTagsCollection`, `createTagsFields`, `Tags`): `tag`, `label`, `slug`, `color`, `description`, `usageCount`
- `tagField()` builder, `TagField.tsx` admin UI component, `tagSanitizer.ts` (`sanitizeTag`, `tagToSlug`), `tag.service.ts` (`searchTags`, `createTag`, `getTagById`, `getTagBySlug`), and `tagAdmin.action.ts`

### REST API, AI Tools & Ecosystem Integration (P1)

- Optional REST endpoints under configurable `basePath` (`/categories` default, enabled when `enableRestApi` is truthy): `GET /tree`, `GET /by-root/:slug`, `GET /by-root/:slug/paginated`, `GET /ancestors/:id`, `GET /descendants/:slug`, `GET /slug/:slug`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id`
- AI tools (`src/ai/tools.ts`): `categorizationAITools` (`categorization_suggestCategories`, `categorization_suggestTags`) registered via `config.custom.aiTools`
- `isAdmin` / `isEditor` role predicates propagated from `@bunyaan/asaas` (`src/auth/roleChecks.ts`) and `rootCategories` auto-seeding via `onInit`

---

## 🔲 P1 — Poly-Hierarchical DAG Engine (Multi-Parent Support)

### 1. Multi-Parent Schema & Mode Config

- **Priority**: P1
- **Location**: `src/categories.ts`, `src/types.ts`, `src/index.ts`

#### Architectural Rationale:

In modern eCommerce and CMS taxonomies, items naturally span multiple hierarchies.
_"Wireless Earbuds"_ belongs under both _"Electronics > Audio"_ and _"Mobile Accessories > Headsets"_.
A strict single-parent tree forces arbitrary classification or duplicated categories.

#### Implementation Plan:

- [ ] **Add `parents` Relationship Field** in `src/categories.ts`:
  - `parents`: `{ type: 'relationship', relationTo: 'categories', hasMany: true }`.
  - Maximum: unlimited in `poly-hierarchy` mode; `maxRows: 1` enforced in `strict-tree` mode.
  - Keep `parent` as a backward-compatible field/virtual accessor so existing apps using `doc.parent` do not break.
- [ ] **`hierarchyMode` Plugin Option** (`src/types.ts`):
  - Add `hierarchyMode: 'strict-tree' | 'poly-hierarchy'` to `CategorizationPluginOptions`.
  - Default: `'strict-tree'` (backward compatible — existing behavior preserved).
  - When `'poly-hierarchy'`: remove `maxRows` constraint on `parents` field; enable multi-parent DFS cycle detection hook.
- [ ] **Root-Slug Constraint on `parents`**:
  - In `src/categories.hooks.ts` (`beforeChange`): verify every entry in `parents` shares the same `rootSlug` as the saved category; throw `ValidationError` on cross-namespace parents.
- [ ] **Migration Note in README**:
  - Document how existing apps with `parent` field can opt-in to `poly-hierarchy` mode without data loss.

---

## 🔲 P1 — Cycle Detection & Graph Traversal Validation

### 2. Multi-Parent DFS Cycle Prevention

- **Priority**: P1
- **Location**: `src/categories.hooks.ts` (note: single-parent `validateParentNotCircular` is implemented; generalize to arbitrary DAGs)

#### Implementation Plan:

- [ ] **`checkForCycles({ categoryId, candidateParentIds, payload })`**:
  ```typescript
  export async function checkForCycles({
    categoryId,
    candidateParentIds,
    payload,
  }: {
    categoryId: string
    candidateParentIds: string[]
    payload: Payload
  }): Promise<void> {
    const visited = new Set<string>()
    const stack = [...candidateParentIds]
    while (stack.length > 0) {
      const current = stack.pop()!
      if (current === categoryId) {
        throw new ValidationError({ message: 'A category cannot be a descendant of itself.' })
      }
      if (visited.has(current)) continue
      visited.add(current)
      const doc = await payload.findByID({ collection: 'categories', id: current })
      stack.push(...(doc?.parents?.map((p: any) => (typeof p === 'string' ? p : p.id)) ?? []))
    }
  }
  ```
- [ ] Register `checkForCycles` as a `beforeChange` hook on `categories` when `hierarchyMode === 'poly-hierarchy'`.
- [ ] Add localized error messages for Arabic (`ar`) and English (`en`) matching the plugin's i18n pattern.

---

## 🔲 P2 — Materialized Path & Ancestor Caching

### 3. O(1) Ancestor/Descendant Queries

- **Priority**: P2
- **Location**: `src/services/pathCache.service.ts`, `src/hooks/rebuildAncestors.ts`

#### Implementation Plan:

- [ ] **Add Indexed Internal Fields to `categories`**:
  - `_ancestorIds: (string | number)[]` — all ancestors from root to immediate parent(s).
  - `_descendantIds: (string | number)[]` — all direct and indirect children.
- [ ] **Ancestor Rebuild Hook** (`afterChange` on `categories`):
  - Recalculate `_ancestorIds` via parent traversal and queue cascade updates via Payload Jobs for descendants.
- [ ] **Optimize `getAllDescendantCategoryIds()`**:
  - Query `{ _ancestorIds: { in: [rootCategoryId] } }` in a single round-trip regardless of tree depth.
- [ ] **`rebuildTaxonomyIndexAction()` Admin Action**:
  - Exported server action + `"Rebuild Taxonomy Index"` button in the categories admin list view.

---

## 🔲 P2 — Admin Hierarchy Visualizer 2.0

### 4. Multi-Parent Graph Rendering

- **Priority**: P2
- **Location**: `src/admin/CategoriesHierarchyView.tsx`

#### Implementation Plan:

- [ ] **Multi-Parent Node Rendering & Breadcrumb Switcher**:
  - Render secondary parent badges on nodes with `parents.length > 1` and expandable multi-path breadcrumbs.
- [ ] **Root Namespace Tab Switcher**:
  - Replace the `<select>` root switcher with a quick-switch tab bar (`Products | Posts | FAQs | Services | ...`).
- [ ] **Visual Cycle Warning Badge**:
  - Highlight inconsistent cyclic relationships if detected in existing DB state.

---

## 🔲 P3 — Taxonomy Import/Export & String Path Resolution

### 5. Bulk Import/Export Tools

- **Priority**: P3
- **Location**: `src/services/importer.service.ts`, `src/services/exporter.service.ts`

#### Implementation Plan:

- [ ] **Nested String Path Resolver** (`resolveCategoryIds(pathStrings, rootSlug, payload, autoCreate?)`): resolve or auto-create `"Clothing > Men > T-Shirts"` paths into leaf IDs.
- [ ] **JSON & CSV Taxonomy Export**: `GET /api/categories/export?rootSlug=...&format=csv|json` (admin-only).
- [ ] **JSON/CSV Taxonomy Import**: `POST /api/categories/import` (`merge` | `replace`, plus `dryRun`).

---

## 🔲 P3 — Testing Suite & Documentation Hygiene

### 6. Automated Tests & Doc Alignment

- **Location**: `plugins/categorization/src/__tests__/`, `plugins/categorization/README.md` (no Vitest config or test files exist yet)

#### Implementation Plan:

- [ ] Add `vitest` configuration and `test` script to `package.json`.
- [ ] Unit: cycle prevention (`validateParentNotCircular` & DAG `checkForCycles` — `A -> B -> C -> A` throws `ValidationError`).
- [ ] Unit: cross-namespace parent rejection (`products` category cannot parent `posts` category).
- [ ] Unit: `getAllDescendantCategoryIds`, `sanitizeTag`, `tagToSlug`, and `resolveCategoryIds`.
- [ ] Integration: `categoryField()` / `tagField()` validation + REST endpoints (`/tree`, `/by-root/:slug/paginated`, auth guards).
- [ ] Boundary: zero imports from host applications or sibling implementation internals.
- [ ] Clean up `plugins/categorization/README.md` (lines 199–200): remove stale references to nonexistent `findTagByText` and `incrementTagUsage` (replace with `searchTags` / `createTag`).
