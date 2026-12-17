# Plugin Ecosystem Guide

[← Back to Feature Guides](../README.md#-feature-guides)

Asaas bundles and pre-configures a comprehensive ecosystem of plugins, eliminating the need for manual installation, wiring, or configuration. This guide covers how to access, configure, and customize each plugin.

## What's Included Out-of-the-Box

Asaas bundles 25+ plugins, all pre-configured and ready to use:

| Category | Plugins | Configuration |
|----------|---------|---------------|
| **Official Payload** | SEO, Form Builder, Nested Docs, Search, Redirects, Scheduled Publish | Partial override or transform callback |
| **Third-Party** | Lexical Rich Text, Vercel Blob Adapter | Auto-configured |
| **Bunyaan Ecosystem** | Realtime, Passkeys, Mobile Auth, Cache, MCP | `plugins: { ... }` |
| **Core Modules** | Payments, Analytics, Reservations, E-commerce, Accounts, Content, Theme | `modules: { ... }` |

**Three configuration paradigms:**
```typescript
plugins: { seo: false }                        // 1. Disable entirely
plugins: { seo: { generateTitle: myFn } }      // 2. Partial override (merged)
plugins: { seo: (defaults) => ({ ... }) }      // 3. Transform callback (full control)
```

**To configure:** Set options in `asaasPlugin({ plugins: {...}, modules: {...} })`

**To extend:** Add your own Payload plugins alongside Asaas plugins

**To disable:** Set any plugin to `false` in the config

---

## Plugin Architecture

Asaas organizes plugins into four categories:

1. **Official Payload Plugins** — First-party plugins from the Payload CMS team
2. **Third-Party Plugins** — Community plugins integrated by Asaas
3. **Bunyaan Ecosystem Plugins** — Companion `@bunyaan/*` plugins
4. **Core Asaas Modules** — Built-in subsystems (payments, analytics, reservations, etc.)

All plugins support the **Three Configuration Paradigms**:

```typescript
// 1. Disable entirely
plugins: { seo: false }

// 2. Partial override (deep-merged with Asaas defaults)
plugins: { seo: { generateTitle: myTitleFn } }

// 3. Transform callback (full control)
plugins: { seo: (defaults) => ({ ...defaults, generateURL: myUrlFn }) }
```

---

## Official Payload Plugins

These plugins come from the `@payloadcms/*` package family and are pre-wired with sensible defaults.

### SEO Plugin (`@payloadcms/plugin-seo`)

Adds SEO fields to pages and posts.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `generateTitle` | `function` | Auto from doc title | Generate meta title |
| `generateURL` | `function` | From slug | Generate canonical URL |
| `uploadsCollection` | `string` | `'page-media'` | Collection for OG images |

```typescript
asaasPlugin({
  plugins: {
    seo: {
      generateTitle: ({ doc }) => `${doc.title} | My Site`,
      generateURL: ({ doc }) => `https://mysite.com/${doc.slug}`,
    },
  },
})
```

**Access in code:**
```typescript
import { seoField, seoTab, seoFields } from '@bunyaan/asaas/fields'

// Add SEO tab to a custom collection
fields: [
  // ... your fields
  seoTab(), // Adds title, description, image fields in a tab
]
```

---

### Redirects Plugin (`@payloadcms/plugin-redirects`)

Manage URL redirects from the admin panel.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `collections` | `string[]` | `['pages', 'posts']` | Collections with redirectable URLs |
| `overrides` | `object` | RBAC access rules | Collection config overrides |

```typescript
asaasPlugin({
  plugins: {
    redirects: {
      collections: ['pages', 'posts', 'products'],
    },
  },
})

// Or extend with extra collections
asaasPlugin({
  plugins: {
    redirects: {
      extraCollections: ['custom-pages'],
    },
  },
})
```

**Access redirects:**
```typescript
// Automatic: handled by AsaasCatchAllPage
// Manual: query the 'redirects' collection
const redirect = await payload.find({
  collection: 'redirects',
  where: { from: { equals: '/old-url' } },
})
```

---

### Nested Docs Plugin (`@payloadcms/plugin-nested-docs`)

Enables hierarchical document structures with breadcrumbs.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `collections` | `string[]` | `['categories']` | Collections with parent/child hierarchy |
| `generateURL` | `function` | Slug concatenation | Generate hierarchical URLs |

```typescript
asaasPlugin({
  plugins: {
    nestedDocs: {
      collections: ['categories', 'pages'],
      generateURL: (docs) => docs.reduce((url, doc) => `${url}/${doc.slug}`, ''),
    },
  },
})
```

**Access in code:**
```typescript
import { parentField, breadcrumbsField } from '@bunyaan/asaas/fields'

// Add hierarchy to a custom collection
fields: [
  parentField({ relationTo: 'categories' }),
  breadcrumbsField(),
]
```

---

### Form Builder Plugin (`@payloadcms/plugin-form-builder`)

Build forms in the admin panel with field types and submission handling.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `fields` | `object` | All types enabled | Configure field types |
| `formOverrides` | `object` | RBAC + localization | Forms collection overrides |
| `formSubmissionOverrides` | `object` | RBAC access | Submissions collection overrides |

```typescript
asaasPlugin({
  plugins: {
    formBuilder: {
      fields: {
        payment: false, // Disable payment fields
        date: {
          fields: [
            { name: 'name', type: 'text', required: true },
            { name: 'label', type: 'text', required: true },
          ],
        },
      },
    },
  },
})
```

**Render forms:**
```typescript
import { FormBlock } from '@bunyaan/asaas/blocks'

// Forms are rendered via blocks - add FormBlock to your page layout
```

---

### Search Plugin (`@payloadcms/plugin-search`)

Index and search content across collections.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `collections` | `string[]` | `['pages', 'posts', 'products', 'services']` | Collections to index |
| `beforeSync` | `function` | Asaas enhanced sync | Pre-process before indexing |
| `searchOverrides` | `object` | Extended fields | Search results collection overrides |

```typescript
asaasPlugin({
  plugins: {
    search: {
      collections: ['pages', 'posts', 'products', 'services', 'courses'],
    },
  },
})

// Or extend with extra collections
asaasPlugin({
  plugins: {
    search: {
      extraCollections: ['courses', 'events'],
    },
  },
})
```

**Access search:**
```typescript
// Client-side
import { useSearch } from '@bunyaan/asaas/views'
const { results, search, isLoading } = useSearch()

// Server-side
const results = await payload.find({
  collection: 'search',
  where: { title: { contains: query } },
})
```

---

### S3 Storage Plugin (`@payloadcms/storage-s3`)

Store uploads in S3-compatible storage (AWS S3, Cloudflare R2, MinIO).

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enabled` | `boolean` | Auto from env vars | Enable S3 storage |
| `bucket` | `string` | `S3_BUCKET_NAME` | S3 bucket name |
| `collections` | `object` | All media collections | Per-collection config |

**Environment variables:**
```env
S3_BUCKET_NAME=my-bucket
S3_ENDPOINT=https://s3.amazonaws.com
S3_ACCESS_KEY=AKIAIOSFODNN7EXAMPLE
S3_SECRET_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
S3_REGION=us-east-1
NEXT_PUBLIC_S3_URL=https://my-bucket.s3.amazonaws.com
```

```typescript
asaasPlugin({
  plugins: {
    s3Storage: {
      collections: {
        'page-media': {
          prefix: 'uploads/pages/',
          disableLocalStorage: true,
        },
        'product-media': {
          prefix: 'uploads/products/',
        },
      },
    },
  },
})

// Or extend with extra collections
asaasPlugin({
  plugins: {
    s3Storage: {
      extraCollections: {
        'my-uploads': {
          prefix: 'custom/',
          disableLocalStorage: true,
        },
      },
    },
  },
})
```

**Helper for custom upload collections:**
```typescript
import { createS3CollectionConfig, getS3FileURL } from '@bunyaan/asaas'

// Apply to your upload collection
const myUploadConfig = createS3CollectionConfig('my-uploads', {
  prefix: 'custom/',
  disableLocalStorage: true,
})
```

---

### Stripe Plugin (`@payloadcms/plugin-stripe`)

Core Stripe integration for payment processing.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `stripeSecretKey` | `string` | `STRIPE_SECRET_KEY` | Stripe API key |
| `isTestKey` | `boolean` | Auto-detected | Whether using test keys |
| `logs` | `boolean` | `false` | Enable Stripe logging |

```typescript
asaasPlugin({
  plugins: {
    stripe: {
      stripeSecretKey: process.env.STRIPE_SECRET_KEY,
      logs: process.env.NODE_ENV === 'development',
    },
  },
})
```

> **Note:** For higher-level payment configuration (gateways, checkout, subscriptions), use the `modules.payments` option instead.

---

### eCommerce Plugin (`@payloadcms/plugin-ecommerce`)

Products, variants, orders, carts, and checkout infrastructure.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `customers.slug` | `string` | `'users'` | Customer collection |
| `currencies` | `object` | Asaas 31 currencies | Currency configuration |
| `inventory` | `boolean` | `true` | Enable inventory tracking |

```typescript
asaasPlugin({
  defaultCurrency: 'USD',
  modules: {
    ecommerce: {
      // Enable additional features
      inventory: true,
    },
  },
  plugins: {
    ecommerce: (defaults) => ({
      ...defaults,
      products: {
        ...defaults.products,
        // Custom product configuration
      },
    }),
  },
})
```

> **Note:** Most eCommerce configuration is done through `modules.ecommerce` and `defaultCurrency`. Direct plugin configuration is for advanced overrides.

---

### Import/Export Plugin (`@payloadcms/plugin-import-export`)

Export and import collection data as CSV/JSON.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `collections` | `string[]` | All collections | Collections with import/export |
| `excludeCollections` | `string[]` | `[]` | Collections to exclude |

```typescript
asaasPlugin({
  plugins: {
    importExport: {
      excludeCollections: ['sessions', 'analytics'],
    },
  },
})
```

---

### Sentry Plugin (`@payloadcms/plugin-sentry`)

Error tracking and monitoring with Sentry.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `dsn` | `string` | `SENTRY_DSN` env | Sentry DSN |
| `Sentry` | `object` | Auto-import | Sentry SDK instance |

```typescript
// Auto-enabled when SENTRY_DSN or NEXT_PUBLIC_SENTRY_DSN is set
// Or configure manually:
asaasPlugin({
  plugins: {
    sentry: {
      dsn: process.env.SENTRY_DSN,
    },
  },
})

// Disable:
asaasPlugin({
  plugins: {
    sentry: false,
  },
})
```

---

### MCP Plugin (`@payloadcms/plugin-mcp`)

Model Context Protocol for AI agent integration.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| (auto-configured) | — | Read-only find tools | Exposes safe read operations |

```typescript
// Enabled by default with safe read-only operations
// Disable:
asaasPlugin({
  plugins: {
    mcp: false,
  },
})
```

---

## Third-Party Plugins

### Better Auth (`@delmaredigital/payload-better-auth`)

Modern authentication with OAuth, passkeys, 2FA, and more.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `autoRegisterEndpoints` | `boolean` | `false` | Auto-register auth routes |
| `admin.loginViewComponent` | `string` | Asaas login | Custom login view |
| `createAuth` | `function` | Asaas config | Auth instance factory |

```typescript
asaasPlugin({
  plugins: {
    betterAuth: {
      // Extend the default configuration
    },
    betterAuthCollections: {
      // Customize auth-related collections
      firstUserAdmin: {
        adminRole: 'admin',
        defaultRole: 'member',
        roleField: 'role',
      },
    },
  },
})
```

**Environment variables:**
```env
BETTER_AUTH_SECRET=your-secret-key
BETTER_AUTH_URL=https://your-domain.com
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

**Access in code:**
```typescript
// Client-side
import { useSession, signIn, signOut } from '@bunyaan/asaas/auth'
const { data: session, isPending } = useSession()

// Server-side
import { getSession } from '@bunyaan/asaas/auth'
const session = await getSession()
```

---

### Payload Reserve (`payload-reserve`)

Service booking and appointment scheduling.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| (via `modules.reservations`) | — | Full booking system | Services, specialists, slots |

```typescript
asaasPlugin({
  modules: {
    reservations: true, // Enable the reservations module
  },
  plugins: {
    reservations: {
      // Advanced overrides (rarely needed)
    },
  },
})
```

**Access booking:**
```typescript
// Server actions
import {
  getPublicSlotsAction,
  finalizeBookingAction,
  userCancelBookingAction,
  userRescheduleBookingAction,
} from '@bunyaan/asaas/reservations'

// Booking wizard block
// Add BookingWizardBlock to your page layout
```

---

### Payload Related Items (`payload-plugin-related-items`)

Automatically suggest related content based on similarity.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `collections` | `object` | `posts`, `products` | Collections with related items |
| `fields` | `array` | Title, keywords | Fields to analyze |
| `recency` | `object` | Configurable | Weight recent items higher |

```typescript
asaasPlugin({
  plugins: {
    relatedItems: {
      collections: {
        posts: {
          fields: [{ name: 'keywords', weight: 1 }],
          recency: { field: 'publishedAt', halfLifeDays: 60 },
        },
        products: {
          fields: [
            { name: 'title', weight: 2 },
            { name: 'shortDescription', weight: 1.5 },
            { name: 'categories', weight: 2 },
          ],
          recency: { field: 'updatedAt', halfLifeDays: 90 },
        },
        // Add custom collections
        courses: {
          fields: [
            { name: 'title', weight: 2 },
            { name: 'description', weight: 1 },
          ],
        },
      },
    },
  },
})
```

---

## Bunyaan Ecosystem Plugins

These companion plugins extend Asaas with specialized features.

### Categorization (`@bunyaan/payload-categorization`)

Hierarchical categories and tags for content organization.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enableCategories` | `boolean` | `true` | Enable categories |
| `enableTags` | `boolean` | `true` | Enable tags |

```typescript
asaasPlugin({
  plugins: {
    categorization: {
      // Customize category/tag behavior
    },
  },
})
```

**Access in code:**
```typescript
import { categoryField, tagField, categoryFieldWithRoot } from '@bunyaan/asaas/fields'

// Add to your collection
fields: [
  categoryField({ rootSlug: 'products', hasMany: true }),
  tagField({ hasMany: true }),
]
```

---

### Frontend Editor (`@bunyaan/payload-frontend-editor`)

Inline visual editing for authorized users.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enabled` | `boolean` | `true` | Enable frontend editing |

```typescript
asaasPlugin({
  plugins: {
    frontendEditor: {
      // Configuration
    },
  },
})
```

**Access in code:**
```typescript
import { EditableText, EditableImage, useFrontendEdit } from '@bunyaan/asaas/frontend-editor'
import { editableImageField } from '@bunyaan/asaas/fields'

// In your block component
const { isEditing, canEdit } = useFrontendEdit()

return (
  <EditableText
    path="hero.title"
    value={title}
    multiline={false}
  />
)
```

---

### Gamification (`@bunyaan/payload-gamification`)

Badges, points, achievements, and user progress tracking.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enableBadges` | `boolean` | `true` | Enable badge system |
| `enablePoints` | `boolean` | `true` | Enable points system |

```typescript
asaasPlugin({
  plugins: {
    gamification: {
      // Customize gamification behavior
    },
  },
})
```

**Access in code:**
```typescript
import { useBadges, usePoints, useAchievements } from '@bunyaan/asaas/gamifications'
```

---

### Marketing (`@bunyaan/payload-marketing`)

Newsletters, announcements, and subscriber management.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enableNewsletters` | `boolean` | `true` | Enable newsletter system |
| `enableAnnouncements` | `boolean` | `true` | Enable announcements |

```typescript
asaasPlugin({
  plugins: {
    marketing: {
      // Customize marketing features
    },
  },
})
```

**Access in code:**
```typescript
import { useAnnouncements, useNewsletter } from '@bunyaan/asaas/marketing'
```

---

### Social (`@bunyaan/payload-social`)

Likes, ratings, reviews, shares, and testimonials.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `collections` | `object` | `posts`, `products`, `services` | Collections with social features |
| `reviewModeration` | `boolean` | `true` | Require admin approval |
| `enableReviewReactions` | `boolean` | `false` | Like/dislike on reviews |
| `rating` | `object` | 5-star, step 1 | Rating configuration |

```typescript
asaasPlugin({
  plugins: {
    social: {
      collections: {
        posts: { likes: true, ratings: true, reviews: true },
        products: { likes: true, ratings: true, reviews: true, shares: true },
        courses: { likes: true, ratings: true, reviews: true }, // Add custom
      },
      reviewModeration: true,
      rating: { max: 5, step: 0.5, icon: 'star' },
      callbacks: {
        onReviewSubmitted: async ({ req, review }) => {
          // Award XP, send notification, etc.
        },
      },
    },
  },
})
```

**Access in code:**
```typescript
import { useLikes, useRatings, useReviews, useShares } from '@bunyaan/asaas/social'
import { defineSocialCollection } from '@bunyaan/asaas/plugins'
```

---

### Realtime (`@bunyaan/payload-realtime`)

WebSocket events and real-time updates.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enabled` | `boolean` | `true` | Enable realtime features |

```typescript
asaasPlugin({
  plugins: {
    realtime: {
      // Customize realtime behavior
    },
  },
})
```

**Access in code:**
```typescript
import { useRealtime, useRealtimeSubscription } from '@bunyaan/asaas/realtime'
```

---

### AI (`@bunyaan/payload-ai`)

AI content generation and copilot features.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enabled` | `boolean` | `true` | Enable AI features |
| `dataAccess` | `object` | Safe defaults | AI-accessible collections |

```typescript
asaasPlugin({
  plugins: {
    ai: {
      dataAccess: {
        collections: {
          pages: { access: 'read', description: 'CMS pages' },
          posts: { access: 'read', description: 'Blog posts' },
        },
      },
    },
  },
})
```

---

### Multisites (`@bunyaan/payload-multisites`)

Multi-tenant fleet control plane (opt-in).

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `role` | `'hub' \| 'agent' \| 'both'` | — | Instance role |
| `enabled` | `boolean` | `false` | Must explicitly enable |

```typescript
// Hub instance
asaasPlugin({
  plugins: {
    multisites: {
      role: 'hub',
      // Hub configuration
    },
  },
})

// Agent instance
asaasPlugin({
  plugins: {
    multisites: {
      role: 'agent',
      hubUrl: 'https://hub.example.com',
    },
  },
})
```

---

## Complete Plugin Reference

| Category | Plugin | Package | Key |
|----------|--------|---------|-----|
| **Official Payload** | SEO | `@payloadcms/plugin-seo` | `plugins.seo` |
| | Redirects | `@payloadcms/plugin-redirects` | `plugins.redirects` |
| | Nested Docs | `@payloadcms/plugin-nested-docs` | `plugins.nestedDocs` |
| | Form Builder | `@payloadcms/plugin-form-builder` | `plugins.formBuilder` |
| | Search | `@payloadcms/plugin-search` | `plugins.search` |
| | S3 Storage | `@payloadcms/storage-s3` | `plugins.s3Storage` |
| | Stripe | `@payloadcms/plugin-stripe` | `plugins.stripe` |
| | eCommerce | `@payloadcms/plugin-ecommerce` | `plugins.ecommerce` |
| | Import/Export | `@payloadcms/plugin-import-export` | `plugins.importExport` |
| | Sentry | `@payloadcms/plugin-sentry` | `plugins.sentry` |
| | MCP | `@payloadcms/plugin-mcp` | `plugins.mcp` |
| **Third-Party** | Better Auth | `@delmaredigital/payload-better-auth` | `plugins.betterAuth` |
| | Reserve | `payload-reserve` | `plugins.reservations` |
| | Related Items | `payload-plugin-related-items` | `plugins.relatedItems` |
| **Bunyaan Ecosystem** | Categorization | `@bunyaan/payload-categorization` | `plugins.categorization` |
| | Frontend Editor | `@bunyaan/payload-frontend-editor` | `plugins.frontendEditor` |
| | Gamification | `@bunyaan/payload-gamification` | `plugins.gamification` |
| | Marketing | `@bunyaan/payload-marketing` | `plugins.marketing` |
| | Social | `@bunyaan/payload-social` | `plugins.social` |
| | Realtime | `@bunyaan/payload-realtime` | `plugins.realtime` |
| | AI | `@bunyaan/payload-ai` | `plugins.ai` |
| | Multisites | `@bunyaan/payload-multisites` | `plugins.multisites` |
| **Additional** | Custom | Any Payload plugin | `plugins.additional` |

---

## Adding Custom Plugins

Add any Payload-compatible plugin to the `plugins.additional` array:

```typescript
import { myCustomPlugin } from 'my-custom-plugin'

asaasPlugin({
  plugins: {
    additional: [
      myCustomPlugin({
        // Plugin options
      }),
    ],
  },
})
```

---

## Technology Credits

Asaas stands on the shoulders of excellent open-source projects. We gratefully acknowledge:

### Core Platform

| Project | Purpose | License |
|---------|---------|---------|
| [Payload CMS](https://payloadcms.com/) | Headless CMS foundation | MIT |
| [Next.js](https://nextjs.org/) | React framework | MIT |
| [React](https://react.dev/) | UI library | MIT |

### Official Payload Plugins

These first-party plugins from the Payload team power key Asaas features:

| Plugin | Purpose | Links |
|--------|---------|-------|
| `@payloadcms/plugin-seo` | SEO metadata management | [Docs](https://payloadcms.com/docs/plugins/seo) |
| `@payloadcms/plugin-form-builder` | Dynamic form creation | [Docs](https://payloadcms.com/docs/plugins/form-builder) |
| `@payloadcms/plugin-nested-docs` | Hierarchical documents | [Docs](https://payloadcms.com/docs/plugins/nested-docs) |
| `@payloadcms/plugin-search` | Full-text search indexing | [Docs](https://payloadcms.com/docs/plugins/search) |
| `@payloadcms/plugin-redirects` | URL redirect management | [Docs](https://payloadcms.com/docs/plugins/redirects) |
| `@payloadcms/plugin-stripe` | Stripe integration | [Docs](https://payloadcms.com/docs/plugins/stripe) |
| `@payloadcms/plugin-ecommerce` | E-commerce infrastructure | [GitHub](https://github.com/payloadcms/payload-ecommerce) |
| `@payloadcms/storage-s3` | S3-compatible storage | [Docs](https://payloadcms.com/docs/upload/storage-adapters#s3-storage-adapter) |
| `@payloadcms/plugin-sentry` | Error tracking | [Docs](https://payloadcms.com/docs/plugins/sentry) |
| `@payloadcms/plugin-import-export` | Data import/export | [GitHub](https://github.com/payloadcms/payload) |

### Third-Party Plugins

These community plugins provide specialized functionality:

| Plugin | Purpose | Author | Links |
|--------|---------|--------|-------|
| [Better Auth](https://www.better-auth.com/) | Authentication library | Better Auth | [Docs](https://www.better-auth.com/docs) |
| [`@delmaredigital/payload-better-auth`](https://github.com/DelmarDigital/payload-better-auth) | Payload + Better Auth integration | Delmare Digital | [GitHub](https://github.com/DelmarDigital/payload-better-auth) |
| [`payload-reserve`](https://github.com/innovixx/payload-reserve) | Booking & scheduling | Innovixx | [GitHub](https://github.com/innovixx/payload-reserve) |
| [`payload-plugin-related-items`](https://github.com/innovixx/payload-plugin-related-items) | Related content suggestions | Innovixx | [GitHub](https://github.com/innovixx/payload-plugin-related-items) |

### Key Dependencies

| Package | Purpose |
|---------|---------|
| [Lexical](https://lexical.dev/) | Rich text editor |
| [Stripe](https://stripe.com/) | Payment processing |
| [Resend](https://resend.com/) | Email delivery |
| [Sentry](https://sentry.io/) | Error monitoring |

We thank all contributors to these projects for making Asaas possible.

---

## Related Documentation

- [Authentication Guide](./authentication.md) — Better Auth configuration
- [E-commerce Guide](./ecommerce.md) — Products, checkout, payments
- [Bookings Guide](./bookings.md) — Reservations and scheduling
- [Media Storage Guide](./media-storage.md) — S3/R2 configuration
- [Search Guide](./search.md) — Search configuration
- [Frontend Editor Guide](./frontend-editor.md) — Inline editing
- [Social Guide](./social.md) — Likes, reviews, shares
- [Marketing Guide](./marketing.md) — Newsletters, announcements
- [Gamification Guide](./gamification.md) — Badges, achievements

---

[← Back to Feature Guides](../README.md#-feature-guides)
