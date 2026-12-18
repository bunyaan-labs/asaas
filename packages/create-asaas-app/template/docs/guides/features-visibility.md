# Features & Visibility Configuration Guide

[← Back to Feature Guides](../README.md#-feature-guides)

This guide covers how to toggle features on/off and control what collections, globals, and blocks appear in the admin panel. Keep your admin interface clean by showing only what your project needs.

## What's Included Out-of-the-Box

Asaas provides granular control over every feature and UI element:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Feature Modules** | Toggle payments, analytics, bookings, e-commerce, accounts, content, themes | `modules: { ... }` |
| **Hide Collections** | Remove collections from admin panel | `hideCollections: [...]` |
| **Hide Globals** | Remove globals from admin panel | `hideGlobals: [...]` |
| **Hide Blocks** | Remove blocks from page builder | `hideBlocks: [...]` |
| **Admin Visibility** | Per-role visibility for collections, globals, fields | `adminVisibility: { ... }` |
| **Granular Module Config** | Enable/disable sub-features within modules | `modules.accounts.features: { ... }` |
| **Conditional Disabling** | Disable features based on environment | Code-based logic |

**To configure:** Set options in `asaasPlugin({...})` in `payload.config.ts`

**To use admin visibility:** Define role-based rules for collections, globals, and fields

**To verify:** Check admin panel to confirm hidden items are removed

---

## Feature Modules

Asaas organizes functionality into modules that can be enabled, disabled, or configured individually.

### Available Modules

| Module | Description | Default |
|--------|-------------|---------|
| `payments` | Payment gateways, transactions, refunds | `true` |
| `analytics` | Page views, live visitors, geo tracking | `true` |
| `reservations` | Services, providers, bookings, scheduling | `true` |
| `ecommerce` | Products, variants, orders, cart, checkout | `true` |
| `accounts` | Registration, social login, passkeys, 2FA | `true` |
| `content` | Pages, posts, FAQs, rich text blocks | `true` |
| `theme` | Theme settings, color palettes, dark mode | `true` |

### Toggling Modules

```typescript
// payload.config.ts
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      modules: {
        // Disable entire modules
        reservations: false,  // No booking system needed
        analytics: false,     // Using external analytics
        
        // Enable with defaults
        ecommerce: true,
        payments: true,
        content: true,
        
        // Enable with granular configuration
        accounts: {
          features: {
            registration: true,
            socialLogin: false,   // No OAuth providers
            passkeys: false,      // No biometric login
            twoFactor: true,
          },
        },
      },
    }),
  ],
})
```

### Module-Specific Configuration

#### Payments Module

```typescript
modules: {
  payments: {
    stripe: true,
    paypal: false,
    mollie: false,
    cashOnDelivery: true,
    bankTransfer: true,
  },
}
```

#### Analytics Module

```typescript
modules: {
  analytics: {
    features: {
      pageViews: true,
      liveVisitors: false,     // Disable real-time tracking
      geoTracking: false,      // Disable country tracking
    },
    collections: {
      pageViews: true,
      liveVisitors: false,     // Hide live visitors collection
    },
  },
}
```

#### Reservations Module

```typescript
modules: {
  reservations: {
    features: {
      services: true,
      providers: true,
      bookings: true,
      reminders: false,    // Disable email/SMS reminders
      deposits: false,     // Disable deposit collection
    },
  },
}
```

#### eCommerce Module

```typescript
modules: {
  ecommerce: {
    features: {
      products: true,
      orders: true,
      reviews: false,      // Disable product reviews
      wishlist: false,     // Disable wishlist
    },
    admin: {
      bulkEditor: false,   // Disable bulk product editor
      productImport: false, // Disable CSV import
    },
  },
}
```

#### Content Module

```typescript
modules: {
  content: {
    collections: {
      pages: true,
      posts: false,  // Disable blog
      faqs: true,
    },
    blocks: {
      heroCarousel: true,
      heroVideo: false,
      faq: true,
    },
  },
}
```

---

## Hiding Collections

Hide collections from the admin panel sidebar and navigation.

### Global Hide (All Users)

```typescript
asaasPlugin({
  // Simple array of slugs
  hideCollections: ['faqs', 'announcements', 'newsletters'],
  
  // Or use a predicate function
  hideCollections: (slug) => slug.startsWith('social-'),
  
  // Or boolean mapping
  hideCollections: {
    'faqs': true,
    'announcements': true,
    'social-likes': true,
    'social-shares': true,
  },
})
```

### Role-Based Hide

Different roles see different collections:

```typescript
asaasPlugin({
  // Shorthand syntax
  hideCollectionsByRole: {
    // Admins see everything except social internals
    admin: ['social-likes', 'social-dislikes', 'social-shares'],
    
    // Editors can't see users, orders, or payment data
    editor: ['users', 'orders', 'transactions', 'shipping-zones'],
    
    // Members (if they have admin access) see very limited
    member: ['users', 'orders', 'transactions', 'products', 'variants'],
  },
})
```

### Advanced Role Visibility

For complex scenarios, use `adminVisibility`:

```typescript
asaasPlugin({
  adminVisibility: {
    roles: {
      admin: {
        hideCollections: ['social-shares', 'social-likes'],
      },
      editor: {
        hideCollections: ['users', 'orders', 'transactions'],
        hideGlobals: ['payment-settings', 'analytics'],
      },
      // Custom role with predicate
      'store-manager': {
        match: (user) => user.role === 'store-manager',
        // Only show ecommerce collections (hide everything else)
        showCollections: ['products', 'orders', 'variants', 'shipping-zones'],
        hideGlobals: ['theme', 'analytics'],
      },
      // Support agent with function-based rules
      'support-agent': {
        match: (user) => user.role === 'support' || user.department === 'support',
        hideCollections: (slug) => !['users', 'orders', 'contacts'].includes(slug),
      },
    },
  },
})
```

### Combining Multiple Approaches

All visibility options merge together:

```typescript
asaasPlugin({
  // Global hides (always hidden)
  hideCollections: ['deprecated-collection'],
  
  // Role-based hides (hidden for specific roles)
  hideCollectionsByRole: {
    editor: ['users', 'transactions'],
  },
  
  // Advanced visibility (granular control)
  adminVisibility: {
    roles: {
      'content-writer': {
        showCollections: ['posts', 'pages', 'faqs', 'page-media', 'post-media'],
      },
    },
  },
})
```

---

## Hiding Globals

Hide global settings from the admin panel.

### Global Hide

```typescript
asaasPlugin({
  hideGlobals: ['analytics', 'payment-settings'],
  
  // Or with a predicate
  hideGlobals: (slug) => slug.includes('settings') && slug !== 'settings',
})
```

### Role-Based Hide

```typescript
asaasPlugin({
  hideGlobalsByRole: {
    editor: ['payment-settings', 'analytics', 'auth-settings'],
    member: ['theme', 'settings', 'payment-settings', 'analytics'],
  },
})
```

### Via adminVisibility

```typescript
asaasPlugin({
  adminVisibility: {
    roles: {
      editor: {
        hideGlobals: ['payment-settings', 'analytics'],
      },
      'store-manager': {
        showGlobals: ['settings'], // Only see main settings
      },
    },
  },
})
```

---

## Hiding Blocks

Hide page builder blocks from the block picker.

### Global Block Hide

```typescript
asaasPlugin({
  // Array of block slugs
  hideBlocks: [
    'testimonials',
    'pricing-table',
    'adsense-block',
    'hero-video',
  ],
  
  // Or predicate function
  hideBlocks: (slug) => slug.startsWith('legacy-'),
})
```

### Via Content Module

```typescript
asaasPlugin({
  modules: {
    content: {
      blocks: {
        heroCarousel: true,
        heroVideo: false,      // Hide this block
        'pricing-table': false,
        testimonials: false,
      },
    },
  },
})
```

### Programmatic Block Control

```typescript
import { hideBlock, showBlock, extendAsaasPlugin } from '@bunyaan/asaas'

// Hide specific blocks
hideBlock('adsense-block')
hideBlock('testimonials')

// Show a previously hidden block
showBlock('faq')

// Bulk configuration
extendAsaasPlugin({
  hiddenBlocks: ['hero-video', 'pricing-table', 'adsense-block'],
})
```

---

## Disabling Plugins

Toggle bundled plugins on or off.

### Disable Entirely

```typescript
asaasPlugin({
  plugins: {
    // Official Payload plugins
    sentry: false,          // No error tracking
    formBuilder: false,     // No dynamic forms
    importExport: false,    // No CSV import/export
    
    // Third-party plugins
    relatedItems: false,    // No related content suggestions
    
    // Bunyaan ecosystem plugins
    gamification: false,    // No badges/points
    social: false,          // No likes/reviews/shares
    marketing: false,       // No newsletters/announcements
    realtime: false,        // No WebSocket events
    ai: false,              // No AI features
    multisites: false,      // No multi-tenant (default)
  },
})
```

### Disable with Collections Hidden

When you disable a module, related collections are automatically hidden. But you can also explicitly hide them:

```typescript
asaasPlugin({
  plugins: {
    social: false,
  },
  // Explicitly hide social collections (redundant but explicit)
  hideCollections: [
    'social-likes',
    'social-dislikes', 
    'social-favourites',
    'social-ratings',
    'social-reviews',
    'social-review-replies',
    'social-shares',
  ],
})
```

---

## Module-to-Entity Mapping

Reference table showing what collections, globals, and blocks each module controls:

### eCommerce Module

| Type | Slugs |
|------|-------|
| Collections | `products`, `product-media`, `orders`, `shipping-zones`, `variants`, `variant-types`, `variant-options` |
| Globals | — |
| Blocks | `featuredProducts`, `productCategories`, `productPromoBanner`, `singleProductHero`, `checkout`, `cart` |
| Widgets | `revenue-stats` |

### Reservations Module

| Type | Slugs |
|------|-------|
| Collections | `reservations`, `services`, `resources`, `schedules`, `service-media` |
| Globals | — |
| Blocks | `services-grid`, `booking-wizard`, `featured-service`, `single-service` |

### Payments Module

| Type | Slugs |
|------|-------|
| Collections | `transactions`, `refunds`, `subscriptions`, `stripe-connected-accounts`, `mollie-connected-accounts` |
| Globals | `payment-settings` |
| Blocks | — |

### Analytics Module

| Type | Slugs |
|------|-------|
| Collections | `active-sessions`, `device-analytics`, `browser-analytics` |
| Globals | `analytics` |
| Blocks | — |
| Widgets | `quick-stats`, `home-page-views`, `live-visitors`, page views by country/device/browser |

### Content Module

| Type | Slugs |
|------|-------|
| Collections | `posts`, `post-media`, `faqs`, `richtext-media` |
| Globals | — |
| Blocks | `heroCarousel`, `heroVideo`, `imageText`, `ctaBanner`, `faq`, `featureCardsGrid`, `logoCards`, `richTextEditor`, `maintenance` |

### Marketing Module

| Type | Slugs |
|------|-------|
| Collections | `newsletters`, `subscribers`, `announcements`, `coupons`, `contact-media` |
| Globals | — |
| Blocks | `adsenseBlock`, `subscriptionBlock` |

### Gamification Module

| Type | Slugs |
|------|-------|
| Collections | `badges`, `badge-media`, `user-badge-progress`, `user-activity-logs`, `icon-media` |
| Globals | — |
| Blocks | — |

### Social Module

| Type | Slugs |
|------|-------|
| Collections | `social-likes`, `social-dislikes`, `social-favourites`, `social-ratings`, `social-reviews`, `social-review-replies`, `social-shares`, `review-media` |
| Globals | — |
| Blocks | — |

### Categorization Module

| Type | Slugs |
|------|-------|
| Collections | `categories` |
| Globals | — |
| Blocks | — |

### Form Builder Plugin

| Type | Slugs |
|------|-------|
| Collections | `forms`, `form-submissions` |
| Globals | — |
| Blocks | `formBlock` |

### Multisites Plugin (Opt-in)

| Type | Slugs |
|------|-------|
| Collections | `multisites-sites`, `multisites-health-checks`, `multisites-events`, `multisites-security-incidents`, `multisites-audit-logs` |
| Globals | `multisites-hub-settings`, `multisites-agent-settings` |
| Widgets | `multisites-network-overview` |

---

## Complete Configuration Example

A real-world example for a clinic website that only needs booking, content, and authentication:

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      // Core settings
      defaultCurrency: 'GBP',
      
      // Enable only needed modules
      modules: {
        payments: true,         // For booking payments
        reservations: true,     // Core booking feature
        content: true,          // Pages, posts, FAQs
        accounts: {
          features: {
            registration: true,
            twoFactor: true,
            passkeys: false,
            socialLogin: false,
          },
        },
        
        // Disable unused modules
        ecommerce: false,       // No product sales
        analytics: false,       // Using Google Analytics
      },
      
      // Disable unused plugins
      plugins: {
        gamification: false,
        social: false,
        marketing: false,
        relatedItems: false,
        importExport: false,
      },
      
      // Hide collections not needed
      hideCollections: [
        'coupons',
        'categories',  // Not using categorization
      ],
      
      // Hide blocks not needed
      hideBlocks: [
        'adsense-block',
        'pricing-table',
        'testimonials',
        'product-promo-banner',
      ],
      
      // Role-based visibility
      hideCollectionsByRole: {
        editor: [
          'users',
          'transactions',
          'refunds',
        ],
      },
      
      hideGlobalsByRole: {
        editor: [
          'payment-settings',
          'auth-settings',
        ],
      },
    }),
  ],
})
```

---

## Visibility Predicate Reference

All hide options accept three formats:

### 1. Array of Slugs

```typescript
hideCollections: ['products', 'orders', 'variants']
```

### 2. Boolean Mapping

```typescript
hideCollections: {
  'products': true,
  'orders': true,
  'pages': false,  // Explicitly not hidden
}
```

### 3. Predicate Function

```typescript
hideCollections: (slug, user) => {
  // Hide all social collections
  if (slug.startsWith('social-')) return true
  
  // Hide analytics for non-admins
  if (slug.includes('analytics') && user?.role !== 'admin') return true
  
  return false
}
```

### Slug Normalization

Asaas normalizes slugs across formats (kebab-case, camelCase, snake_case):

```typescript
// These all match the same collection
hideCollections: ['post-media']
hideCollections: ['postMedia']
hideCollections: ['post_media']
```

---

## Tips & Best Practices

1. **Start restrictive**: Disable unused modules first, then hide remaining unused collections/blocks
2. **Use modules over hideCollections**: Disabling a module handles related collections automatically
3. **Role-based for multi-user**: Use `hideCollectionsByRole` when different team members need different views
4. **Document your choices**: Add comments explaining why features are disabled
5. **Test visibility**: Log in as different roles to verify the correct items are hidden

```typescript
asaasPlugin({
  // ✅ Good: Document your choices
  modules: {
    ecommerce: false,  // Client sells services, not products
    analytics: false,  // Using Plausible Analytics instead
  },
  
  hideCollections: [
    'faqs',  // Client prefers inline FAQ sections
  ],
})
```

---

## Related Documentation

- [Plugin Ecosystem Guide](./plugins.md) — Plugin configuration options
- [Authentication Guide](./authentication.md) — User roles and access control
- [Blocks Guide](./blocks.md) — Creating and managing blocks
