[← Back to Feature Guides](../README.md#-feature-guides)

---

# Custom Blocks

Create custom page blocks for your Asaas application.

---

## Out-of-the-Box Page Blocks

**Asaas provides 40+ pre-built blocks with zero coding required.**

All blocks are ready to use from the admin panel:

| Category | Blocks |
|----------|--------|
| **Hero Sections** | Carousel, Video, Split, Lead Capture |
| **Content** | Rich Text, Image + Text, FAQ, Process Steps |
| **Marketing** | CTA Banner, Pricing Table, Testimonials, Stats |
| **E-commerce** | Featured Products, Product Categories, Cart, Checkout |
| **Bookings** | Services Grid, Booking Wizard, Featured Service |
| **Account** | Login, Register, Account Dashboard, Profile |
| **Navigation** | Page Header, Section Nav, Contact Block |

**To use blocks**: Admin → Pages → Edit page → Add blocks from the block picker.

**To customize**: Override block templates, extend with additional fields, or replace built-in components.

**To create custom**: Define schema + React component, register in `payload.config.ts`.

**To hide blocks**: Use `hideBlocks` option or disable via Features & Visibility settings.

---

## Block Basics

Blocks are reusable page components that editors can add via the admin panel. Each block needs:
- **Schema**: Payload field definitions
- **Component**: React component to render it

## Creating a Block

### Step 1: Define the Schema

```typescript
// src/blocks/FeatureCards/config.ts
import { Block } from 'payload'

export const FeatureCardsBlock: Block = {
  slug: 'feature-cards',
  labels: {
    singular: 'Feature Cards',
    plural: 'Feature Cards',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      required: true,
      localized: true, // Enable translation
    },
    {
      name: 'cards',
      type: 'array',
      minRows: 1,
      maxRows: 6,
      fields: [
        { name: 'title', type: 'text', required: true, localized: true },
        { name: 'description', type: 'textarea', localized: true },
        { name: 'icon', type: 'text' }, // Lucide icon name
      ],
    },
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'Use surface background color' },
    },
  ],
}
```

### Step 2: Create the Component

```tsx
// src/blocks/FeatureCards/Component.tsx
'use client'
import { cn } from '@bunyaan/asaas/utils'
import { AsaasIcon } from '@bunyaan/asaas/ui'

interface Props {
  heading: string
  cards: Array<{
    title: string
    description?: string
    icon?: string
  }>
  alternateBgColor?: boolean
}

export function FeatureCards({ heading, cards, alternateBgColor }: Props) {
  return (
    <section className={cn(
      'py-16',
      alternateBgColor ? 'bg-surface' : 'bg-background'
    )}>
      <div className="container">
        <h2 className="text-3xl font-bold text-foreground text-center mb-12">
          {heading}
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cards.map((card, index) => (
            <div
              key={index}
              className="bg-card border border-border rounded-2xl p-6"
            >
              {card.icon && (
                <AsaasIcon name={card.icon} className="w-8 h-8 text-primary mb-4" />
              )}
              <h3 className="text-xl font-semibold text-foreground mb-2">
                {card.title}
              </h3>
              {card.description && (
                <p className="text-muted-foreground">{card.description}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
```

### Step 3: Register the Block

```typescript
// src/payload.config.ts
import { asaasPlugin } from '@bunyaan/asaas'
import { FeatureCardsBlock } from './blocks/FeatureCards/config'
import { FeatureCards } from './blocks/FeatureCards/Component'

export default buildConfig({
  plugins: [
    asaasPlugin({
      extraBlocks: [FeatureCardsBlock],
    }),
  ],
})

// Register component for rendering
import { registerBlockComponents } from '@bunyaan/asaas/blocks'
registerBlockComponents({
  'feature-cards': FeatureCards,
})
```

## Using the SDK

For simpler block creation, use the Asaas SDK:

```typescript
// src/blocks/FeatureCards/config.ts
import { defineBlock, commonBlockFields } from '@bunyaan/asaas/sdk/schema'

export const FeatureCardsBlock = defineBlock({
  slug: 'feature-cards',
  labels: { singular: 'Feature Cards', plural: 'Feature Cards' },
  fields: [
    { name: 'heading', type: 'text', required: true, localized: true },
    // ... other fields
    ...commonBlockFields, // Adds alternateBgColor, paddingTop, paddingBottom
  ],
})
```

## Theme Integration

Always use semantic tokens for automatic light/dark mode support:

```tsx
// ✅ Correct — adapts to theme
<div className="bg-card text-foreground border-border">
  <span className="text-primary">Highlighted</span>
  <p className="text-muted-foreground">Muted text</p>
</div>

// ❌ Wrong — hardcoded colors
<div className="bg-white text-black border-gray-200">
```

## Locale Support

Make blocks translatable:

```tsx
'use client'
import { useLocale } from '@bunyaan/asaas/providers'

export function MyBlock({ title, description }) {
  const { dir, t } = useLocale()
  
  return (
    <section dir={dir} className="py-12">
      {/* RTL-aware spacing */}
      <div className="ms-4 text-start">
        <h2>{title}</h2>
        <p>{description}</p>
        <span>{t('common.readMore')}</span>
      </div>
    </section>
  )
}
```

## Frontend Editor Support

Enable inline editing for authorized users:

```tsx
import { EditableText, EditableImage } from '@bunyaan/asaas/frontend-editor'
import { useFrontendEdit } from '@bunyaan/asaas/frontend-editor'

export function HeroBlock({ id, title, image }) {
  const { isEditing } = useFrontendEdit()
  
  return (
    <section>
      <EditableText
        value={title}
        field="title"
        blockId={id}
      />
      
      <EditableImage
        image={image}
        field="image"
        blockId={id}
      />
    </section>
  )
}
```

## Common Patterns

### Section with Container

```tsx
<section className={cn('py-16', alternateBgColor ? 'bg-surface' : 'bg-background')}>
  <div className="container">
    {/* Content */}
  </div>
</section>
```

### Responsive Grid

```tsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  {items.map(item => (
    <div key={item.id} className="bg-card border border-border rounded-2xl p-6">
      {/* Card content */}
    </div>
  ))}
</div>
```

### CTA Button

```tsx
import { AsaasButton } from '@bunyaan/asaas/ui'
import { resolveButtonFieldProps } from '@bunyaan/asaas/utils'

// If using buttonField() in schema
<AsaasButton {...resolveButtonFieldProps(button)} />

// Or directly
<AsaasButton variant="primary" href="/contact">
  Contact Us
</AsaasButton>
```

## Best Practices

1. **Use semantic tokens**: Never hardcode colors
2. **Add `localized: true`**: For all user-visible text fields
3. **Support RTL**: Use logical properties (`ms-*`, `me-*`, `text-start`)
4. **Include `alternateBgColor`**: Let editors control background contrast
5. **Keep components client-side**: Use `'use client'` for interactive blocks
6. **Use Asaas UI components**: `AsaasButton`, `AsaasInput`, `MediaRenderer`

## Hiding Built-in Blocks

Disable blocks you don't need:

```typescript
asaasPlugin({
  hideBlocks: ['testimonials', 'pricing-table'],
})
```

## Related

- [Themes Guide](./themes.md) — Design tokens reference
- [Locale Guide](./locale.md) — i18n support
- [Frontend Editor Guide](./frontend-editor.md) — Inline editing

---

[← Back to Feature Guides](../README.md#-feature-guides)
