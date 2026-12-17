[← Back to Feature Guides](../README.md#-feature-guides)

---

# Asaas SDK Reference

The unified SDK for building custom blocks, headers, footers, and UI components.

---

## Overview

The Asaas SDK provides **one unified API** to access every platform subsystem — bookings, e-commerce, payments, auth, categories, social, marketing, search, notifications, localization, currency, and theme — without wiring dozens of separate imports.

**Three runtime-safe subpaths:**

| Subpath | Environment | Purpose |
|---------|-------------|---------|
| `@bunyaan/asaas/sdk` | Client (`'use client'`) | `useAsaas()` hook, `asaas` client API, domain hooks |
| `@bunyaan/asaas/sdk/server` | Server Components | `asaasServer` for SSR data fetching |
| `@bunyaan/asaas/sdk/schema` | `payload.config.ts` | `defineBlock()`, field factories, schema utilities |

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Asaas SDK Architecture                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  Schema Layer                Server Layer              Client Layer  │
│  (@bunyaan/asaas/           (@bunyaan/asaas/          (@bunyaan/    │
│   sdk/schema)                sdk/server)               asaas/sdk)    │
│                                                                      │
│  ┌─────────────┐           ┌─────────────┐          ┌─────────────┐ │
│  │ defineBlock │           │ asaasServer │          │  useAsaas() │ │
│  │ commonBlock │    ───►   │  .header()  │   ───►   │    asaas    │ │
│  │   Fields    │           │  .footer()  │          │  Domain     │ │
│  │ Field       │           │  .context() │          │   Hooks     │ │
│  │ Factories   │           │  .pricing() │          │             │ │
│  └─────────────┘           └─────────────┘          └─────────────┘ │
│        │                          │                        │        │
│        └──────────────────────────┴────────────────────────┘        │
│                                  │                                   │
│                                  ▼                                   │
│                    ┌─────────────────────────┐                       │
│                    │   Your Custom UI        │                       │
│                    │   Blocks, Headers,      │                       │
│                    │   Footers               │                       │
│                    └─────────────────────────┘                       │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## `useAsaas()` — The Universal Platform Hook

Call `useAsaas()` in any client component to access every platform subsystem:

```tsx
'use client'
import { useAsaas } from '@bunyaan/asaas/sdk'

function MyComponent() {
  const asaas = useAsaas()
  
  // Access everything from one object
  const { i18n, theme, currency, settings, routing, auth, cart, editor, page, api } = asaas
  
  return (
    <div dir={i18n.dir}>
      <h1>{i18n.t('welcome')}</h1>
      <p>Currency: {currency.code}</p>
      <p>Theme: {theme.mode}</p>
    </div>
  )
}
```

### Complete `useAsaas()` Surface

#### `i18n` — Localization & RTL

| Property/Method | Type | Description |
|-----------------|------|-------------|
| `locale` | `string` | Current locale code (`'en'`, `'ar'`) |
| `dir` | `'ltr' \| 'rtl'` | Text direction |
| `isRtl` | `boolean` | Is RTL locale |
| `availableLocales` | `string[]` | All configured locales |
| `t(key, fallback?)` | `function` | Translate key |
| `switchLocale(code, opts?)` | `function` | Change locale |
| `dateFormat` | `string` | Locale date format |
| `formatDate(date)` | `function` | Format date for locale |
| `localizeText(val)` | `function` | Extract localized field value |

```tsx
const { i18n } = useAsaas()

// Set direction on container
<div dir={i18n.dir} className={i18n.isRtl ? 'font-arabic' : 'font-sans'}>

// Translate keys
<h1>{i18n.t('home.hero.title', 'Welcome')}</h1>

// Format dates
<p>{i18n.formatDate(post.publishedAt)}</p>

// Switch language
<button onClick={() => i18n.switchLocale('ar')}>العربية</button>
```

#### `theme` — Theme & Design Tokens

| Property/Method | Type | Description |
|-----------------|------|-------------|
| `mode` | `'light' \| 'dark'` | Current theme mode |
| `isDark` | `boolean` | Is dark mode |
| `toggle()` | `function` | Toggle light/dark |
| `setMode(mode)` | `function` | Set specific mode |
| `headerTheme` | `string` | Current header theme |
| `setHeaderTheme(theme)` | `function` | Set header theme |
| `palette` | `object` | Color palette values |
| `tokens` | `object` | Semantic CSS class names |
| `sectionBg(alternate)` | `function` | Get section background class |

```tsx
const { theme } = useAsaas()

// Theme toggle
<button onClick={theme.toggle}>
  {theme.isDark ? '☀️' : '🌙'}
</button>

// Use semantic tokens (never hardcode colors!)
<div className={theme.tokens.background}>
  <p className={theme.tokens.foreground}>Hello</p>
</div>

// Alternate section backgrounds
<section className={theme.sectionBg(isAlternate)}>
  {/* content */}
</section>

// Access palette for charts/canvas
<Chart colors={[theme.palette.primary, theme.palette.secondary]} />
```

#### `currency` — Multi-Currency

| Property/Method | Type | Description |
|-----------------|------|-------------|
| `code` | `string` | Current currency (USD, GBP) |
| `defaultCurrency` | `string` | Store default currency |
| `supported` | `string[]` | All supported currencies |
| `conversionMode` | `string` | manual/static_rates/live_api |
| `rates` | `object` | Exchange rates |
| `set(code)` | `function` | Change currency |
| `resolve(item, opts?)` | `function` | Resolve price for item |
| `format(amount, opts?)` | `function` | Format as currency string |

```tsx
const { currency } = useAsaas()

// Display prices
<p>{currency.format(product.pricing?.price)}</p>

// Resolve price for any item
const resolved = currency.resolve(product)
<p>{resolved.formatted}</p>

// Currency switcher
<select value={currency.code} onChange={(e) => currency.set(e.target.value)}>
  {currency.supported.map(c => (
    <option key={c} value={c}>{c}</option>
  ))}
</select>
```

#### `settings` — App & Feature Settings

| Property/Method | Type | Description |
|-----------------|------|-------------|
| `site` | `PublicAppSettings` | Website settings |
| `auth` | `object` | Auth settings |
| `payments` | `object` | Payment settings |
| `enabledPaymentMethods` | `string[]` | Active payment methods |
| `hasPaymentMethod(method)` | `function` | Check if method enabled |
| `stripeReady` | `boolean` | Stripe configured |
| `features` | `object` | Feature flags |

```tsx
const { settings } = useAsaas()

// Check feature flags
{settings.features.ecommerceEnabled && <CartButton />}
{settings.features.bookingsEnabled && <BookingWidget />}

// Check payment methods
{settings.hasPaymentMethod('stripe') && <StripeForm />}

// Access site info
<p>{settings.site.siteName}</p>
<p>{settings.site.contactEmail}</p>
```

#### `routing` — Navigation & URLs

| Property/Method | Type | Description |
|-----------------|------|-------------|
| `pathname` | `string` | Current path |
| `urls` | `ExtendedPageUrls` | All configured page URLs |
| `detailUrl(collection, doc)` | `function` | Build detail page URL |
| `navigate(target, opts?)` | `function` | Navigate to URL |
| `refresh()` | `function` | Refresh current page |
| `back()` | `function` | Go back |
| `redirectAfterLogin` | `string` | Post-login redirect |

```tsx
const { routing } = useAsaas()

// Never hardcode URLs!
<Link href={routing.urls.cart}>View Cart</Link>
<Link href={routing.urls.checkout}>Checkout</Link>
<Link href={routing.urls.account}>My Account</Link>

// Build detail URLs
<Link href={routing.detailUrl('products', product)}>
  {product.title}
</Link>

// Programmatic navigation
routing.navigate(routing.urls.checkout)
```

**Available URLs in `routing.urls`:**
- `home`, `signIn`, `register`, `forgotPassword`, `resetPassword`
- `cart`, `checkout`, `orderConfirmation`
- `products`, `services`, `posts`, `booking`
- `account`, `accountOrders`, `accountBookings`, `accountSecurity`
- `contact`, `faq`, `search`

#### `auth` — Authentication

| Property/Method | Type | Description |
|-----------------|------|-------------|
| `user` | `User \| null` | Current user |
| `session` | `Session \| null` | Current session |
| `isAuthenticated` | `boolean` | Is logged in |
| `isPending` | `boolean` | Auth loading |
| `signIn(credentials)` | `function` | Sign in |
| `signUp(data)` | `function` | Register |
| `signOut()` | `function` | Sign out |
| `refetch()` | `function` | Refresh auth state |

```tsx
const { auth } = useAsaas()

// Conditional UI
{auth.isAuthenticated ? (
  <div>
    <p>Welcome, {auth.user.email}</p>
    <button onClick={auth.signOut}>Sign Out</button>
  </div>
) : (
  <Link href={routing.urls.signIn}>Sign In</Link>
)}

// Auth actions
await auth.signIn({ email, password })
await auth.signUp({ email, password, name })
```

#### `cart` — Shopping Cart

| Property/Method | Type | Description |
|-----------------|------|-------------|
| `items` | `CartItem[]` | Cart items |
| `totalCount` | `number` | Item count |
| `subtotal` | `number` | Cart subtotal |
| `totalSavings` | `number` | Total discounts |
| `currency` | `string` | Cart currency |
| `addItem(item)` | `function` | Add to cart |
| `removeItem(id)` | `function` | Remove item |
| `updateQuantity(id, qty)` | `function` | Update quantity |
| `clearCart()` | `function` | Empty cart |
| `openDrawer()` | `function` | Open cart drawer |
| `closeDrawer()` | `function` | Close drawer |
| `proceedToCheckout()` | `function` | Go to checkout |

```tsx
const { cart, currency } = useAsaas()

// Cart summary
<p>Items: {cart.totalCount}</p>
<p>Subtotal: {currency.format(cart.subtotal)}</p>

// Add to cart
<button onClick={() => cart.addItem(payableItem)}>
  Add to Cart
</button>

// Proceed to checkout
<button onClick={cart.proceedToCheckout}>
  Checkout
</button>
```

#### `editor` — Frontend Inline Editing

| Property/Method | Type | Description |
|-----------------|------|-------------|
| `canEdit` | `boolean` | User can edit |
| `isEditModeActive` | `boolean` | Edit mode on |
| `isActive` | `boolean` | Alias for isEditModeActive |
| `editableProps(pageId, blockId, field)` | `function` | Get editable props |

```tsx
const { editor } = useAsaas()
import { EditableText, EditableImage } from '@bunyaan/asaas/sdk'

// Make text editable
<EditableText
  {...editor.editableProps(pageId, blockId, 'title')}
  value={title}
/>

// Make image editable
<EditableImage
  {...editor.editableProps(pageId, blockId, 'image')}
  src={image.url}
  alt={image.alt}
/>
```

#### `page` — Current Page Document

| Property/Method | Type | Description |
|-----------------|------|-------------|
| `document` | `any` | Current page/template document |

```tsx
const { page } = useAsaas()

// In page-templates, access the item
const product = page.document  // The product being viewed
```

#### `api` — Imperative Client API

Full access to `asaas` client API (see next section).

```tsx
const { api } = useAsaas()

// Same as: import { asaas } from '@bunyaan/asaas/sdk'
const products = await api.products.list({ limit: 10 })
```

---

## `asaas` — Imperative Client API

For imperative data fetching outside React hooks:

```tsx
import { asaas } from '@bunyaan/asaas/sdk'

// Collections
const products = await asaas.products.list({ limit: 10, where: {...} })
const product = await asaas.products.get(id)
const services = await asaas.services.list()
const posts = await asaas.posts.list()

// Globals
const settings = await asaas.globals.settings()
const theme = await asaas.globals.theme()
const header = await asaas.globals.header()
const footer = await asaas.globals.footer()

// Bookings
const slots = await asaas.bookings.getSlots({ serviceId, date })
const booking = await asaas.bookings.create({ ... })
await asaas.bookings.cancel(bookingId)

// Commerce
await asaas.commerce.addToCart(item)
const checkout = await asaas.commerce.createCheckout(items)

// Social
await asaas.social.submitReview({ ... })
await asaas.social.toggleLike(itemId, collection)
await asaas.social.toggleFavorite(itemId, collection)

// Marketing
await asaas.marketing.subscribe(email)
await asaas.marketing.submitContact({ ... })

// Search
const results = await asaas.search.query('search term')

// Notifications
await asaas.notifications.markAsRead(notificationId)

// Gamification
await asaas.gamification.claimBadge(badgeId)
```

---

## `asaasServer` — Server SDK

For React Server Components and server-side data fetching:

```tsx
// In Server Component
import { asaasServer } from '@bunyaan/asaas/sdk/server'

export default async function ProductsPage() {
  // Fetch data server-side
  const products = await asaasServer.products.list({ limit: 20 })
  const settings = await asaasServer.settings()
  const theme = await asaasServer.theme()
  
  return (
    <div>
      {products.docs.map(product => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  )
}
```

### Server SDK Methods

```typescript
import { asaasServer } from '@bunyaan/asaas/sdk/server'

// Context & Settings
const context = await asaasServer.context()
const settings = await asaasServer.settings()
const theme = await asaasServer.theme()
const urls = await asaasServer.urls()

// Header & Footer data
const headerData = await asaasServer.header()
const footerData = await asaasServer.footer()

// Pricing
const pricing = await asaasServer.pricing.resolve(product)
const formatted = await asaasServer.pricing.format(amount, 'USD')

// Collections
const products = await asaasServer.products.list(options)
const product = await asaasServer.products.get(idOrSlug)

const services = await asaasServer.services.list(options)
const service = await asaasServer.services.get(idOrSlug)

const posts = await asaasServer.posts.list(options)
const post = await asaasServer.posts.get(idOrSlug)

// Globals
const global = await asaasServer.globals.get('settings')
```

---

## Domain Hooks

Specialized hooks for complex flows:

### `useBookingFlow()`

Complete booking wizard state management:

```tsx
import { useBookingFlow } from '@bunyaan/asaas/sdk'

function BookingWizard() {
  const booking = useBookingFlow()
  
  return (
    <div>
      {/* Step 1: Select Service */}
      {booking.step === 'service' && (
        <ServiceSelector
          services={booking.services}
          onSelect={booking.selectService}
        />
      )}
      
      {/* Step 2: Select Date/Time */}
      {booking.step === 'datetime' && (
        <DateTimePicker
          availableSlots={booking.slots}
          onSelect={booking.selectSlot}
        />
      )}
      
      {/* Step 3: Customer Details */}
      {booking.step === 'details' && (
        <CustomerForm
          onSubmit={booking.submitDetails}
        />
      )}
      
      {/* Step 4: Confirm */}
      {booking.step === 'confirm' && (
        <BookingConfirmation
          booking={booking.summary}
          onConfirm={booking.confirm}
        />
      )}
      
      {/* Navigation */}
      <button onClick={booking.back} disabled={!booking.canGoBack}>
        Back
      </button>
      <button onClick={booking.next} disabled={!booking.canProceed}>
        {booking.isLastStep ? 'Confirm' : 'Next'}
      </button>
    </div>
  )
}
```

### `useCatalog()`

Product/service catalog with filtering and pagination:

```tsx
import { useCatalog } from '@bunyaan/asaas/sdk'

function ProductListing() {
  const catalog = useCatalog('products', {
    initialLimit: 12,
  })
  
  return (
    <div>
      {/* Filters */}
      <CategoryFilter
        categories={catalog.categories}
        selected={catalog.filters.category}
        onChange={catalog.setCategory}
      />
      
      <PriceFilter
        range={catalog.filters.priceRange}
        onChange={catalog.setPriceRange}
      />
      
      {/* Products */}
      <div className="grid grid-cols-3 gap-4">
        {catalog.items.map(product => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
      
      {/* Pagination */}
      {catalog.hasMore && (
        <button onClick={catalog.loadMore}>
          Load More
        </button>
      )}
    </div>
  )
}
```

### `useSocialEngagement()`

Reviews, likes, favorites for any item:

```tsx
import { useSocialEngagement } from '@bunyaan/asaas/sdk'

function ProductActions({ product }) {
  const social = useSocialEngagement('products', product.id)
  
  return (
    <div>
      {/* Like button */}
      <button onClick={social.toggleLike}>
        {social.isLiked ? '❤️' : '🤍'} {social.likeCount}
      </button>
      
      {/* Favorite button */}
      <button onClick={social.toggleFavorite}>
        {social.isFavorited ? '⭐' : '☆'}
      </button>
      
      {/* Rating */}
      <RatingDisplay
        average={social.averageRating}
        count={social.reviewCount}
      />
      
      {/* Reviews */}
      <ReviewsList reviews={social.reviews} />
      
      {/* Submit review */}
      {social.canReview && (
        <ReviewForm onSubmit={social.submitReview} />
      )}
    </div>
  )
}
```

### `useUserPortal()`

User account management:

```tsx
import { useUserPortal } from '@bunyaan/asaas/sdk'

function AccountDashboard() {
  const portal = useUserPortal()
  
  return (
    <div>
      {/* Profile */}
      <ProfileForm
        user={portal.user}
        onUpdate={portal.updateProfile}
      />
      
      {/* Orders */}
      <OrderHistory orders={portal.orders} />
      
      {/* Bookings */}
      <BookingHistory
        bookings={portal.bookings}
        onCancel={portal.cancelBooking}
      />
      
      {/* Favorites */}
      <FavoritesList
        items={portal.favorites}
        onRemove={portal.removeFavorite}
      />
      
      {/* Security */}
      <SecuritySettings
        twoFactorEnabled={portal.twoFactorEnabled}
        onToggle2FA={portal.toggle2FA}
        passkeys={portal.passkeys}
        onAddPasskey={portal.addPasskey}
      />
    </div>
  )
}
```

---

## Schema SDK (`@bunyaan/asaas/sdk/schema`)

For `payload.config.ts` and block definitions:

```typescript
import {
  defineBlock,
  createBlockLocales,
  commonBlockFields,
  buttonField,
  link,
  categoryField,
  editableImageField,
  payableFields,
} from '@bunyaan/asaas/sdk/schema'
```

### `defineBlock()`

Create a custom block:

```typescript
// src/blocks/FeatureGrid/config.ts
import { defineBlock, commonBlockFields } from '@bunyaan/asaas/sdk/schema'
import { locales } from './config.locales'

export const FeatureGridBlock = defineBlock({
  slug: 'featureGrid',
  labels: locales.block,
  imageURL: '/admin/icons/feature-grid.svg',
  
  fields: [
    commonBlockFields.sectionHeader(),
    commonBlockFields.alternateBgColor(),
    {
      name: 'features',
      type: 'array',
      label: locales.features,
      minRows: 1,
      maxRows: 6,
      fields: [
        { name: 'icon', type: 'text' },
        { name: 'title', type: 'text', localized: true },
        { name: 'description', type: 'textarea', localized: true },
      ],
    },
    commonBlockFields.ctaButton(),
  ],
})
```

### `commonBlockFields`

Pre-built field groups:

```typescript
commonBlockFields.sectionHeader()      // Section title + subtitle
commonBlockFields.alternateBgColor()   // Alternate background toggle
commonBlockFields.ctaButton()          // Call-to-action button
commonBlockFields.mediaImage()         // Editable image field
```

### `createBlockLocales()`

Generate localized labels:

```typescript
// src/blocks/FeatureGrid/config.locales.ts
import { createBlockLocales } from '@bunyaan/asaas/sdk/schema'

export const locales = createBlockLocales({
  block: { en: 'Feature Grid', ar: 'شبكة الميزات' },
  features: { en: 'Features', ar: 'الميزات' },
  icon: { en: 'Icon', ar: 'الأيقونة' },
  title: { en: 'Title', ar: 'العنوان' },
  description: { en: 'Description', ar: 'الوصف' },
})
```

---

## Best Practices

### 1. Never Import Server Code in Client

```typescript
// ❌ Wrong - causes build errors
'use client'
import { asaasServer } from '@bunyaan/asaas/sdk/server'

// ✅ Correct
'use client'
import { useAsaas, asaas } from '@bunyaan/asaas/sdk'
```

### 2. Use Semantic Theme Tokens

```tsx
// ❌ Wrong - breaks dark mode
<div className="bg-white text-black">

// ✅ Correct
const { theme } = useAsaas()
<div className={`${theme.tokens.background} ${theme.tokens.foreground}`}>
```

### 3. Never Hardcode URLs

```tsx
// ❌ Wrong - breaks when admin changes slugs
<Link href="/cart">Cart</Link>

// ✅ Correct
const { routing } = useAsaas()
<Link href={routing.urls.cart}>Cart</Link>
```

### 4. Use Currency Resolution

```tsx
// ❌ Wrong - doesn't handle multi-currency
<p>${product.priceInUSD / 100}</p>

// ✅ Correct
const { currency } = useAsaas()
<p>{currency.format(product.pricing?.price)}</p>
```

### 5. Respect RTL Direction

```tsx
// ❌ Wrong - doesn't flip for Arabic
<div className="ml-4">

// ✅ Correct - uses logical properties
<div className="ms-4">

// Or read direction
const { i18n } = useAsaas()
<div dir={i18n.dir}>
```

## Related

- [Custom Headers & Footers](./custom-headers-footers.md) — Replace default UI
- [Blocks Guide](./blocks.md) — Creating custom blocks
- [Themes Guide](./themes.md) — Theme system

---

[← Back to Feature Guides](../README.md#-feature-guides)
