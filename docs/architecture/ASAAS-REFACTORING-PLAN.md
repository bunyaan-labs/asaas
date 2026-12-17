← [Back to Documentation](../README.md)

---

# ASAAS Plugin Architecture Refactoring Plan

**Version:** 1.0  
**Date:** November 2024  
**Author:** Senior Software Solutions Architect  
**Status:** Proposed

---

## Completed Phases Summary

### Phase 1 — URL Resolution Infrastructure ✅
- Extended the Settings global with 7 missing slug fields: `addressesSlug`, `notificationsSlug`, `bookingsSlug`, `favouritesSlug`, `reviewsSlug`, `searchSlug`, `newsletterUnsubscribeSlug`
- Created `core/services/pageUrls.service.ts` — `getPageUrls()`, `getPageUrl()` (server-side async)
- Created `core/hooks/usePageUrls.ts` — `usePageUrls()`, `usePageUrl()` (client-side React hooks)
- Created `core/providers/PageUrlsProvider.tsx` — React context provider for the layout
- All functions exported from `@bunyaan/asaas`; 60+ hardcoded URL occurrences replaced

### Phase 2 — Block-Centric UI Refactoring ✅
- Migrated SingleProduct, Cart, and Checkout view UI into their respective blocks
- Created 6 new account blocks: user-dashboard, order-list, address-list, notifications-list, bookings-list, favourites-list
- Added `shouldHideBlock` support to `resolvePageBlocks()` for module-based filtering
- Extracted shared variant components: ColorSwatch, SizePill, VariantAttributeSelector

### Phase 3 — Catch-All Router Refactoring ✅
- Removed all fallback views from `AsaasCatchAllPage` — `notFound()` returned when no template match
- Removed virtual template generation from `resolvePageTemplate.service.ts`
- Seed utilities created for default page templates (products, posts, services)

### Phase 4 — Product Blocks Feature Updates ✅
- Audited and updated product blocks (single-product-hero, featured-products, products-list) for latest variant/swatch support
- ProductCard updated with `showVariantPreview` and `showPriceRange` props

### Phase 5 — Developer Experience (Block Registry, Extensibility, Docs) ✅
- Created `blocks/registry.ts` — `BlockRegistryEntry` API with `registerBlock`, `hideBlock`, `showBlock`, `getBlock`, `getAllBlocks`, `getVisibleBlocks`, `getBlocksByCategory`
- Created `core/extensibility/index.ts` — `extendAsaasPlugin()`, `getComponentOverride()`
- Wired `getComponentOverride` into `RenderBlocks` render path (checked before default registry)
- All new APIs exported from `@bunyaan/asaas` via `export/core.ts`
- Developer guides: creating-custom-blocks, creating-page-templates, hiding-and-extending-blocks, dynamic-url-system
- Architecture documentation: block-system.md

---

## Executive Summary

This document outlines a comprehensive refactoring plan to address architectural inconsistencies in the ASAAS plugin. The primary objectives are:

1. **Database-Driven Page Rendering** — All pages must be rendered from database records (Pages or Page Templates collections)
2. **Block-Centric UI Architecture** — All frontend rendering logic must reside in blocks only
3. **Dynamic URL Resolution** — Eliminate all hardcoded URLs/slugs; use settings global exclusively
4. **Developer Experience** — Clear patterns for extending the plugin with custom blocks and templates

---

## Part 1: Current State Analysis

### 1.1 Hardcoded URL Violations (60+ occurrences)

| Category | Files Affected | Examples |
|----------|---------------|----------|
| Account Routes | 12 files | `/account/orders`, `/account/notifications`, `/account/addresses` |
| Ecommerce Routes | 18 files | `/cart`, `/checkout`, `/products` |
| Content Routes | 8 files | `/posts`, `/services` |
| Notifications | 6 files | Email templates with hardcoded CTAs |
| Seed Data | 2 files | Demo content with static URLs |

### 1.2 Architecture Violations

| Issue | Location | Impact |
|-------|----------|--------|
| Views contain full UI rendering | `views/products/[id]/SingleProduct.tsx` | Duplicated logic, hard to maintain |
| Views contain full UI rendering | `views/checkout/page.client.tsx` | UI logic outside blocks |
| Views contain full UI rendering | `views/cart/CartView.tsx` | UI logic outside blocks |
| Fallback to hardcoded views | `catch-all/page.tsx` lines 143-157 | Renders without template if none exists |
| Virtual templates | `resolvePageTemplate.service.ts` | Creates fake templates for products/posts/services |

### 1.3 Settings Global Slug Fields (Existing)

The infrastructure partially exists in `settings` global:

```typescript
// Already defined in settings/config.ts
accountSlug, cartSlug, checkoutSlug, ordersSlug, postsSlug, productsSlug, servicesSlug
```

**Missing slug fields needed:**
- `addressesSlug`
- `notificationsSlug`
- `bookingsSlug`
- `favouritesSlug`
- `reviewsSlug`
- `searchSlug`
- `newsletterUnsubscribeSlug`

---

## Part 2: Target Architecture

### 2.1 Page Rendering Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                        URL Request: /products/my-product            │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    AsaasCatchAllPage (Router)                       │
│  1. Parse segments: ['products', 'my-product']                      │
│  2. Resolve prefix via settings.productsSlug                        │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    resolvePageTemplate()                            │
│  1. Query page-templates WHERE collectionSlug = 'products'          │
│  2. Match document by template.onSlug field                         │
│  3. Return { template, document } or NULL                           │
└─────────────────────────────────────────────────────────────────────┘
                          │                    │
                  Template Found          No Template
                          │                    │
                          ▼                    ▼
┌─────────────────────────────────┐  ┌─────────────────────────────────┐
│        SinglePage               │  │          notFound()             │
│  - Receives template + document │  │   Return 404 — No fallback!    │
│  - Renders template.layout[]    │  └─────────────────────────────────┘
│  - Passes document to blocks    │
└─────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    RenderBlocks                                     │
│  For each block in template.layout:                                 │
│    - Resolve block component from registry                          │
│    - Pass { document, ...blockConfig } as props                     │
└─────────────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    SingleProductBlock                               │
│  - Receives document (the product)                                  │
│  - Renders product UI with variants, swatches, etc.                 │
│  - Uses getPageUrl('cart') for navigation                           │
└─────────────────────────────────────────────────────────────────────┘
```

### 2.2 Block-Centric Architecture

**Principle:** Blocks are the ONLY place where frontend UI code lives.

```
plugins/asaas/src/
├── blocks/                          # Shared/content blocks
│   └── index.ts                     # Block registry
├── ecommerce/
│   └── blocks/                      # Ecommerce-specific blocks
│       ├── single-product/          # Product detail block
│       │   ├── config.ts            # Payload block config
│       │   ├── Component.tsx        # Server component (data fetching)
│       │   ├── SingleProduct.tsx    # Client component (UI)
│       │   └── index.ts
│       ├── cart/
│       ├── checkout/
│       ├── order-history/
│       └── ...
├── accounts/
│   └── blocks/                      # Account-specific blocks
│       ├── user-dashboard/
│       ├── order-list/
│       ├── address-list/
│       └── notifications/
└── reservations/
    └── blocks/                      # Booking-specific blocks
        ├── single-service/
        ├── booking-calendar/
        └── booking-history/
```

### 2.3 URL Resolution Service

Create a centralized URL resolution service:

```typescript
// core/services/pageUrls.service.ts

export interface PageUrls {
  home: string
  cart: string
  checkout: string
  account: string
  accountOrders: string
  accountAddresses: string
  accountNotifications: string
  accountBookings: string
  accountFavourites: string
  accountReviews: string
  posts: string
  products: string
  services: string
  search: string
  newsletterUnsubscribe: string
}

// Server-side (async)
export async function getPageUrls(): Promise<PageUrls>

// Client-side hook
export function usePageUrls(): PageUrls

// Build single URL
export async function getPageUrl(
  page: keyof PageUrls, 
  params?: Record<string, string>
): Promise<string>

// Client hook for single URL
export function usePageUrl(
  page: keyof PageUrls, 
  params?: Record<string, string>
): string
```

---

## Part 3: Implementation Plan

### Phase 1: URL Resolution Infrastructure (Priority: CRITICAL)

**Objective:** Create centralized URL resolution; eliminate all hardcoded URLs.

#### Task 1.1: Extend Settings Global with Missing Slugs

**File:** `essentials/globals/settings/config.ts`

Add fields under Page Slugs tab:
```typescript
{
  name: 'addressesSlug',
  type: 'text',
  defaultValue: 'addresses',
  admin: { description: 'Sub-path for addresses page under account (e.g., account/addresses)' }
},
{
  name: 'notificationsSlug', 
  type: 'text',
  defaultValue: 'notifications',
  admin: { description: 'Sub-path for notifications page under account' }
},
{
  name: 'bookingsSlug',
  type: 'text', 
  defaultValue: 'bookings',
  admin: { description: 'Sub-path for bookings/reservations page under account' }
},
{
  name: 'favouritesSlug',
  type: 'text',
  defaultValue: 'favourites',
  admin: { description: 'Sub-path for favourites/wishlist page under account' }
},
{
  name: 'reviewsSlug',
  type: 'text',
  defaultValue: 'reviews',
  admin: { description: 'Sub-path for reviews page under account' }
},
{
  name: 'searchSlug',
  type: 'text',
  defaultValue: 'search',
  admin: { description: 'Path for search results page' }
},
{
  name: 'newsletterUnsubscribeSlug',
  type: 'text',
  defaultValue: 'newsletter/unsubscribe',
  admin: { description: 'Path for newsletter unsubscribe page' }
}
```

#### Task 1.2: Create URL Resolution Service

**File:** `core/services/pageUrls.service.ts`

```typescript
import { appSettingsCache } from '@/essentials/actions/getAppSettings'

export interface PageUrls {
  home: string
  cart: string
  checkout: string
  account: string
  accountOrders: string
  accountAddresses: string
  accountNotifications: string
  accountBookings: string
  accountFavourites: string
  accountReviews: string
  posts: string
  products: string
  services: string
  search: string
  newsletterUnsubscribe: string
}

let cachedUrls: PageUrls | null = null

export async function getPageUrls(): Promise<PageUrls> {
  if (cachedUrls) return cachedUrls
  
  const settings = await appSettingsCache()
  
  const accountBase = `/${settings?.accountSlug || 'account'}`
  
  cachedUrls = {
    home: '/',
    cart: `/${settings?.cartSlug || 'cart'}`,
    checkout: `/${settings?.checkoutSlug || 'checkout'}`,
    account: accountBase,
    accountOrders: `${accountBase}/${settings?.ordersSlug || 'orders'}`,
    accountAddresses: `${accountBase}/${settings?.addressesSlug || 'addresses'}`,
    accountNotifications: `${accountBase}/${settings?.notificationsSlug || 'notifications'}`,
    accountBookings: `${accountBase}/${settings?.bookingsSlug || 'bookings'}`,
    accountFavourites: `${accountBase}/${settings?.favouritesSlug || 'favourites'}`,
    accountReviews: `${accountBase}/${settings?.reviewsSlug || 'reviews'}`,
    posts: `/${settings?.postsSlug || 'posts'}`,
    products: `/${settings?.productsSlug || 'products'}`,
    services: `/${settings?.servicesSlug || 'services'}`,
    search: `/${settings?.searchSlug || 'search'}`,
    newsletterUnsubscribe: `/${settings?.newsletterUnsubscribeSlug || 'newsletter/unsubscribe'}`,
  }
  
  return cachedUrls
}

export async function getPageUrl(
  page: keyof PageUrls,
  params?: Record<string, string>
): Promise<string> {
  const urls = await getPageUrls()
  let url = urls[page]
  
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url = url.replace(`:${key}`, value)
    })
  }
  
  return url
}

export function invalidatePageUrlsCache(): void {
  cachedUrls = null
}
```

#### Task 1.3: Create Client-Side Hook

**File:** `core/hooks/usePageUrls.ts`

```typescript
'use client'

import { createContext, useContext } from 'react'
import type { PageUrls } from '../services/pageUrls.service'

export const PageUrlsContext = createContext<PageUrls | null>(null)

export function usePageUrls(): PageUrls {
  const urls = useContext(PageUrlsContext)
  if (!urls) {
    throw new Error('usePageUrls must be used within PageUrlsProvider')
  }
  return urls
}

export function usePageUrl(
  page: keyof PageUrls,
  params?: Record<string, string>
): string {
  const urls = usePageUrls()
  let url = urls[page]
  
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url = url.replace(`:${key}`, value)
    })
  }
  
  return url
}
```

#### Task 1.4: Create Provider Component

**File:** `core/providers/PageUrlsProvider.tsx`

```typescript
import { getPageUrls } from '../services/pageUrls.service'
import { PageUrlsContext } from '../hooks/usePageUrls'

export async function PageUrlsProvider({ 
  children 
}: { 
  children: React.ReactNode 
}) {
  const urls = await getPageUrls()
  
  return (
    <PageUrlsContext.Provider value={urls}>
      {children}
    </PageUrlsContext.Provider>
  )
}
```

#### Task 1.5: Refactor All Hardcoded URLs

**Files to update (60+ files):**

| File | Current | Refactored |
|------|---------|------------|
| `UserDashboard.client.tsx` | `'/account/orders'` | `usePageUrl('accountOrders')` |
| `HeaderNotificationBell.tsx` | `'/account/notifications'` | `usePageUrl('accountNotifications')` |
| `FloatingCartDrawer.tsx` | `'/checkout'` | `usePageUrl('checkout')` |
| `SingleProduct.tsx` | `'/cart'` | `usePageUrl('cart')` |
| `emailContent.ts` | `'/account?welcome=true'` | `await getPageUrl('account') + '?welcome=true'` |
| `defaultTemplates.ts` | `'/account/orders'` | Inject URLs at runtime |
| `generatePreviewPath.ts` | Hardcoded map | Use `getPageUrls()` |

---

### Phase 2: Block-Centric UI Refactoring (Priority: HIGH)

**Objective:** Move all UI rendering logic from views to blocks.

#### Task 2.1: Migrate SingleProduct View to Block

**Current State:**
- `views/products/[id]/SingleProduct.tsx` — 600+ lines of UI code
- `blocks/single-product/Component.tsx` — Wrapper that calls the view

**Target State:**
- `blocks/single-product/SingleProduct.tsx` — All UI code lives here
- `views/products/[id]/page.tsx` — DELETED (use page templates instead)

**Migration Steps:**

1. Move `SingleProduct.tsx` from `views/products/[id]/` to `blocks/single-product/`
2. Update imports in `blocks/single-product/Component.tsx`
3. Ensure block receives `document` prop from RenderBlocks
4. Delete the views folder for products

#### Task 2.2: Migrate Cart View to Block

**Current State:**
- `views/cart/CartView.tsx` — Full cart UI
- `blocks/cart/Component.tsx` — Wrapper

**Target State:**
- `blocks/cart/CartView.tsx` — All cart UI
- `views/cart/` — DELETED

#### Task 2.3: Migrate Checkout View to Block

**Current State:**
- `views/checkout/page.client.tsx` — Full checkout UI (1000+ lines)
- `blocks/checkout/Component.tsx` — Wrapper

**Target State:**
- `blocks/checkout/CheckoutFlow.tsx` — All checkout UI
- `views/checkout/` — DELETED

#### Task 2.4: Create Account Blocks

Create new blocks for account pages:

```
accounts/blocks/
├── user-dashboard/
│   ├── config.ts
│   ├── Component.tsx
│   └── UserDashboard.tsx
├── order-list/
│   ├── config.ts
│   ├── Component.tsx
│   └── OrderList.tsx
├── address-list/
│   ├── config.ts
│   ├── Component.tsx
│   └── AddressList.tsx
├── notifications-list/
│   ├── config.ts
│   ├── Component.tsx
│   └── NotificationsList.tsx
├── bookings-list/
│   ├── config.ts
│   ├── Component.tsx
│   └── BookingsList.tsx
└── favourites-list/
    ├── config.ts
    ├── Component.tsx
    └── FavouritesList.tsx
```

---

### Phase 3: Catch-All Router Refactoring (Priority: HIGH)

**Objective:** Remove all fallback views; require page templates.

#### Task 3.1: Update AsaasCatchAllPage

**File:** `content/views/catch-all/page.tsx`

**Current problematic code (lines 143-157):**
```typescript
// 3. Fallback for built-in views if legacy fallback is needed
if (prefix === postsPrefix || prefix === 'posts') {
  return <AsaasPostBySlugPage params={Promise.resolve({ slug: decodedId })} />
}
if (prefix === productsPrefix || prefix === 'products') {
  return <AsaasProductByIdPage params={Promise.resolve({ id: decodedId })} />
}
if (prefix === servicesPrefix || prefix === 'services') {
  return <AsaasServiceDetailPage params={Promise.resolve({ slug: decodedId })} />
}
```

**Refactored code:**
```typescript
// 3. No template found — return 404
// All pages MUST have a template defined in the database
return notFound()
```

#### Task 3.2: Remove Virtual Templates

**File:** `content/services/resolvePageTemplate.service.ts`

Delete the virtual template fallback (lines 115-160):
```typescript
// DELETE THIS ENTIRE SECTION:
// 3. Fallback: If NO templates exist in DB for this collection...
const virtualTemplateMap: Record<string, ...> = { ... }
```

#### Task 3.3: Create Default Page Templates via Seed

**File:** `seed/seedPageTemplates.ts` (NEW)

```typescript
export async function seedDefaultPageTemplates(payload: Payload) {
  const templates = [
    {
      title: 'Default Product Template',
      collectionSlug: 'products',
      onSlug: 'slug',
      isDefault: true,
      layout: [{ blockType: 'singleProduct' }],
    },
    {
      title: 'Default Post Template',
      collectionSlug: 'posts',
      onSlug: 'slug',
      isDefault: true,
      layout: [{ blockType: 'singlePost' }],
    },
    {
      title: 'Default Service Template',
      collectionSlug: 'services',
      onSlug: 'slug',
      isDefault: true,
      layout: [{ blockType: 'singleService' }],
    },
  ]
  
  for (const template of templates) {
    const existing = await payload.find({
      collection: 'page-templates',
      where: {
        collectionSlug: { equals: template.collectionSlug },
        isDefault: { equals: true },
      },
      limit: 1,
    })
    
    if (existing.totalDocs === 0) {
      await payload.create({
        collection: 'page-templates',
        data: template,
      })
    }
  }
}
```

---

### Phase 4: Update Product Blocks with Latest Features (Priority: MEDIUM)

**Objective:** Ensure all product blocks use the latest variant/swatch features.

#### Task 4.1: Audit Product Blocks

| Block | Has Color Swatches | Has Size Pills | Has Variant Aggregation | Needs Update |
|-------|-------------------|----------------|------------------------|--------------|
| `single-product` | ✅ | ✅ | ✅ | No |
| `single-product-hero` | ❓ | ❓ | ❓ | Check |
| `featured-products` | ❓ | ❓ | ❓ | Check |
| `products-list` | ❓ | ❓ | ❓ | Check |

#### Task 4.2: Extract Shared Variant Components

Create shared components for reuse across blocks:

```
ecommerce/components/variants/
├── VariantAttributeSelector.tsx   # Existing — keep
├── ColorSwatch.tsx                # NEW — extract from SingleProduct
├── SizePill.tsx                   # NEW — extract from SingleProduct  
├── TextButton.tsx                 # NEW — extract from SingleProduct
├── VariantPriceDisplay.tsx        # NEW — shows price based on selection
└── index.ts                       # Export all
```

#### Task 4.3: Update Product Card Component

**File:** `ecommerce/components/ProductCard.tsx`

Add variant preview support:
```typescript
interface ProductCardProps {
  product: Product
  showVariantPreview?: boolean  // Show first 3-4 color swatches
  showPriceRange?: boolean      // Show "From $X" for products with variants
}
```

---

### Phase 5: Developer Experience Improvements (Priority: MEDIUM)

#### Task 5.1: Create Block Registry System

**File:** `blocks/registry.ts`

```typescript
export interface BlockRegistryEntry {
  slug: string
  config: BlockConfig
  Component: React.ComponentType<any>
  category: 'content' | 'ecommerce' | 'accounts' | 'reservations' | 'custom'
  description?: string
  hidden?: boolean  // Hide from block picker but still renderable
}

const blockRegistry = new Map<string, BlockRegistryEntry>()

export function registerBlock(entry: BlockRegistryEntry): void {
  blockRegistry.set(entry.slug, entry)
}

export function unregisterBlock(slug: string): void {
  blockRegistry.delete(slug)
}

export function getBlock(slug: string): BlockRegistryEntry | undefined {
  return blockRegistry.get(slug)
}

export function getAllBlocks(): BlockRegistryEntry[] {
  return Array.from(blockRegistry.values())
}

export function getVisibleBlocks(): BlockRegistryEntry[] {
  return getAllBlocks().filter(b => !b.hidden)
}

export function getBlocksByCategory(category: string): BlockRegistryEntry[] {
  return getAllBlocks().filter(b => b.category === category)
}
```

#### Task 5.2: Create Plugin Extension Points

**File:** `core/extensibility/index.ts`

```typescript
export interface AsaasPluginExtension {
  // Add custom blocks
  blocks?: BlockRegistryEntry[]
  
  // Hide existing blocks
  hiddenBlocks?: string[]
  
  // Custom page URL overrides
  pageUrls?: Partial<PageUrls>
  
  // Custom components to override defaults
  components?: {
    ProductCard?: React.ComponentType<any>
    CartDrawer?: React.ComponentType<any>
    // ...
  }
}

export function extendAsaasPlugin(extension: AsaasPluginExtension): void {
  // Register custom blocks
  extension.blocks?.forEach(block => registerBlock(block))
  
  // Hide blocks
  extension.hiddenBlocks?.forEach(slug => {
    const block = getBlock(slug)
    if (block) block.hidden = true
  })
  
  // ...
}
```

#### Task 5.3: Documentation

Create comprehensive documentation:

```
docs/
├── architecture/
│   ├── page-rendering.md        # How pages are rendered
│   ├── block-system.md          # Block architecture
│   └── url-resolution.md        # Dynamic URL system
├── guides/
│   ├── creating-custom-blocks.md
│   ├── creating-page-templates.md
│   ├── extending-the-plugin.md
│   └── migrating-from-hardcoded-urls.md
└── api/
    ├── blocks-reference.md
    ├── hooks-reference.md
    └── services-reference.md
```

---

## Part 4: Migration Strategy

### 4.1 Backward Compatibility Period

During migration, maintain backward compatibility:

1. **Virtual templates** — Keep for 1 release cycle with deprecation warning
2. **Hardcoded URLs** — Keep working but log warnings in development
3. **Views folder** — Keep but mark as deprecated

### 4.2 Migration Script

Create a migration script to help developers:

```typescript
// scripts/migrate-to-v2.ts
export async function migrateToV2(payload: Payload) {
  // 1. Create default page templates if missing
  await seedDefaultPageTemplates(payload)
  
  // 2. Log any pages using deprecated patterns
  console.log('Migration complete. Please review:')
  console.log('- Check page-templates collection has all required templates')
  console.log('- Update any custom code using hardcoded URLs')
  console.log('- Move custom UI from views/ to blocks/')
}
```

---

## Part 5: Implementation Timeline

| Phase | Tasks | Estimated Effort | Dependencies |
|-------|-------|------------------|--------------|
| **Phase 1** | URL Resolution | 3-4 days | None |
| **Phase 2** | Block Migration | 5-7 days | Phase 1 |
| **Phase 3** | Router Refactor | 2-3 days | Phase 1, 2 |
| **Phase 4** | Product Blocks | 2-3 days | Phase 2 |
| **Phase 5** | DX Improvements | 3-4 days | Phase 1-4 |

**Total Estimated Effort:** 15-21 days

---

## Part 6: Success Criteria

### Technical Criteria

- [ ] Zero hardcoded URLs in production code
- [ ] All UI rendering happens in blocks only
- [ ] 404 returned for routes without page templates
- [ ] All product blocks support color swatches and variant aggregation
- [ ] Block registry supports dynamic registration/hiding

### Developer Experience Criteria

- [ ] Clear documentation for all extension points
- [ ] Example code for creating custom blocks
- [ ] Example code for creating page templates
- [ ] Migration guide from v1 patterns

### Quality Criteria

- [ ] All existing tests pass
- [ ] New tests for URL resolution service
- [ ] New tests for block registry
- [ ] TypeScript strict mode compliance

---

## Part 7: Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Breaking existing sites | Medium | High | Backward compat period + migration script |
| Performance regression | Low | Medium | Cache URL resolution aggressively |
| Developer confusion | Medium | Medium | Comprehensive documentation |
| Incomplete block migration | Low | High | Automated tests for each block |

---

## Appendix A: Files to Modify

### Phase 1 Files (URL Resolution)
1. `essentials/globals/settings/config.ts`
2. `essentials/globals/settings/sanitizeAppSettings.ts`
3. `essentials/actions/getAppSettings.ts`
4. `core/services/pageUrls.service.ts` (NEW)
5. `core/hooks/usePageUrls.ts` (NEW)
6. `core/providers/PageUrlsProvider.tsx` (NEW)
7. 60+ files with hardcoded URLs

### Phase 2 Files (Block Migration)
1. `ecommerce/blocks/single-product/` — Update
2. `ecommerce/blocks/cart/` — Update
3. `ecommerce/blocks/checkout/` — Update
4. `ecommerce/views/` — DELETE after migration
5. `accounts/blocks/` — NEW (6 blocks)

### Phase 3 Files (Router)
1. `content/views/catch-all/page.tsx`
2. `content/services/resolvePageTemplate.service.ts`
3. `seed/seedPageTemplates.ts` (NEW)

### Phase 4 Files (Product Blocks)
1. `ecommerce/components/variants/` (NEW shared components)
2. `ecommerce/blocks/single-product-hero/`
3. `ecommerce/blocks/featured-products/`
4. `ecommerce/blocks/products-list/`

### Phase 5 Files (DX)
1. `blocks/registry.ts` (NEW)
2. `core/extensibility/index.ts` (NEW)
3. `docs/` (NEW documentation)

---

## Appendix B: API Changes

### New Exports from `@bunyaan/asaas`

```typescript
// URL Resolution
export { getPageUrls, getPageUrl, invalidatePageUrlsCache } from './core/services/pageUrls.service'
export { usePageUrls, usePageUrl, PageUrlsContext } from './core/hooks/usePageUrls'
export { PageUrlsProvider } from './core/providers/PageUrlsProvider'

// Block Registry
export { 
  registerBlock, 
  unregisterBlock, 
  getBlock, 
  getAllBlocks,
  getVisibleBlocks,
  getBlocksByCategory 
} from './blocks/registry'

// Extensibility
export { extendAsaasPlugin, type AsaasPluginExtension } from './core/extensibility'
```

### Deprecated Exports (Remove in v3)

```typescript
// These view components should not be used directly
// @deprecated Use page templates with blocks instead
export { AsaasProductByIdPage } from './ecommerce/views/products/[id]/page'
export { AsaasPostBySlugPage } from './content/views/posts/[slug]/page'
export { AsaasServiceDetailPage } from './reservations/views/services/[slug]/page'
```

---

← [Back to Documentation](../README.md)
