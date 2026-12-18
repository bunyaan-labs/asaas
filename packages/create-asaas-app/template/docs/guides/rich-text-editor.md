[← Back to Feature Guides](../README.md#-feature-guides)

---

# Rich Text Editor

Configure and extend the Lexical-based rich text editor in your Asaas application.

---

## Powered by Lexical

Asaas rich text editing is built on [Lexical](https://lexical.dev/), Meta's extensible text editor framework, integrated via Payload's official [`@payloadcms/richtext-lexical`](https://payloadcms.com/docs/rich-text/lexical) adapter.

**Why Lexical?**
- **Performance**: Optimized for large documents with minimal re-renders
- **Extensibility**: Plugin architecture for custom features
- **Accessibility**: WCAG compliant with full keyboard navigation
- **Collaboration-ready**: Built for real-time editing (future feature)
- **Framework agnostic**: Works with React, renders to HTML/JSON

---

## What's Included Out-of-the-Box

Asaas pre-configures the rich text editor with production-ready features:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Formatting** | Bold, italic, underline, strikethrough, code | Built-in |
| **Headings** | H1-H6 heading levels | Built-in |
| **Lists** | Ordered, unordered, checklists | Built-in |
| **Links** | Internal pages, external URLs, email, phone | Built-in |
| **Media** | Images, videos, embeds | Built-in |
| **Tables** | Full table support with cell merging | Built-in |
| **Code Blocks** | Syntax-highlighted code | Built-in |
| **Quotes** | Block quotes | Built-in |
| **Horizontal Rule** | Section dividers | Built-in |
| **Inline Blocks** | Custom inline components | Extensible |
| **Block Components** | Custom block-level components | Extensible |

**To configure:** Customize via `richText` field options or global editor config

**To extend:** Add custom features, blocks, and toolbar items

**To disable features:** Use `features` array to include only what you need

---

## Editor Features

### Text Formatting

| Feature | Shortcut | Description |
|---------|----------|-------------|
| **Bold** | `Ctrl+B` | Bold text |
| **Italic** | `Ctrl+I` | Italic text |
| **Underline** | `Ctrl+U` | Underlined text |
| **Strikethrough** | `Ctrl+Shift+S` | Strikethrough text |
| **Code** | `Ctrl+E` | Inline code |
| **Subscript** | — | Subscript text |
| **Superscript** | — | Superscript text |
| **Clear Formatting** | `Ctrl+\` | Remove all formatting |

### Block Types

| Block | Shortcut | Description |
|-------|----------|-------------|
| **Paragraph** | `Ctrl+Alt+0` | Normal paragraph |
| **Heading 1** | `Ctrl+Alt+1` | Largest heading |
| **Heading 2** | `Ctrl+Alt+2` | Section heading |
| **Heading 3** | `Ctrl+Alt+3` | Subsection heading |
| **Heading 4-6** | `Ctrl+Alt+4-6` | Smaller headings |
| **Quote** | `Ctrl+Shift+9` | Block quote |
| **Code Block** | — | Code with syntax highlighting |

### Lists

| List Type | Shortcut | Description |
|-----------|----------|-------------|
| **Bullet List** | `Ctrl+Shift+8` | Unordered list |
| **Numbered List** | `Ctrl+Shift+7` | Ordered list |
| **Check List** | — | Interactive checklist |
| **Indent** | `Tab` | Increase indent |
| **Outdent** | `Shift+Tab` | Decrease indent |

### Links

The link feature supports multiple link types:

| Type | Description | Example |
|------|-------------|---------|
| **Internal** | Link to CMS pages | `/about`, `/products/widget` |
| **External** | External URLs | `https://example.com` |
| **Email** | Email addresses | `mailto:hello@example.com` |
| **Phone** | Phone numbers | `tel:+1234567890` |
| **Anchor** | Page anchors | `#section-name` |

### Media

| Media Type | Formats | Description |
|------------|---------|-------------|
| **Images** | JPG, PNG, WebP, GIF, SVG | Inline and block images |
| **Video** | MP4, WebM | Self-hosted video |
| **YouTube** | Embed | YouTube video embeds |
| **Vimeo** | Embed | Vimeo video embeds |

### Tables

Full table support with:
- Add/remove rows and columns
- Cell merging (horizontal and vertical)
- Header rows and columns
- Cell alignment
- Table resizing

### Code Blocks

Syntax highlighting for 50+ languages:
- JavaScript, TypeScript
- Python, Ruby, PHP
- HTML, CSS, SCSS
- JSON, YAML, XML
- SQL, GraphQL
- Bash, Shell
- And many more...

---

## Built-in Inline Blocks

Inline blocks are components that flow within text, like mentions or labels.

### Label Block

Colored label/badge inline with text:

```
The task is [High Priority] and needs attention.
```

Configuration:
- **Text**: Label content
- **Color**: Background color (preset or custom)

### Mention Block

User or entity mention:

```
Assigned to @john.doe for review.
```

Configuration:
- **User**: Select from users collection
- **Display**: Name, email, or username

---

## Built-in Block Components

Block components are full-width elements inserted between paragraphs.

### Media Block

Insert images and videos:

| Option | Description |
|--------|-------------|
| **Media** | Select from media library |
| **Caption** | Optional caption text |
| **Alignment** | Left, center, right, full-width |
| **Size** | Small, medium, large, full |
| **Link** | Optional link on click |

### Upload Block

Direct file upload within content:

| Option | Description |
|--------|-------------|
| **Collection** | Target upload collection |
| **Max Size** | File size limit |
| **Allowed Types** | Restrict file types |

### Relationship Block

Embed content from other collections:

| Option | Description |
|--------|-------------|
| **Collection** | Source collection |
| **Document** | Selected document |
| **Display** | Card, inline, or custom |

### Banner Block

Callout/alert box:

| Style | Use Case |
|-------|----------|
| **Info** | General information |
| **Success** | Positive messages |
| **Warning** | Cautions |
| **Error** | Critical alerts |

### Collapsible Block

Expandable/collapsible section:

| Option | Description |
|--------|-------------|
| **Title** | Always-visible header |
| **Content** | Collapsible rich text |
| **Default State** | Open or closed |

### Code Block

Syntax-highlighted code:

| Option | Description |
|--------|-------------|
| **Language** | Programming language |
| **Code** | The code content |
| **Line Numbers** | Show/hide line numbers |
| **Highlight Lines** | Emphasize specific lines |

### YouTube/Vimeo Block

Video embeds:

| Option | Description |
|--------|-------------|
| **URL** | Video URL |
| **Aspect Ratio** | 16:9, 4:3, 1:1 |
| **Autoplay** | Start automatically |
| **Start Time** | Begin at specific time |

### Table of Contents Block

Auto-generated from headings:

| Option | Description |
|--------|-------------|
| **Min Level** | Start from H2, H3, etc. |
| **Max Level** | End at H3, H4, etc. |
| **Style** | Numbered or bullet |

---

## Creating Custom Blocks

Extend the editor with your own block components.

### Step 1: Define the Block Schema

```typescript
// src/blocks/richtext/PricingTable/config.ts
import { Block } from 'payload'

export const PricingTableBlock: Block = {
  slug: 'pricingTable',
  labels: {
    singular: 'Pricing Table',
    plural: 'Pricing Tables',
  },
  // Icon shown in the block picker
  imageURL: '/admin/icons/pricing-table.svg',
  // Or use a component
  // imageAltText: 'Pricing Table',
  
  fields: [
    {
      name: 'plans',
      type: 'array',
      label: 'Plans',
      minRows: 1,
      maxRows: 4,
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
        },
        {
          name: 'price',
          type: 'number',
          required: true,
        },
        {
          name: 'currency',
          type: 'select',
          options: ['USD', 'EUR', 'GBP'],
          defaultValue: 'USD',
        },
        {
          name: 'period',
          type: 'select',
          options: [
            { label: 'Monthly', value: 'month' },
            { label: 'Yearly', value: 'year' },
          ],
          defaultValue: 'month',
        },
        {
          name: 'features',
          type: 'array',
          fields: [
            {
              name: 'feature',
              type: 'text',
            },
            {
              name: 'included',
              type: 'checkbox',
              defaultValue: true,
            },
          ],
        },
        {
          name: 'highlighted',
          type: 'checkbox',
          label: 'Highlight this plan',
          defaultValue: false,
        },
        {
          name: 'ctaText',
          type: 'text',
          label: 'Button Text',
          defaultValue: 'Get Started',
        },
        {
          name: 'ctaLink',
          type: 'text',
          label: 'Button Link',
        },
      ],
    },
  ],
}
```

### Step 2: Create the React Component

```tsx
// src/blocks/richtext/PricingTable/Component.tsx
'use client'
import React from 'react'
import { cn } from '@bunyaan/asaas/utils'

interface Plan {
  name: string
  price: number
  currency: string
  period: string
  features: Array<{ feature: string; included: boolean }>
  highlighted: boolean
  ctaText: string
  ctaLink: string
}

interface PricingTableProps {
  plans: Plan[]
}

export const PricingTableComponent: React.FC<PricingTableProps> = ({ plans }) => {
  const formatPrice = (price: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
    }).format(price)
  }

  return (
    <div className="my-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {plans.map((plan, index) => (
        <div
          key={index}
          className={cn(
            'rounded-lg border p-6',
            plan.highlighted
              ? 'border-primary bg-primary/5 ring-2 ring-primary'
              : 'border-border bg-card'
          )}
        >
          <h3 className="text-xl font-bold">{plan.name}</h3>
          
          <div className="mt-4">
            <span className="text-4xl font-bold">
              {formatPrice(plan.price, plan.currency)}
            </span>
            <span className="text-muted-foreground">/{plan.period}</span>
          </div>
          
          <ul className="mt-6 space-y-3">
            {plan.features.map((feature, i) => (
              <li key={i} className="flex items-center gap-2">
                {feature.included ? (
                  <CheckIcon className="h-5 w-5 text-green-500" />
                ) : (
                  <XIcon className="h-5 w-5 text-muted-foreground" />
                )}
                <span className={!feature.included ? 'text-muted-foreground' : ''}>
                  {feature.feature}
                </span>
              </li>
            ))}
          </ul>
          
          <a
            href={plan.ctaLink}
            className={cn(
              'mt-6 block w-full rounded-md py-2 text-center font-medium',
              plan.highlighted
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-secondary-foreground'
            )}
          >
            {plan.ctaText}
          </a>
        </div>
      ))}
    </div>
  )
}
```

### Step 3: Register the Block

```typescript
// src/payload.config.ts
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'
import { PricingTableBlock } from './blocks/richtext/PricingTable/config'
import { PricingTableComponent } from './blocks/richtext/PricingTable/Component'

export default buildConfig({
  // ...
  plugins: [
    asaasPlugin({
      richText: {
        // Add custom blocks
        blocks: [
          {
            block: PricingTableBlock,
            Component: PricingTableComponent,
          },
        ],
      },
    }),
  ],
})
```

### Step 4: Use in Editor

The block now appears in the editor's block picker:

1. In a rich text field, click the **+** button
2. Select **Pricing Table** from the blocks menu
3. Configure the plans
4. The block renders inline in the editor

---

## Creating Custom Inline Blocks

Inline blocks flow within text content.

### Example: Product Mention

```typescript
// src/blocks/richtext/ProductMention/config.ts
import { Block } from 'payload'

export const ProductMentionBlock: Block = {
  slug: 'productMention',
  labels: {
    singular: 'Product Mention',
    plural: 'Product Mentions',
  },
  
  fields: [
    {
      name: 'product',
      type: 'relationship',
      relationTo: 'products',
      required: true,
    },
    {
      name: 'showPrice',
      type: 'checkbox',
      label: 'Show Price',
      defaultValue: true,
    },
  ],
}
```

```tsx
// src/blocks/richtext/ProductMention/Component.tsx
'use client'
import React from 'react'
import Link from 'next/link'
import { Product } from '@/payload-types'

interface ProductMentionProps {
  product: Product
  showPrice: boolean
}

export const ProductMentionComponent: React.FC<ProductMentionProps> = ({
  product,
  showPrice,
}) => {
  return (
    <Link
      href={`/products/${product.slug}`}
      className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-primary hover:bg-primary/20"
    >
      <span className="font-medium">{product.title}</span>
      {showPrice && product.priceInUSD && (
        <span className="text-sm opacity-75">
          ${(product.priceInUSD / 100).toFixed(2)}
        </span>
      )}
    </Link>
  )
}
```

Register as inline:

```typescript
asaasPlugin({
  richText: {
    inlineBlocks: [
      {
        block: ProductMentionBlock,
        Component: ProductMentionComponent,
      },
    ],
  },
})
```

---

## Customizing the Toolbar

Control which features appear in the editor toolbar.

### Feature Selection

```typescript
import { asaasPlugin } from '@bunyaan/asaas'
import {
  BoldFeature,
  ItalicFeature,
  UnderlineFeature,
  HeadingFeature,
  LinkFeature,
  ListFeature,
  BlockquoteFeature,
  CodeFeature,
  TableFeature,
  UploadFeature,
} from '@payloadcms/richtext-lexical'

asaasPlugin({
  richText: {
    features: [
      // Text formatting
      BoldFeature(),
      ItalicFeature(),
      UnderlineFeature(),
      
      // Headings (customize levels)
      HeadingFeature({
        enabledHeadingSizes: ['h2', 'h3', 'h4'],
      }),
      
      // Links
      LinkFeature({
        enabledCollections: ['pages', 'posts', 'products'],
      }),
      
      // Lists
      ListFeature(),
      
      // Quotes
      BlockquoteFeature(),
      
      // Code
      CodeFeature(),
      
      // Tables
      TableFeature(),
      
      // Media uploads
      UploadFeature({
        collections: {
          'richtext-media': {
            fields: [
              {
                name: 'caption',
                type: 'text',
              },
            ],
          },
        },
      }),
    ],
  },
})
```

### Minimal Editor

For simple text fields:

```typescript
asaasPlugin({
  richText: {
    presets: {
      minimal: {
        features: [
          BoldFeature(),
          ItalicFeature(),
          LinkFeature(),
        ],
      },
    },
  },
})

// Use in a field
{
  name: 'excerpt',
  type: 'richText',
  editor: 'minimal', // Uses minimal preset
}
```

### Blog Editor

For long-form content:

```typescript
asaasPlugin({
  richText: {
    presets: {
      blog: {
        features: [
          // All formatting
          BoldFeature(),
          ItalicFeature(),
          UnderlineFeature(),
          StrikethroughFeature(),
          
          // Headings
          HeadingFeature({
            enabledHeadingSizes: ['h2', 'h3', 'h4'],
          }),
          
          // Lists
          ListFeature(),
          ChecklistFeature(),
          
          // Media
          UploadFeature(),
          YouTubeFeature(),
          
          // Code
          CodeFeature(),
          
          // Tables
          TableFeature(),
          
          // Custom blocks
          BlocksFeature({
            blocks: [
              CalloutBlock,
              TableOfContentsBlock,
              RelatedPostsBlock,
            ],
          }),
        ],
      },
    },
  },
})
```

---

## Rendering Rich Text

### React Component

```tsx
import { RichText } from '@bunyaan/asaas/richtext'

function BlogPost({ post }) {
  return (
    <article>
      <h1>{post.title}</h1>
      
      <RichText
        content={post.content}
        className="prose prose-lg"
      />
    </article>
  )
}
```

### With Custom Block Renderers

```tsx
import { RichText } from '@bunyaan/asaas/richtext'
import { PricingTableComponent } from '@/blocks/richtext/PricingTable/Component'

function Page({ content }) {
  return (
    <RichText
      content={content}
      blocks={{
        pricingTable: PricingTableComponent,
        // Add more custom block renderers
      }}
    />
  )
}
```

### Server-Side Rendering

```typescript
import { renderRichText } from '@bunyaan/asaas/richtext'

// Convert to HTML string
const html = await renderRichText(content)

// Convert to plain text
const text = await renderRichText(content, { format: 'text' })
```

### Extracting Content

```typescript
import { 
  extractHeadings, 
  extractImages,
  extractLinks,
  getWordCount,
  getReadingTime,
} from '@bunyaan/asaas/richtext'

// Get all headings for table of contents
const headings = extractHeadings(content)
// [{ level: 2, text: 'Introduction', id: 'introduction' }, ...]

// Get all images
const images = extractImages(content)
// [{ url: '...', alt: '...', caption: '...' }, ...]

// Get all links
const links = extractLinks(content)
// [{ url: '...', text: '...', type: 'internal' }, ...]

// Word count and reading time
const words = getWordCount(content)
const minutes = getReadingTime(content)
```

---

## Editor Configuration

### Per-Field Configuration

```typescript
// In a collection
{
  name: 'content',
  type: 'richText',
  // Field-specific configuration
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      // Add custom features
      MyCustomFeature(),
    ],
  }),
}
```

### Global Editor Config

```typescript
asaasPlugin({
  richText: {
    // Default features for all rich text fields
    defaultFeatures: [
      BoldFeature(),
      ItalicFeature(),
      // ...
    ],
    
    // Admin UI
    admin: {
      // Placeholder text
      placeholder: 'Start writing...',
      
      // Max nesting depth for lists
      maxDepth: 5,
      
      // Paste behavior
      paste: {
        stripFormatting: false,
        allowHTML: true,
      },
    },
  },
})
```

---

## Keyboard Shortcuts

### Text Formatting

| Shortcut | Action |
|----------|--------|
| `Ctrl+B` | Bold |
| `Ctrl+I` | Italic |
| `Ctrl+U` | Underline |
| `Ctrl+Shift+S` | Strikethrough |
| `Ctrl+E` | Inline code |
| `Ctrl+\` | Clear formatting |

### Blocks

| Shortcut | Action |
|----------|--------|
| `Ctrl+Alt+0` | Paragraph |
| `Ctrl+Alt+1-6` | Headings 1-6 |
| `Ctrl+Shift+7` | Numbered list |
| `Ctrl+Shift+8` | Bullet list |
| `Ctrl+Shift+9` | Quote |

### Navigation

| Shortcut | Action |
|----------|--------|
| `Ctrl+A` | Select all |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` | Redo |
| `Tab` | Indent |
| `Shift+Tab` | Outdent |

### Links

| Shortcut | Action |
|----------|--------|
| `Ctrl+K` | Insert link |
| `Ctrl+Shift+K` | Remove link |

---

## Localization

The editor supports localized content:

```typescript
{
  name: 'content',
  type: 'richText',
  localized: true, // Content is per-locale
}
```

Editor UI localization:
- Toolbar labels
- Placeholder text
- Block names
- Error messages

All automatically translated based on admin locale.

---

## Best Practices

1. **Limit features**: Only include features editors actually need
2. **Use presets**: Create presets for different content types
3. **Test blocks**: Ensure custom blocks render correctly
4. **Validate content**: Add validation rules for required content
5. **Optimize images**: Use appropriate upload settings
6. **Consider mobile**: Test editor on mobile devices
7. **Document blocks**: Train editors on custom blocks

## Related

- [Blocks Guide](./blocks.md) — Page-level blocks
- [Media Storage Guide](./media-storage.md) — Upload configuration
- [All Fields Reference](../api/all-fields.md) — Field factories
- [Plugin Ecosystem Guide](./plugins.md) — Lexical plugin details

---

[← Back to Feature Guides](../README.md#-feature-guides)
