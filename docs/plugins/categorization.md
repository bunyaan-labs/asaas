← [Back to Documentation](../README.md)

---

# @bunyaan/payload-categorization

Hierarchical category management with tree structures and relationship fields.

## Installation

```bash
pnpm add @bunyaan/payload-categorization
```

## Basic Usage

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { categorizationPlugin } from '@bunyaan/payload-categorization'

export default buildConfig({
  plugins: [
    categorizationPlugin({
      collections: ['products', 'posts'],
    }),
  ],
})
```

When using with Asaas, the plugin is bundled:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

asaasPlugin({
  categorization: {
    collections: ['products', 'posts', 'services'],
    hierarchical: true,
    maxDepth: 4,
  },
})
```

## Plugin Options

```typescript
interface CategorizationOptions {
  // Collections to add category field to
  collections: string[]
  
  // Enable parent-child relationships
  hierarchical?: boolean
  
  // Max nesting depth (default: 10)
  maxDepth?: number
  
  // Allow multiple categories per document
  multiple?: boolean
  
  // Disable the plugin
  disabled?: boolean
}
```

## Collections

The plugin adds these collections:

| Collection | Purpose |
|------------|---------|
| `categories` | Category definitions with hierarchy |

## Category Structure

Categories support parent-child relationships:

```
Electronics (root)
├── Phones
│   ├── Smartphones
│   └── Feature Phones
├── Laptops
│   ├── Gaming
│   └── Business
└── Accessories
```

### Create Category (Admin)

```typescript
// In admin panel: Categories collection
{
  title: 'Smartphones',
  slug: 'smartphones',
  parent: parentCategoryId,  // Links to 'Phones'
  description: 'Modern smartphones',
  image: mediaId,
  order: 1,
}
```

## Category Field

The plugin adds a `category` field to configured collections:

```typescript
// Automatically added to products collection
{
  name: 'category',
  type: 'relationship',
  relationTo: 'categories',
  hasMany: false,  // or true if multiple: true
  admin: {
    components: {
      Field: '@bunyaan/payload-categorization/admin/CategorySelectField#CategorySelectField',
    },
  },
}
```

### Custom Category Field

Add to your own collections manually:

```typescript
import { categoryField } from '@bunyaan/asaas/fields'

const MyCollection: CollectionConfig = {
  slug: 'my-collection',
  fields: [
    categoryField({
      name: 'category',
      hasMany: true,
      filterOptions: {
        parent: { exists: false },  // Only root categories
      },
    }),
  ],
}
```

## Admin Components

### CategorySelectField

Hierarchical dropdown selector in admin panel.

Features:
- Shows full category path (Electronics > Phones > Smartphones)
- Expandable tree view
- Search within categories
- Respects max depth

### CategoriesHierarchyView

Admin view showing full category tree.

Access at: `/admin/categories/hierarchy`

Features:
- Drag-and-drop reordering
- Expand/collapse branches
- Quick edit category names
- Visual depth indicators

## Client Components

### CategoryFilter

Filter UI for category selection.

```tsx
import { CategoryFilter } from '@bunyaan/asaas/categorization'

export function ProductFilters() {
  return (
    <div>
      <CategoryFilter
        rootCategorySlug="electronics"
        onChange={(categoryId) => handleFilter(categoryId)}
        showCounts={true}
      />
    </div>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `rootCategorySlug` | `string` | Start from this category |
| `onChange` | `(id: string \| null) => void` | Selection change handler |
| `showCounts` | `boolean` | Show document counts |
| `expandable` | `boolean` | Allow expanding children |
| `selectedId` | `string` | Currently selected category |

### CategoryBreadcrumbs

Show category path.

```tsx
import { CategoryBreadcrumbs } from '@bunyaan/asaas/categorization'

export function ProductPage({ product }: { product: Product }) {
  return (
    <div>
      <CategoryBreadcrumbs categoryId={product.category.id} />
      <h1>{product.title}</h1>
    </div>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `categoryId` | `string` | Category to show path for |
| `linkable` | `boolean` | Make breadcrumbs clickable |
| `separator` | `string` | Custom separator (default: >) |

### CategoryTree

Display full category tree.

```tsx
import { CategoryTree } from '@bunyaan/asaas/categorization'

export function CategoryNav() {
  return (
    <nav>
      <CategoryTree
        onSelect={(category) => router.push(`/products?category=${category.slug}`)}
        showIcons={true}
      />
    </nav>
  )
}
```

## Hooks

### useCategories

```tsx
'use client'
import { useCategories } from '@bunyaan/asaas/categorization'

export function CategorySelector() {
  const {
    categories,      // All categories
    rootCategories,  // Top-level only
    getChildren,     // Get children of a category
    getPath,         // Get path to root
    isLoading,
  } = useCategories()
  
  const electronics = categories.find(c => c.slug === 'electronics')
  const subcategories = getChildren(electronics.id)
  
  return (
    <div>
      {rootCategories.map(cat => (
        <CategoryItem 
          key={cat.id} 
          category={cat}
          children={getChildren(cat.id)}
        />
      ))}
    </div>
  )
}
```

### useCategoryProducts

```tsx
'use client'
import { useCategoryProducts } from '@bunyaan/asaas/categorization'

export function CategoryPage({ categorySlug }: { categorySlug: string }) {
  const {
    products,
    category,
    subcategories,
    totalCount,
    isLoading,
  } = useCategoryProducts({
    categorySlug,
    includeSubcategories: true,
  })
  
  return (
    <div>
      <h1>{category?.title}</h1>
      
      {subcategories.length > 0 && (
        <nav>
          {subcategories.map(sub => (
            <Link key={sub.id} href={`/products/category/${sub.slug}`}>
              {sub.title}
            </Link>
          ))}
        </nav>
      )}
      
      <p>{totalCount} products</p>
      <ProductGrid products={products} />
    </div>
  )
}
```

## Server-Side APIs

### Query by Category

```typescript
const payload = await getPayload({ config: configPromise })

// Products in a specific category
const products = await payload.find({
  collection: 'products',
  where: {
    category: { equals: categoryId },
  },
})

// Products in category and all subcategories
import { getCategoryWithDescendants } from '@bunyaan/payload-categorization'

const categoryIds = await getCategoryWithDescendants(categoryId)
const products = await payload.find({
  collection: 'products',
  where: {
    category: { in: categoryIds },
  },
})
```

### Category Tree Operations

```typescript
import {
  getRootCategories,
  getCategoryChildren,
  getCategoryPath,
  getCategoryDepth,
} from '@bunyaan/payload-categorization'

// Get top-level categories
const roots = await getRootCategories()

// Get children of a category
const children = await getCategoryChildren(categoryId)

// Get path from root to category
const path = await getCategoryPath(categoryId)
// Returns: [rootCategory, parentCategory, currentCategory]

// Get nesting depth
const depth = await getCategoryDepth(categoryId)
// Returns: 2 (for a grandchild category)
```

## URL Structure

Common URL patterns for category pages:

```typescript
// In Settings global
{
  productsSlug: 'products',
}

// URL patterns:
/products                      // All products
/products/category/electronics // Products in Electronics
/products/category/phones      // Products in Phones (subcategory)
```

## Directory Structure

```
plugins/categorization/src/
├── index.ts                      # Plugin factory
├── collections/
│   └── Categories.ts
├── fields/
│   └── categoryField.ts
├── admin/
│   ├── CategorySelectField.tsx
│   └── CategoriesHierarchyView.tsx
├── components/
│   ├── CategoryFilter.tsx
│   ├── CategoryBreadcrumbs.tsx
│   └── CategoryTree.tsx
├── hooks/
│   ├── useCategories.ts
│   └── useCategoryProducts.ts
├── services/
│   └── category.service.ts
└── client.ts                     # Client exports
```

---

← [Back to Documentation](../README.md)
