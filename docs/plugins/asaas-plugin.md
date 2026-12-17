← [Back to Documentation](../README.md)

---

# @bunyaan/asaas

The core Asaas platform plugin. Bundles all essential modules and orchestrates companion plugins.

## Installation

```bash
pnpm add @bunyaan/asaas
```

## Basic Usage

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin(),
  ],
})
```

## Plugin Options

```typescript
interface AsaasPluginOptions {
  // Module toggles
  ecommerce?: boolean | EcommerceOptions
  reservations?: boolean | ReservationsOptions
  payments?: boolean | PaymentsOptions
  
  // Companion plugin options
  categorization?: boolean | CategorizationOptions
  frontendEditor?: boolean | FrontendEditorOptions
  gamification?: boolean | GamificationOptions
  social?: boolean | SocialOptions
  marketing?: boolean | MarketingOptions
  realtime?: boolean | RealtimeOptions
  
  // Global options
  locale?: LocaleOptions
  theme?: ThemeOptions
}
```

### Disabling Modules

```typescript
asaasPlugin({
  ecommerce: false,      // Disable ecommerce entirely
  reservations: false,   // Disable bookings/services
})
```

### Module Configuration

```typescript
asaasPlugin({
  ecommerce: {
    extraCollections: ['products'],
    defaultCurrency: 'EUR',
  },
  payments: {
    stripe: { enabled: true },
    paypal: { enabled: false },
  },
})
```

### Transform Functions

```typescript
asaasPlugin({
  ecommerce: (defaults) => ({
    ...defaults,
    taxRate: 0.19,
    inventory: { trackStock: true },
  }),
})
```

## Bundled Modules

### Accounts

User authentication via Better Auth.

**Collections**: `users`, `sessions`, `accounts`, `addresses`

**Features**:
- Email/password authentication
- OAuth providers (Google, GitHub, etc.)
- Magic link authentication
- Password reset
- User profiles and addresses

### Content

Page builder and CMS content.

**Collections**: `pages`, `page-templates`, `media`

**Features**:
- Block-based page builder
- 50+ pre-built blocks
- Lexical rich text editor
- Dynamic page templates
- Media management

### Ecommerce

Product catalog and shopping.

**Collections**: `products`, `product-variants`, `orders`, `order-items`, `carts`, `cart-items`

**Features**:
- Product management with variants
- Color swatches and size pills
- Shopping cart with persistence
- Checkout flow
- Order management

### Reservations

Bookable services and scheduling.

**Collections**: `services`, `schedules`, `bookings`, `service-providers`

**Features**:
- Service catalog
- Availability calendars
- Booking wizard
- Multi-provider scheduling

### Payments

Payment processor integrations.

**Providers**: Stripe, PayPal, Mollie, Cash on Delivery, Bank Transfer

**Features**:
- Multiple payment methods
- Webhook handling
- Refunds and cancellations
- Payment status tracking

### Theme

Visual theming engine.

**Features**:
- 5-color palette system
- Dark mode support
- Font presets
- CSS variable generation
- Theme templates

## Exports

### Main Entry (`@bunyaan/asaas`)

```typescript
// Plugin factory
export { asaasPlugin } from '@bunyaan/asaas'

// Commonly used exports
export {
  // Hooks
  useTheme,
  useCart,
  usePageUrls,
  usePageDocument,
  
  // Components
  RenderBlocks,
  AsaasButton,
  ImageMedia,
  
  // Services
  getPageUrls,
  getAppSettings,
  
  // Block registry
  registerBlock,
  extendAsaasPlugin,
} from '@bunyaan/asaas'
```

### Subpath Exports

| Path | Contents |
|------|----------|
| `@bunyaan/asaas/theme` | Theme hooks, providers, utilities |
| `@bunyaan/asaas/ui` | UI components |
| `@bunyaan/asaas/fields` | Custom Payload fields |
| `@bunyaan/asaas/pagination` | Pagination components and hooks |
| `@bunyaan/asaas/views` | Page views (SinglePage, etc.) |
| `@bunyaan/asaas/blocks` | Block registry utilities |
| `@bunyaan/asaas/client` | Client-only exports |

## Extension Points

### Custom Blocks

```typescript
import { registerBlock } from '@bunyaan/asaas'

registerBlock({
  slug: 'customBanner',
  config: BannerConfig,
  Component: BannerComponent,
  category: 'content',
})
```

### Component Overrides

```typescript
import { extendAsaasPlugin } from '@bunyaan/asaas'

extendAsaasPlugin({
  components: {
    ProductCard: CustomProductCard,
  },
})
```

### Hidden Blocks

```typescript
extendAsaasPlugin({
  hiddenBlocks: ['testimonials', 'faq'],
})
```

## Directory Structure

```
plugins/asaas/src/
├── export/              # Public API barrels
│   ├── index.ts        # Main entry
│   ├── theme.ts        # @bunyaan/asaas/theme
│   ├── ui.ts           # @bunyaan/asaas/ui
│   └── ...
│
├── accounts/            # Authentication module
├── analytics/           # Visitor tracking
├── content/             # Pages, blocks, Lexical
├── core/                # Utilities, media
├── ecommerce/           # Products, cart, checkout
├── essentials/          # Settings, layout
├── form-builder/        # Dynamic forms
├── notifications/       # Realtime bridge
├── payments/            # Payment processors
├── reservations/        # Services, bookings
├── theme/               # Theming engine
└── ui/                  # Shared components
```

## Contributing

See the [Monorepo Developer Guide](../monorepo-developer-guide.md) for contribution guidelines.

---

← [Back to Documentation](../README.md)
