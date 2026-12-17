← [Back to Documentation](../README.md)

---

# Creating Custom Blocks

Custom blocks let you add new page builder sections to the ASAAS plugin without forking the plugin source. Each block is composed of a Payload config object (the CMS schema) and a React component (the frontend renderer).

## What a Block Consists Of

A block lives in its own folder and exports three things:

```
src/blocks/announcement-banner/
  config.ts        ← Payload Block config (fields CMS editors fill in)
  Component.tsx    ← React component that renders the block
  index.ts         ← re-exports both
```

**`config.ts`** defines the slug and all editable fields. This is the object that goes into the Payload page layout field's `blocks` array.

**`Component.tsx`** is a React Server or Client component. It receives the block's field values as props, plus `document` (the matched collection record on dynamic pages) and `pageId`.

**`index.ts`** simply re-exports config and component so callers can import from one place.

## Registering a Custom Block

```typescript
import { registerBlock } from '@bunyaan/asaas'
import { AnnouncementBannerConfig } from './announcement-banner/config'
import { AnnouncementBannerBlock } from './announcement-banner/Component'

registerBlock({
  slug: 'announcementBanner',
  config: AnnouncementBannerConfig,
  Component: AnnouncementBannerBlock,
  category: 'content',
  description: 'Displays a site-wide announcement banner',
})
```

`registerBlock` does two things: it stores the full entry in the rich `BlockRegistryEntry` Map (so you can query blocks by category, visibility, etc.), and it registers the React component in the global render registry so `RenderBlocks` picks it up automatically.

## Full Working Example — Announcement Banner

### `src/blocks/announcement-banner/config.ts`

```typescript
import type { Block } from 'payload'

export const AnnouncementBannerConfig: Block = {
  slug: 'announcementBanner',
  labels: { singular: 'Announcement Banner', plural: 'Announcement Banners' },
  fields: [
    {
      name: 'message',
      type: 'text',
      label: 'Message',
      required: true,
    },
    {
      name: 'variant',
      type: 'select',
      label: 'Variant',
      defaultValue: 'info',
      options: [
        { label: 'Info', value: 'info' },
        { label: 'Warning', value: 'warning' },
        { label: 'Success', value: 'success' },
      ],
    },
  ],
}
```

### `src/blocks/announcement-banner/Component.tsx`

```tsx
import React from 'react'

interface AnnouncementBannerProps {
  message: string
  variant: 'info' | 'warning' | 'success'
  document?: any
  pageId?: string
}

const variantStyles = {
  info: 'bg-blue-50 border-blue-400 text-blue-800',
  warning: 'bg-yellow-50 border-yellow-400 text-yellow-800',
  success: 'bg-green-50 border-green-400 text-green-800',
}

export function AnnouncementBannerBlock({ message, variant = 'info' }: AnnouncementBannerProps) {
  return (
    <div className={`border-l-4 p-4 ${variantStyles[variant]}`} role="alert">
      <p>{message}</p>
    </div>
  )
}
```

### `src/blocks/announcement-banner/index.ts`

```typescript
export { AnnouncementBannerConfig } from './config'
export { AnnouncementBannerBlock } from './Component'
```

### App setup file (e.g. `src/plugins.ts`)

```typescript
import { registerBlock } from '@bunyaan/asaas'
import { AnnouncementBannerConfig } from './blocks/announcement-banner/config'
import { AnnouncementBannerBlock } from './blocks/announcement-banner/Component'

registerBlock({
  slug: 'announcementBanner',
  config: AnnouncementBannerConfig,
  Component: AnnouncementBannerBlock,
  category: 'content',
  description: 'Displays a site-wide announcement banner',
})
```

## Using `extendAsaasPlugin` as a Convenience Wrapper

If you're registering several extensions at once, `extendAsaasPlugin` groups them in a single call in `src/plugins.ts`:

```typescript
import { extendAsaasPlugin } from '@bunyaan/asaas'
import { AnnouncementBannerConfig } from './blocks/announcement-banner/config'
import { AnnouncementBannerBlock } from './blocks/announcement-banner/Component'

extendAsaasPlugin({
  blocks: [
    {
      slug: 'announcementBanner',
      config: AnnouncementBannerConfig,
      Component: AnnouncementBannerBlock,
      category: 'content',
      description: 'Displays a site-wide announcement banner',
    },
  ],
})
```

## How the Block Appears in Payload

Registering the block wires the React component into the render path. To make the block available in the Payload CMS page builder picker, you also need to add its config to the pages layout field. Use `resolvePageBlocks` with the `extraBlocks` option:

```typescript
import { resolvePageBlocks } from '@bunyaan/asaas'
import { pageBlocks } from '@bunyaan/asaas/payload-config'
import { AnnouncementBannerConfig } from './blocks/announcement-banner/config'

// In your Payload config, inside the Pages/Page Templates layout field:
const layoutBlocks = resolvePageBlocks(pageBlocks, {
  extraBlocks: [AnnouncementBannerConfig],
})
```

Alternatively, add the config directly to the `pageBlocks` list passed to the layout field's `blocks` array.

## The `document` Prop

On dynamic pages (product, post, service URLs), `RenderBlocks` passes a `document` prop to every block. This is the matched collection record — for example, the full product object on a product page. Access it directly from your component props:

```tsx
interface MyBlockProps {
  // ... your block fields
  document?: Record<string, any>
}

export function MyBlock({ title, document }: MyBlockProps) {
  // document is the product, post, or service being viewed
  const productTitle = document?.title
  // ...
}
```

You can also access it anywhere in the component tree via the `usePageDocument()` hook:

```tsx
'use client'
import { usePageDocument } from '@bunyaan/asaas'

export function ProductPriceDisplay() {
  const product = usePageDocument()
  return <span>{product?.price}</span>
}
```

## Import Path

```typescript
import { registerBlock, extendAsaasPlugin, type BlockRegistryEntry } from '@bunyaan/asaas'
```

---

← [Back to Documentation](../README.md)
