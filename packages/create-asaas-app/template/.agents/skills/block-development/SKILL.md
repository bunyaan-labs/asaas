# Asaas Block Development Skill

> AI Agent rules for creating new blocks in Asaas Foundation. Follow these rules strictly when creating, modifying, or reviewing blocks.

---

> **Unified SDK Shortcut (`@bunyaan/asaas/sdk`):** For consumer apps building custom brand blocks or replacing built-in flows, you can access **everything in one place** via `@bunyaan/asaas/sdk` (`useAsaas()`, `asaas`, `useBookingFlow`, `useCatalog`, `useSocialEngagement`, `EditableText`, `ASAAS_THEME_TOKENS`), `@bunyaan/asaas/sdk/server` (`asaasServer`), and `@bunyaan/asaas/sdk/schema` (`defineBlock()`, `createBlockLocales()`, `commonBlockFields`). See `.agents/skills/custom-ui-sdk/SKILL.md` and `docs/2.12-custom-blocks-headers-footers-sdk.md`.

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

Assign blocks to the correct admin group (`Hero`, `Content`, `Auth & Accounts`, `eCommerce`, `Reservations`, `Marketing`, `Essentials`):

```typescript
admin: {
  group: 'Content', // or 'Hero', 'Auth & Accounts', 'eCommerce', 'Reservations', 'Marketing', 'Essentials'
}
```

Every block **MUST** also support code-level hiding and custom extension across **both** `pages` and `page-templates` (`resolvePageBlocks()`):
- Hide via `asaasPlugin({ hideBlocks: [...] })`, `hideBlock('slug')`, or `extendAsaasPlugin({ hiddenBlocks: [...] })`
- Add or replace via `asaasPlugin({ extraBlocks: [...], components: {...} })`, `registerBlock()`, `registerBlockComponents()`, or `extendAsaasPlugin({ blocks, components })`

### Rule 7: Strict Backend Decoupling & Data Fetching

Frontend block UIs **MUST** be completely decoupled from backend code:

- **NEVER** import `payload`, `@payload-config`, DB drivers, `@delmaredigital/payload-better-auth`, or `'only-server'` services (`*.service.ts` / `@bunyaan/asaas/server`) inside Client Components (`'use client'`) or browser bundles.
- Communicate with the backend strictly through HTTP endpoints (`/api/*` REST/custom routes, Better Auth client SDK helpers) or Next.js `'use server'` Server Actions (`*.action.ts`), plus standard React context hooks (`useLocale`, `useTheme`, `useAppSettings`, `useAuthSettings`, `useCurrency`, `usePageUrls` / `useOptionalPageUrls`, `useRedirectAfterLogin`).
- When initial SSR Payload queries are needed, split into a thin Server wrapper (`Component.tsx`) passing serializable props to a decoupled client component (`Component.client.tsx`).

```tsx
// Thin Server Wrapper (Component.tsx)
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { getPayload } from 'payload'

const settings = await appSettingsCache()
const payload = await getPayload({ config })
const data = await payload.find({ collection: 'products', overrideAccess: false })

// Decoupled Client Block (Component.client.tsx) — zero backend imports
import { useAppSettings, useOptionalPageUrls } from '@bunyaan/asaas/providers'
import { useTheme } from '@bunyaan/asaas/theme'
import { AsaasButton, AsaasInput, AsaasField, AsaasFieldLabel, AsaasFieldError } from '@bunyaan/asaas/ui'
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

### Rule 9: Reuse Asaas Basic UI, Custom Fields, Hooks & Utils

- **Basic UI (`@bunyaan/asaas/ui`)**: Always use `AsaasButton`, `AsaasInput`, `AsaasField`, `AsaasFieldLabel`, `AsaasFieldDescription`, `AsaasFieldError`, `AsaasSelect`, `AsaasModal`, `MediaRenderer`, `MultilineText`, `Price`, `CountryFlag`, `AsaasIcon` — never raw `<button>` or `<input>` elements.
- **Custom Fields (`@bunyaan/asaas/fields`)**: Reuse `buttonField`, `link`, `linkGroup`, `iconField`, `pasteTextField`, `editableImageField`, `colourPickerField`, `countryField`, `currencyField`, `phoneField`, `telephoneField`.
- **Utils & Hooks**: Reuse `resolveButtonFieldProps`, `resolveLink`, `resolveAuthErrorMessage`, `isSafeInternalRedirectPath`, `useOptionalPageUrls`, `useRedirectAfterLogin`, `useAuthSettings`, `useAppSettings`.

### Rule 10: Feature-Specific Dynamic Pages, Website Settings Slugs & `seedPages`

When a block serves a dedicated feature page (such as authentication challenges, 2FA verification, 2FA setup, or account security — e.g. `two-factor`, `two-factor/setup`, `account/security`, `forgot-password`, `password-reset`):

1. Do **NOT** create a hardcoded Next.js page chrome file under `app/(frontend)/...` — build a Payload Block and serve it through dynamic `pages` (`AsaasCatchAllPage`).
2. Add its configurable slug field to `Website Settings` (`settings` global Page Slugs, e.g. `twoFactorSlug`, `twoFactorSetupSlug`, `securitySlug`).
3. Expose the resolved URL on `PageUrls` in `pageUrls.service.ts` (`getPageUrls()` / `usePageUrls()`).
4. Seed and sync the default bilingual CMS page containing the block in `seedPages.ts` (`seedPages`) and `migratePages.ts`.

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

## Registration, Hiding & Extensibility

After creating the block, register it in `pageBlocks` (or in user-land `asaasPlugin({ extraBlocks })` / `extendAsaasPlugin({ blocks, components })`):

```typescript
// plugins/asaas/src/payload-config/pageBlocks.ts
import { NewBlock } from '@/content/blocks/new-block/config'

export const pageBlocks = [
  // ... existing blocks
  NewBlock,
]
```

Developers can also hide any block via code across both `pages` and `page-templates`, or override its React renderer without mutating plugin internals:

```typescript
import { asaasPlugin, extendAsaasPlugin, hideBlock } from '@bunyaan/asaas'

// Hide via plugin options
asaasPlugin({
  hideBlocks: ['adsenseBlock', 'two-factor'],
  extraBlocks: [CustomBlockConfig],
  components: { customBlock: CustomBlockComponent },
})

// Or programmatically via extensibility registry
extendAsaasPlugin({
  blocks: [{ slug: 'customBlock', block: CustomBlockConfig, component: CustomBlockComponent }],
  hiddenBlocks: ['adsenseBlock'],
  components: { login: CustomLoginBlock },
})
```

---

> **Full block development guide**: See [2.8 Block Development Guide](../docs/2.8-block-development-guide.md), [2.12 Custom Blocks, Headers & Footers SDK](../docs/2.12-custom-blocks-headers-footers-sdk.md), and `skills/custom-ui-sdk/SKILL.md` for complete SDK examples and custom block templates.

## Checklist

Before completing block creation, verify:

- [ ] Rendered dynamically inside CMS `pages` or `page-templates` via `<RenderBlocks>` (no hardcoded standalone frontend routes)
- [ ] Frontend UI component is completely decoupled from backend (`payload`, `@payload-config`, DB/Better Auth server internals) — communicates via HTTP endpoints (`/api/*`) or Server Actions + hooks
- [ ] Uses Asaas semantic theme tokens in both light and dark modes (zero hardcoded colors)
- [ ] All content fields have `localized: true` and EN/AR translations in `config.locales.ts`; supports LTR & RTL (`useLocale()`, `dir`, `ms-*`/`me-*`/`text-start`)
- [ ] Responsive on all screen sizes (mobile-first Tailwind breakpoints)
- [ ] Uses Asaas basic UI primitives (`AsaasButton`, `AsaasInput`, `AsaasField*`, `MediaRenderer`/`ImageMedia`, `MultilineText`, `Price`)
- [ ] Supports Frontend Inline Editor (`editableImageField`, `EditableText`, `EditableImage`, `EditableBackground`, `useFrontendEdit`) where copy/media can be edited
- [ ] Reuses Asaas custom fields, utils, and hooks (`buttonField`, `link`, `iconField`, `usePageUrls`/`useOptionalPageUrls`, `useRedirectAfterLogin`, `useAuthSettings`, `useAppSettings`)
- [ ] If the block owns a dedicated route (like `two-factor`, `two-factor/setup`, `account/security`), its slug is added to `Website Settings` + `pageUrls.service.ts` and seeded in `seedPages.ts`
- [ ] Images use `page-media` collection and correct admin group is assigned
- [ ] Registered in `pageBlocks` / `extraBlocks` / `registerBlock` and respects `hideBlocks` / `hideBlock` / `extendAsaasPlugin` across `pages` and `page-templates`
- [ ] Has TypeScript interface for props
