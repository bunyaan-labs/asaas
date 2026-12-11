# Asaas Block Development Skill

> AI Agent rules for creating new blocks in Asaas Foundation. Follow these rules strictly when creating, modifying, or reviewing blocks.

---

## Block Creation Rules (MANDATORY)

When creating a new block for Asaas, you **MUST** follow ALL of these rules:

### Rule 1: Theme System Compliance

Blocks MUST use Asaas semantic theme tokens. NEVER hardcode colors.

```tsx
// ✅ CORRECT
<div className="bg-background text-foreground">
  <div className="bg-card border border-border">
    <h2 className="text-foreground">Title</h2>
    <p className="text-muted-foreground">Subtitle</p>
  </div>
</div>

// ❌ FORBIDDEN - Breaks dark mode and custom themes
<div className="bg-white text-black">
<div style={{ color: '#333', background: '#fff' }}>
```

**Required tokens:**
- Canvas: `bg-background`
- Cards: `bg-card`, `bg-surface`
- Primary text: `text-foreground`
- Muted text: `text-muted-foreground`
- Borders: `border-border`
- Alternate sections: `theme-alt-bg`

For dynamic styling (charts, canvas), use:
```tsx
const { palette, isDark } = useTheme()
// Access palette.primary, palette.background, etc.
```

### Rule 2: Locale System Integration

ALL user-facing text MUST be localized. Create `config.locales.ts`:

```typescript
// config.locales.ts
export const myBlockLocales = {
  singular: { en: 'My Block', ar: 'كتلتي' },
  plural: { en: 'My Blocks', ar: 'كتلاتي' },
  labelTitle: { en: 'Title', ar: 'العنوان' },
}
```

Use in `config.ts`:
```typescript
import { myBlockLocales } from './config.locales'

fields: [
  {
    name: 'title',
    type: 'text',
    localized: true,  // ← REQUIRED for content fields
    label: myBlockLocales.labelTitle,
    defaultValue: ({ locale }) => locale === 'ar' ? 'النص العربي' : 'English text',
  },
]
```

In `Component.tsx`:
```tsx
const locale = await getRequestLocale()
const isAr = locale === 'ar'
```

### Rule 3: Responsive Design

Blocks MUST be fully responsive. Use mobile-first approach:

```tsx
// ✅ CORRECT
<div className="container mx-auto px-4">
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
    <h1 className="text-2xl md:text-3xl lg:text-4xl">
```

Breakpoints: `sm` (640px), `md` (768px), `lg` (1024px), `xl` (1280px)

### Rule 4: Asaas UI Components

ALWAYS use Asaas UI components. NEVER create custom buttons/inputs:

```tsx
// ✅ CORRECT
import { AsaasButton, AsaasInput, MediaRenderer, Price } from '@bunyaan/asaas/ui'

<AsaasButton variant="primary" href="/checkout">Checkout</AsaasButton>
<MediaRenderer src={image} alt="Hero" />
<Price doc={product} />

// ❌ FORBIDDEN
<button className="bg-blue-500 px-4 py-2">
<img src={url} />
```

### Rule 5: Frontend Editor Fields

Blocks MUST support inline frontend editing:

In `config.ts`:
```typescript
import { editableImageField } from '@bunyaan/payload-frontend-editor'

fields: [
  editableImageField({ overrides: { name: 'heroImage' } }),
]
```

In `Component.tsx`:
```tsx
import { EditableText, MediaRenderer } from '@bunyaan/payload-frontend-editor/client'

<EditableText value={title} pageId={pageId} blockId={blockId} field="title" locale={locale} />

<MediaRenderer src={image} editable={{ pageId, blockId, field: 'image', locale }} />
```

### Rule 6: Block Grouping

Assign blocks to the correct admin group:

```typescript
admin: {
  group: 'Content',  // or 'Hero', 'eCommerce', 'Accounts', 'Reservations', 'Marketing', 'Essentials'
}
```

### Rule 7: Data Fetching

Use hooks and services for data access:

```tsx
// Server component
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { getPayload } from 'payload'

const settings = await appSettingsCache()
const payload = await getPayload({ config })
const data = await payload.find({ collection: 'products' })

// Client component
import { useAppSettings } from '@bunyaan/asaas/providers'
const { settings } = useAppSettings()
```

### Rule 8: Media Collection

Image uploads MUST use `page-media` collection:

```typescript
{
  name: 'image',
  type: 'upload',
  relationTo: 'page-media',  // ← REQUIRED
}
```

---

## Block File Structure

Every block requires 3 files:

```
plugins/asaas/src/<section>/blocks/<block-name>/
├── config.ts           # Payload Block schema
├── config.locales.ts   # EN/AR labels
└── Component.tsx       # React component
```

---

## Block Template

Use this template when creating new blocks:

### `config.locales.ts`
```typescript
export const newBlockLocales = {
  singular: { en: 'New Block', ar: 'كتلة جديدة' },
  plural: { en: 'New Blocks', ar: 'كتل جديدة' },
  labelTitle: { en: 'Title', ar: 'العنوان' },
  labelSubtitle: { en: 'Subtitle', ar: 'العنوان الفرعي' },
  labelImage: { en: 'Image', ar: 'الصورة' },
  labelAlternateBg: { en: 'Use Alternate Background', ar: 'استخدم خلفية بديلة' },
}
```

### `config.ts`
```typescript
import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { buttonField } from '@/core'
import { newBlockLocales } from './config.locales'

export const NewBlock: Block = {
  slug: 'newBlock',
  labels: {
    singular: newBlockLocales.singular,
    plural: newBlockLocales.plural,
  },
  interfaceName: 'NewBlockProps',
  admin: {
    group: 'Content',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: newBlockLocales.labelAlternateBg,
      defaultValue: false,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
      label: newBlockLocales.labelTitle,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: newBlockLocales.labelSubtitle,
    },
    editableImageField({
      overrides: {
        name: 'image',
        label: newBlockLocales.labelImage,
      },
    }) as Field,
    buttonField({ required: false }),
  ],
}
```

### `Component.tsx`
```tsx
import React from 'react'
import { getRequestLocale } from '@/core'
import { EditableText, MediaRenderer } from '@bunyaan/payload-frontend-editor/client'
import { AsaasButton } from '@/ui'

export interface NewBlockProps {
  id?: string | null
  blockType?: 'newBlock'
  alternateBgColor?: boolean | null
  title?: string | null
  subtitle?: string | null
  image?: any | null
  button?: { link?: { url?: string; label?: string } } | null
  pageId?: string
  locale?: string
}

export async function NewBlock(props: NewBlockProps) {
  const { id, alternateBgColor, title, subtitle, image, button, pageId = '' } = props
  const locale = await getRequestLocale()
  const blockId = id ?? ''
  const bgClass = alternateBgColor ? 'theme-alt-bg' : 'bg-background'

  return (
    <section className={`${bgClass} py-12 md:py-16 lg:py-20`}>
      <div className="container mx-auto px-4">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-foreground">
            <EditableText value={title} pageId={pageId} blockId={blockId} field="title" locale={locale} />
          </h2>
          
          <p className="text-muted-foreground text-base md:text-lg">
            <EditableText value={subtitle} pageId={pageId} blockId={blockId} field="subtitle" locale={locale} multiline />
          </p>
          
          <MediaRenderer
            src={image}
            alt={title || 'Image'}
            className="w-full rounded-xl"
            editable={{ pageId, blockId, field: 'image', locale }}
          />
          
          {button?.link?.url && (
            <AsaasButton href={button.link.url} variant="primary" size="medium">
              {button.link.label}
            </AsaasButton>
          )}
        </div>
      </div>
    </section>
  )
}

export default NewBlock
```

---

## Registration

After creating the block, register it in `pageBlocks`:

```typescript
// plugins/asaas/src/payload-config/pageBlocks.ts
import { NewBlock } from '@/content/blocks/new-block/config'

export const pageBlocks = [
  // ... existing blocks
  NewBlock,
]
```

---

## Checklist

Before completing block creation, verify:

- [ ] Uses semantic theme tokens (no hardcoded colors)
- [ ] Works in light and dark mode
- [ ] All content fields have `localized: true`
- [ ] Has `config.locales.ts` with EN/AR translations
- [ ] Responsive on all screen sizes
- [ ] Uses `AsaasButton` for buttons
- [ ] Uses `MediaRenderer`/`ImageMedia` for images
- [ ] Has `EditableText`/`EditableImage` for frontend editing
- [ ] Correct admin group assigned
- [ ] Images use `page-media` collection
- [ ] Registered in `pageBlocks`
- [ ] Has TypeScript interface for props
