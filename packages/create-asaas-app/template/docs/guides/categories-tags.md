[← Back to Feature Guides](../README.md#-feature-guides)

---

# Categories & Tags

Unified hierarchical taxonomy system for organizing content across your Asaas application.

---

## Powered by Payload Categorization Plugin

Asaas taxonomy is built on [`@bunyaan/payload-categorization`](https://github.com/bunyaan-labs/payload-categorization), providing:
- **Root-scoped hierarchies**: Single `categories` collection with namespace isolation
- **Infinite nesting**: Unlimited category depth
- **Centralized tags**: Shared tags across all collections
- **Admin tree view**: Visual hierarchy management

---

## What's Included Out-of-the-Box

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Hierarchical Categories** | Unlimited depth category trees | Admin → Categories |
| **Root Namespaces** | Isolated trees per content type | `rootSlug` parameter |
| **Centralized Tags** | Shared tags across collections | Admin → Tags |
| **Tree View** | Visual hierarchy editor | Built-in admin view |
| **Breadcrumbs** | Auto-generated category paths | Built-in |
| **Icons & Colors** | Category visual identifiers | Per-category settings |
| **Localized Labels** | Multi-language category names | Built-in |

**To configure:** Admin → Collections → Categories / Tags

**To use in collections:** Add `categoryField()` or `tagField()` to your schema

**To disable:** Set `plugins.categorization: false` in `asaasPlugin` config

---

## Architecture: Root-Scoped Hierarchies

Rather than separate collections for each content type (product-categories, post-categories), Asaas uses a **single `categories` collection** with root namespaces:

```
categories (Collection)
├── products (Root: slug='products', parent=null)
│   ├── Electronics
│   │   ├── Laptops
│   │   └── Smartphones
│   └── Clothing
│       ├── Men
│       └── Women
├── posts (Root: slug='posts', parent=null)
│   ├── Technology
│   └── Tutorials
├── services (Root: slug='services', parent=null)
│   ├── Consultations
│   └── Treatments
└── faqs (Root: slug='faqs', parent=null)
    ├── General
    └── Billing
```

**Benefits:**
- **Single database table**: Unified indexing and caching
- **Infinite nesting**: Arbitrary depth supported
- **Namespace isolation**: Products can't select post categories
- **Consistent UI**: Same tree selector everywhere

---

## Admin Panel Usage

### Creating Root Categories

Root categories define namespaces for different content types:

1. Go to `/admin` → **Collections** → **Categories**
2. Click **Create New**
3. Configure:
   - **Title**: "Products" (localized)
   - **Slug**: `products`
   - **Parent**: Leave empty (makes it a root)
4. Save

### Creating Child Categories

1. Go to `/admin` → **Collections** → **Categories**
2. Click **Create New**
3. Configure:
   - **Title**: "Electronics"
   - **Slug**: `electronics`
   - **Parent**: Select "Products"
4. Save

### Category Fields

| Field | Description |
|-------|-------------|
| **Title** | Display name (localized) |
| **Slug** | URL-safe identifier |
| **Parent** | Parent category (or null for root) |
| **Description** | Optional description |
| **Icon** | Lucide icon name or emoji |
| **Color** | Hex color for visual identification |
| **Image** | Optional category image |
| **Order** | Sort order among siblings |

### Tree View

Access the visual hierarchy editor:

1. Go to `/admin` → **Collections** → **Categories**
2. Click **Tree View** in the toolbar
3. Drag and drop to reorder
4. Click to edit individual categories

---

## Using `categoryField()` in Collections

Add category selection to any collection:

```typescript
// src/collections/Products.ts
import type { CollectionConfig } from 'payload'
import { categoryField } from '@bunyaan/asaas/fields'

export const Products: CollectionConfig = {
  slug: 'products',
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    
    // Single category selection
    categoryField({
      rootSlug: 'products',  // Only show categories under 'products' root
      required: true,
    }),
    
    // Or multiple categories
    categoryField({
      rootSlug: 'products',
      hasMany: true,
      name: 'categories',  // Custom field name
    }),
  ],
}
```

### `categoryField()` Options

```typescript
categoryField({
  // Required: Which root namespace to use
  rootSlug: 'products',
  
  // Field name (default: 'category' or 'categories')
  name: 'category',
  
  // Allow multiple selection
  hasMany: false,
  
  // Require selection
  required: false,
  
  // Custom label
  label: { en: 'Product Category', ar: 'فئة المنتج' },
  
  // Admin position
  admin: {
    position: 'sidebar',
  },
  
  // Filter to specific depth
  maxDepth: 2,  // Only allow selection up to 2 levels deep
  
  // Exclude specific categories
  excludeSlugs: ['archived', 'hidden'],
})
```

### Category Field with Custom Root

For dynamic root selection:

```typescript
import { categoryFieldWithRoot, createRootSlugFilter } from '@bunyaan/asaas/fields'

// When root is determined by another field
categoryFieldWithRoot({
  name: 'category',
  rootSlugField: 'contentType',  // Read root from another field
})

// Or create custom filter
const filter = createRootSlugFilter('products')
```

---

## Using `tagField()` in Collections

Tags are simpler than categories — no hierarchy, shared across all content:

```typescript
import { tagField } from '@bunyaan/asaas/fields'

export const Posts: CollectionConfig = {
  slug: 'posts',
  fields: [
    {
      name: 'title',
      type: 'text',
    },
    
    // Add tags
    tagField({
      hasMany: true,
      required: false,
    }),
  ],
}
```

### `tagField()` Options

```typescript
tagField({
  // Field name (default: 'tags')
  name: 'tags',
  
  // Allow multiple tags
  hasMany: true,
  
  // Require at least one tag
  required: false,
  
  // Custom label
  label: { en: 'Tags', ar: 'الوسوم' },
  
  // Allow creating new tags inline
  allowCreate: true,
  
  // Maximum tags allowed
  maxTags: 10,
  
  // Suggest existing tags
  suggestions: true,
})
```

### Tags Collection

Tags are stored in a separate `tags` collection:

| Field | Description |
|-------|-------------|
| **Name** | Tag display name |
| **Slug** | URL-safe identifier |
| **Count** | Usage count (auto-updated) |

---

## Querying Categories

### Get Category Tree

```typescript
import { getCategoryTree } from '@bunyaan/asaas/categorization'

// Get entire tree for a root
const tree = await getCategoryTree({
  rootSlug: 'products',
  depth: 3,  // How deep to fetch
  locale: 'en',
})

// Returns nested structure:
// [
//   {
//     id: '...',
//     title: 'Electronics',
//     slug: 'electronics',
//     children: [
//       { id: '...', title: 'Laptops', slug: 'laptops', children: [] },
//       { id: '...', title: 'Smartphones', slug: 'smartphones', children: [] },
//     ]
//   },
//   ...
// ]
```

### Get Category by Slug

```typescript
import { getCategoryBySlug } from '@bunyaan/asaas/categorization'

const category = await getCategoryBySlug('electronics', {
  rootSlug: 'products',
  includeParents: true,  // Include parent chain
  includeChildren: true, // Include direct children
})
```

### Get Category Breadcrumbs

```typescript
import { getCategoryBreadcrumbs } from '@bunyaan/asaas/categorization'

const breadcrumbs = await getCategoryBreadcrumbs(categoryId)
// [
//   { id: '...', title: 'Products', slug: 'products' },
//   { id: '...', title: 'Electronics', slug: 'electronics' },
//   { id: '...', title: 'Laptops', slug: 'laptops' },
// ]
```

### Query Products by Category

```typescript
// Get products in a category (including subcategories)
const products = await payload.find({
  collection: 'products',
  where: {
    'category.slug': {
      in: ['electronics', 'laptops', 'smartphones'],
    },
  },
})

// Or use the helper
import { buildCategoryWhere } from '@bunyaan/asaas/categorization'

const where = await buildCategoryWhere({
  categorySlug: 'electronics',
  includeDescendants: true,  // Include all subcategories
})

const products = await payload.find({
  collection: 'products',
  where,
})
```

---

## Frontend Components

### Category Navigation

```tsx
import { CategoryNav } from '@bunyaan/asaas/categorization'

function Sidebar() {
  return (
    <CategoryNav
      rootSlug="products"
      currentSlug={currentCategory}
      onSelect={(slug) => router.push(`/products?category=${slug}`)}
      showCounts={true}
      expandable={true}
    />
  )
}
```

### Category Breadcrumbs

```tsx
import { CategoryBreadcrumbs } from '@bunyaan/asaas/categorization'

function ProductPage({ product }) {
  return (
    <div>
      <CategoryBreadcrumbs
        categoryId={product.category.id}
        linkPrefix="/products"
      />
      <h1>{product.title}</h1>
    </div>
  )
}
```

### Category Select (Form)

```tsx
import { CategorySelect } from '@bunyaan/asaas/categorization'

function ProductForm() {
  const [category, setCategory] = useState(null)
  
  return (
    <CategorySelect
      rootSlug="products"
      value={category}
      onChange={setCategory}
      placeholder="Select a category"
      showHierarchy={true}
    />
  )
}
```

### Tag Input

```tsx
import { TagInput } from '@bunyaan/asaas/categorization'

function PostForm() {
  const [tags, setTags] = useState([])
  
  return (
    <TagInput
      value={tags}
      onChange={setTags}
      allowCreate={true}
      maxTags={5}
      placeholder="Add tags..."
    />
  )
}
```

### Tag Cloud

```tsx
import { TagCloud } from '@bunyaan/asaas/categorization'

function Sidebar() {
  return (
    <TagCloud
      limit={20}
      minSize={12}
      maxSize={24}
      onTagClick={(tag) => router.push(`/posts?tag=${tag.slug}`)}
    />
  )
}
```

---

## Category Icons & Colors

Categories can have visual identifiers:

### Setting Icons

```typescript
// In admin, set icon field to Lucide icon name
{
  title: 'Electronics',
  icon: 'laptop',  // Lucide icon name
}

// Or use emoji
{
  title: 'Food',
  icon: '🍔',
}
```

### Rendering Icons

```tsx
import { CategoryIcon } from '@bunyaan/asaas/categorization'

<CategoryIcon category={category} size={24} />
```

### Setting Colors

```typescript
{
  title: 'Sale',
  color: '#ef4444',  // Red
}
```

### Using Colors

```tsx
import { getCategoryColor } from '@bunyaan/asaas/categorization'

const color = getCategoryColor(category)

<span style={{ backgroundColor: color }}>
  {category.title}
</span>
```

---

## Seeding Categories

Create default categories programmatically:

```typescript
// src/scripts/seed-categories.ts
import { getPayload } from 'payload'
import config from '@payload-config'
import { seedCategories } from '@bunyaan/asaas/categorization'

async function seed() {
  const payload = await getPayload({ config })
  
  await seedCategories(payload, {
    rootSlug: 'products',
    categories: [
      {
        title: { en: 'Electronics', ar: 'الإلكترونيات' },
        slug: 'electronics',
        icon: 'laptop',
        children: [
          { title: { en: 'Laptops', ar: 'أجهزة الكمبيوتر المحمولة' }, slug: 'laptops' },
          { title: { en: 'Smartphones', ar: 'الهواتف الذكية' }, slug: 'smartphones' },
        ],
      },
      {
        title: { en: 'Clothing', ar: 'الملابس' },
        slug: 'clothing',
        icon: 'shirt',
        children: [
          { title: { en: 'Men', ar: 'رجال' }, slug: 'men' },
          { title: { en: 'Women', ar: 'نساء' }, slug: 'women' },
        ],
      },
    ],
  })
}
```

---

## Configuration

```typescript
asaasPlugin({
  plugins: {
    categorization: {
      // Enable/disable
      enabled: true,
      
      // Pre-create root categories
      rootCategories: [
        { slug: 'products', title: { en: 'Products', ar: 'المنتجات' } },
        { slug: 'posts', title: { en: 'Blog Posts', ar: 'المقالات' } },
        { slug: 'services', title: { en: 'Services', ar: 'الخدمات' } },
        { slug: 'faqs', title: { en: 'FAQs', ar: 'الأسئلة الشائعة' } },
      ],
      
      // Enable tree view in admin
      enableHierarchyView: true,
      
      // Collection overrides
      collectionOverrides: {
        admin: {
          group: 'Content',
        },
      },
    },
  },
})
```

---

## Best Practices

1. **Plan your hierarchy**: Design category structure before creating
2. **Use meaningful slugs**: URL-friendly, descriptive slugs
3. **Don't over-nest**: 3-4 levels maximum for usability
4. **Use tags for cross-cutting**: Tags for attributes that span categories
5. **Localize early**: Set up translations from the start
6. **Add icons**: Visual cues improve admin UX

## Related

- [Search Guide](./search.md) — Category-based filtering
- [Pagination & Search](./pagination-and-search.md) — Faceted navigation
- [E-commerce Guide](./ecommerce.md) — Product categories
- [Plugin Ecosystem Guide](./plugins.md) — Categorization plugin

---

[← Back to Feature Guides](../README.md#-feature-guides)
