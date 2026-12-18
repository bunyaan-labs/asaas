# Engineering Backlog & Implementation Roadmap — `@bunyaan/payload-frontend-editor`

> **Last updated:** December 2026 · **Ecosystem Roadmap:** [`plugins/asaas/TODO.md`](../asaas/TODO.md)
>
> **Current state:** `@bunyaan/payload-frontend-editor` (CHANGELOG `v1.1.0` — `package.json` `1.0.0`, review issues resolved in commit `7ab3fa14`) is production-ready for inline text and image editing, double-submit CSRF protection (`__Host-csrf-token`), user-scoped rate limiting, strict HTML/path sanitization, configurable `allowedFields`, draft/published status preservation, and Vitest test coverage (`5` suites in `src/__tests__/`).

---

## Roadmap Overview

| Milestone                                   | Scope & Domain                                                                                        | Status      | Priority |
| :------------------------------------------ | :---------------------------------------------------------------------------------------------------- | :---------- | :------- |
| **Build & Distribution**                    | `tsup`, `'use client'` injector, `.npmignore`, `vitest.config.ts`                                     | ✅ **Done** | P0       |
| **Inline Text & Image Editing**             | `/inline-edit`, `/inline-edit-image`, CSRF (`timingSafeEqual`), user rate limit                       | ✅ **Done** | P0       |
| **Security & Review Hardening**             | 100k text cap, 10MB raster cap, `isValidFieldPath`, schema validation, 500 masking                    | ✅ **Done** | P0       |
| **Draft Preservation & UI Components**      | `EditableText` (`AbortController`), `EditableImage`, `EditableBackground`, `persistInlineBlockUpdate` | ✅ **Done** | P1       |
| **Asaas & AI Integration**                  | `isAdmin`/`isEditor`, `editableImageField`, `src/ai/rewrite.ts` (`POST /api/ai/rewrite`)              | ✅ **Done** | P1       |
| **Core Security & Endpoint Tests**          | `src/__tests__/` (`csrf`, `fieldPath`, `inlineEditEndpoints`, `rateLimiter`, `sanitize`)              | ✅ **Done** | P1       |
| **P1 — Visual Styling & Background Picker** | `StyleControlsPopover`, font picker, quick theme color/bg swatches, text alignment                    | 🔲 **Next** | P1       |
| **P1 — In-Page Block Reordering**           | `BlockReorderToolbar`, Move Up (`↑`) / Down (`↓`), drag-and-drop, transitions                         | 🔲 **Next** | P1       |
| **P1 — Floating Add Block & Array Items**   | Large floating `+ Add Block` with placeholder data + `+` array sub-item controls                      | 🔲 **Next** | P1       |
| **P1 — Inline Link & Icon Editors**         | Edit link label, URL/target (`newTab`), and swap icons directly on the frontend                       | 🔲 **Next** | P1       |
| **P1 — Nested Containers**                  | `ContainerBlock` with recursive child slot support                                                    | 🔲 Todo     | P1       |
| **P1 — Draft Preview & Publish UI**         | `<PreviewBanner />`, draft/live toggle, `publishDraftAction`, version history                         | 🔲 Todo     | P1       |
| **P2 — Approval Governance**                | Draft -> Review -> Approved -> Published workflow + visual diff                                       | 🔲 Todo     | P2       |
| **P2 — Scheduled Publishing**               | `publishAt` datetime + automated Payload Jobs promoter                                                | 🔲 Todo     | P2       |
| **P2 — Inline Rich-Text Bubble**            | Selection-based floating format toolbar for Lexical                                                   | 🔲 Todo     | P2       |
| **P2 — Theme Customizer & Swatch Editor**   | Real-time CSS var preview drawer & product variant quick-editor                                       | 🔲 Todo     | P2       |
| **P3 — Audit & Package Maintenance**        | `payload.checkAccess` field check, DOMPurify swap, `inline-edit-logs`, `package.json` `1.1.0` sync    | 🔲 Todo     | P3       |

---

## ✅ Completed Work

### Build & Distribution (P0)

- `tsup.config.ts` with server/client split builds + `scripts/add-use-client.mjs`
- `package.json`: root `exports` point to `./src/...` for workspace resolution; `publishConfig.exports` map `.`, `./client`, `./fields`, `./editableImageField` to `./dist/...`
- `vitest.config.ts` and `.npmignore` verified

### Hardened Inline Editing Endpoints & Persistence (P0/P1)

- `POST /api/inline-edit` (`src/endpoints/inlineEdit.ts`, `inlineEditEndpoint`):
  - Role checks (`isAdmin`/`isEditor` via request-safe `getRoleChecksFromRequest`; `@internal` module-level getters removed from public exports)
  - Optional CSRF (`checkCsrf` using `crypto.timingSafeEqual`, `__Host-csrf-token` cookie, `x-csrf-token` header)
  - Per-user rate limiting (`src/utils/rateLimiter.ts`, keyed by `String(req.user.id)`, default `30/60s`)
  - Input guards: `MAX_CONTENT_LENGTH = 100_000` characters, `isValidFieldPath` prototype-pollution guard, `allowedFields` check, `sanitizeMode: 'stripHtml' | 'allowBasic' | 'none'`
  - Safe responses via `secureJsonResponse()` (`X-Content-Type-Options: nosniff`, `Cache-Control: no-store`) and generic `'An internal error occurred'` 500 masking
- `POST /api/inline-edit-image` (`src/endpoints/inlineEditImage.ts`, `inlineEditImageEndpoint`):
  - Multipart raster-only upload (`MAX_IMAGE_UPLOAD_BYTES` 10MB cap, `ALLOWED_IMAGE_MIME_TYPES`, `ALLOWED_IMAGE_FIT_VALUES`), `isValidUploadCollection`, `fieldExistsInBlockSchema`, `allowedFields` enforced across `targetField`/`targetFitField`/`variantField`, plus metadata-only mode
- `src/utils/inlineEditPage.ts`: `resolveInlineEditTargetLocale`, `findInlineEditPage`, `persistInlineBlockUpdate` (preserves `_status: 'draft' | 'published'`, `slug`, `publishedAt`, passing `context: { inlineEdit: true, skipGenerateSlug: true }`)

### Client Components, Field Builders & AI Rewrite (P0/P1)

- Components (`src/client.ts`): `FrontendEditProvider` / `useFrontendEdit`, `FrontendEditToolbar`, `EditableText` (with `AbortController` race cancellation), `EditableImage` (with `ImageErrorBoundary` & portal popover), `EditableBackground`, `EmptyImagePlaceholder`
- Field factory: `editableImageField` (`src/editableImage.field.ts`)
- AI integration: `src/ai/rewrite.ts` (`REWRITE_ENDPOINT = '/api/ai/rewrite'`, `requestRewrite`)

### Existing Vitest Test Coverage (`src/__tests__/`)

- `csrf.test.ts` — missing/mismatched CSRF token (`403`) & timing-safe verification
- `fieldPath.test.ts` — valid dot/index paths vs `__proto__`/`constructor`/`prototype` rejection
- `inlineEditEndpoints.test.ts` — auth, disallowed fields (`403`), locale resolution, draft/`_status` preservation, upload validation
- `rateLimiter.test.ts` — user-keyed window limits and eviction
- `sanitize.test.ts` — `stripHtml` / `allowBasic` / `none` modes

---

## 🔲 P1 — Frontend Styling & Background Controls (Font, Color, Alignment)

### 1. Style Controls & Quick Theme Background Picker

- **Priority**: P1
- **Location**: `src/components/StyleControlsPopover.tsx`, `src/actions/updateBlockStyles.ts`

#### Implementation Plan:

- [ ] **Style Schema** (`styleOverrides` on editable blocks: `fontFamily`, `textColor`, `backgroundColor`, `textAlign`, `fontSize`, `fontWeight`).
- [ ] **`StyleControlsPopover` Component**: font family picker (System + Google Fonts), brand CSS variable color swatches + hex input with WCAG 4.5:1 warning, alignment toggles, size/weight pills.
- [ ] **Quick Theme Background Color Picker**: allow changing block/section background color directly in FE-Editor with one-click quick access to the active site theme palette tokens (`--background`, `--surface`, `--primary`, `--secondary`, `--accent`, `--muted`) alongside custom colors.
- [ ] **Server Action / Endpoint** (`updateBlockStylesAction`): merges `styles` into `styleOverrides` with `draft: true`.
- [ ] Apply `styleOverrides` to block wrappers at render time.

---

## 🔲 P1 — Block Settings Deferred Features

### Live Preview for Block Settings

- **Priority**: P1
- **Location**: `src/FrontendEdit.provider.tsx`, `src/components/BlockSettingsPopup.tsx`, block components

The infrastructure for live preview is partially implemented:

- `blockPreviewValues` state in `FrontendEditContext` stores temporary field values per block
- `setBlockPreviewValues()` and `getBlockPreviewValue()` context methods
- `useBlockPreview(blockId)` hook for blocks to read preview values
- `data-preview-*` attributes on `BlockControls` wrapper

#### Remaining Work:

- [ ] **Update all existing blocks** to use `useBlockPreview` hook for supported fields
- [ ] **Client component wrappers** — Create client wrappers for server-rendered blocks that need live preview
- [ ] **CSS-based preview fallback** — For common properties (background color, visibility), inject dynamic styles based on `data-preview-*` attributes without requiring block modifications
- [ ] **Preview indicator** — Show visual indicator (e.g., pulsing border) when block has unsaved preview changes

### Excluded Field Types for Future Implementation

The following field types are excluded from the Block Settings popup and are deferred for future implementation:

#### High Priority (P1)

- [ ] **Relationship fields** — Complex relational data selection UI with search, pagination, and document preview
- [ ] **Array fields** — Dynamic list management with add/remove/reorder capabilities, nested field editing
- [ ] **Deeply nested groups (2+ levels)** — Currently groups are flattened one level only; support recursive group traversal with collapsible sections
- [ ] **Tabs fields** — Tab-based organization within block settings popup

#### Medium Priority (P2)

- [ ] **Upload fields (non-image)** — File uploads for documents, videos, etc. with drag-and-drop support
- [ ] **Point fields** — Geographic coordinate picker with map integration
- [ ] **Code fields** — Code editor with syntax highlighting (Monaco/CodeMirror)
- [ ] **JSON fields** — JSON editor with validation and formatting
- [ ] **Email fields** — Email input with validation and mailto link preview

#### Already Handled Elsewhere

- **Image upload fields** — Handled by `<EditableImage />` component with inline image picker
- **Rich text fields** — Planned for P2 Floating Lexical Bubble Editor
- **Text/textarea fields** — Handled by `<EditableText />` component with inline editing

#### Implementation Notes for Array Fields

When implementing array field support, consider:

- Inline add/remove/reorder controls within the settings popup
- Nested field rendering for each array item
- Drag-and-drop reordering
- Confirmation dialog for item deletion
- Maximum item limits from field config

#### Implementation Notes for Relationship Fields

When implementing relationship field support, consider:

- Searchable dropdown with async loading
- Document preview on hover
- Support for `hasMany` relationships
- Filtering by relationship collection
- Recently selected documents list

---

## 🔲 P1 — Block Stacking & In-Page Reordering

### 2. Block Reorder Toolbar

- **Priority**: P1
- **Location**: `src/components/BlockReorderToolbar.tsx`, `src/actions/reorderPageBlocks.ts`

#### Implementation Plan:

- [ ] **Floating Block Action Bar**: Move Up (`↑`), Move Down (`↓`), Drag Handle (`⠿`), Delete Block (`×`) with confirmation popover.
- [ ] **`reorderPageBlocksAction` / Endpoint**: mutates `page.layout` draft safely (`draft: true`), optimistic client transitions with rollback toast on failure, and `Alt + ↑` / `Alt + ↓` keyboard shortcuts.

---

## 🔲 P1 — Floating Add Block, Array Sub-Components, Links & Icons

### 3. Page-Level Floating Add Block Button

- **Priority**: P1
- **Location**: `src/components/AddBlockFloatingButton.tsx`, `src/actions/addPageBlock.ts`

- [ ] **Large Floating `+` Add Block Button**: visible in FE-Editor mode to insert new blocks anywhere in `page.layout` via a searchable block picker.
- [ ] **Default Placeholder Data**: newly inserted blocks are automatically populated with sensible default placeholder text, links, and media slots so they render cleanly right away.

### 4. Array Sub-Component `+` Controls

- **Priority**: P1
- **Location**: `src/components/EditableArrayControls.tsx`, `src/actions/updateBlockArray.ts`

- [ ] **Inline `+` Add / Remove / Reorder for Block Arrays**: when a block renders array-based sub-components (e.g., feature cards, FAQ items, pricing tiers, steps, stats, buttons), expose an inline `+` button on the frontend matching Payload CMS Admin panel array behavior, pre-seeding new rows with default item data.

### 5. Inline Link & Icon Editors

- **Priority**: P1
- **Location**: `src/components/EditableLink.tsx`, `src/components/EditableIcon.tsx`

- [ ] **Frontend Link Editor (`<EditableLink />`)**: click-to-edit popover allowing editors to update link `label`, `url` (or internal page reference), and how the link opens (`newTab` / same tab).
- [ ] **Frontend Icon Picker (`<EditableIcon />`)**: inline icon selector popover allowing editors to browse and swap Lucide / preset icons directly on the frontend.

---

## 🔲 P1 — Nested Block Containers & Layout Grids

### 6. ContainerBlock

- **Priority**: P1
- **Location**: `src/blocks/ContainerBlock/`, `src/components/RenderContainerBlock.tsx`

#### Implementation Plan:

- [ ] **`ContainerBlock` Config**: `layoutType` (`grid | flex_row | flex_column`), `columns`, `columnSplits`, `gap`, `verticalAlign`, recursive `children` (max nesting depth `3`).
- [ ] **`<RenderContainerBlock />` & Drop Zones**: renders CSS Grid/Flexbox + empty column `"+ Add Block"` pickers in edit mode.

---

## 🔲 P1 — Frontend Drafts & Preview Toolbar

### 4. Draft Mode Switcher & Publish Controls

- **Priority**: P1
- **Location**: `src/services/drafts.service.ts`, `src/components/PreviewBanner.tsx`

_(Backend inline updates already preserve `_status`; UI preview banner & explicit publish/discard controls remain.)_

#### Implementation Plan:

- [ ] **`<PreviewBanner />`**: floating status bar showing `Draft` vs `Live`, mode toggle, `"Publish Now"`, and `"Discard Draft"`.
- [ ] **`publishDraftAction(pageId)`** & optional **Version History Sidebar** ("Restore to this version").

---

## 🔲 P2 — Review Approval, Scheduled Publish & Rich-Text / Theme Tools

- [ ] **Editorial Approval Workflow** (`src/workflow/`, `<ApprovalModal />`): `workflowStatus` (`draft | in_review | changes_requested | approved`), `submitForReviewAction`, visual block diff modal.
- [ ] **Scheduled Publishing Engine** (`src/services/scheduledPublish.service.ts`): `publishAt` datetime + `publishScheduledPages` Payload Jobs task + pending schedule counter.
- [ ] **Floating Lexical Bubble Editor** (`src/components/FloatingTextEditor.tsx`, `src/actions/updateInlineRichText.ts`): selection-based formatting toolbar (`Cmd/Ctrl + B/I/K`) patching Lexical JSON.
- [ ] **Live Theme Customizer Drawer** (`src/components/ThemePreviewToolbar.tsx`, `src/actions/saveTheme.ts`): live CSS var sliders, font browser, dark preview, save to `theme` global.
- [ ] **eCommerce Swatch Quick-Editor** (`src/components/ProductSwatchEditor.tsx`): in-page variant swatch reorder/hex/image editor guarded by `isAdmin || isEditor`.

---

## 🔲 P3 — Audit Hardening, Release Hygiene & New Feature Tests

- [ ] **Field-Level Permission Check (`payload.checkAccess`)**: verify requesting user has field-level `update` permission in `inlineEdit.ts` / `inlineEditImage.ts`.
- [ ] **HTML Sanitizer Hardening**: consider replacing regex `allowBasic` sanitizer with `isomorphic-dompurify` or strict AST allowlist.
- [ ] **Configurable `inline-edit-logs` Audit Collection**: optional edit history (`user`, `field`, `timestamp`, before/after hashes).
- [ ] **Sync `package.json` Version**: bump `package.json` from `"1.0.0"` to `"1.1.0"` to match `CHANGELOG.md`.
- [ ] **New Feature Tests**: add Vitest specs in `src/__tests__/` as Styling Controls, Block Reordering, `ContainerBlock` depth guard, Approval Workflow, and Scheduled Publishing are implemented.
