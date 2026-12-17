[← Back to Feature Guides](../README.md#-feature-guides)

---

# Pages & Routing

Understand how Asaas handles CMS pages and dynamic routing.

---

## Powered by Payload CMS

Asaas pages are built on Payload's collections with additional plugins:
- **[`@payloadcms/plugin-seo`](https://payloadcms.com/docs/plugins/seo)**: Meta title, description, OG image fields
- **[`@payloadcms/plugin-nested-docs`](https://payloadcms.com/docs/plugins/nested-docs)**: Hierarchical pages with breadcrumbs
- **[`@payloadcms/plugin-redirects`](https://payloadcms.com/docs/plugins/redirects)**: URL redirect management

---

## What's Included Out-of-the-Box

Asaas uses a database-first approach where all pages live in the CMS:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **CMS Pages** | Create pages in admin, no code needed | Admin → Pages |
| **Dynamic Routing** | `[...slug]` catch-all serves all pages | Automatic |
| **Page Templates** | Reusable layouts for products, services, posts | Admin → Page Templates |
| **SEO Fields** | Meta title, description, image per page | Built-in fields |
| **Page Slugs** | Configure URLs for cart, checkout, account | Admin → Website Settings |
| **Draft/Published** | Preview drafts before publishing | Status field |
| **Auto Sitemap** | Generates sitemaps for all pages | `/sitemap.xml` |
| **URL Helpers** | `usePageUrls()` / `getPageUrls()` for links | Client + Server |
| **Localized URLs** | Pages available in all configured locales | Automatic |

**To configure:** Admin → Globals → Website Settings → Page Slugs & Auth

**To extend:** Create Next.js route files in `src/app/(frontend)/` for custom server logic

**To access URLs:** Use `usePageUrls()` (client) or `getPageUrls()` (server) instead of hardcoding

## Database-First Pages

In Asaas, all pages are stored in the database and rendered dynamically. No manual Next.js route files needed for content pages.

## How It Works

```
User visits /about
        ↓
[...slug] catch-all route
        ↓
Looks up "about" in Pages collection
        ↓
Renders page with its blocks
```

## Page Collections

### Pages

General-purpose pages with customizable block layouts:

- `/` — Home
- `/about` — About Us
- `/contact` — Contact
- `/cart` — Shopping Cart
- `/checkout` — Checkout
- `/account` — User Dashboard

### Page Templates

Templates for collection items (products, services, posts):

- `/products/[slug]` — Product detail template
- `/services/[slug]` — Service detail template
- `/posts/[slug]` — Blog post template

## Creating Pages in Admin

1. Go to `/admin` → **Collections** → **Pages**
2. Click **Create New**
3. Fill in:
   - **Title**: Page title
   - **Slug**: URL path (e.g., `about`)
   - **Layout**: Add blocks to build the page
   - **SEO**: Meta title, description, image
4. Set **Status** to **Published**
5. Save

The page is immediately accessible at `/{slug}`.

## Page Slugs Configuration

Special pages (cart, checkout, account) are configured in Website Settings:

1. Go to `/admin` → **Globals** → **Website Settings**
2. Click **Page Slugs & Auth** tab
3. Map features to page slugs:

| Feature | Setting | Default Slug |
|---------|---------|--------------|
| Cart | `cartSlug` | `cart` |
| Checkout | `checkoutSlug` | `checkout` |
| Account | `accountSlug` | `account` |
| Login | `loginSlug` | `login` |
| Signup | `signupSlug` | `signup` |

## Accessing Page URLs in Code

### Client Components

```tsx
'use client'
import { usePageUrls } from '@bunyaan/asaas/providers'

function Navigation() {
  const urls = usePageUrls()
  
  return (
    <nav>
      <a href={urls.cart}>Cart</a>
      <a href={urls.account}>My Account</a>
      <a href={urls.login}>Login</a>
    </nav>
  )
}
```

### Server Components

```tsx
import { getPageUrls } from '@bunyaan/asaas/core'

async function Footer() {
  const urls = await getPageUrls()
  
  return (
    <footer>
      <a href={urls.contact}>Contact</a>
    </footer>
  )
}
```

## Page Templates

For collection detail pages (product, service, post), use Page Templates:

1. Go to `/admin` → **Collections** → **Page Templates**
2. Create template for target collection (e.g., `services`)
3. Add blocks for the detail layout
4. The template applies to all items in that collection

### Template Blocks

Templates can include special blocks that inject collection data:

- `SingleProductBlock` — Product details, variants, add to cart
- `SingleServiceBlock` — Service details, booking button
- `SinglePostBlock` — Post content, author, date

## Custom Routes (Escape Hatch)

For pages that need custom server logic, create Next.js route files:

```tsx
// src/app/(frontend)/custom-page/page.tsx
export default async function CustomPage() {
  // Custom server logic here
  return <div>Custom content</div>
}
```

**Note**: This bypasses the CMS. Use sparingly.

## Page Status

Pages have a status field:

| Status | Behavior |
|--------|----------|
| **Published** | Visible to all visitors |
| **Draft** | Only visible in preview mode |

## SEO

Each page has SEO fields:

- **Meta Title**: Browser tab title
- **Meta Description**: Search result snippet
- **Meta Image**: Social sharing image

Access in components:

```tsx
import { usePageDocument } from '@bunyaan/asaas/views'

function PageHead() {
  const { meta } = usePageDocument()
  // meta.title, meta.description, meta.image
}
```

## Sitemap

Asaas auto-generates sitemaps for all published pages:

- `/sitemap.xml` — Main sitemap index
- `/pages-sitemap.xml` — All CMS pages
- `/posts-sitemap.xml` — Blog posts

## Best Practices

1. **Use CMS pages**: Avoid creating Next.js route files for content
2. **Set meaningful slugs**: Use descriptive, URL-friendly slugs
3. **Configure page slugs**: Map special features in Website Settings
4. **Fill SEO fields**: Every page should have meta title and description
5. **Publish when ready**: Keep drafts for work-in-progress

## Related

- [Blocks Guide](./blocks.md) — Building page content
- [SEO section in deployment](../getting-started/04-deployment.md)

---

[← Back to Feature Guides](../README.md#-feature-guides)
