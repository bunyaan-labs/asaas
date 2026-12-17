← [Back to Documentation](../README.md)

---

# System Design

High-level architecture of the Asaas platform.

## Overview

Asaas is built on:
- **Next.js 15+** — React framework with App Router
- **Payload CMS v3** — Headless CMS with admin panel
- **MongoDB** — Document database
- **Better Auth** — Authentication system

## Architecture Layers

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Client Layer                                  │
│  Next.js App Router │ React Components │ Client Hooks               │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        Server Layer                                  │
│  Server Components │ Server Actions │ Route Handlers                │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        Plugin Layer                                  │
│  @bunyaan/asaas │ Companion Plugins │ Custom Extensions             │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        Payload CMS                                   │
│  Collections │ Globals │ Hooks │ Access Control │ Local API         │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        Data Layer                                    │
│  MongoDB │ File Storage │ External APIs (Stripe, Twilio, etc.)      │
└─────────────────────────────────────────────────────────────────────┘
```

## Plugin Composition

The `@bunyaan/asaas` core plugin bundles and orchestrates companion plugins:

```
asaasPlugin()
├── Core Modules
│   ├── Accounts (Better Auth integration)
│   ├── Essentials (Settings, Layout, RenderBlocks)
│   ├── Theme (5-color engine, fonts)
│   ├── Content (Pages, Blocks, Lexical)
│   └── Core (Media, Utilities)
│
├── Feature Modules
│   ├── Ecommerce (Products, Cart, Checkout, Orders)
│   ├── Reservations (Services, Schedules, Bookings)
│   ├── Payments (Stripe, PayPal, Mollie, COD)
│   └── Form Builder (Dynamic forms)
│
└── Companion Plugins (bundled)
    ├── @bunyaan/payload-categorization
    ├── @bunyaan/payload-frontend-editor
    ├── @bunyaan/payload-gamifications
    ├── @bunyaan/payload-social
    ├── @bunyaan/payload-marketing
    └── @bunyaan/payload-realtime
```

## Request Flow

### Page Request

```
Browser Request: /products/laptop
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Next.js App Router                               │
│  [...slug]/page.tsx → AsaasCatchAllPage                            │
└─────────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    resolvePageTemplate()                            │
│  1. Parse URL segments                                              │
│  2. Match Settings.productsSlug                                     │
│  3. Query page-templates collection                                 │
│  4. Return { template, document } or notFound()                     │
└─────────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    SinglePage Component                             │
│  Receives template + document, renders template.layout              │
└─────────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    RenderBlocks                                     │
│  For each block: resolve component → render with props + document   │
└─────────────────────────────────────────────────────────────────────┘
```

### Server Action Flow

```
Client Component
        │
        │ calls server action
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Server Action (.action.ts)                       │
│  'use server'                                                       │
│  1. Validate input (Zod)                                            │
│  2. Check authentication                                            │
│  3. Delegate to service                                             │
└─────────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Server-Only Service (.service.ts)                │
│  import 'server-only'                                               │
│  1. Business logic                                                  │
│  2. Payload Local API calls                                         │
│  3. External API calls                                              │
└─────────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Payload Local API                                │
│  payload.find(), payload.create(), payload.update()                 │
└─────────────────────────────────────────────────────────────────────┘
```

## Data Model

### Core Collections

| Collection | Purpose |
|------------|---------|
| `users` | User accounts (Better Auth) |
| `pages` | CMS pages with block layouts |
| `page-templates` | Templates for dynamic routes |
| `media` | Uploaded files |
| `settings` | Site-wide configuration (global) |

### Ecommerce Collections

| Collection | Purpose |
|------------|---------|
| `products` | Product catalog |
| `product-variants` | SKUs with attributes |
| `orders` | Customer orders |
| `order-items` | Line items in orders |
| `carts` | Shopping carts |
| `cart-items` | Items in carts |

### Reservations Collections

| Collection | Purpose |
|------------|---------|
| `services` | Bookable services |
| `schedules` | Availability schedules |
| `bookings` | Customer bookings |
| `service-providers` | Staff/resource providers |

### Social Collections

| Collection | Purpose |
|------------|---------|
| `posts` | Blog posts |
| `comments` | User comments |
| `likes` | Likes/reactions |
| `reviews` | Product/service reviews |
| `follows` | User follow relationships |

## State Management

### Server State
- **Payload Local API** — primary data access
- **React Server Components** — data fetching at render time
- **Server Actions** — mutations from client

### Client State
- **React Context** — theme, cart drawer, notifications
- **URL state** — filters, pagination, search
- **Local hooks** — component-level state

### Caching Strategy
- **Settings cache** — `appSettingsCache()` for site config
- **Page URLs cache** — `getPageUrls()` for URL resolution
- **Next.js cache** — route segment caching

## Security Model

### Authentication
- Better Auth handles sessions, OAuth, magic links
- Role-based access: `admin`, `editor`, `customer`
- Access control defined per collection

### Authorization
- Payload access control functions
- Field-level permissions
- Document-level filtering

### Data Validation
- Zod schemas in server actions
- Payload field validation
- Type safety throughout

## Scaling Considerations

### Database
- MongoDB indexes on frequently queried fields
- Pagination for large collections
- Aggregation pipelines for complex queries

### Caching
- Next.js ISR for static pages
- Settings cached at request level
- CDN for static assets

### Real-time
- WebSocket connections via `@bunyaan/payload-realtime`
- Notifications pushed to connected clients
- Connection pooling for high concurrency

---

← [Back to Documentation](../README.md)
