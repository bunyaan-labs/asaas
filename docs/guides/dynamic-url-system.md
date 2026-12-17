← [Back to Documentation](../README.md)

---

# Dynamic URL System

No page URLs are hardcoded in the ASAAS plugin. All slug values come from the Settings global (Page Slugs tab), so site owners can restructure their URL hierarchy from the admin dashboard without touching code.

## Why No URLs Are Hardcoded

Hardcoding slugs like `/cart` or `/products` forces a code deploy to change URL structure. The Settings global approach means:

- Site owners control their own URL structure
- Multiple sites with different URL conventions can share the same plugin codebase
- URL changes do not require code changes or rebuilds

## Settings Global — Page Slugs Tab

The following slug fields are configurable in the Settings global under the Page Slugs tab:

| Field | Default meaning |
|-------|----------------|
| `cartSlug` | URL segment for the cart page |
| `checkoutSlug` | URL segment for the checkout page |
| `accountSlug` | URL segment for the account dashboard |
| `ordersSlug` | URL segment under account for orders |
| `addressesSlug` | URL segment under account for addresses |
| `notificationsSlug` | URL segment under account for notifications |
| `bookingsSlug` | URL segment under account for bookings |
| `favouritesSlug` | URL segment under account for favourites/wishlist |
| `reviewsSlug` | URL segment under account for reviews |
| `postsSlug` | URL segment for the posts listing page |
| `productsSlug` | URL segment for the products listing page |
| `servicesSlug` | URL segment for the services listing page |
| `searchSlug` | URL segment for the search results page |
| `newsletterUnsubscribeSlug` | URL segment for the newsletter unsubscribe page |
| `loginSlug` | URL segment for the login page |

## Server-Side API

Use these in Server Components and Route Handlers. Both are `async` and read from the Settings global:

```typescript
import { getPageUrls, getPageUrl } from '@bunyaan/asaas'

// Get all URLs at once
const urls = await getPageUrls()
const cartUrl = urls.cart       // e.g. '/cart'
const postsUrl = urls.posts     // e.g. '/blog'

// Get a single URL by key
const cartUrl = await getPageUrl('cart')
```

`getPageUrls` caches the result for the lifetime of the request. Call `invalidatePageUrlsCache()` if you need to force a refresh (e.g. after updating Settings in a Route Handler).

## Client-Side API

Use these in Client Components. They require `PageUrlsProvider` to be present in the layout (see below):

```typescript
import { usePageUrl, usePageUrls } from '@bunyaan/asaas'

// Single URL
const cartUrl = usePageUrl('cart')

// All URLs
const { products, posts } = usePageUrls()
```

## Full List of `PageUrls` Keys

From `plugins/asaas/src/core/services/pageUrls.service.ts`:

`home`, `signIn`, `cart`, `checkout`, `account`, `accountOrders`, `accountAddresses`, `accountNotifications`, `accountBookings`, `accountFavourites`, `accountReviews`, `posts`, `products`, `services`, `search`, `newsletterUnsubscribe`

## Setting Up `PageUrlsProvider`

Add the provider once to your root layout. It pre-fetches all URLs server-side and injects them into React context for all client components:

```tsx
import { PageUrlsProvider } from '@bunyaan/asaas'

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html>
      <body>
        <PageUrlsProvider>{children}</PageUrlsProvider>
      </body>
    </html>
  )
}
```

## Example — Linking to the Cart in a Client Component

```tsx
'use client'
import { usePageUrl } from '@bunyaan/asaas'

export function CartLink() {
  const cartUrl = usePageUrl('cart')
  return <a href={cartUrl}>View Cart</a>
}
```

## Example — Building a Product URL in a Server Component

```tsx
import { getPageUrl } from '@bunyaan/asaas'

interface Product {
  slug: string
  title: string
}

export async function ProductLink({ product }: { product: Product }) {
  const productsBase = await getPageUrl('products')
  const productUrl = `${productsBase}/${product.slug}`
  return <a href={productUrl}>{product.title}</a>
}
```

---

← [Back to Documentation](../README.md)
