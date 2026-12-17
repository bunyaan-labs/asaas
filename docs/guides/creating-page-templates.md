← [Back to Documentation](../README.md)

---

# Creating Page Templates

Page templates let you define the layout for dynamic collection pages (products, posts, services, or any custom collection) entirely from the Payload admin, without code changes.

## What Page Templates Are

A page template is a document in the `page-templates` Payload collection. It has a `layout` field (the same block-based layout as Pages) plus metadata fields that tell the system which collection it applies to and how to match documents.

When a visitor hits a URL like `/products/my-widget`, the catch-all router looks up the matching template for the `products` collection and the target document. It then renders the template's layout blocks, passing the product record as the `document` prop to every block.

## Architecture Flow

```
AsaasCatchAllPage
  │
  └─ resolvePageTemplate({ collectionSlug: 'products', slugValue: 'my-widget' })
       │
       └─ Returns { template, document: product }
            │
            └─ SinglePage({ page: template, document: product })
                 │
                 └─ RenderBlocks({ blocks: template.layout, document: product })
                      │
                      └─ Each Block receives document={product} as a prop
```

## The `collectionSlug` Field

Specifies which Payload collection this template applies to. Set it to the collection's slug — for example:

- `products` — matches all product pages
- `posts` — matches all post pages
- `services` — matches all service pages
- Any custom collection slug you've defined in Payload

## The `onSlug` Field

Specifies which field in the target collection document holds the URL identifier. The resolver queries `collectionSlug` looking for a document where `onSlug = slugValue`.

- Leave it empty or unset to match by `id`
- Set to `slug` for posts and products (most common)
- Set to any field name that holds the URL-safe identifier

## The `isDefault` Field

When `isDefault: true`, this template is used for any document in the collection that doesn't have a specific template assigned. During resolution, `isDefault: true` templates are evaluated first.

Use `isDefault: true` as the catch-all template for a collection. You can create a more specific template (without `isDefault`) and use a custom field to link individual documents to it.

## Practical Example — "Featured Product" Template

In the Payload admin, create a new entry in `Page Templates`:

| Field | Value |
|-------|-------|
| Title | Featured Product |
| collectionSlug | `products` |
| onSlug | `slug` |
| isDefault | `true` |
| Layout | `[singleProductHero, featuredProducts]` |

With this template, every product URL (`/products/<slug>`) will render the `singleProductHero` block followed by `featuredProducts`, and both blocks will receive the matched product as the `document` prop.

## What Happens Without a Template

If no template matches the given `collectionSlug` and `slugValue`, `resolvePageTemplate` returns `null` and the catch-all page calls Next.js `notFound()`. This returns a 404. There is no fallback view.

## Resolver Rules

From `plugins/asaas/src/core/services/resolvePageTemplate.service.ts`:

1. Checks the `page-templates` collection for templates matching `collectionSlug`
2. Templates with `isDefault: true` are prioritized first in the query
3. Uses `template.onSlug` (e.g. `'slug'`, `'title'`) to look up the matching document, or falls back to `'id'` if `onSlug` is not set
4. Queries the target collection respecting Payload access control — unpublished documents will not match if the visitor is unauthenticated
5. Returns `{ template, document }` ready for `RenderBlocks` injection

---

← [Back to Documentation](../README.md)
