[← Back to API Reference](./README.md)

---

# All Asaas Fields Reference

Complete reference of all custom Payload fields available in Asaas and its ecosystem plugins.

---

## Overview

Asaas provides custom field factories that create pre-configured Payload fields for common use cases. All fields are imported from `@bunyaan/asaas/fields`.

```typescript
import { 
  buttonField,
  link,
  linkGroup,
  iconField,
  colourPickerField,
  countryField,
  currencyField,
  phoneField,
  categoryField,
  tagField,
  editableImageField,
  seoTab,
  payableFields,
  // ... and more
} from '@bunyaan/asaas/fields'
```

---

## Quick Reference Table

| Field | Purpose | When to Use |
|-------|---------|-------------|
| [`buttonField`](#buttonfield) | CTA button with styling | Hero CTAs, card actions, banners |
| [`link`](#link) | Internal/external links | Navigation, text links |
| [`linkGroup`](#linkgroup) | Array of links | Footer links, menus |
| [`iconField`](#iconfield) | Lucide icon picker | Feature icons, decorative |
| [`colourPickerField`](#colourpickerfield) | Hex color picker | Custom colors, branding |
| [`countryField`](#countryfield) | ISO country selector | Addresses, shipping |
| [`currencyField`](#currencyfield) | Currency code selector | Pricing, payments |
| [`phoneField`](#phonefield) | Phone with validation | Contact forms, user profiles |
| [`telephoneField`](#telephonefield) | Phone (spread fields) | When you need country code separate |
| [`categoryField`](#categoryfield) | Hierarchical categories | Products, services, posts |
| [`categoryFieldWithRoot`](#categoryfieldwithroot) | Filtered by root | Scoped category trees |
| [`tagField`](#tagfield) | Multi-tag selector | Blog posts, products |
| [`editableImageField`](#editableimagefield) | Frontend-editable image | Any block with images |
| [`relationalMediaPreviewField`](#relationalmediapreviewfield) | Media thumbnail preview | Admin UX improvement |
| [`payableFields`](#payablefields) | Multi-currency pricing | Custom purchasable items |
| [`currencyPricingFields`](#currencypricingfields) | Single currency price | Simple pricing |
| [`seoTab`](#seotab) | SEO metadata tab | Pages, posts, products |
| [`seoFields`](#seofields) | SEO fields (spread) | Custom layouts |
| [`parentField`](#parentfield) | Parent document selector | Hierarchical collections |
| [`breadcrumbsField`](#breadcrumbsfield) | Auto breadcrumbs | Hierarchical pages |
| [`pasteTextField`](#pastetextfield) | Text with paste button | Embed codes, API keys |

---

## Link & Button Fields

### `buttonField()`

Creates a complete CTA button configuration with label, link, variant, size, icon, and custom colors.

```typescript
import { buttonField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'button'` | Field name |
| `label` | `string \| LocalizedLabel` | `'Button'` | Admin UI label |
| `required` | `boolean` | `false` | Whether required |
| `asGroup` | `boolean` | `true` | Return as group (true) or spread fields (false) |
| `overrides` | `Partial<GroupField>` | — | Payload field overrides |

**Generated Sub-fields:**

| Field | Type | Localized | Description |
|-------|------|-----------|-------------|
| `label` | `text` | ✅ | Button text |
| `link` | `group` | — | Destination (internal/external/anchor) |
| `variant` | `select` | — | `primary`, `secondary`, `outline`, `ghost` |
| `size` | `select` | — | `sm`, `md`, `lg` |
| `icon` | `text` | — | Lucide icon name |
| `iconPosition` | `select` | — | `left`, `right` |
| `bgColor` | `text` | — | Custom background hex |
| `textColor` | `text` | — | Custom text hex |

**Example:**

```typescript
// Schema
export const HeroBlock: Block = {
  slug: 'hero',
  fields: [
    { name: 'heading', type: 'text', localized: true },
    buttonField({ name: 'primaryCta', required: true }),
    buttonField({ name: 'secondaryCta', label: 'Secondary Button' }),
  ],
}

// Component
import { resolveButtonFieldProps } from '@bunyaan/asaas/fields'
import { AsaasButton } from '@bunyaan/asaas/ui'

function HeroBlock({ primaryCta, secondaryCta }) {
  return (
    <div>
      {primaryCta?.label && (
        <AsaasButton {...resolveButtonFieldProps(primaryCta)}>
          {primaryCta.label}
        </AsaasButton>
      )}
    </div>
  )
}
```

**When to use:** Hero sections, cards with CTAs, promotional banners, any place editors need configurable buttons.

---

### `link()`

Creates a polymorphic link field supporting internal pages, external URLs, and anchors.

```typescript
import { link } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'link'` | Field name |
| `label` | `string \| LocalizedLabel` | — | Admin UI label |
| `required` | `boolean` | `false` | Whether required |
| `appearances` | `string[]` | All | Allowed link appearances |
| `disableLabel` | `boolean` | `false` | Hide label field |

**Generated Sub-fields:**

| Field | Type | Description |
|-------|------|-------------|
| `type` | `select` | `internal`, `external`, `anchor` |
| `page` | `relationship` | Page reference (when internal) |
| `url` | `text` | External URL (when external) |
| `anchor` | `text` | Anchor ID (when anchor) |
| `newTab` | `checkbox` | Open in new tab |
| `label` | `text` | Optional link text (localized) |

**Example:**

```typescript
export const NavItem: Block = {
  slug: 'nav-item',
  fields: [
    { name: 'title', type: 'text', localized: true },
    link({ name: 'href', required: true }),
  ],
}
```

**When to use:** Navigation items, inline links, any single destination.

---

### `linkGroup()`

Creates an array of links for navigation menus or link lists.

```typescript
import { linkGroup } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'links'` | Field name |
| `label` | `string` | — | Admin UI label |
| `maxRows` | `number` | — | Maximum links |
| `appearances` | `string[]` | All | Allowed link types |

**Example:**

```typescript
export const FooterBlock: Block = {
  slug: 'footer',
  fields: [
    linkGroup({ name: 'quickLinks', label: 'Quick Links', maxRows: 8 }),
    linkGroup({ name: 'legalLinks', label: 'Legal', maxRows: 4 }),
  ],
}
```

**When to use:** Footer link columns, dropdown menus, related links sections.

---

## Icon & Color Fields

### `iconField()`

Creates a Lucide icon name selector with preview in admin.

```typescript
import { iconField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'icon'` | Field name |
| `label` | `string \| LocalizedLabel` | `'Icon'` | Admin label |
| `required` | `boolean` | `false` | Whether required |
| `defaultValue` | `string` | — | Default icon name |

**Returns:** `{ name: string }` — Icon object with Lucide icon name.

**Example:**

```typescript
// Schema
iconField({ name: 'icon', defaultValue: 'check-circle' })

// Component
import { AsaasIcon } from '@bunyaan/asaas/ui'

function Feature({ icon, title }) {
  return (
    <div>
      {icon?.name && <AsaasIcon name={icon.name} size={32} />}
      <h3>{title}</h3>
    </div>
  )
}
```

**When to use:** Feature cards, process steps, any decorative icons.

---

### `colourPickerField()`

Creates a color picker with hex value.

```typescript
import { colourPickerField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'color'` | Field name |
| `label` | `string` | `'Color'` | Admin label |
| `required` | `boolean` | `false` | Whether required |
| `defaultValue` | `string` | — | Default hex (e.g., `'#3b82f6'`) |

**Example:**

```typescript
colourPickerField({
  name: 'backgroundColor',
  label: 'Background Color',
  defaultValue: '#3b82f6',
})
```

**When to use:** Custom branding, section backgrounds, accent colors.

---

## Geography & Contact Fields

### `countryField()`

Creates an ISO 3166-1 alpha-2 country selector.

```typescript
import { countryField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'country'` | Field name |
| `label` | `string` | `'Country'` | Admin label |
| `required` | `boolean` | `false` | Whether required |
| `defaultValue` | `string` | — | Default country code |

**Returns:** Country code string (e.g., `'US'`, `'GB'`, `'SA'`)

**Example:**

```typescript
// Address fields
const AddressFields = [
  { name: 'line1', type: 'text', required: true },
  { name: 'city', type: 'text', required: true },
  countryField({ required: true }),
  { name: 'postalCode', type: 'text' },
]
```

**When to use:** Shipping addresses, billing addresses, location selection.

---

### `phoneField()`

Creates a phone number field with international validation.

```typescript
import { phoneField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'phone'` | Field name |
| `label` | `string` | `'Phone'` | Admin label |
| `required` | `boolean` | `false` | Whether required |

**Features:**
- Country flag picker in admin
- E.164 format normalization
- Phone number validation

**Example:**

```typescript
export const Contacts = {
  slug: 'contacts',
  fields: [
    { name: 'name', type: 'text' },
    phoneField({ name: 'mobile', required: true }),
    phoneField({ name: 'office' }),
  ],
}
```

**When to use:** Contact forms, user profiles, booking confirmations.

---

### `telephoneField()`

Like `phoneField()` but returns spread fields for more control over country code.

```typescript
import { telephoneField } from '@bunyaan/asaas/fields'

// Returns array - spread into fields
...telephoneField({ name: 'phone' })
```

**When to use:** When you need separate access to country code and number.

---

## Currency & Pricing Fields

### `currencyField()`

Creates a currency code selector dropdown.

```typescript
import { currencyField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'currency'` | Field name |
| `label` | `string` | `'Currency'` | Admin label |
| `scope` | `'all' \| 'store' \| string[]` | `'store'` | Available currencies |
| `required` | `boolean` | `false` | Whether required |
| `defaultValue` | `string` | — | Default currency code |

**Scope Options:**

| Scope | Description |
|-------|-------------|
| `'all'` | All 31 supported currencies |
| `'store'` | Only currencies enabled in Website Settings |
| `['USD', 'EUR', 'GBP']` | Specific currencies only |

**Example:**

```typescript
currencyField({
  scope: 'store',
  required: true,
})
```

**When to use:** Manual currency selection, price overrides.

---

### `payableFields()`

Adds complete multi-currency pricing to custom collections.

```typescript
import { payableFields } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `currencies` | `string[]` | All store currencies | Currencies to support |
| `includeCompareAt` | `boolean` | `true` | Include compare-at (sale) prices |
| `includeTax` | `boolean` | `true` | Include tax settings |

**Generated Fields (per currency):**
- `priceIn{CURRENCY}` — Price in smallest units (cents)
- `compareAtPriceIn{CURRENCY}` — Original price for sales

**Plus:**
- `taxable` — Whether item is taxable
- `taxCode` — Tax category code

**Example:**

```typescript
// Custom course collection with pricing
export const Courses = {
  slug: 'courses',
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'description', type: 'richText' },
    
    // Add multi-currency pricing
    ...payableFields({
      currencies: ['USD', 'GBP', 'EUR'],
      includeCompareAt: true,
    }),
  ],
}
```

**When to use:** Any custom collection that needs to be purchasable (courses, memberships, digital products).

---

### `currencyPricingFields()`

Simpler pricing fields for single-currency or basic pricing needs.

```typescript
import { currencyPricingFields } from '@bunyaan/asaas/fields'
```

**When to use:** Simple pricing without full multi-currency support.

---

## Category & Tag Fields

### `categoryField()`

Creates a hierarchical category selector from the `@bunyaan/payload-categorization` plugin.

```typescript
import { categoryField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'category'` | Field name |
| `label` | `string` | `'Category'` | Admin label |
| `relationTo` | `string` | `'categories'` | Category collection |
| `hasMany` | `boolean` | `false` | Allow multiple selection |
| `rootSlug` | `string` | — | Filter by root category slug |
| `required` | `boolean` | `false` | Whether required |

**Example:**

```typescript
// Single category
categoryField({
  rootSlug: 'products', // Only show product categories
  required: true,
})

// Multiple categories
categoryField({
  name: 'secondaryCategories',
  label: 'Additional Categories',
  hasMany: true,
})
```

**When to use:** Products, services, blog posts, any taxonomized content.

---

### `categoryFieldWithRoot()`

Category field pre-filtered to a specific root category.

```typescript
import { categoryFieldWithRoot } from '@bunyaan/asaas/fields'

categoryFieldWithRoot('products') // Only product categories shown
```

**When to use:** When categories should always be scoped to a specific tree.

---

### `tagField()`

Creates a multi-tag selector with autocomplete.

```typescript
import { tagField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'tags'` | Field name |
| `label` | `string` | `'Tags'` | Admin label |
| `relationTo` | `string` | `'tags'` | Tags collection |
| `required` | `boolean` | `false` | Whether required |

**Example:**

```typescript
export const BlogPosts = {
  slug: 'posts',
  fields: [
    { name: 'title', type: 'text' },
    tagField({}), // name defaults to 'tags'
  ],
}
```

**When to use:** Blog posts, products, any content with flat tags.

---

## Media Fields

### `editableImageField()`

Creates an image field that supports inline editing with the Frontend Editor.

```typescript
import { editableImageField } from '@bunyaan/asaas/fields'
// or
import { editableImageField } from '@bunyaan/payload-frontend-editor'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'image'` | Field name |
| `label` | `string \| LocalizedLabel` | `'Image'` | Admin label |
| `relationTo` | `string` | — | Upload collection slug (required) |
| `required` | `boolean` | `false` | Whether required |
| `asGroup` | `boolean` | `true` | Wrap in group for frontend editor |
| `overrides` | `object` | — | Payload field overrides |

**Example:**

```typescript
// Schema
editableImageField({
  name: 'photo',
  label: 'Doctor Photo',
  relationTo: 'page-media',
  required: true,
})

// Component
import { EditableImage } from '@bunyaan/asaas/frontend-editor'
import { MediaRenderer } from '@bunyaan/asaas/ui'

function DoctorCard({ id, photo }) {
  return (
    <EditableImage image={photo} field="photo" blockId={id}>
      <MediaRenderer media={photo} className="w-full" />
    </EditableImage>
  )
}
```

**When to use:** Any block image that editors should be able to replace inline.

---

### `relationalMediaPreviewField()`

Adds an admin UI thumbnail preview for media relationship fields.

```typescript
import { relationalMediaPreviewField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `fieldPath` | `string` | Path to the media relationship field |

**Example:**

```typescript
export const Products = {
  slug: 'products',
  fields: [
    {
      name: 'gallery',
      type: 'array',
      fields: [
        { name: 'image', type: 'upload', relationTo: 'page-media' },
      ],
    },
    relationalMediaPreviewField('gallery'), // Shows thumbnails in admin
  ],
}
```

**When to use:** Improve admin UX for media galleries.

---

## SEO Fields

### `seoTab()`

Returns a complete tab configuration with SEO fields for Payload tabs layout.

```typescript
import { seoTab } from '@bunyaan/asaas/fields'
```

**Generated Fields:**
- `meta.title` — Meta title (60 char recommended)
- `meta.description` — Meta description (160 char recommended)
- `meta.image` — Open Graph image

**Example:**

```typescript
export const Pages = {
  slug: 'pages',
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [/* ... */],
        },
        seoTab(), // Adds complete SEO tab
      ],
    },
  ],
}
```

**When to use:** Any collection that needs SEO metadata.

---

### `seoFields()`

Returns SEO fields as an array to spread into any fields array.

```typescript
import { seoFields } from '@bunyaan/asaas/fields'

// In fields array
...seoFields()
```

**When to use:** When not using tabs layout.

---

## Hierarchy Fields

### `parentField()`

Creates a parent document selector for hierarchical relationships.

```typescript
import { parentField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `relationTo` | `string` | Collection slug | Target collection |
| `label` | `string` | `'Parent'` | Admin label |

**Example:**

```typescript
export const Pages = {
  slug: 'pages',
  fields: [
    { name: 'title', type: 'text' },
    parentField(), // Allows selecting parent page
  ],
}
```

**When to use:** Nested pages, category hierarchies.

---

### `breadcrumbsField()`

Creates an auto-generated breadcrumbs field based on parent relationships.

```typescript
import { breadcrumbsField } from '@bunyaan/asaas/fields'
```

**Example:**

```typescript
export const Pages = {
  slug: 'pages',
  fields: [
    parentField(),
    breadcrumbsField(), // Auto-generates breadcrumb trail
  ],
}
```

**When to use:** With `parentField()` for navigation breadcrumbs.

---

## Utility Fields

### `pasteTextField()`

Creates a text input with a clipboard paste button.

```typescript
import { pasteTextField } from '@bunyaan/asaas/fields'
```

**Parameters:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | — | Field name (required) |
| `label` | `string` | — | Admin label |
| `admin` | `object` | — | Admin UI config |

**Example:**

```typescript
pasteTextField({
  name: 'embedCode',
  label: 'Embed Code',
  admin: {
    description: 'Paste embed code from YouTube, Vimeo, etc.',
  },
})
```

**When to use:** Embed codes, API keys, tracking IDs.

---

## Validation Helpers

### `validatePhoneNumber()`

Validates phone numbers with optional type filtering.

```typescript
import { validatePhoneNumber } from '@bunyaan/asaas/fields'

const isValid = validatePhoneNumber('+1234567890', {
  types: ['mobile'], // Only allow mobile numbers
})
```

### `validateNonNegativeNumber()`

Ensures number is >= 0.

```typescript
import { validateNonNegativeNumber } from '@bunyaan/asaas/fields'

// In field config
{ name: 'quantity', type: 'number', validate: validateNonNegativeNumber }
```

### `validatePositiveNumber()`

Ensures number is > 0.

### `validateNumberBounds()`

Validates number within min/max range.

```typescript
import { validateNumberBounds } from '@bunyaan/asaas/fields'

{ 
  name: 'rating', 
  type: 'number', 
  validate: validateNumberBounds(1, 5) 
}
```

### `validateTextLength()`

Validates text length within bounds.

```typescript
import { validateTextLength } from '@bunyaan/asaas/fields'

{ 
  name: 'slug', 
  type: 'text', 
  validate: validateTextLength(3, 100) 
}
```

---

## Related

- [Custom Fields API](./custom-fields.md) — Detailed custom fields reference
- [Block Schema Helpers](./custom-fields.md#block-schema-helpers) — `defineBlock`, `commonBlockFields`
- [UI Components](./ui-components.md) — Components that consume field data

---

[← Back to API Reference](./README.md)
