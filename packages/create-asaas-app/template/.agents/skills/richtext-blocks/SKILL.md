# Rich Text Blocks Development Skill

## Overview

This skill teaches how to create, customize, and extend Rich Text (Lexical) blocks in Asaas applications. The Asaas Rich Text Editor uses Payload CMS's Lexical editor with pre-configured blocks that can be extended via plugin options.

## Architecture

### Two-Part Block Structure

Every rich text block consists of:

1. **Block Config** (`config.ts`) - Payload Block schema defining admin UI fields
2. **Converter** (`*Converter.tsx`) - React component rendering on frontend

### File Organization

```
src/blocks/richtext/<block-name>/
├── config.ts              # Payload Block schema
└── <BlockName>Converter.tsx   # Frontend renderer
```

## Built-in Blocks

| Slug | Description | Style Options |
|------|-------------|---------------|
| `callout` | Info/warning/success/error boxes | `info`, `warning`, `success`, `error` |
| `rowImageText` | Image + text side by side | left/right image alignment |
| `strippedTable` | Styled data tables | - |
| `youtubeVideo` | YouTube video embeds | - |
| `banner` | Promotional banners with CTA | - |
| `code` | Syntax-highlighted code | language selection |
| `fileAttachment` | Downloadable file links | `card`, `inline`, `button` |
| `embed` | External embeds (Vimeo, Twitter, Figma, etc.) | aspect ratio, max width |
| `quoteAttribution` | Quotes with author info | `default`, `large`, `card`, `bordered`, `minimal` |
| `stats` | Statistics/numbers display | `default`, `cards`, `bordered`, `minimal`, `gradient` |

**Inline Blocks:**
| Slug | Description |
|------|-------------|
| `extraDetails` | Expandable inline content |

## Configuration via Plugin Options

### Basic Configuration

```typescript
// payload.config.ts
import { asaasPlugin } from '@bunyaan/asaas'
import { myCustomBlock } from './blocks/richtext/my-block/config'

export default buildConfig({
  plugins: [
    asaasPlugin({
      richText: {
        // Add custom blocks
        extraBlocks: [myCustomBlock],
        
        // Remove unwanted built-in blocks
        removeBlocks: ['youtubeVideo', 'code'],
        
        // Configure heading levels
        headingSizes: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
        
        // Configure upload collection
        uploads: {
          collections: {
            'richtext-media': {
              fields: [
                { name: 'caption', type: 'text', label: 'Caption' },
              ],
            },
          },
        },
        
        // Collections for internal document links
        linkCollections: ['pages', 'posts', 'products'],
        
        // Disable formatting tools (lists, blockquote, etc.)
        extendedFeatures: false,
      },
    }),
  ],
})
```

### Configuration Options Reference

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `blocks` | `Block[]` or `(defaults) => Block[]` | Built-in blocks | Complete override or transform |
| `extraBlocks` | `Block[]` | `[]` | Append additional blocks |
| `removeBlocks` | `string[]` | `[]` | Slugs to remove |
| `inlineBlocks` | `Block[]` or `(defaults) => Block[]` | `[extraDetails]` | Inline blocks override |
| `extraInlineBlocks` | `Block[]` | `[]` | Append inline blocks |
| `removeInlineBlocks` | `string[]` | `[]` | Inline slugs to remove |
| `headingSizes` | `('h1'...'h6')[]` | `['h1','h2','h3','h4']` | Enabled headings |
| `uploads` | `false` or `UploadFeatureProps` | `richtext-media` | Upload config or disable |
| `linkCollections` | `string[]` | `['pages']` | Internal link collections |
| `extendedFeatures` | `boolean` | `true` | Lists, blockquote, etc. |
| `features` | `any[]` or `(defaults) => any[]` | - | Custom Lexical features |

## Creating Custom Blocks

### Step 1: Create Block Config

```typescript
// src/blocks/richtext/testimonial/config.ts
import type { Block } from 'payload'

export const testimonialBlock: Block = {
  slug: 'testimonial',  // camelCase, unique
  labels: {
    singular: { en: 'Testimonial', ar: 'شهادة' },
    plural: { en: 'Testimonials', ar: 'شهادات' },
  },
  fields: [
    {
      name: 'quote',
      type: 'textarea',
      required: true,
      label: { en: 'Quote', ar: 'الاقتباس' },
    },
    {
      name: 'author',
      type: 'text',
      required: true,
      label: { en: 'Author Name', ar: 'اسم الكاتب' },
    },
    {
      name: 'authorRole',
      type: 'text',
      label: { en: 'Author Role', ar: 'دور الكاتب' },
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'richtext-media',
      label: { en: 'Avatar', ar: 'الصورة الرمزية' },
    },
    {
      name: 'rating',
      type: 'number',
      min: 1,
      max: 5,
      label: { en: 'Rating (1-5)', ar: 'التقييم (1-5)' },
    },
  ],
}
```

### Step 2: Create Frontend Converter

```tsx
// src/blocks/richtext/testimonial/TestimonialConverter.tsx
'use client'

import React from 'react'
import { Star } from 'lucide-react'
import { cn } from '@bunyaan/asaas/core'

interface TestimonialNode {
  fields: {
    quote: string
    author: string
    authorRole?: string
    avatar?: { url?: string; alt?: string }
    rating?: number
  }
}

export const TestimonialConverter = ({ node }: { node: TestimonialNode }) => {
  const { quote, author, authorRole, avatar, rating } = node.fields

  if (!quote || !author) return null

  return (
    <figure className="not-prose my-6 p-6 rounded-xl bg-card border border-border">
      {/* Rating stars */}
      {rating && (
        <div className="flex gap-1 mb-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              className={cn(
                'h-4 w-4',
                i < rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'
              )}
            />
          ))}
        </div>
      )}
      
      {/* Quote */}
      <blockquote className="text-lg text-foreground leading-relaxed mb-4">
        "{quote}"
      </blockquote>
      
      {/* Author */}
      <figcaption className="flex items-center gap-3">
        {avatar?.url && (
          <img
            src={avatar.url}
            alt={avatar.alt || author}
            className="h-10 w-10 rounded-full object-cover"
          />
        )}
        <div>
          <div className="font-medium text-foreground">{author}</div>
          {authorRole && (
            <div className="text-sm text-muted-foreground">{authorRole}</div>
          )}
        </div>
      </figcaption>
    </figure>
  )
}
```

### Step 3: Register Block in Plugin Options

```typescript
// payload.config.ts
import { asaasPlugin } from '@bunyaan/asaas'
import { testimonialBlock } from './blocks/richtext/testimonial/config'

export default buildConfig({
  plugins: [
    asaasPlugin({
      richText: {
        extraBlocks: [testimonialBlock],
      },
    }),
  ],
})
```

### Step 4: Register Converter

```typescript
// src/lib/richtext-setup.ts
import { registerRichTextBlockConverter } from '@bunyaan/asaas'
import { TestimonialConverter } from './blocks/richtext/testimonial/TestimonialConverter'

// Call this during app initialization
registerRichTextBlockConverter('testimonial', TestimonialConverter)
```

## Mandatory Rules

### 1. Always Use `not-prose` Class

Wrap converter output to prevent Tailwind Typography interference:

```tsx
// ✅ CORRECT
<div className="not-prose my-4 p-4 rounded-lg bg-card">
  <h3 className="font-bold">{title}</h3>
</div>

// ❌ WRONG - Typography styles will override
<div className="my-4 p-4">
  <h3>{title}</h3>
</div>
```

### 2. Handle Missing Data Gracefully

Always check required fields exist:

```tsx
// ✅ CORRECT
export const MyConverter = ({ node }: { node: MyNode }) => {
  const { title, content } = node.fields
  
  if (!title) return null  // Guard clause
  
  return <div>{title}</div>
}

// ❌ WRONG - Will crash on missing data
export const MyConverter = ({ node }: { node: MyNode }) => {
  return <div>{node.fields.title}</div>
}
```

### 3. Use Bilingual Labels

Always provide English and Arabic labels:

```typescript
// ✅ CORRECT
{
  name: 'title',
  type: 'text',
  label: { en: 'Title', ar: 'العنوان' },
}

// ❌ WRONG - Missing Arabic
{
  name: 'title',
  type: 'text',
  label: 'Title',
}
```

### 4. Use Semantic Theme Tokens

Follow Asaas theme system for dark mode support:

```tsx
// ✅ CORRECT
<div className="bg-card text-foreground border border-border">
  <p className="text-muted-foreground">{subtitle}</p>
</div>

// ❌ WRONG - Breaks dark mode
<div className="bg-white text-black border border-gray-200">
  <p className="text-gray-500">{subtitle}</p>
</div>
```

### 5. Slug Must Be camelCase

Block slugs must be camelCase and unique:

```typescript
// ✅ CORRECT
slug: 'productHighlight'
slug: 'testimonialCard'
slug: 'pricingTable'

// ❌ WRONG
slug: 'product-highlight'  // kebab-case
slug: 'ProductHighlight'   // PascalCase
slug: 'testimonial'        // May conflict with existing
```

### 6. Use `richtext-media` for Uploads

Always use `richtext-media` collection for block media:

```typescript
// ✅ CORRECT
{
  name: 'image',
  type: 'upload',
  relationTo: 'richtext-media',
}

// ❌ WRONG - Using wrong collection
{
  name: 'image',
  type: 'upload',
  relationTo: 'page-media',
}
```

## Common Patterns

### Removing Built-in Blocks

```typescript
richText: {
  removeBlocks: ['youtubeVideo', 'code', 'stats'],
}
```

### Transform Blocks List

```typescript
richText: {
  blocks: (defaults) => defaults.filter(b => 
    !['youtubeVideo', 'embed'].includes(b.slug)
  ),
}
```

### Disable Uploads

```typescript
richText: {
  uploads: false,
}
```

### Add Multiple Custom Blocks

```typescript
richText: {
  extraBlocks: [
    testimonialBlock,
    pricingCardBlock,
    featureListBlock,
    ctaButtonBlock,
  ],
}
```

### Custom Link Collections

```typescript
richText: {
  linkCollections: ['pages', 'posts', 'products', 'services'],
}
```

## Related Documentation

- [2.11 Rich Text Blocks & Customization](../docs/2.11-richtext-blocks-and-customization.md)
- [2.8 Block Development Guide](../docs/2.8-block-development-guide.md)
- [2.5 Locale and i18n System](../docs/2.5-locale-and-i18n-system.md)
