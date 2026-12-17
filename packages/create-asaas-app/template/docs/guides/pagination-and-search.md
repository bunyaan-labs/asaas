[← Back to Feature Guides](../README.md#-feature-guides)

---

# Pagination & Search Integration

Build paginated lists with search and filtering for any collection.

---

## What's Included Out-of-the-Box

Asaas provides a complete pagination and search system:

| Feature | Description | Usage |
|---------|-------------|-------|
| **usePagination Hook** | Client-side pagination state | Custom paginated lists |
| **fetchPaginated Action** | Server action for paginated queries | Server-side data fetching |
| **PaginationControls** | Pre-built pagination UI | Drop-in pagination |
| **PaginatedCollection** | Complete paginated list wrapper | Full pagination solution |
| **SearchBar** | Search input with debounce | Search functionality |
| **buildCollectionWhereQuery** | Filter query builder | Complex filtering |
| **Site Search** | Full-text search across collections | Global search |

---

## Basic Pagination

### Using `usePagination` Hook

The simplest way to add pagination to any list:

```tsx
'use client'
import { usePagination, PaginationControls } from '@bunyaan/asaas/ui'

interface Course {
  id: string
  title: string
  description: string
}

function CoursesList() {
  const {
    items,           // Current page items
    page,            // Current page number
    totalPages,      // Total pages
    totalDocs,       // Total documents
    isLoading,       // Loading state
    setPage,         // Change page
    refresh,         // Refresh current page
  } = usePagination<Course>({
    collection: 'courses',
    limit: 12,
    sort: '-createdAt',
  })

  if (isLoading) return <div>Loading...</div>

  return (
    <div>
      <div className="grid grid-cols-3 gap-6">
        {items.map((course) => (
          <CourseCard key={course.id} course={course} />
        ))}
      </div>

      <PaginationControls
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  )
}
```

### `usePagination` Options

```typescript
interface UsePaginationOptions<T> {
  // Required
  collection: string              // Payload collection slug

  // Pagination
  limit?: number                  // Items per page (default: 10)
  initialPage?: number            // Starting page (default: 1)

  // Sorting
  sort?: string                   // Sort field, prefix with - for descending
                                  // e.g., '-createdAt', 'title'

  // Filtering
  where?: Where                   // Payload where query
  
  // Search
  search?: string                 // Search query string
  searchFields?: string[]         // Fields to search in

  // Options
  depth?: number                  // Relationship depth (default: 1)
  locale?: string                 // Locale override
  
  // Callbacks
  onPageChange?: (page: number) => void
  onError?: (error: Error) => void
}
```

### Return Value

```typescript
interface UsePaginationReturn<T> {
  items: T[]                      // Current page items
  page: number                    // Current page (1-indexed)
  totalPages: number              // Total number of pages
  totalDocs: number               // Total documents matching query
  hasNextPage: boolean            // Can go forward
  hasPrevPage: boolean            // Can go back
  isLoading: boolean              // Loading state
  error: Error | null             // Error if any
  
  // Actions
  setPage: (page: number) => void // Go to specific page
  nextPage: () => void            // Go to next page
  prevPage: () => void            // Go to previous page
  refresh: () => void             // Refresh current page
  setWhere: (where: Where) => void // Update filter
  setSearch: (query: string) => void // Update search
}
```

---

## Pagination with Search & Filters

### Combined Search and Filters

```tsx
'use client'
import { useState } from 'react'
import { 
  usePagination, 
  PaginationControls,
  SearchBar,
  SelectFilter,
} from '@bunyaan/asaas/ui'

function ProductsList() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  
  const {
    items,
    page,
    totalPages,
    totalDocs,
    isLoading,
    setPage,
  } = usePagination({
    collection: 'products',
    limit: 12,
    sort: '-createdAt',
    search,
    searchFields: ['title', 'description'],
    where: category ? { category: { equals: category } } : undefined,
  })

  return (
    <div>
      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <SearchBar
          placeholder="Search products..."
          onSearch={setSearch}
          instant
          debounce={300}
        />
        
        <SelectFilter
          label="Category"
          options={[
            { value: '', label: 'All Categories' },
            { value: 'electronics', label: 'Electronics' },
            { value: 'clothing', label: 'Clothing' },
          ]}
          value={category}
          onChange={setCategory}
        />
      </div>

      {/* Results count */}
      <p className="text-muted-foreground mb-4">
        {totalDocs} products found
      </p>

      {/* Grid */}
      {isLoading ? (
        <ProductGridSkeleton />
      ) : (
        <div className="grid grid-cols-4 gap-6">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Pagination */}
      <PaginationControls
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  )
}
```

---

## URL-Synced Pagination

Keep pagination state in the URL for shareable links and back button support:

```tsx
'use client'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { usePagination, PaginationControls } from '@bunyaan/asaas/ui'

function ProductsList() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  
  const page = Number(searchParams.get('page')) || 1
  const search = searchParams.get('q') || ''
  const category = searchParams.get('category') || ''

  const {
    items,
    totalPages,
    isLoading,
  } = usePagination({
    collection: 'products',
    limit: 12,
    initialPage: page,
    search,
    where: category ? { category: { equals: category } } : undefined,
  })

  // Update URL on page change
  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams)
    params.set('page', String(newPage))
    router.push(`${pathname}?${params.toString()}`)
  }

  // Update URL on search
  const handleSearch = (query: string) => {
    const params = new URLSearchParams(searchParams)
    if (query) {
      params.set('q', query)
    } else {
      params.delete('q')
    }
    params.set('page', '1') // Reset to page 1
    router.push(`${pathname}?${params.toString()}`)
  }

  return (
    <div>
      <SearchBar onSearch={handleSearch} defaultValue={search} />
      
      {/* ... products grid ... */}
      
      <PaginationControls
        currentPage={page}
        totalPages={totalPages}
        onPageChange={handlePageChange}
      />
    </div>
  )
}
```

---

## Server-Side Pagination

For SEO or server components, use `fetchPaginated`:

```tsx
// app/products/page.tsx
import { fetchPaginated, PaginationControls } from '@bunyaan/asaas/ui'

interface PageProps {
  searchParams: { page?: string; category?: string }
}

export default async function ProductsPage({ searchParams }: PageProps) {
  const page = Number(searchParams.page) || 1
  const category = searchParams.category

  const { docs, totalPages, totalDocs } = await fetchPaginated({
    collection: 'products',
    page,
    limit: 12,
    where: category ? { category: { equals: category } } : undefined,
    sort: '-createdAt',
  })

  return (
    <div>
      <h1>Products ({totalDocs})</h1>
      
      <div className="grid grid-cols-4 gap-6">
        {docs.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {/* Client component for navigation */}
      <PaginationNavigation
        currentPage={page}
        totalPages={totalPages}
        baseUrl="/products"
      />
    </div>
  )
}
```

```tsx
// components/PaginationNavigation.tsx
'use client'
import { useRouter } from 'next/navigation'
import { PaginationControls } from '@bunyaan/asaas/ui'

export function PaginationNavigation({ 
  currentPage, 
  totalPages, 
  baseUrl 
}: {
  currentPage: number
  totalPages: number
  baseUrl: string
}) {
  const router = useRouter()

  return (
    <PaginationControls
      currentPage={currentPage}
      totalPages={totalPages}
      onPageChange={(page) => router.push(`${baseUrl}?page=${page}`)}
    />
  )
}
```

---

## Complex Filtering with `buildCollectionWhereQuery`

Build complex filter queries from form/URL state:

```typescript
import { buildCollectionWhereQuery } from '@bunyaan/asaas/ui'

// From filter form state
const filters = {
  search: 'yoga',
  category: 'wellness',
  priceMin: 50,
  priceMax: 200,
  inStock: true,
}

const whereQuery = buildCollectionWhereQuery({
  search: filters.search,
  searchFields: ['title', 'description'],
  
  filters: [
    // Category filter
    filters.category && {
      category: { equals: filters.category },
    },
    
    // Price range
    filters.priceMin && {
      priceInUSD: { greater_than_equal: filters.priceMin * 100 },
    },
    filters.priceMax && {
      priceInUSD: { less_than_equal: filters.priceMax * 100 },
    },
    
    // Boolean filter
    filters.inStock && {
      inventory: { greater_than: 0 },
    },
  ].filter(Boolean),
  
  // Combine with AND
  combineMode: 'and',
})

// Use in pagination
const { items } = usePagination({
  collection: 'products',
  where: whereQuery,
})
```

---

## Adding Custom Documents to Search

By default, Asaas indexes pages, products, services, and posts. Add your own collections:

### 1. Configure Search Plugin

```typescript
// payload.config.ts
asaasPlugin({
  plugins: {
    search: {
      collections: [
        'pages',
        'products',
        'services',
        'posts',
        'courses',      // Your custom collection
        'events',       // Another custom collection
      ],
    },
  },
})
```

### 2. Add Search Fields to Collection

```typescript
// collections/Courses.ts
import { searchFields } from '@bunyaan/asaas/search'

export const Courses: CollectionConfig = {
  slug: 'courses',
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'description', type: 'textarea' },
    { name: 'instructor', type: 'text' },
    { name: 'level', type: 'select', options: ['beginner', 'intermediate', 'advanced'] },
    
    // Add search indexing fields
    ...searchFields,
  ],
  hooks: {
    // Auto-index on save (usually handled by plugin)
    afterChange: [/* search indexing hook */],
  },
}
```

### 3. Configure What Gets Indexed

```typescript
asaasPlugin({
  plugins: {
    search: {
      collections: ['courses'],
      
      beforeSync: async ({ searchDoc, originalDoc, collection }) => {
        if (collection === 'courses') {
          return {
            ...searchDoc,
            // Custom fields to index
            title: originalDoc.title,
            description: originalDoc.description,
            excerpt: originalDoc.description?.substring(0, 160),
            // Custom metadata
            meta: {
              instructor: originalDoc.instructor,
              level: originalDoc.level,
            },
          }
        }
        return searchDoc
      },
    },
  },
})
```

### 4. Search Your Collection

```tsx
import { useSiteSearch } from '@bunyaan/asaas/sdk'

function SearchResults() {
  const { results, search, isLoading } = useSiteSearch({
    collections: ['courses'], // Filter to just courses
  })

  return (
    <div>
      <input onChange={(e) => search(e.target.value)} />
      
      {results.map((result) => (
        <div key={result.id}>
          <h3>{result.title}</h3>
          <span>{result.meta?.instructor}</span>
        </div>
      ))}
    </div>
  )
}
```

---

## Related Items

Asaas includes the [`payload-plugin-related-items`](https://github.com/innovixx/payload-plugin-related-items) plugin by Innovixx for automatic content suggestions based on similarity scoring.

### Display Related Items

```tsx
import { getRelatedItems } from '@bunyaan/asaas/server'

async function ProductPage({ product }) {
  const relatedProducts = await getRelatedItems({
    collection: 'products',
    doc: product,
    limit: 4,
    // Related by category and tags
    relationFields: ['category', 'tags'],
  })

  return (
    <div>
      <h1>{product.title}</h1>
      
      <section>
        <h2>Related Products</h2>
        <div className="grid grid-cols-4 gap-4">
          {relatedProducts.map((related) => (
            <ProductCard key={related.id} product={related} />
          ))}
        </div>
      </section>
    </div>
  )
}
```

### Manual Related Items Field

```typescript
import { relatedItemsField } from '@bunyaan/asaas/fields'

export const Products: CollectionConfig = {
  slug: 'products',
  fields: [
    // ... other fields
    
    // Manual related items selection
    {
      name: 'relatedProducts',
      type: 'relationship',
      relationTo: 'products',
      hasMany: true,
      maxRows: 4,
      filterOptions: ({ id }) => ({
        // Exclude current product
        id: { not_equals: id },
      }),
    },
  ],
}
```

---

## Pagination UI Components

### `PaginationControls`

Standard pagination buttons:

```tsx
<PaginationControls
  currentPage={page}
  totalPages={totalPages}
  onPageChange={setPage}
  showFirstLast={true}  // Show first/last buttons
  siblingCount={1}      // Pages shown beside current
/>
```

### `PaginationPageRange`

Show current range (e.g., "Showing 1-12 of 48"):

```tsx
<PaginationPageRange
  currentPage={page}
  totalPages={totalPages}
  totalDocs={totalDocs}
  limit={12}
/>
// Output: "Showing 1-12 of 48"
```

### `PaginationSkeleton`

Loading skeleton:

```tsx
{isLoading ? (
  <PaginationSkeleton />
) : (
  <PaginationControls {...} />
)}
```

### `PaginatedCollection`

All-in-one wrapper component:

```tsx
<PaginatedCollection
  collection="products"
  limit={12}
  renderItem={(product) => <ProductCard product={product} />}
  renderEmpty={() => <p>No products found</p>}
  gridClassName="grid grid-cols-4 gap-6"
  showSearch
  searchPlaceholder="Search products..."
  filters={[
    { field: 'category', label: 'Category', options: categoryOptions },
  ]}
/>
```

---

## Best Practices

### 1. Reset Page on Filter Change

```typescript
const handleFilterChange = (newFilter: string) => {
  setFilter(newFilter)
  setPage(1) // Important: reset to first page
}
```

### 2. Debounce Search Input

```tsx
<SearchBar
  onSearch={setSearch}
  debounce={300}  // Wait 300ms after typing stops
  instant         // Search as you type (not on submit)
/>
```

### 3. Show Loading States

```tsx
{isLoading ? (
  <div className="grid grid-cols-4 gap-6">
    {[...Array(12)].map((_, i) => (
      <ProductCardSkeleton key={i} />
    ))}
  </div>
) : (
  <div className="grid grid-cols-4 gap-6">
    {items.map(item => <ProductCard key={item.id} product={item} />)}
  </div>
)}
```

### 4. Handle Empty States

```tsx
{items.length === 0 ? (
  <div className="text-center py-12">
    <p className="text-muted-foreground">No products found</p>
    <button onClick={() => { setSearch(''); setCategory(''); }}>
      Clear filters
    </button>
  </div>
) : (
  <ProductGrid items={items} />
)}
```

### 5. Preserve Scroll Position

```tsx
const handlePageChange = (newPage: number) => {
  setPage(newPage)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
```

---

## Related

- [Search Guide](./search.md) — Full-text search configuration
- [E-commerce Guide](./ecommerce.md) — Product listing pagination
- [UI Components](../api/ui-components.md) — Pagination component details

---

[← Back to Feature Guides](../README.md#-feature-guides)
