# Rich Text Blocks Development Skill

This skill teaches AI agents how to create, customize, and extend Rich Text blocks in Asaas applications.

## Skill Overview

Asaas uses Payload CMS's Lexical Rich Text Editor with extensible blocks. This skill covers:
- Creating custom rich text blocks
- Writing frontend converters (renderers)
- Registering blocks via plugin options
- Removing or modifying built-in blocks

## Key Concepts

### Rich Text Block Structure

A rich text block has two parts:
1. **Config** (Payload Block) - Defines admin UI fields
2. **Converter** (React Component) - Renders on frontend

### File Locations

```
src/blocks/richtext/
├── my-block/
│   ├── config.ts           # Block configuration
│   └── MyBlockConverter.tsx # Frontend renderer
```

### Built-in Blocks

| Slug | Purpose |
|------|---------|
| `callout` | Info/warning/success/error boxes |
| `rowImageText` | Image + text side by side |
| `strippedTable` | Styled tables |
| `youtubeVideo` | YouTube embeds |
| `banner` | Promotional banners |
| `code` | Code with syntax highlighting |
| `fileAttachment` | Downloadable files |
| `embed` | External embeds (Vimeo, Twitter, etc.) |
| `quoteAttribution` | Quotes with author |
| `stats` | Statistics display |

### Inline Blocks

| Slug | Purpose |
|------|---------|
| `extraDetails` | Expandable inline content |

## Quick Reference

### Creating a Block Config

```typescript
import type { Block } from 'payload'

export const myBlock: Block = {
  slug: 'myBlock', // camelCase, unique
  labels: {
    singular: { en: 'My Block', ar: 'كتلتي' },
    plural: { en: 'My Blocks', ar: 'كتلاتي' },
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      label: { en: 'Title', ar: 'العنوان' },
    },
    // Add more fields...
  ],
}
```

### Creating a Converter

```tsx
'use client'

import React from 'react'

interface MyBlockNode {
  fields: {
    title: string
    // Match your block config fields
  }
}

export const MyBlockConverter = ({ node }: { node: MyBlockNode }) => {
  const { title } = node.fields

  if (!title) return null

  return (
    <div className="not-prose my-4 p-4 rounded-lg bg-muted">
      <h3 className="font-bold">{title}</h3>
    </div>
  )
}
```

### Registering via Plugin Options

```typescript
// payload.config.ts
asaasPlugin({
  richText: {
    extraBlocks: [myBlock],
  },
})
```

### Registering Converter

```typescript
// src/lib/init.ts
import { registerRichTextBlockConverter } from '@bunyaan/asaas'
import { MyBlockConverter } from './blocks/richtext/my-block/MyBlockConverter'

registerRichTextBlockConverter('myBlock', MyBlockConverter)
```

## Common Patterns

### Removing Built-in Blocks

```typescript
richText: {
  removeBlocks: ['youtubeVideo', 'code'],
}
```

### Transform Blocks List

```typescript
richText: {
  blocks: (defaults) => defaults.filter(b => b.slug !== 'stats'),
}
```

### Upload Configuration

```typescript
richText: {
  uploads: {
    collections: {
      'richtext-media': {
        fields: [{ name: 'caption', type: 'text' }],
      },
    },
  },
}
```

## Important Rules

1. **Always use `not-prose` class** - Prevents Tailwind Typography interference
2. **Always handle null/undefined** - Check fields exist before rendering
3. **Use bilingual labels** - Provide English and Arabic
4. **Slug must be camelCase** - e.g., `myCustomBlock`
5. **Converter prop is `node`** - Access fields via `node.fields`
