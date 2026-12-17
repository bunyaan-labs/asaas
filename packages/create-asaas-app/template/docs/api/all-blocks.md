[← Back to API Reference](./README.md)

---

# All Asaas Blocks Reference

Complete reference of all pre-built page blocks included in Asaas.

---

## Overview

Asaas provides 50+ pre-built blocks organized into functional groups. All blocks:
- Support light and dark mode automatically
- Are RTL-compatible
- Include `alternateBgColor` toggle for visual rhythm
- Can be hidden via `hideBlocks` configuration
- Can be overridden with custom components

---

## Block Groups Quick Reference

| Group | Blocks | Purpose |
|-------|--------|---------|
| [Hero & Media](#hero--media) | 5 blocks | Landing sections, visual impact |
| [Content & Layout](#content--layout) | 15 blocks | General content, features, posts |
| [E-Commerce](#e-commerce) | 10 blocks | Products, cart, checkout |
| [Reservations](#reservations) | 8 blocks | Services, booking, scheduling |
| [Auth & Accounts](#auth--accounts) | 15 blocks | Login, registration, user dashboard |
| [Marketing](#marketing) | 7 blocks | Testimonials, pricing, newsletters |
| [Forms](#forms) | 3 blocks | Contact, forms, testimonial submission |
| [System & Essentials](#system--essentials) | 5 blocks | 404, maintenance, offline |

---

## Hero & Media

### `heroCarousel`

Full-width image/video carousel with text overlays and CTAs.

**When to use:** Home page, landing pages needing multiple hero slides.

**Fields:**
- `slides[]` — Array of slides with image, heading, subtitle, CTA

**Example in Admin:**
1. Add Hero Carousel block
2. Add slides with background images
3. Set heading and CTA for each slide

---

### `heroVideo`

Full-screen background video with text overlay.

**When to use:** High-impact landing pages, product launches.

**Fields:**
- `video` — Video file or URL
- `heading`, `subtitle` — Text overlay (localized)
- `cta` — Call-to-action button

---

### `heroSplit`

Side-by-side hero with image on one side, content on the other.

**When to use:** Product pages, about pages, feature introductions.

**Fields:**
- `image` — Featured image
- `heading`, `subtitle`, `body` — Content (localized)
- `cta` — Call-to-action
- `imagePosition` — `'left'` or `'right'`

---

### `heroLeadCapture`

Hero section with email capture form for waitlists or newsletters.

**When to use:** Pre-launch pages, newsletter signups, lead generation.

**Fields:**
- `heading`, `subtitle` — Text (localized)
- `backgroundImage` — Optional background
- `formFields` — Configurable form fields
- `submitLabel` — Button text

---

### `imageText`

Image with adjacent text content block.

**When to use:** Feature explanations, about sections, product highlights.

**Fields:**
- `image` — Featured image
- `heading`, `body` — Content (localized)
- `imagePosition` — `'left'` or `'right'`
- `cta` — Optional CTA

---

## Content & Layout

### `richTextEditor`

Standard rich text content block powered by Lexical editor.

**When to use:** Long-form content, articles, general text.

**Fields:**
- `content` — Lexical rich text (localized)

---

### `faq`

Expandable FAQ accordion section.

**When to use:** FAQ pages, product Q&A, support sections.

**Fields:**
- `heading` — Section title (localized)
- `faqs[]` — Array of question/answer pairs

---

### `featureCardsGrid`

Grid of feature cards with icons, titles, and descriptions.

**When to use:** Feature showcases, benefits lists, service overviews.

**Fields:**
- `heading`, `subtitle` — Section header (localized)
- `features[]` — Array with icon, title, description per card
- `columns` — 2, 3, or 4 column layout

---

### `statsBlock`

Display key statistics with numbers and labels.

**When to use:** Social proof, company stats, achievements.

**Fields:**
- `stats[]` — Array with number, label, suffix (e.g., "500+", "Customers")
- `heading` — Optional section title

---

### `processSteps`

Numbered or icon-based process/how-it-works section.

**When to use:** Explain processes, onboarding steps, how it works.

**Fields:**
- `heading` — Section title
- `steps[]` — Array with number/icon, title, description
- `layout` — `'horizontal'` or `'vertical'`

---

### `teamBlock`

Team member grid with photos, names, and roles.

**When to use:** About pages, team introductions.

**Fields:**
- `heading` — Section title
- `members[]` — Array with photo, name, role, bio, social links

---

### `logoCards`

Logo showcase grid (partners, clients, press).

**When to use:** Trust badges, partner logos, press mentions.

**Fields:**
- `heading` — Section title
- `logos[]` — Array of logo images with optional links

---

### `postsList`

Blog post listing with filtering and pagination.

**When to use:** Blog index, news section, resource library.

**Fields:**
- `heading` — Section title
- `postsPerPage` — Pagination size
- `showFilters` — Enable category/tag filters
- `featuredFirst` — Show featured posts first

---

### `singlePost`

Individual blog post display block.

**When to use:** Blog post detail pages (via page templates).

**Fields:**
- Auto-injects post content, author, date from template context

---

### `featuredPost`

Highlight a single featured post.

**When to use:** Home page blog teaser, sidebar featured content.

**Fields:**
- `post` — Relationship to specific post
- `layout` — Card style variant

---

### `pageHeader`

Page title section with optional breadcrumbs and background.

**When to use:** Top of content pages, section introductions.

**Fields:**
- `heading`, `subtitle` — Page title (localized)
- `backgroundImage` — Optional background
- `showBreadcrumbs` — Enable breadcrumb trail

---

### `sectionNav`

Sub-navigation for page sections (anchor links).

**When to use:** Long pages with multiple sections, documentation.

**Fields:**
- `links[]` — Array of anchor links with labels

---

### `searchResults`

Search results display with filtering.

**When to use:** Search page, search results sections.

**Fields:**
- `showFilters` — Enable collection/category filters
- `resultsPerPage` — Pagination size

---

### `comparisonTable`

Side-by-side feature comparison table.

**When to use:** Product comparisons, plan comparisons.

**Fields:**
- `heading` — Section title
- `columns[]` — Items to compare
- `features[]` — Feature rows with values per column

---

### `featureSpotlight`

Large feature highlight with image and detailed description.

**When to use:** Key feature callouts, product highlights.

**Fields:**
- `heading`, `body` — Content (localized)
- `image` — Feature screenshot/image
- `cta` — Optional CTA

---

### `showcaseBento`

Bento grid gallery layout for visual showcases.

**When to use:** Portfolio, image galleries, visual storytelling.

**Fields:**
- `items[]` — Array of images with optional captions
- `layout` — Grid layout variant

---

## E-Commerce

### `featuredProducts`

Product carousel or grid showcase.

**When to use:** Home page product highlights, category features.

**Fields:**
- `heading` — Section title
- `products` — Manual selection or automatic (featured, bestsellers)
- `layout` — `'carousel'` or `'grid'`

---

### `productCategories`

Category cards grid for product navigation.

**When to use:** Shop landing page, category navigation.

**Fields:**
- `heading` — Section title
- `categories` — Manual or automatic category selection
- `showProductCount` — Display product counts

---

### `productPromoBanner`

Promotional banner for sales, discounts, or featured products.

**When to use:** Sale announcements, promotional highlights.

**Fields:**
- `heading`, `subtitle` — Promo text (localized)
- `backgroundImage` — Banner background
- `cta` — Shop now button
- `badge` — Sale badge text

---

### `productsList`

Full product listing with filters, search, and pagination.

**When to use:** Shop page, category pages.

**Fields:**
- `showFilters` — Enable category/price filters
- `showSearch` — Enable search bar
- `productsPerPage` — Pagination size
- `defaultSort` — Default sort order

---

### `singleProduct`

Individual product detail display.

**When to use:** Product detail pages (via page templates).

**Features:**
- Image gallery
- Variant selector
- Add to cart
- Price display
- Description tabs

---

### `cart`

Shopping cart display and management.

**When to use:** Cart page.

**Features:**
- Item list with quantities
- Price calculations
- Remove/update items
- Proceed to checkout

---

### `checkout`

Multi-step checkout flow.

**When to use:** Checkout page.

**Features:**
- Address forms
- Shipping selection
- Payment integration
- Order summary

---

### `orderHistory`

Customer order history list.

**When to use:** Account page, order history section.

**Features:**
- Order list with status
- Pagination
- Order details links

---

### `orderDetail`

Individual order detail view.

**When to use:** Order confirmation, order detail page.

**Features:**
- Order summary
- Item list
- Shipping/billing info
- Status tracking

---

### `orderConfirmation`

Post-purchase confirmation display.

**When to use:** Thank you page after checkout.

**Features:**
- Order summary
- Confirmation message
- Next steps

---

## Reservations

### `servicesGrid`

Service card grid for booking selection.

**When to use:** Services page, booking starting point.

**Fields:**
- `heading` — Section title
- `services` — Manual or category-based selection
- `showPrices` — Display pricing
- `showDuration` — Display service duration

---

### `servicesList`

Full service listing with filters and pagination.

**When to use:** Services index page.

**Fields:**
- `showFilters` — Enable filters
- `servicesPerPage` — Pagination size

---

### `singleService`

Individual service detail display.

**When to use:** Service detail pages (via page templates).

**Features:**
- Service description
- Pricing
- Duration
- Book now CTA

---

### `featuredService`

Highlight a specific service.

**When to use:** Home page service teaser.

**Fields:**
- `service` — Relationship to specific service
- `layout` — Display variant

---

### `bookingWizard`

Multi-step booking flow.

**When to use:** Booking page.

**Features:**
- Service selection
- Provider/date/time selection
- Customer details
- Confirmation

---

### `bookingHistory`

Customer booking/appointment history.

**When to use:** Account page, appointments section.

**Features:**
- Booking list with status
- Reschedule/cancel options
- Pagination

---

### `bookingDetail`

Individual booking detail view.

**When to use:** Booking confirmation, detail page.

**Features:**
- Booking summary
- Service/provider info
- Date/time
- Status

---

## Auth & Accounts

### `login`

User login form.

**When to use:** Login page.

**Features:**
- Email/password
- Social login buttons
- Magic link option
- Remember me
- Forgot password link

---

### `register`

User registration form.

**When to use:** Signup page.

**Features:**
- Registration fields
- Password requirements
- Terms acceptance
- Social signup

---

### `forgotPassword`

Password reset request form.

**When to use:** Forgot password page.

**Features:**
- Email input
- Send reset link

---

### `resetPassword`

New password entry form.

**When to use:** Password reset page (from email link).

**Features:**
- New password input
- Confirm password
- Password requirements

---

### `twoFactor`

Two-factor authentication challenge.

**When to use:** 2FA verification page.

**Features:**
- OTP input
- Authenticator app support
- Backup codes option

---

### `twoFactorSetup`

Two-factor authentication setup flow.

**When to use:** Account security settings.

**Features:**
- QR code display
- Verification step
- Backup codes

---

### `accountSecurity`

Security settings management.

**When to use:** Account security page.

**Features:**
- Password change
- 2FA toggle
- Session management

---

### `account`

User account dashboard.

**When to use:** Account home page.

**Features:**
- Account overview
- Quick links to sections

---

### `profile`

User profile editing.

**When to use:** Profile settings page.

**Features:**
- Name, email, avatar
- Contact preferences

---

### `userDashboard`

Comprehensive user dashboard.

**When to use:** Account main page.

**Features:**
- Recent orders
- Upcoming bookings
- Quick actions

---

### `addressList`

Saved addresses management.

**When to use:** Account addresses section.

**Features:**
- Address list
- Add/edit/delete
- Set default

---

### `orderList`

Order history in account context.

**When to use:** Account orders section.

---

### `bookingsList`

Booking history in account context.

**When to use:** Account bookings section.

---

### `favouritesList`

Saved favorites/wishlist.

**When to use:** Account favorites section.

**Features:**
- Saved products/services
- Remove from favorites
- Add to cart

---

### `notificationsList`

User notifications center.

**When to use:** Account notifications section.

**Features:**
- Notification list
- Mark as read
- Notification preferences

---

### `reviewsList`

User's submitted reviews.

**When to use:** Account reviews section.

---

### `publicProfile`

Public user profile display.

**When to use:** Public profile pages.

---

## Marketing

### `testimonialsBlock`

Customer testimonials display.

**When to use:** Home page, landing pages, trust building.

**Fields:**
- `heading` — Section title
- `testimonials` — Manual or automatic selection
- `layout` — `'carousel'`, `'grid'`, `'masonry'`

---

### `pricingTable`

Pricing plans comparison table.

**When to use:** Pricing page, plan selection.

**Fields:**
- `heading` — Section title
- `plans[]` — Array of pricing plans with features
- `highlightPlan` — Recommended plan

---

### `ctaBanner`

Call-to-action banner section.

**When to use:** Page endings, promotional sections.

**Fields:**
- `heading`, `subtitle` — CTA text (localized)
- `backgroundImage` — Optional background
- `cta` — Action button

---

### `subscriptionBlock`

Newsletter signup form.

**When to use:** Footer, dedicated newsletter section.

**Fields:**
- `heading`, `subtitle` — Form text
- `emailPlaceholder` — Input placeholder

---

### `newsletterUnsubscribe`

Newsletter unsubscribe confirmation.

**When to use:** Unsubscribe page.

---

### `adsenseBlock`

Google AdSense ad placement.

**When to use:** Monetized content pages.

**Fields:**
- `adSlot` — AdSense slot ID
- `adFormat` — Ad format type

---

### `submitTestimonial`

Testimonial submission form.

**When to use:** Collect customer testimonials.

**Fields:**
- `heading` — Form title
- `successMessage` — Confirmation text

---

## Forms

### `contactBlock`

Contact form with configurable fields.

**When to use:** Contact page.

**Fields:**
- `heading` — Section title
- `fields[]` — Form field configuration
- `submitLabel` — Button text
- `successMessage` — Confirmation text

---

### `formBlock`

Dynamic form builder block (uses Payload Form Builder plugin).

**When to use:** Custom forms, surveys, applications.

**Fields:**
- `form` — Relationship to Forms collection

---

## System & Essentials

### `notFound`

404 not found page content.

**When to use:** 404 error page.

**Fields:**
- `heading`, `message` — Error text
- `cta` — Return home button

---

### `maintenance`

Maintenance mode page content.

**When to use:** Maintenance/coming soon page.

**Fields:**
- `heading`, `message` — Maintenance text
- `countdown` — Optional countdown timer

---

### `offline`

Offline fallback content (PWA).

**When to use:** Offline page for PWA.

---

### `taxBreakdown`

Tax breakdown display for orders.

**When to use:** Checkout, order summary.

---

### `giftCardsList`

Gift card management in account.

**When to use:** Account gift cards section.

---

## Customizing Blocks

### Override a Block Component

```typescript
// asaas.config.ts or payload.config.ts
asaasPlugin({
  blocks: {
    components: {
      heroSplit: MyCustomHeroSplit,
      testimonials: MyCustomTestimonials,
    },
  },
})
```

### Hide Blocks

```typescript
asaasPlugin({
  hideBlocks: ['adsenseBlock', 'giftCardsList'],
})
```

### Add Custom Blocks

```typescript
import { defineBlock } from '@bunyaan/asaas/sdk/schema'

const MyCustomBlock = defineBlock({
  slug: 'my-custom-block',
  labels: { singular: 'My Block', plural: 'My Blocks' },
  group: 'Content & Layout',
  fields: [/* ... */],
})

asaasPlugin({
  blocks: {
    extra: [MyCustomBlock],
  },
})
```

---

## Related

- [Blocks Guide](../guides/blocks.md) — Creating custom blocks
- [Features & Visibility](../guides/features-visibility.md) — Hiding blocks
- [Frontend Editor](../guides/frontend-editor.md) — Inline editing

---

[← Back to API Reference](./README.md)
