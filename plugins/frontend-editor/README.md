# @bunyaan/payload-frontend-editor

[![npm version](https://img.shields.io/npm/v/@bunyaan/payload-frontend-editor.svg)](https://www.npmjs.com/package/@bunyaan/payload-frontend-editor)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Payload CMS 3.x](https://img.shields.io/badge/Payload%20CMS-3.x-blue.svg)](https://payloadcms.com)

Live, in-page visual inline editing for **Payload CMS 3.x** and **Next.js 16 (App Router)**.

Enable admins and editors to edit text, replace images, and configure backgrounds directly on the live frontend — no Payload admin panel required.

---

## Features

- ✏️ **In-place text editing** — `<EditableText>` renders a click-to-edit input/textarea with optimistic saves.
- 🖼️ **Live image replacement** — `<EditableImage>` and `<EditableBackground>` upload new files and update the block field in one step.
- 🔀 **Block reordering** — `<BlockControls>` adds up/down arrows to move blocks without opening the admin panel.
- 🛠️ **Floating toolbar** — `<FrontendEditToolbar>` lets editors toggle edit mode, see their role, and jump to the admin panel.
- 🔒 **Secure endpoints** — role checks, optional CSRF validation, path-traversal protection, and per-user rate limiting.
- 🧹 **XSS sanitization** — text values are sanitized before persisting (`stripHtml` by default).
- 🗂️ **Configurable slugs** — `collections.pages`, `collections.media`, and `fields.layout` are all overridable.
- 🌐 **Locale-aware** — edits are saved to the active locale, read from Payload's configured default.
- ♿ **Accessible** — ARIA labels, `role="alert"` on errors, `aria-pressed` on toolbar, skeleton loading states.

---

## Installation

```bash
pnpm add @bunyaan/payload-frontend-editor
# or
npm install @bunyaan/payload-frontend-editor
```

### Peer Dependencies

- `payload@^3.96.0`, `@payloadcms/ui@^3.96.0`, `next@^16.5.3`, `react@^19.3.1`, `react-dom@^19.3.1`
  3.97.03.97.0

---

## Quick Start

### 1. Register the plugin in `payload.config.ts`

```typescript
import { buildConfig } from 'payload'
import { frontendEditorPlugin } from '@bunyaan/payload-frontend-editor'

export default buildConfig({
  plugins: [
    frontendEditorPlugin({
      isAdmin: ({ req }) => req.user?.role === 'admin',
      isEditor: ({ req }) => ['admin', 'editor'].includes(req.user?.role),
    }),
  ],
})
```

### 2. Add `editableImageField` to blocks or collections

```typescript
import type { Block } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'

export const HeroBlock: Block = {
  slug: 'hero',
  fields: [
    { name: 'title', type: 'text', required: true },
    editableImageField({ asGroup: true, relationTo: 'media' }),
  ],
}
```

### 3. Wrap your layout with `<FrontendEditProvider>`

```tsx
// app/(frontend)/layout.tsx
import { FrontendEditProvider, FrontendEditToolbar } from '@bunyaan/payload-frontend-editor/client'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <FrontendEditProvider allowedRoles={['admin', 'editor']}>
          {children}
          <FrontendEditToolbar />
        </FrontendEditProvider>
      </body>
    </html>
  )
}
```

### 4. Replace static elements with editable components

```tsx
'use client'
import { EditableText, EditableImage } from '@bunyaan/payload-frontend-editor/client'

export function HeroBlockComponent({ id, pageId, title, imageGroup }: HeroProps) {
  return (
    <section>
      <h1>
        <EditableText value={title} pageId={pageId} blockId={id} field="title" />
      </h1>
      <EditableImage
        value={imageGroup}
        pageId={pageId}
        blockId={id}
        field="imageGroup.image"
        fitField="imageGroup.fit"
      />
    </section>
  )
}
```

---

## Plugin Options

| Option                      | Type                                        | Default             | Description                                                        |
| :-------------------------- | :------------------------------------------ | :------------------ | :----------------------------------------------------------------- |
| `collections.pages`         | `string`                                    | `'pages'`           | Collection with a layout blocks field.                             |
| `collections.media`         | `string`                                    | `'media'`           | Upload collection for inline image uploads.                        |
| `fields.layout`             | `string`                                    | `'layout'`          | Blocks array field name on the pages collection.                   |
| `isAdmin`                   | `(user) => boolean`                         | `role === 'admin'`  | Custom admin role predicate.                                       |
| `isEditor`                  | `(user) => boolean`                         | `role === 'editor'` | Custom editor role predicate.                                      |
| `allowedFields`             | `string[] \| (field, blockType) => boolean` | `undefined`         | Restrict editable field paths.                                     |
| `csrfProtection`            | `boolean`                                   | `false`             | Validate `x-csrf-token` header against `__Host-csrf-token` cookie. |
| `rateLimit`                 | `boolean \| { maxRequests?, windowMs? }`    | `false`             | Per-user sliding-window rate limit (default: 30 req / 60 s).       |
| `sanitizeMode`              | `'stripHtml' \| 'allowBasic' \| 'none'`     | `'stripHtml'`       | XSS sanitization applied to text values before persisting.         |
| `endpoints.inlineEdit`      | `boolean`                                   | `true`              | Enable `POST /api/inline-edit`.                                    |
| `endpoints.inlineEditImage` | `boolean`                                   | `true`              | Enable `POST /api/inline-edit-image`.                              |
| `endpoints.inlineMoveBlock` | `boolean`                                   | `true`              | Enable `POST /api/inline-move-block`.                              |
| `disabled`                  | `boolean`                                   | `false`             | Disable the plugin entirely.                                       |

---

## Security Options

### `allowedFields`

Restricts which field paths may be updated via the inline-edit endpoints. Applies after path validation (prototype pollution guard always runs regardless).

```typescript
// Array allowlist — only these dot-notation paths are editable
frontendEditorPlugin({
  allowedFields: ['title', 'description', 'hero.subtitle', 'cta.label'],
})

// Function predicate — dynamic rules per block type
frontendEditorPlugin({
  allowedFields: (field, blockType) => blockType !== 'systemBlock' && !field.startsWith('internal'),
})
```

### `csrfProtection`

When `true`, every `POST` to `/api/inline-edit` and `/api/inline-edit-image` must include a `x-csrf-token` request header whose value matches the `__Host-csrf-token` cookie. Your frontend is responsible for generating and attaching the token.

```typescript
frontendEditorPlugin({ csrfProtection: true })
```

### `rateLimit`

Per-user sliding-window rate limiter (in-process, no external deps). Stored in `config.custom` — safe for serverless.

```typescript
// Enable with defaults (30 requests per 60 seconds per user)
frontendEditorPlugin({ rateLimit: true })

// Custom limits
frontendEditorPlugin({ rateLimit: { maxRequests: 10, windowMs: 30_000 } })
```

### `sanitizeMode`

Controls XSS sanitization of text values before they are written to the database.

| Mode                    | Behaviour                                                                                                                 |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| `'stripHtml'` (default) | Removes all HTML tags. Best for plain-text fields (titles, labels).                                                       |
| `'allowBasic'`          | Keeps safe inline tags (`b`, `i`, `em`, `strong`, `code`, `br`, `span`…). Strips scripts, event handlers, dangerous URLs. |
| `'none'`                | No sanitization. Use only if your pipeline applies its own sanitization downstream.                                       |

```typescript
frontendEditorPlugin({ sanitizeMode: 'allowBasic' })
```

---

## Collection & Field Overrides

Use these when your project's collection or field slugs differ from the plugin defaults:

```typescript
frontendEditorPlugin({
  collections: {
    pages: 'cms-pages', // default: 'pages'
    media: 'page-assets', // default: 'media'
  },
  fields: {
    layout: 'blocks', // default: 'layout'
  },
})
```

---

## API Endpoints

The plugin injects two endpoints into your Payload config:

### `POST /api/inline-edit`

Updates a single text field inside a layout block.

**Request body (JSON):**
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `pageId` | `string` | ✅ | Page document ID. |
| `blockId` | `string` | ✅ | Block ID within `layout[]`. |
| `field` | `string` | ✅ | Dot-notation field path (e.g. `'hero.subtitle'`). |
| `value` | `string` | ✅ | New text value (max 100 000 chars). |
| `locale` | `string` | — | Target locale. Falls back to Payload's configured default. |

### `POST /api/inline-edit-image`

Uploads a new image to the media collection and updates an upload field inside a layout block.

**Request body (multipart/form-data):**
| Field | Required | Description |
| :--- | :--- | :--- |
| `file` | ✅ | Image file. |
| `pageId` | ✅ | Page document ID. |
| `blockId` | ✅ | Block ID. |
| `field` | ✅ | Upload field path. |
| `alt` | — | Alt text for the uploaded image. |
| `locale` | — | Target locale. |
| `fitField` | — | Companion fit field path to update simultaneously. |
| `fitValue` | — | New fit value (`cover`, `contain`, `fill`). |
| `variantField` | — | Companion variant field path. |
| `variantValue` | — | New variant value. |

### `POST /api/inline-move-block`

Moves a block up or down within the page layout array.

**Request body (JSON):**
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `pageId` | `string` | ✅ | Page document ID. |
| `blockId` | `string` | ✅ | Block ID within `layout[]`. |
| `direction` | `'up' \| 'down'` | ✅ | Direction to move the block. |
| `locale` | `string` | — | Target locale. Falls back to Payload's configured default. |

**Response:**

```json
{
  "success": true,
  "message": "Block moved up",
  "newIndex": 0
}
```

**Error responses:**

- `401` — Unauthorized (no user)
- `403` — Forbidden (user role not allowed)
- `400` — Invalid request (missing fields, block already at top/bottom)
- `404` — Page or block not found

### `GET /api/inline-block-settings`

Fetches the editable field schema and current values for a block.

**Query parameters:**
| Param | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `pageId` | `string` | ✅ | Page document ID. |
| `blockId` | `string` | ✅ | Block ID within `layout[]`. |
| `locale` | `string` | — | Target locale. Falls back to Payload's configured default. |

**Response:**

```json
{
  "success": true,
  "schema": {
    "blockType": "hero",
    "blockId": "abc123",
    "fields": [
      { "name": "alignment", "type": "select", "label": "Alignment", "options": [...] },
      { "name": "showOverlay", "type": "checkbox", "label": "Show Overlay" }
    ]
  },
  "values": {
    "alignment": "center",
    "showOverlay": true
  }
}
```

**Supported field types:** `select`, `checkbox`, `number`, `date`, `radio`

**Excluded field types:** `text`, `textarea`, `richText`, `upload`, `code`, `json`, `email`, `relationship`, `array`, `blocks`

### `POST /api/inline-block-settings`

Updates block field values.

**Request body (JSON):**
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `pageId` | `string` | ✅ | Page document ID. |
| `blockId` | `string` | ✅ | Block ID within `layout[]`. |
| `locale` | `string` | — | Target locale. Falls back to Payload's configured default. |
| `values` | `object` | ✅ | Object with field names as keys and new values. |

**Response:**

```json
{
  "success": true,
  "message": "Block settings updated successfully"
}
```

**Validation error response:**

```json
{
  "success": false,
  "error": "Validation failed",
  "validationErrors": [
    { "field": "alignment", "message": "Field 'alignment' has an invalid value" }
  ]
}
```

---

## Client Components

### `<EditableText>`

```tsx
<EditableText
  value={title} // string | null | undefined
  pageId={pageId} // string | number — page document ID
  blockId={id} // string — block ID in layout[]
  field="title" // dot-notation field path
  multiline={false} // textarea instead of input
  locale="en" // override locale
  skeleton={false} // show shimmer while data loads
  skeletonWidth="10rem" // skeleton width (CSS value)
  onSave={(v) => {}} // called after successful save
/>
```

### `<EditableImage>`

```tsx
<EditableImage
  value={imageGroup} // media object, upload relationship, or URL string
  pageId={pageId}
  blockId={id}
  field="imageGroup.image"
  fitField="imageGroup.fit"
  fit="cover" // 'cover' | 'contain' | 'fill'
  alt="Hero image"
  className="rounded-xl"
  onSave={(media) => {}}
/>
```

### `<EditableBackground>`

```tsx
<EditableBackground
  as="section" // HTML element to render
  src={backgroundImage} // media object or URL
  variant="image" // 'simple' | 'gradient' | 'image'
  editable={{
    pageId,
    blockId: id,
    field: 'backgroundImage',
    fitField: 'backgroundFit',
    variantField: 'variant',
  }}
  className="relative overflow-hidden py-24"
>
  {children}
</EditableBackground>
```

### `<FrontendEditToolbar>`

Floating pill in the bottom-right corner. Hides for visitors without edit permissions.

```tsx
<FrontendEditToolbar />
```

### `<BlockControls>`

Wrapper component that adds up/down move controls and settings button to blocks when edit mode is active.

```tsx
import { BlockControls } from '@bunyaan/payload-frontend-editor/client'
;<BlockControls
  pageId={pageId} // string — page document ID
  blockId={block.id} // string — block ID in layout[]
  blockIndex={index} // number — current position in layout array
  totalBlocks={total} // number — total blocks in layout
  locale="en" // optional — override locale
  className="" // optional — additional CSS classes
  openSettingsBlockId={openBlockId} // optional — for single popup management
  onSettingsOpen={setOpenBlockId} // optional — callback when settings opens
>
  <YourBlockComponent />
</BlockControls>
```

**Features:**

- Shows up/down arrow buttons on hover when edit mode is active
- Shows settings button (gear icon) to edit non-text/image block fields
- Disables "up" for first block, "down" for last block
- Displays loading spinner during move operation
- Automatically refreshes page after successful move
- Passthrough mode when edit mode is off (renders children only)

**Integration with RenderBlocks:**

The `@bunyaan/asaas` plugin's `RenderBlocks` component automatically wraps blocks with `BlockControls`. To disable:

```tsx
<RenderBlocks
  blocks={page.layout}
  pageId={page.id}
  enableBlockControls={false} // Disable move controls
/>
```

### `<BlockSettingsPopup>`

Popover for editing block settings (non-text/image fields like select, checkbox, number, date, radio).

```tsx
import { BlockSettingsPopup } from '@bunyaan/payload-frontend-editor/client'
;<BlockSettingsPopup
  pageId={pageId} // string — page document ID
  blockId={blockId} // string — block ID in layout[]
  locale="en" // optional — override locale
  open={isOpen} // boolean — controlled open state
  onOpenChange={setIsOpen} // callback for open/close
/>
```

**Features:**

- Dark themed popover (#1f2937 background) matching block controls
- Dynamically fetches editable field schema from the block
- Renders appropriate field components (Select, Checkbox, Number, Date, Radio)
- Validates required fields and shows validation errors
- Cancel and Save buttons with loading state
- Clicking outside closes without saving

### `<FrontendEditProvider>`

```tsx
<FrontendEditProvider
  allowedRoles={['admin', 'editor']} // who can edit
  meEndpoint="/api/users/me" // override for non-users collections
>
  {children}
</FrontendEditProvider>
```

---

## `editableImageField()`

Generates an upload field + companion fit select, pre-wired for inline editing:

```typescript
editableImageField({
  relationTo?: string,   // upload collection slug — default: 'media'
  asGroup?: boolean,     // wrap in a group field — default: true
  required?: boolean,    // default: false
  overrides?: Partial<GroupField>,
})
```

---

## Subpath Exports & Primitives

| Subpath / Surface                                     | Key Exports                                                                                                                                                                                                                                        | Purpose                                                                  |
| :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| `@bunyaan/payload-frontend-editor`                    | `frontendEditorPlugin`, `EditableText`, `EditableImage`, `EditableBackground`, `BlockControls`, `BlockSettingsPopup`, `FrontendEditProvider`, `FrontendEditToolbar`, `editableImageField`, `isValidFieldPath`, `sanitizeText`, `createRateLimiter` | Full server & client API                                                 |
| `@bunyaan/payload-frontend-editor/client`             | `FrontendEditProvider`, `useFrontendEdit`, `FrontendEditToolbar`, `EditableText`, `EditableImage`, `EditableBackground`, `BlockControls`, `BlockSettingsPopup`, `BlockSettingsButton`                                                              | Client-only React components & context hook                              |
| `@bunyaan/payload-frontend-editor/fields`             | `editableImageField`                                                                                                                                                                                                                               | Field schema builder export                                              |
| `@bunyaan/payload-frontend-editor/editableImageField` | `editableImageField`                                                                                                                                                                                                                               | Direct field helper subpath                                              |
| **Injected Endpoints**                                | `POST /api/inline-edit`, `POST /api/inline-edit-image`, `POST /api/inline-move-block`, `GET /api/inline-block-settings`, `POST /api/inline-block-settings`                                                                                         | Authorized inline text, media upload, block reorder & settings mutations |

---

## TypeScript Types

```typescript
import type {
  FrontendEditorPluginOptions,
  ResolvedFrontendEditorConfig,
  RateLimitOptions,
  SanitizeMode,
  InlineEditRequestBody,
  InlineMoveBlockRequestBody,
  InlineMoveBlockResponse,
  InlineBlockSettingsRequestBody,
  InlineBlockSettingsUpdateBody,
  InlineBlockSettingsGetResponse,
  InlineBlockSettingsUpdateResponse,
  BlockFieldSchema,
  BlockSettingsSchema,
  PageMedia,
  EditableUser,
  FrontendEditContextValue,
  AsaasRoleCheck,
  RateLimiter,
  BlockControlsProps,
  BlockSettingsPopupProps,
  BlockSettingsButtonProps,
} from '@bunyaan/payload-frontend-editor'
```

---

## Documentation

Full documentation for in-page visual editing and live content authoring is available in the central documentation repository:

- 📖 **[Master Documentation Index](../../packages/create-asaas-app/template/docs/index.md)**
- ✏️ **[5.4 Frontend Inline Editing Guide](../../packages/create-asaas-app/template/docs/5.4-frontend-inline-editing.md)**
- 🏛️ **[1.1 Platform Architecture Overview](../../packages/create-asaas-app/template/docs/1.1-architecture.md)**

---

## License

MIT © [Bunyaan](https://github.com/levantX)
