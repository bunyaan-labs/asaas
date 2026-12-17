← [Back to Documentation](../README.md)

---

# Custom Fields

Payload field factories from `@bunyaan/asaas/fields`.

## Link & Button Fields

### `buttonField()`

CTA button field with link, icon, and styling options.

```typescript
import { buttonField } from '@bunyaan/asaas/fields'
```

**Options:**
| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'button'` | Field name |
| `label` | `string` | `'Button'` | Admin label |
| `required` | `boolean` | `false` | Required field |
| `asGroup` | `boolean` | `true` | Return as group (true) or spread fields (false) |

```typescript
// In block config
{
  fields: [
    buttonField({ required: true }),
  ]
}
```

**Included fields:** `label`, `link`, `variant`, `size`, `icon`, `iconPosition`, `bgColor`, `textColor`

**Use in component:**
```tsx
import { resolveButtonFieldProps } from '@bunyaan/asaas/utils'

<AsaasButton {...resolveButtonFieldProps(block.button)} />
```

### `link()`

Polymorphic link field (internal page or external URL).

```typescript
import { link } from '@bunyaan/asaas/fields'

{
  fields: [
    link({ name: 'cta', label: 'Call to Action' }),
  ]
}
```

**Options:**
| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'link'` | Field name |
| `label` | `string` | — | Admin label |
| `required` | `boolean` | `false` | Required field |
| `appearances` | `string[]` | — | Restrict link styles |

**Included fields:** `type` (internal/external), `page`, `url`, `newTab`, `label`

### `linkGroup()`

Array of links.

```typescript
import { linkGroup } from '@bunyaan/asaas/fields'

{
  fields: [
    linkGroup({ name: 'navLinks', maxRows: 6 }),
  ]
}
```

---

## Icon & Color Fields

### `iconField()`

Lucide icon name selector.

```typescript
import { iconField } from '@bunyaan/asaas/fields'

{
  fields: [
    iconField({ name: 'icon', label: 'Icon' }),
  ]
}
```

**Use in component:**
```tsx
<AsaasIcon name={block.icon?.name} />
```

### `colourPickerField()`

Color hex picker.

```typescript
import { colourPickerField } from '@bunyaan/asaas/fields'

{
  fields: [
    colourPickerField({ name: 'accentColor', label: 'Accent Color' }),
  ]
}
```

---

## Country & Phone Fields

### `countryField()`

ISO 3166-1 country selector.

```typescript
import { countryField } from '@bunyaan/asaas/fields'

{
  fields: [
    countryField({ name: 'country', label: 'Country' }),
  ]
}
```

### `phoneField()` / `telephoneField()`

International phone input.

```typescript
import { phoneField, telephoneField } from '@bunyaan/asaas/fields'

// Single field
{
  fields: [
    phoneField({ name: 'mobile', label: 'Mobile' }),
  ]
}

// Spread fields
{
  fields: [
    ...telephoneField({ name: 'phone' }),
  ]
}
```

**Features:**
- Country flag picker
- E.164 normalization
- Validation

---

## Currency & Pricing Fields

### `currencyField()`

Currency selector.

```typescript
import { currencyField } from '@bunyaan/asaas/fields'

{
  fields: [
    currencyField({
      name: 'currency',
      scope: 'store', // 'all' | 'store' | string[]
    }),
  ]
}
```

**Scope options:**
- `'all'` — All 31 supported currencies
- `'store'` — Only currencies enabled in Website Settings
- `['USD', 'EUR']` — Specific currencies

### `payableFields()`

Add full pricing capability to custom collections.

```typescript
import { payableFields } from '@bunyaan/asaas/fields'

const Courses = {
  slug: 'courses',
  fields: [
    { name: 'title', type: 'text' },
    ...payableFields(),
  ],
}
```

**Adds:**
- Multi-currency pricing fields (priceInUSD, priceInGBP, etc.)
- Compare-at pricing
- Tax and shipping flags

---

## Category & Tag Fields

### `categoryField()`

Hierarchical category selector.

```typescript
import { categoryField } from '@bunyaan/asaas/fields'

{
  fields: [
    categoryField({
      name: 'category',
      rootSlug: 'products', // Filter by root category
    }),
  ]
}
```

### `tagField()`

Multi-tag selector with autocomplete.

```typescript
import { tagField } from '@bunyaan/asaas/fields'

{
  fields: [
    tagField({ name: 'tags' }),
  ]
}
```

---

## Media & Upload Fields

### `editableImageField()`

Image upload with Frontend Editor support.

```typescript
import { editableImageField } from '@bunyaan/asaas/fields'

{
  fields: [
    editableImageField({
      name: 'heroImage',
      relationTo: 'page-media',
    }),
  ]
}
```

**Options:**
| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'image'` | Field name |
| `relationTo` | `string` | — | Upload collection |
| `required` | `boolean` | `false` | Required field |

### `relationalMediaPreviewField()`

Admin UI preview for media relationships.

```typescript
import { relationalMediaPreviewField } from '@bunyaan/asaas/fields'

{
  fields: [
    { name: 'gallery', type: 'array', relationTo: 'page-media' },
    relationalMediaPreviewField('gallery'),
  ]
}
```

---

## SEO Fields

### `seoTab()` / `seoFields()`

SEO metadata fields from `@payloadcms/plugin-seo`.

```typescript
import { seoTab } from '@bunyaan/asaas/fields'

{
  tabs: [
    // ... other tabs
    seoTab(),
  ]
}
```

**Includes:**
- Meta title
- Meta description
- Meta image
- Preview

---

## Nested Docs Fields

### `parentField()` / `breadcrumbsField()`

For hierarchical collections.

```typescript
import { parentField, breadcrumbsField } from '@bunyaan/asaas/fields'

{
  fields: [
    parentField(), // Parent document selector
    breadcrumbsField(), // Auto-generated breadcrumbs
  ]
}
```

---

## Utility Fields

### `pasteTextField()`

Text input with clipboard paste button.

```typescript
import { pasteTextField } from '@bunyaan/asaas/fields'

{
  fields: [
    pasteTextField({
      name: 'embedCode',
      label: 'Embed Code',
    }),
  ]
}
```

---

## Block Schema Helpers

### `defineBlock()`

Define a Payload block with common patterns.

```typescript
import { defineBlock, commonBlockFields } from '@bunyaan/asaas/sdk/schema'

export const MyBlock = defineBlock({
  slug: 'my-block',
  labels: { singular: 'My Block', plural: 'My Blocks' },
  fields: [
    { name: 'title', type: 'text', localized: true },
    ...commonBlockFields, // alternateBgColor, padding
  ],
})
```

### `commonBlockFields`

Standard block fields.

```typescript
import { commonBlockFields } from '@bunyaan/asaas/sdk/schema'

// Includes:
// - alternateBgColor (checkbox)
// - paddingTop (select)
// - paddingBottom (select)
```

---

← [Back to Documentation](../README.md)
