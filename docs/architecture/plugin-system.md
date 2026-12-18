← [Back to Documentation](../README.md)

---

# Plugin System

How Payload CMS plugins work and how Asaas extends the pattern.

## Payload Plugin Pattern

A Payload plugin is a function that receives a config and returns a modified config:

```typescript
type Plugin = (config: Config) => Config
```

Plugins can:
- Add collections and globals
- Inject hooks (beforeChange, afterRead, etc.)
- Register endpoints
- Add admin UI components

## Plugin Factory Pattern

Asaas plugins use a factory pattern for configuration:

```typescript
// Plugin definition
export const myPlugin = (options: MyPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled) return incomingConfig
    
    const config = { ...incomingConfig }
    
    // Add collections
    config.collections = [
      ...(config.collections || []),
      MyCollection,
    ]
    
    // Add globals
    config.globals = [
      ...(config.globals || []),
      MyGlobal,
    ]
    
    return config
  }

// Usage in payload.config.ts
export default buildConfig({
  plugins: [
    myPlugin({ option1: true }),
  ],
})
```

## Asaas Plugin Architecture

### Core Plugin Structure

```
plugins/asaas/src/
├── export/                  # All public exports (barrel files)
│   ├── index.ts            # Main entry point
│   ├── core.ts             # Core utilities
│   ├── ui.ts               # UI components
│   ├── theme.ts            # Theming
│   ├── fields.ts           # Custom fields
│   └── ...
│
├── accounts/               # Authentication & user management
├── analytics/              # Visitor tracking
├── content/                # Pages, blocks, Lexical
├── core/                   # Utilities, media, extensibility
├── ecommerce/              # Products, cart, checkout, orders
├── essentials/             # Settings, layout, RenderBlocks
├── form-builder/           # Dynamic forms
├── notifications/          # Bridge to realtime plugin
├── payments/               # Payment processors
├── reservations/           # Services, schedules, bookings
├── theme/                  # 5-color engine, fonts
└── ui/                     # Shared UI components
```

### Plugin Composition

The main `asaasPlugin()` orchestrates all modules:

```typescript
export const asaasPlugin = (options: AsaasPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    let config = { ...incomingConfig }
    
    // Core modules (always enabled)
    config = essentialsModule(options)(config)
    config = coreModule(options)(config)
    config = themeModule(options)(config)
    config = contentModule(options)(config)
    config = accountsModule(options)(config)
    
    // Feature modules (configurable)
    if (options.ecommerce !== false) {
      config = ecommerceModule(options)(config)
    }
    if (options.reservations !== false) {
      config = reservationsModule(options)(config)
    }
    if (options.payments !== false) {
      config = paymentsModule(options)(config)
    }
    
    // Companion plugins
    config = categorizationPlugin(options.categorization)(config)
    config = frontendEditorPlugin(options.frontendEditor)(config)
    config = gamificationPlugin(options.gamification)(config)
    config = socialPlugin(options.social)(config)
    config = marketingPlugin(options.marketing)(config)
    config = realtimePlugin(options.realtime)(config)
    
    return config
  }
```

## Companion Plugins

### @bunyaan/payload-categorization

Hierarchical category management:

```typescript
import { categorizationPlugin } from '@bunyaan/payload-categorization'

categorizationPlugin({
  collections: ['products', 'posts'],  // Which collections get categories
  hierarchical: true,                   // Enable parent-child relationships
})
```

### @bunyaan/payload-frontend-editor

Live in-page editing:

```typescript
import { frontendEditorPlugin } from '@bunyaan/payload-frontend-editor'

frontendEditorPlugin({
  collections: ['pages', 'products'],  // Editable collections
  toolbar: true,                        // Show floating toolbar
})
```

### @bunyaan/payload-gamifications

Points, badges, and progress:

```typescript
import { gamificationPlugin } from '@bunyaan/payload-gamifications'

gamificationPlugin({
  pointsPerAction: {
    purchase: 100,
    review: 50,
    referral: 200,
  },
})
```

### @bunyaan/payload-social

Social features:

```typescript
import { socialPlugin } from '@bunyaan/payload-social'

socialPlugin({
  comments: true,
  likes: true,
  reviews: true,
  follows: true,
})
```

### @bunyaan/payload-marketing

Marketing tools:

```typescript
import { marketingPlugin } from '@bunyaan/payload-marketing'

marketingPlugin({
  newsletters: true,
  announcements: true,
  countdownTimers: true,
})
```

### @bunyaan/payload-realtime

Real-time notifications:

```typescript
import { realtimePlugin } from '@bunyaan/payload-realtime'

realtimePlugin({
  websockets: true,
  email: true,
  sms: {
    provider: 'twilio',
    accountSid: process.env.TWILIO_SID,
    authToken: process.env.TWILIO_TOKEN,
  },
})
```

## Plugin Configuration Options

### Boolean Toggle

```typescript
asaasPlugin({
  ecommerce: false,  // Disable entire module
})
```

### Partial Options

```typescript
asaasPlugin({
  ecommerce: {
    extraCollections: ['products'],  // Extend collections
  },
})
```

### Transform Function

```typescript
asaasPlugin({
  ecommerce: (defaults) => ({
    ...defaults,
    currency: 'EUR',
    taxRate: 0.19,
  }),
})
```

## Extending Plugins

### Adding Custom Blocks

```typescript
import { registerBlock, extendAsaasPlugin } from '@bunyaan/asaas'

extendAsaasPlugin({
  blocks: [
    {
      slug: 'customBanner',
      config: CustomBannerConfig,
      Component: CustomBannerComponent,
      category: 'content',
    },
  ],
})
```

### Hiding Built-in Blocks

```typescript
import { extendAsaasPlugin } from '@bunyaan/asaas'

extendAsaasPlugin({
  hiddenBlocks: ['testimonials', 'faq'],  // Hide from page builder
})
```

### Component Overrides

```typescript
import { extendAsaasPlugin } from '@bunyaan/asaas'

extendAsaasPlugin({
  components: {
    ProductCard: CustomProductCard,
    CartDrawer: CustomCartDrawer,
  },
})
```

## Export Architecture

All public APIs are exposed through `src/export/`:

```typescript
// Main entry
import { asaasPlugin } from '@bunyaan/asaas'

// Subpath exports
import { useTheme } from '@bunyaan/asaas/theme'
import { buttonField } from '@bunyaan/asaas/fields'
import { AsaasButton } from '@bunyaan/asaas/ui'
import { PaginatedCollection } from '@bunyaan/asaas/pagination'
```

### Export Rules

1. **All exports live in `src/export/`** — no standalone barrel files elsewhere
2. **Use named exports** — no default exports except the main plugin factory
3. **Keep it tree-shakeable** — avoid circular dependencies between export files
4. **Verify with TypeScript** — `pnpm --filter @bunyaan/asaas typecheck`

## Creating a New Plugin

### 1. Create Directory Structure

```
plugins/my-plugin/
├── src/
│   ├── index.ts           # Plugin factory
│   ├── collections/       # Payload collections
│   ├── globals/           # Payload globals
│   ├── hooks/             # Collection/field hooks
│   ├── components/        # React components
│   └── client.ts          # Client-only exports
├── package.json
└── tsconfig.json
```

### 2. Define Plugin Factory

```typescript
// src/index.ts
import type { Config, Plugin } from 'payload'

export interface MyPluginOptions {
  disabled?: boolean
  // ... other options
}

export const myPlugin = (options: MyPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled) return incomingConfig
    
    return {
      ...incomingConfig,
      collections: [
        ...(incomingConfig.collections || []),
        // Add collections
      ],
    }
  }
```

### 3. Configure Package.json

```json
{
  "name": "@bunyaan/my-plugin",
  "version": "1.0.0",
  "type": "module",
  "publishConfig": {
    "access": "public"
  },
  "exports": {
    ".": "./src/index.ts",
    "./client": "./src/client.ts"
  },
  "peerDependencies": {
    "payload": "^3.0.0",
    "react": "^19.0.0"
  }
}
```

### 4. Link to Demo App

```json
// dev/asaas-demo/package.json
{
  "dependencies": {
    "@bunyaan/my-plugin": "workspace:*"
  }
}
```

```typescript
// dev/asaas-demo/next.config.ts
transpilePackages: [
  '@bunyaan/my-plugin',
]
```

---

← [Back to Documentation](../README.md)
