[← Back to Feature Guides](../README.md#-feature-guides)

---

# Search

Implement site-wide search in your Asaas application.

---

## Powered by Payload Search Plugin

Asaas search is built on the official [`@payloadcms/plugin-search`](https://payloadcms.com/docs/plugins/search), which provides:

- **Automatic indexing**: Content indexed on create/update/delete
- **Multi-collection search**: Query across pages, products, posts, services
- **Weighted results**: Configure field importance for relevance ranking
- **Customizable sync**: Transform documents before indexing

---

## Out-of-the-Box Search

**Asaas provides full-text search with zero coding required.**

Everything is pre-built and works immediately:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Full-Text Search** | Search across pages, products, services, posts | Built-in |
| **Search Bar Component** | Ready-to-use header search input | Built-in component |
| **Search Results Page** | Pre-built `/search` page with filtering | Built-in |
| **Auto-Indexing** | Content indexed automatically on save | Built-in |
| **Weighted Results** | Title matches rank higher than body | Built-in |
| **Collection Filtering** | Filter by products, services, posts, etc. | Built-in |

**Indexed by default**: Pages, Products, Services, Blog Posts.

**To configure**: Admin → adjust search settings, or customize indexed collections in code.

**To extend**: Add custom collections to search index, customize result ranking, or build custom search UI.

**To disable**: Set `plugins.search: false` in plugin options.

---

## Overview

Asaas includes a search system that indexes:
- Pages
- Products
- Services
- Blog posts
- Other searchable collections

## Built-in Components

### SearchBar

Add search to your header:

```tsx
import { SearchBar } from '@bunyaan/asaas/ui'

function Header() {
  return (
    <header>
      <SearchBar placeholder="Search..." />
    </header>
  )
}
```

### Search Page

The search results page is included at `/search`. Customize the page in admin:

1. Go to `/admin` → **Collections** → **Pages**
2. Edit the "Search" page
3. Configure the SearchResultsBlock

## Search in Code

### Perform Search

```tsx
'use client'
import { useSiteSearch } from '@bunyaan/asaas/sdk'

function SearchComponent() {
  const { results, search, isLoading } = useSiteSearch()
  
  return (
    <div>
      <input
        onChange={(e) => search(e.target.value)}
        placeholder="Search..."
      />
      
      {isLoading && <span>Searching...</span>}
      
      {results.map(item => (
        <a key={item.id} href={item.url}>
          {item.title}
        </a>
      ))}
    </div>
  )
}
```

### Server-Side Search

```typescript
import { performSearchAction } from '@bunyaan/asaas/search'

const results = await performSearchAction({
  query: 'consultation',
  limit: 10,
})
```

## Searchable Collections

By default, these collections are indexed:
- `pages`
- `products`
- `services`
- `posts`

### Add Custom Collection to Search

```typescript
// payload.config.ts
import { asaasSearchFields, beforeSyncWithSearch } from '@bunyaan/asaas/search'

asaasPlugin({
  plugins: {
    search: {
      collections: ['pages', 'products', 'services', 'posts', 'courses'],
      beforeSync: beforeSyncWithSearch,
    },
  },
})
```

### Custom Search Fields

Add searchable fields to your collection:

```typescript
import { searchFields } from '@bunyaan/asaas/search'

const Courses = {
  slug: 'courses',
  fields: [
    { name: 'title', type: 'text' },
    { name: 'description', type: 'textarea' },
    ...searchFields, // Adds indexed search fields
  ],
}
```

## Search Index

The search index updates automatically when:
- Documents are created
- Documents are updated
- Documents are deleted

### Manual Reindex

If needed, rebuild the index:

```bash
pnpm payload search:reindex
```

## Filtering Results

### By Collection

```tsx
const { results } = useSiteSearch({
  collections: ['products', 'services'],
})
```

### By Category

```tsx
const { results } = useSiteSearch({
  category: 'electronics',
})
```

## Search Results Display

```tsx
import { SearchResultCard } from '@bunyaan/asaas/search'

function SearchResults({ results }) {
  return (
    <div className="space-y-4">
      {results.map(result => (
        <SearchResultCard key={result.id} result={result} />
      ))}
    </div>
  )
}
```

### Custom Result Card

```tsx
function CustomResultCard({ result }) {
  return (
    <a href={result.url} className="block p-4 bg-card rounded-lg">
      {result.image && (
        <img src={result.image.url} alt="" className="w-16 h-16" />
      )}
      <h3 className="font-semibold">{result.title}</h3>
      <p className="text-muted-foreground text-sm">{result.excerpt}</p>
      <span className="text-xs text-primary">{result.collection}</span>
    </a>
  )
}
```

## Highlighting Matches

```tsx
import { HighlightText } from '@bunyaan/asaas/search'

function Result({ result, query }) {
  return (
    <div>
      <HighlightText text={result.title} query={query} />
    </div>
  )
}
```

## Search Analytics

Track what users search for:

```typescript
import { trackSearch } from '@bunyaan/asaas/analytics'

// Called automatically by SearchBar
trackSearch({
  query: 'consultation',
  resultsCount: 5,
})
```

View search analytics in admin dashboard.

## Best Practices

1. **Index important fields**: Title, description, tags
2. **Keep index updated**: Auto-sync is usually sufficient
3. **Use categories**: Help users filter results
4. **Show relevant info**: Thumbnails, excerpts, collection type
5. **Handle empty states**: "No results found" with suggestions

## Customization

### Custom Search Logic

Override the search algorithm:

```typescript
asaasPlugin({
  plugins: {
    search: {
      beforeSync: async ({ searchDoc, originalDoc }) => {
        // Customize how documents are indexed
        return {
          ...searchDoc,
          customField: originalDoc.specialData,
        }
      },
    },
  },
})
```

### Search Weights

Prioritize certain fields:

```typescript
// In search configuration
{
  fields: {
    title: { weight: 10 },
    description: { weight: 5 },
    tags: { weight: 3 },
  }
}
```

## Related

- [Pages Guide](./pages-routing.md) — Search results page
- [E-commerce Guide](./ecommerce.md) — Product search
- [Pagination & Search Guide](./pagination-and-search.md) — Advanced search patterns
- [Plugin Ecosystem Guide](./plugins.md) — All bundled plugins

---

[← Back to Feature Guides](../README.md#-feature-guides)
