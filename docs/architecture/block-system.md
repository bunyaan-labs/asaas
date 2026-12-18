← [Back to Documentation](../README.md)

---

# Block System Architecture

## Block-Centric UI Principle

All frontend rendering logic lives in blocks. Views (page routes, catch-all handlers) are routing shells only — they resolve the template and document, then delegate rendering entirely to `RenderBlocks`. This keeps view files small and testable, and makes the page builder the single source of truth for page layout.

## Block Categories and Source Tree Locations

| Category | Source path | Contents |
|----------|------------|----------|
| `content` | `plugins/asaas/src/content/blocks/` | Hero, layout, media, forms |
| `ecommerce` | `plugins/asaas/src/ecommerce/blocks/` | Cart, checkout, products, orders |
| `accounts` | `plugins/asaas/src/accounts/blocks/` | Auth, account, profile, notifications |
| `reservations` | `plugins/asaas/src/reservations/blocks/` | Services, bookings, booking wizard |
| `search` | `plugins/asaas/src/search/blocks/` | Search results |
| `testimonials` | `plugins/asaas/src/testimonials/blocks/` | Testimonials |

## Full Registration Chain

### Payload config side

`plugins/asaas/src/payload-config/pageBlocks.ts` assembles all Block config objects from the individual block source folders. `resolvePageBlocks()` (from `export/blocksRegistry.ts`) groups them by `admin.group` and applies overrides and `hideBlock` / `hideBlocks` filtering. The resulting array is set as the `blocks` array of the `layout` field in **both** the Pages and Page Templates collections (filtered uniformly across both collections via `filterBlocksInFields()`).

### Render side

`plugins/asaas/src/essentials/RenderBlocks.tsx` holds `defaultBlockComponents` — a Record mapping every block slug (and its kebab-case alias) to its React component. `findBlockComponent()` resolves the right component with alias support via `BLOCK_SLUG_ALIASES`.

### Extension override check

`getComponentOverride(blockType)` from `plugins/asaas/src/core/extensibility/index.ts` is called at the top of the render loop, before `findBlockComponent`. If an override is registered via `extendAsaasPlugin({ components })`, it short-circuits the rest of the lookup.

## How the `document` Prop Flows Through the System

```
AsaasCatchAllPage
  └─ resolvePageTemplate({ collectionSlug, slugValue })
       └─ { template, document }   ← document = the product/post/service record
            └─ SinglePage({ page: template, document })
                 └─ RenderBlocks({ blocks: template.layout, document })
                      └─ Each Block: <Block {...blockFields} document={document} />
```

Blocks access the document directly from props, or anywhere in the component tree via `usePageDocument()`:

```tsx
'use client'
import { usePageDocument } from '@bunyaan/asaas'

export function ProductTitle() {
  const doc = usePageDocument()
  return <h1>{doc?.title}</h1>
}
```

## The Two-Registry System

The plugin maintains two parallel registries for different use cases:

### `customBlockRegistry` — component-only registry

Located in `plugins/asaas/src/export/blocksRegistry.ts`. A plain `Record<string, React.ComponentType<any>>`. Used by `registerBlockComponent()` and `registerBlockComponents()` for lightweight component registration. This is what `findBlockComponent` checks as its second priority (after instance-level `components` prop).

### `BlockRegistryEntry` Map — rich block registry

Located in `plugins/asaas/src/blocks/registry.ts`. A `Map<string, BlockRegistryEntry>` that stores full entries: slug, Payload Block config, React component, category, description, and hidden flag. `registerBlock()` populates both registries — it calls `registerBlockComponent` internally so the component is immediately available in the render path.

The rich registry enables querying: `getAllBlocks()`, `getVisibleBlocks()`, `getBlocksByCategory(category)`.

## Extension Points

All extension points are exported from `@bunyaan/asaas`:

| Function | Purpose |
|----------|---------|
| `registerBlock(entry)` | Add a new block to both registries |
| `extendAsaasPlugin({ blocks, hiddenBlocks, components })` | Batch extension entry point |
| `hideBlock(slug)` | Mark a block hidden in the rich registry (removed from picker, still renderable) |
| `showBlock(slug)` | Restore a hidden block to the picker |
| `getComponentOverride(key)` | Checked in `RenderBlocks` before the default registry |
| `getVisibleBlocks()` | Query blocks currently visible in the page builder picker |
| `getBlocksByCategory(category)` | Filter the rich registry by category |

---

← [Back to Documentation](../README.md)
