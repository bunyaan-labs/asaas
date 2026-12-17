← [Back to Documentation](../README.md)

---

# Custom Fields

Payload field factories from `@bunyaan/asaas/fields`. These helpers create pre-configured field definitions for common use cases.

---

## Link & Button Fields

### `buttonField()`

Creates a CTA button field group with label, link, variant, icon, and color options.

```typescript
import { buttonField } from '@bunyaan/asaas/fields'
```

#### Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `options` | `ButtonFieldOptions` | `{}` | Configuration options |

#### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'button'` | Field name |
| `label` | `string \| LocalizedLabel` | `'Button'` | Admin UI label |
| `required` | `boolean` | `false` | Whether the button is required |
| `asGroup` | `boolean` | `true` | Return as group field (`true`) or spread fields (`false`) |
| `overrides` | `Partial<GroupField>` | — | Payload field overrides |

#### Generated Fields

The function creates a group containing:

| Field | Type | Localized | Description |
|-------|------|-----------|-------------|
| `label` | `text` | Yes | Button text |
| `link` | `group` | — | Link destination (see `link()` below) |
| `variant` | `select` | No | `'primary' \| 'secondary' \| 'outline' \| 'ghost'` |
| `size` | `select` | No | `'sm' \| 'md' \| 'lg'` |
| `icon` | `text` | No | Lucide icon name |
| `iconPosition` | `select` | No | `'left' \| 'right'` |
| `bgColor` | `text` | No | Custom background color (hex) |
| `textColor` | `text` | No | Custom text color (hex) |

#### Example Schema

```typescript
import { buttonField } from '@bunyaan/asaas/fields'
import type { Block } from 'payload'

export const HeroBlock: Block = {
  slug: 'hero',
  fields: [
    { name: 'heading', type: 'text', localized: true },
    
    // Primary CTA
    buttonField({
      name: 'primaryCta',
      label: 'Primary Button',
      required: true,
    }),
    
    // Optional secondary CTA
    buttonField({
      name: 'secondaryCta',
      label: 'Secondary Button',
    }),
  ],
}
```

#### Example Component

```tsx
import { resolveButtonFieldProps } from '@bunyaan/asaas/utils'
import { AsaasButton } from '@bunyaan/asaas/ui'

function HeroBlock({ primaryCta, secondaryCta }) {
  return (
    <div>
      {primaryCta?.label && (
        <AsaasButton {...resolveButtonFieldProps(primaryCta)}>
          {primaryCta.label}
        </AsaasButton>
      )}
      
      {secondaryCta?.label && (
        <AsaasButton {...resolveButtonFieldProps(secondaryCta)}>
          {secondaryCta.label}
        </AsaasButton>
      )}
    </div>
  )
}
```

#### When to Use

Use `buttonField()` when you need:
- Call-to-action buttons in blocks
- Configurable link buttons with styling options
- Buttons that editors can fully customize

---

### `link()`

Creates a polymorphic link field supporting internal pages, external URLs, and anchors.

```typescript
import { link } from '@bunyaan/asaas/fields'
```

#### Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `options` | `LinkFieldOptions` | `{}` | Configuration options |

#### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'link'` | Field name |
| `label` | `string \| LocalizedLabel` | — | Admin UI label |
| `required` | `boolean` | `false` | Whether link is required |
| `appearances` | `string[]` | All | Allowed link appearances |
| `disableLabel` | `boolean` | `false` | Hide label field |

#### Generated Fields

| Field | Type | Description |
|-------|------|-------------|
| `type` | `select` | `'internal' \| 'external' \| 'anchor'` |
| `page` | `relationship` | Internal page reference (when type=internal) |
| `url` | `text` | External URL (when type=external) |
| `anchor` | `text` | Anchor ID (when type=anchor) |
| `newTab` | `checkbox` | Open in new tab |
| `label` | `text` | Link text (optional, localized) |

#### Example

```typescript
import { link } from '@bunyaan/asaas/fields'

export const NavigationItem: Block = {
  slug: 'nav-item',
  fields: [
    { name: 'title', type: 'text', localized: true },
    link({ name: 'href', required: true }),
  ],
}
```

---

### `linkGroup()`

Creates an array of links for navigation menus or link lists.

```typescript
import { linkGroup } from '@bunyaan/asaas/fields'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'links'` | Field name |
| `label` | `string` | — | Admin UI label |
| `maxRows` | `number` | — | Maximum number of links |
| `appearances` | `string[]` | All | Allowed link appearances |

#### Example

```typescript
import { linkGroup } from '@bunyaan/asaas/fields'

export const FooterBlock: Block = {
  slug: 'footer',
  fields: [
    linkGroup({
      name: 'quickLinks',
      label: 'Quick Links',
      maxRows: 8,
    }),
    linkGroup({
      name: 'legalLinks',
      label: 'Legal',
      maxRows: 4,
    }),
  ],
}
```

---

## Icon & Color Fields

### `iconField()`

Creates a Lucide icon name selector with preview.

```typescript
import { iconField } from '@bunyaan/asaas/fields'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'icon'` | Field name |
| `label` | `string \| LocalizedLabel` | `'Icon'` | Admin UI label |
| `required` | `boolean` | `false` | Whether required |
| `defaultValue` | `string` | — | Default icon name |

#### Generated Output

Returns an object with:
```typescript
{ name: string } // e.g., { name: 'home' }
```

#### Example

```typescript
import { iconField } from '@bunyaan/asaas/fields'

export const FeatureBlock: Block = {
  slug: 'feature',
  fields: [
    iconField({
      name: 'icon',
      label: 'Feature Icon',
      defaultValue: 'check-circle',
    }),
    { name: 'title', type: 'text', localized: true },
    { name: 'description', type: 'textarea', localized: true },
  ],
}
```

#### Usage in Component

```tsx
import { AsaasIcon } from '@bunyaan/asaas/ui'

function FeatureBlock({ icon, title, description }) {
  return (
    <div>
      {icon?.name && (
        <AsaasIcon name={icon.name} size={32} className="text-primary" />
      )}
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  )
}
```

---

### `colourPickerField()`

Creates a color picker field with hex value.

```typescript
import { colourPickerField } from '@bunyaan/asaas/fields'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'color'` | Field name |
| `label` | `string` | `'Color'` | Admin UI label |
| `required` | `boolean` | `false` | Whether required |
| `defaultValue` | `string` | — | Default hex color |

#### Example

```typescript
import { colourPickerField } from '@bunyaan/asaas/fields'

export const BrandBlock: Block = {
  slug: 'brand-banner',
  fields: [
    colourPickerField({
      name: 'backgroundColor',
      label: 'Background Color',
      defaultValue: '#3b82f6',
    }),
    colourPickerField({
      name: 'textColor',
      label: 'Text Color',
      defaultValue: '#ffffff',
    }),
  ],
}
```

---

## Country & Phone Fields

### `countryField()`

Creates an ISO 3166-1 alpha-2 country selector.

```typescript
import { countryField } from '@bunyaan/asaas/fields'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'country'` | Field name |
| `label` | `string` | `'Country'` | Admin UI label |
| `required` | `boolean` | `false` | Whether required |
| `defaultValue` | `string` | — | Default country code |

#### Returns

Country code string (e.g., `'US'`, `'GB'`, `'SA'`)

#### Example

```typescript
import { countryField } from '@bunyaan/asaas/fields'

export const AddressFields = [
  { name: 'line1', type: 'text', required: true },
  { name: 'city', type: 'text', required: true },
  countryField({ required: true }),
  { name: 'postalCode', type: 'text' },
]
```

---

### `phoneField()` / `telephoneField()`

Creates an international phone number field with country code picker.

```typescript
import { phoneField, telephoneField } from '@bunyaan/asaas/fields'
```

#### `phoneField()` - Single Field

Returns a single text field with phone validation and formatting.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'phone'` | Field name |
| `label` | `string` | `'Phone'` | Admin UI label |
| `required` | `boolean` | `false` | Whether required |

#### `telephoneField()` - Spread Fields

Returns an array of fields (country code + number) for more control.

**Usage:**
```typescript
// Single field
phoneField({ name: 'mobile' })

// Spread fields (more control)
...telephoneField({ name: 'phone' })
```

#### Features

- Country flag picker in admin UI
- E.164 format normalization
- Phone number validation

#### Example

```typescript
import { phoneField, telephoneField } from '@bunyaan/asaas/fields'

// In a collection
export const Contacts = {
  slug: 'contacts',
  fields: [
    { name: 'name', type: 'text' },
    phoneField({ name: 'mobile', required: true }),
    phoneField({ name: 'office' }),
  ],
}
```

---

## Currency & Pricing Fields

### `currencyField()`

Creates a currency selector dropdown.

```typescript
import { currencyField } from '@bunyaan/asaas/fields'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'currency'` | Field name |
| `label` | `string` | `'Currency'` | Admin UI label |
| `scope` | `'all' \| 'store' \| string[]` | `'store'` | Available currencies |
| `required` | `boolean` | `false` | Whether required |
| `defaultValue` | `string` | — | Default currency code |

#### Scope Options

| Scope | Description |
|-------|-------------|
| `'all'` | All 31 supported currencies |
| `'store'` | Only currencies enabled in Website Settings |
| `['USD', 'EUR', 'GBP']` | Specific currencies only |

#### Example

```typescript
import { currencyField } from '@bunyaan/asaas/fields'

export const PriceOverride = {
  slug: 'price-overrides',
  fields: [
    currencyField({
      scope: 'store', // Only store-enabled currencies
      required: true,
    }),
    { name: 'amount', type: 'number', required: true },
  ],
}
```

---

### `payableFields()`

Adds full multi-currency pricing capability to custom collections.

```typescript
import { payableFields } from '@bunyaan/asaas/fields'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `currencies` | `string[]` | All store currencies | Currencies to support |
| `includeCompareAt` | `boolean` | `true` | Include compare-at prices |
| `includeTax` | `boolean` | `true` | Include tax settings |

#### Generated Fields

For each currency (e.g., USD, GBP, EUR):
- `priceIn{CURRENCY}` - Price in smallest units
- `compareAtPriceIn{CURRENCY}` - Original price (optional)

Plus:
- `taxable` - Whether item is taxable
- `taxCode` - Tax category code

#### Example

```typescript
import { payableFields } from '@bunyaan/asaas/fields'

// Custom course collection with pricing
export const Courses = {
  slug: 'courses',
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'description', type: 'richText' },
    { name: 'duration', type: 'number' }, // hours
    
    // Add multi-currency pricing
    ...payableFields({
      currencies: ['USD', 'GBP', 'EUR'],
      includeCompareAt: true,
    }),
  ],
}
```

#### Accessing Prices

```typescript
import { getItemPrice } from '@bunyaan/asaas/server'

// Server-side
const price = await getItemPrice({
  item: course,
  currency: 'USD',
})
// { amount: 9999, currency: 'USD', available: true }
```

---

## Category & Tag Fields

### `categoryField()`

Creates a hierarchical category selector.

```typescript
import { categoryField } from '@bunyaan/asaas/fields'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'category'` | Field name |
| `label` | `string` | `'Category'` | Admin UI label |
| `relationTo` | `string` | `'categories'` | Category collection |
| `hasMany` | `boolean` | `false` | Allow multiple selection |
| `rootSlug` | `string` | — | Filter by root category slug |
| `required` | `boolean` | `false` | Whether required |

#### Example

```typescript
import { categoryField } from '@bunyaan/asaas/fields'

export const Products = {
  slug: 'products',
  fields: [
    { name: 'title', type: 'text' },
    
    // Single category
    categoryField({
      rootSlug: 'products', // Only show product categories
      required: true,
    }),
    
    // Multiple categories
    categoryField({
      name: 'secondaryCategories',
      label: 'Additional Categories',
      hasMany: true,
    }),
  ],
}
```

---

### `tagField()`

Creates a multi-tag selector with autocomplete.

```typescript
import { tagField } from '@bunyaan/asaas/fields'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'tags'` | Field name |
| `label` | `string` | `'Tags'` | Admin UI label |
| `relationTo` | `string` | `'tags'` | Tags collection |
| `required` | `boolean` | `false` | Whether required |

#### Example

```typescript
import { tagField } from '@bunyaan/asaas/fields'

export const BlogPosts = {
  slug: 'posts',
  fields: [
    { name: 'title', type: 'text' },
    { name: 'content', type: 'richText' },
    tagField({}), // name defaults to 'tags'
  ],
}
```

---

## Media & Upload Fields

### `editableImageField()`

Creates an image upload field with Frontend Editor support.

```typescript
import { editableImageField } from '@bunyaan/asaas/fields'
// or
import { editableImageField } from '@bunyaan/payload-frontend-editor'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'image'` | Field name |
| `label` | `string \| LocalizedLabel` | `'Image'` | Admin UI label |
| `relationTo` | `string` | — | Upload collection slug (required) |
| `required` | `boolean` | `false` | Whether required |
| `asGroup` | `boolean` | `true` | Wrap in group for frontend editor |
| `overrides` | `object` | — | Payload field overrides |

#### Example

```typescript
import { editableImageField } from '@bunyaan/asaas/fields'

export const DoctorCardBlock: Block = {
  slug: 'doctor-card',
  fields: [
    { name: 'name', type: 'text', localized: true },
    { name: 'title', type: 'text', localized: true },
    
    // Frontend-editable image
    editableImageField({
      name: 'photo',
      label: 'Doctor Photo',
      relationTo: 'page-media',
      required: true,
    }),
  ],
}
```

#### Usage in Component

```tsx
import { EditableImage } from '@bunyaan/asaas/frontend-editor'
import { MediaRenderer } from '@bunyaan/asaas/ui'

function DoctorCard({ id, photo, name }) {
  return (
    <div>
      <EditableImage image={photo} field="photo" blockId={id}>
        <MediaRenderer media={photo} className="w-full aspect-square object-cover" />
      </EditableImage>
      <h3>{name}</h3>
    </div>
  )
}
```

---

### `relationalMediaPreviewField()`

Adds an admin UI preview for media relationship fields.

```typescript
import { relationalMediaPreviewField } from '@bunyaan/asaas/fields'
```

#### Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `fieldPath` | `string` | Path to the media relationship field |

#### Example

```typescript
import { relationalMediaPreviewField } from '@bunyaan/asaas/fields'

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
    // Shows thumbnail preview in admin
    relationalMediaPreviewField('gallery'),
  ],
}
```

---

## SEO Fields

### `seoTab()` / `seoFields()`

Adds SEO metadata fields (meta title, description, image).

```typescript
import { seoTab, seoFields } from '@bunyaan/asaas/fields'
```

#### `seoTab()`

Returns a complete tab configuration for use with Payload tabs layout.

#### `seoFields()`

Returns an array of SEO fields to spread into any fields array.

#### Generated Fields

| Field | Type | Description |
|-------|------|-------------|
| `meta.title` | `text` | Meta title (60 char recommended) |
| `meta.description` | `textarea` | Meta description (160 char recommended) |
| `meta.image` | `upload` | Open Graph image |

#### Example

```typescript
import { seoTab } from '@bunyaan/asaas/fields'

export const Pages = {
  slug: 'pages',
  admin: {
    useAsTitle: 'title',
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [
            { name: 'title', type: 'text' },
            { name: 'content', type: 'richText' },
          ],
        },
        seoTab(), // Adds SEO tab
      ],
    },
  ],
}
```

---

## Nested Docs Fields

### `parentField()` / `breadcrumbsField()`

For hierarchical collections (pages with parent/child relationships).

```typescript
import { parentField, breadcrumbsField } from '@bunyaan/asaas/fields'
```

#### `parentField()`

Creates a parent document selector for hierarchical relationships.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `relationTo` | `string` | Collection slug | Target collection |
| `label` | `string` | `'Parent'` | Admin UI label |

#### `breadcrumbsField()`

Creates an auto-generated breadcrumbs field.

#### Example

```typescript
import { parentField, breadcrumbsField } from '@bunyaan/asaas/fields'

export const Pages = {
  slug: 'pages',
  fields: [
    { name: 'title', type: 'text' },
    parentField(), // Adds parent selector
    breadcrumbsField(), // Auto-generates breadcrumbs
  ],
}
```

---

## Utility Fields

### `pasteTextField()`

Creates a text input with a clipboard paste button.

```typescript
import { pasteTextField } from '@bunyaan/asaas/fields'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | — | Field name (required) |
| `label` | `string` | — | Admin UI label |
| `admin` | `object` | — | Admin UI config |

#### Example

```typescript
import { pasteTextField } from '@bunyaan/asaas/fields'

export const EmbedBlock: Block = {
  slug: 'embed',
  fields: [
    pasteTextField({
      name: 'embedCode',
      label: 'Embed Code',
      admin: {
        description: 'Paste embed code from YouTube, Vimeo, etc.',
      },
    }),
  ],
}
```

---

## Block Schema Helpers

### `defineBlock()`

Defines a Payload block with Asaas conventions (bilingual labels, grouping, automatic `alternateBgColor`).

```typescript
import { defineBlock } from '@bunyaan/asaas/sdk/schema'
```

#### Parameters

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `slug` | `string` | — | Block slug (required) |
| `labels` | `{ singular, plural }` | — | Display labels (required) |
| `group` | `AsaasBlockGroup` | `'Content & Layout'` | Admin UI group |
| `interfaceName` | `string` | Auto-generated | TypeScript interface name |
| `imageURL` | `string` | — | Preview thumbnail URL |
| `includeAlternateBg` | `boolean` | `true` | Auto-add background toggle |
| `fields` | `Field[]` | — | Block fields (required) |
| `admin` | `object` | — | Additional admin options |

#### Block Groups

| Group | Use For |
|-------|---------|
| `'Hero & Media'` | Hero sections, image galleries |
| `'Content & Layout'` | General content blocks |
| `'eCommerce'` | Product displays, cart |
| `'Reservations'` | Booking, scheduling |
| `'Auth & Accounts'` | Login, registration |
| `'Marketing'` | CTAs, newsletters |
| `'Essentials'` | Headers, footers, navigation |

#### Example

```typescript
import { defineBlock, commonBlockFields } from '@bunyaan/asaas/sdk/schema'

export const TestimonialBlock = defineBlock({
  slug: 'testimonials',
  labels: {
    singular: { en: 'Testimonials', ar: 'الشهادات' },
    plural: { en: 'Testimonials', ar: 'الشهادات' },
  },
  group: 'Marketing',
  fields: [
    ...commonBlockFields.sectionHeader(),
    {
      name: 'testimonials',
      type: 'array',
      fields: [
        { name: 'quote', type: 'textarea', localized: true },
        { name: 'author', type: 'text' },
        { name: 'role', type: 'text', localized: true },
        commonBlockFields.mediaImage({ name: 'avatar' }),
      ],
    },
    commonBlockFields.ctaButton(),
  ],
})
```

---

### `commonBlockFields`

Standard block field builders.

```typescript
import { commonBlockFields } from '@bunyaan/asaas/sdk/schema'
```

#### Available Methods

#### `commonBlockFields.alternateBgColor(overrides?)`

Standard background toggle checkbox.

**Returns:** Checkbox field for `alternateBgColor`

```typescript
commonBlockFields.alternateBgColor()
// { name: 'alternateBgColor', type: 'checkbox', defaultValue: false }
```

#### `commonBlockFields.sectionHeader(options?)`

Localized section header fields.

**Options:**
| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `eyebrowName` | `string` | `'eyebrow'` | Eyebrow field name |
| `headingName` | `string` | `'heading'` | Heading field name |
| `subtitleName` | `string` | `'subtitle'` | Subtitle field name |
| `includeEyebrow` | `boolean` | `false` | Include eyebrow field |
| `includeSubtitle` | `boolean` | `true` | Include subtitle field |
| `headingRequired` | `boolean` | `false` | Make heading required |

**Returns:** Array of text/textarea fields

```typescript
...commonBlockFields.sectionHeader({
  includeEyebrow: true,
  headingRequired: true,
})
// Returns: eyebrow, heading, subtitle fields (all localized)
```

#### `commonBlockFields.mediaImage(options?)`

Inline-editable image field.

**Options:**
| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | `string` | `'image'` | Field name |
| `label` | `LocalizedLabel` | `'Image'` | Admin label |
| `required` | `boolean` | `false` | Whether required |

**Returns:** `editableImageField` configured for `page-media`

```typescript
commonBlockFields.mediaImage({ name: 'heroImage', required: true })
```

#### `commonBlockFields.ctaButton(options?)`

CTA button group.

**Options:**
| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `required` | `boolean` | `false` | Whether required |
| `overrides` | `object` | — | Field overrides |

**Returns:** `buttonField` configured for CTA use

```typescript
commonBlockFields.ctaButton({ required: true })
```

#### Full Example

```typescript
import { defineBlock, commonBlockFields } from '@bunyaan/asaas/sdk/schema'

export const FeatureGridBlock = defineBlock({
  slug: 'feature-grid',
  labels: {
    singular: 'Feature Grid',
    plural: 'Feature Grids',
  },
  fields: [
    // Section header with eyebrow
    ...commonBlockFields.sectionHeader({
      includeEyebrow: true,
    }),
    
    // Features array
    {
      name: 'features',
      type: 'array',
      maxRows: 6,
      fields: [
        commonBlockFields.mediaImage({ name: 'icon' }),
        { name: 'title', type: 'text', localized: true, required: true },
        { name: 'description', type: 'textarea', localized: true },
      ],
    },
    
    // Optional CTA
    commonBlockFields.ctaButton(),
    
    // Background toggle (auto-included by defineBlock, but can be explicit)
    // commonBlockFields.alternateBgColor(),
  ],
})
```

---

← [Back to Documentation](../README.md)
