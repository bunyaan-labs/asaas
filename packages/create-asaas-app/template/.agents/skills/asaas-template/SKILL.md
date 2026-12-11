---
name: asaas-template
description: Complete developer guide and architecture reference for building, extending, and developing plugins in the Asaas (أساس) Foundation monorepo (Payload CMS v3, Next.js 16 App Router, @bunyaan plugin suite).
---

# Asaas Foundation — AI Agent Master Skill

> **Read this file before writing or modifying any code.** It contains authoritative patterns for the Asaas monorepo, the `@bunyaan/asaas` master platform plugin, supporting standalone plugins, and instructions on how AI agents can develop them further.

---

## 1. Monorepo Architecture & Topology

The repository is organized as a **pnpm + Turborepo monorepo** containing publishable packages under `plugins/` and an integration testbed application under `dev/`:

```
ASAS-Template/
├── dev/
│   ├── asaas-demo/                  # Official Next.js 16 + Payload 3 reference app (@asaas/asaas-demo, Spoke)
│   │   ├── src/app/(frontend)/      # Next.js App Router frontend routes & views
│   │   ├── src/app/(payload)/       # Payload CMS admin routes, import map & CSS
│   │   └── src/payload.config.ts    # Demo Payload config mounting asaasPlugin()
│   └── multisites-hub/              # Standalone Multisites Hub demo (@asaas/multisites-hub, port 3040)
│
├── plugins/
│   ├── asaas/                       # @bunyaan/asaas (Master Platform Plugin)
│   │   ├── src/export/              # Consolidated developer exports & subpath barrels
│   │   ├── src/accounts/            # Better Auth, profiles, address management
│   │   ├── src/analytics/           # Analytics, session heatmaps, SVG map
│   │   ├── src/content/             # Content, FAQs, Contacts, Lexical converters
│   │   ├── src/core/                # Platform core utilities, media, getGlobals
│   │   ├── src/ecommerce/           # Storefront, cart, checkout
│   │   ├── src/essentials/          # App Settings, AsaasLayout, RenderBlocks
│   │   ├── src/form-builder/        # Dynamic form fields, validation
│   │   ├── src/multisites/          # Bridge to @bunyaan/payload-multisites (collectors, checks, 7 detectors)
│   │   ├── src/notifications/       # Bridge to @bunyaan/payload-realtime
│   │   ├── src/payments/            # Stripe, PayPal, Mollie, COD, Bank Transfer
│   │   ├── src/reservations/        # Services catalog, booking calendar
│   │   ├── src/theme/               # 8-color theme engine, SCSS variables
│   │   └── src/ui/                  # UI components, filters, and primitives
│   ├── categorization/              # @bunyaan/payload-categorization
│   ├── frontend-editor/             # @bunyaan/payload-frontend-editor
│   ├── gamification/                # @bunyaan/payload-gamifications
│   ├── social/                      # @bunyaan/payload-social
│   ├── marketing/                   # @bunyaan/payload-marketing
│   ├── multisites/                  # @bunyaan/payload-multisites (Hub-and-Spoke Fleet Control Plane)
│   └── realtime/                    # @bunyaan/payload-realtime
│
├── docs/                            # Deep-dive architecture and subsystem documentation
├── package.json                     # Monorepo root scripts & devDependencies
├── pnpm-workspace.yaml              # Workspace package definitions
└── turbo.json                       # Turborepo task pipelines
```

### Core vs. User-Land Boundary (CRITICAL)

| Domain               | Core (`plugins/*`)                               | User-Land (`dev/asaas-demo` or Consumer App)                   |
| :------------------- | :----------------------------------------------- | :------------------------------------------------------------- |
| **Identity**         | Published `@bunyaan/*` npm packages.             | Consumer application.                                          |
| **Logic**            | Generic, multi-tenant, modular, strictly typed.  | Project-specific routes, brand styling, custom business rules. |
| **Secrets & Config** | Never hardcode URLs, credentials, or tenant IDs. | Loaded from `.env` and injected into plugin options.           |
| **Modifications**    | AI develops new features as plugin capabilities. | Custom code wraps or consumes plugin exports.                  |

---

## 2. Using the Asaas Platform Plugin (`@bunyaan/asaas`)

`@bunyaan/asaas` is the central platform plugin. It bundles payments, analytics, reservations, eCommerce, licensing, content, theming, and automatically mounts the standalone Bunyaan plugins.

### 1. Mounting in `payload.config.ts`

```ts
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'
import { getServerSideURL } from '@bunyaan/asaas/utils'

export default buildConfig({
  // ...db, email, admin config
  plugins: [
    asaasPlugin({
      licenseKey: process.env.BUNYAAN_LICENSE_KEY,
      isAdmin: (user) => user?.role === 'admin',
      isEditor: (user) => user?.role === 'admin' || user?.role === 'editor',
      isMember: (user) => user?.role === 'member',
      modules: {
        payments: true, // Stripe, PayPal, Mollie, Cash on Delivery, POS
        analytics: true, // Native internal page-view counters & geo map
        reservations: true, // Booking and appointment scheduling
        ecommerce: true, // Multi-currency catalog, orders, checkout
        content: true, // Pages, posts, faqs, announcements
        theme: true, // Theme settings and color presets
      },
      plugins: {
        categorization: true, // Hierarchical taxonomy & tree views
        gamification: true, // Points, badges, leaderboards
        marketing: true, // Newsletters, subscribers, announcements
        frontendEditor: true, // Live in-page inline editing
        social: true, // Likes, reviews, ratings, shares
        realtime: true, // Email, SMS, WebSockets
        multisites: false, // Opt-in Hub-and-Spoke Fleet Control Plane ({ role: 'agent' | 'hub' | 'both' }) — see .agents/skills/multisites/SKILL.md
        // AI Copilot - grant access to custom collections
        ai: {
          platformName: 'My Platform',
          dataAccess: {
            collections: {
              // Your custom collections must be explicitly granted access
              courses: { access: 'propose', description: 'Course catalog' },
              'course-enrollments': { access: 'read', excludeFields: ['studentEmail'] },
            },
          },
        },
      },
    }),
  ],
})
```

### 1.1 AI Copilot Data Access Configuration (CRITICAL)

> **IMPORTANT**: The AI Copilot is **unaware of custom collections by default**. You must explicitly grant access via `plugins.ai.dataAccess.collections` for the AI to query or propose changes to your collections.

#### Access Levels

| Level       | AI Capabilities                                     | Use Case                             |
| ----------- | --------------------------------------------------- | ------------------------------------ |
| `'none'`    | Hidden from AI (default)                            | Sensitive internal collections       |
| `'read'`    | Query documents, generate charts, answer questions  | Analytics, reporting                 |
| `'propose'` | Read + propose create/update/delete via Trust Layer | Full AI assistance with human review |

#### Configuration Pattern

```typescript
asaasPlugin({
  plugins: {
    ai: {
      platformName: 'My Platform', // Shown in AI system prompt
      dataAccess: {
        collections: {
          // Grant full propose access
          courses: {
            access: 'propose',
            description: 'Course catalog with pricing and enrollment limits',
            maxItemsPerProposal: 10, // Limit bulk operations
            allowDelete: false, // Block delete proposals (default)
          },
          // Grant read-only access with PII protection
          'course-enrollments': {
            access: 'read',
            description: 'Student enrollment records',
            excludeFields: ['studentEmail', 'paymentDetails'], // Hide from AI
          },
        },
        globals: {
          'course-settings': { access: 'read' },
        },
        denied: ['api-keys', 'internal-logs'], // Always blocked
      },
    },
  },
})
```

#### What the AI Can Do

**With `'read'` access:**

- _"Show me all courses with less than 5 seats remaining"_
- _"Chart enrollments by course this month"_
- _"What's our most popular course?"_

**With `'propose'` access:**

- _"Create a new JavaScript course priced at $99"_
- _"Update the React course description"_
- _"Increase all course prices by 10%"_

All mutations go through the **Trust Layer** for human review before applying.

#### Built-in PII Protection

Fields in `DEFAULT_PII_EXCLUDES` are automatically hidden: `password`, `hash`, `salt`, `resetPasswordToken`, `apiKey`, `sessions`, etc. Your `excludeFields` are merged with these defaults.

### 2. Role-Based Access Control Architecture (Admin, Editor, Member)

Asaas implements a strict, standardized 3-tier user role hierarchy:

1. **The Three Core Asaas Roles**:
   - **`Admin` (`'admin'`)**: Unrestricted platform administration. Can access Payload Admin panel, configure payment gateways, manage global settings, invite/delete users, and execute critical operations.
   - **`Editor` (`'editor'`)**: Editorial and content control. Can access Payload Admin panel to author and manage content (pages, posts, media, FAQs, categories), but **cannot** manage payment settings, change system configurations, or delete users.
   - **`Member` (`'member'`)**: Regular authenticated frontend user (customers, subscribers, clients, booking visitors). **MANDATORY SECURITY RULE**: Member users are **STRICTLY NOT ALLOWED** to access the Payload Admin panel under any circumstance.

2. **Custom Application Roles & Predicate Evaluation**:
   Developers can create their own custom roles as they wish in their database/application (e.g. `'superadmin'`, `'tenant_admin'`, `'support_agent'`, `'content_manager'`, `'vip_customer'`, `'subscriber'`). However, **these custom roles MUST be mapped to Asaas's three base roles** by passing evaluation predicates to `asaasPlugin`:

   ```ts
   asaasPlugin({
     // Root level or under access: { ... }
     isAdmin: (user) => user?.role === 'superadmin' || user?.role === 'admin',
     isEditor: (user) => user?.role === 'content_manager' || user?.role === 'editor',
     isMember: (user) =>
       user?.role === 'vip_customer' || user?.role === 'subscriber' || user?.role === 'member',
   })
   ```

   If omitted, predicates fall back to checking the default values: `role === Roles.Admin`, `role === Roles.Editor`, `role === Roles.Member` (or matching array entries in `user.roles`).
   **Default Member Assignment**: In Asaas, **any authenticated user that is not an admin or editor is automatically given the Member role by default**, even if the developer does not provide an access function or omits `isMember`. This guarantees all authenticated customers, subscribers, and clients seamlessly hold Member access without requiring custom boilerplate.

3. **Collection Access Immutability (NO Overriding Inside Asaas Collections)**:
   - Developers and AI agents are **NOT permitted to override what roles can do inside Asaas collections or globals**.
   - Asaas collections (`users`, `profiles`, `pages`, `posts`, `faqs`, `shipping-zones`, `orders`, `products`, `transactions`, `reservations`, etc.) have pre-engineered, battle-tested access control rules derived from `isAdmin`, `isEditor`, and `isMember`.
   - Overriding collection-level access introduces severe security vulnerabilities, broken relational queries, and cross-plugin conflicts. Custom permissions belong on custom consumer collections (`options.collections`), not by mutating internal Asaas collection definitions.

4. **Admin Panel Access Verification**:
   - Always use `canAccessAdmin(user)` (or `canAccessAdmin` as Payload access handler) to check if a user is allowed to access the admin panel.
   - `canAccessAdmin` explicitly returns `false` if `isMember(user)` is true (unless the user also satisfies `isAdmin` or `isEditor`), and only grants entry to `isAdmin` or `isEditor`.

### 3. Admin Panel Visibility & Module Deactivation

`@bunyaan/asaas` provides automated and manual admin panel visibility controls:

#### Automated Module-Driven Hiding

When a module or companion plugin is disabled (e.g., `modules: { ecommerce: false }` or `plugins: { social: false }`), the plugin **automatically hides all related collections, blocks, globals, and dashboard widgets** from the Payload Admin panel:

- `modules.ecommerce === false`: Hides `products`, `orders`, `variants`, `shipping-zones`, eCommerce blocks (`cart`, `checkout`, `featuredProducts`), and the revenue stats dashboard widget.
- `modules.reservations === false`: Hides `reservations`, `services`, `resources`, `schedules`, and reservation blocks (`services-grid`, `booking-wizard`).
- `modules.analytics === false`: Hides visitor analytics collections, globals, and dashboard widgets.
- `modules.payments === false`: Hides `transactions`, `refunds`, `subscriptions`, and `payment-settings`.
- `plugins.social === false`: Hides all `social-*` collections and review/rating blocks.

#### Explicit Collection & Block Hiding & Custom Block Extensibility

Developers can hide specific collections or page builder blocks across **both** `pages` and `page-templates` using `hideCollections`, `hideBlocks`, `hideGlobals`, or programmatic helpers (`hideBlock`, `showBlock`, `extendAsaasPlugin`, `registerBlock`, `registerBlockComponents`):

```ts
import { asaasPlugin, extendAsaasPlugin, hideBlock } from '@bunyaan/asaas'

asaasPlugin({
  // Hide specific collections (array, boolean map, or predicate function)
  hideCollections: ['shipping-zones', 'refunds'],

  // Hide specific page builder blocks from the editor picker (pages + page-templates)
  hideBlocks: {
    'archive-block': true,
    'code-block': true,
  },

  // Dynamic filter function
  hideGlobals: (slug) => slug.startsWith('internal-'),

  // Page builder blocks customization:
  blocks: {
    extra: [MyPromoBlock], // Append custom blocks
    groups: {
      myPromo: 'Marketing', // Categorize under admin group
      faq: 'Support Desk', // Re-group built-in blocks
    },
    defaultGroup: 'Custom Blocks',
  },
  // Or shorthands & overrides:
  // extraBlocks: [MyPromoBlock],
  // blockGroups: { myPromo: 'Marketing' },
  // components: { login: CustomLoginBlock },
  // pageBlocks: (defaultBlocks) => defaultBlocks.filter((block) => block.slug !== 'archive-block'),
})

// Or use the extensibility helpers anywhere at app initialization:
extendAsaasPlugin({
  blocks: [{ slug: 'myPromo', block: MyPromoBlock, component: MyPromoComponent }],
  hiddenBlocks: ['adsenseBlock'],
  components: { twoFactor: CustomTwoFactorBlock },
})
```

#### Mandatory Frontend UI & Dynamic Page Principles

Every frontend UI feature in `@bunyaan/asaas` or consumer apps **MUST** follow `.agents/skills/block-development/SKILL.md` and `docs/2.8-block-development-guide.md`:

1. **Dynamic Pages (`pages` & `page-templates`)**: Route all pages dynamically through CMS `pages` or collection `page-templates` (`AsaasCatchAllPage`) rather than hardcoded frontend route files.
2. **Payload Blocks Only**: Encapsulate all frontend UI as Payload Blocks rendered via `<RenderBlocks>`.
3. **Backend Decoupling**: Keep Client UI blocks completely decoupled from backend internals (zero `payload`, `@payload-config`, DB, or `'only-server'` imports in client blocks — use HTTP endpoints `/api/*` or `'use server'` Server Actions + hooks).
4. **Asaas Basic UI, Semantic Themes, i18n RTL/LTR & Responsive**: Use `@bunyaan/asaas/ui` (`AsaasButton`, `AsaasInput`, `AsaasField*`, `MediaRenderer`, `MultilineText`, `Price`), semantic tokens supporting light & dark mode (`bg-background`, `bg-surface`, `bg-card`, `text-foreground`, `border-border`, `useTheme()`), `useLocale()` (`t`, `dir`, logical spacing `ms-`/`me-`/`text-start`), and mobile-first responsiveness.
5. **Frontend Editor, Custom Fields/Hooks & Settings Slugs + Seeding**: Integrate `editableImageField`, `EditableText`, `EditableImage`, `useFrontendEdit()`, `@bunyaan/asaas/fields` + hooks (`usePageUrls`, `useRedirectAfterLogin`, `useAuthSettings`, `useAppSettings`), register feature-specific route slugs in `Website Settings` (`twoFactorSlug`, `twoFactorSetupSlug`, `securitySlug`, etc.) + `pageUrls.service.ts`, and seed them in `seedPages.ts`.
6. **Code-Level Hiding & Extension**: All blocks must respect `hideBlocks` / `hideBlock` / `extendAsaasPlugin` across `pages` + `page-templates` and remain easily extensible by developers.

### 3. Header & Footer Customization (Admin & Frontend)

Developers can either extend the built-in Header/Footer schemas or replace them completely by authoring their own `GlobalConfig` and React UI components inside their app (`src/globals/Header/*` and `src/globals/Footer/*`) and passing clean references (see `docs/2.9-custom-header-and-footer.md`):

#### 1. Admin Schema Replacement or Extension via `header` & `footer`

In `src/payload.config.ts`:

```ts
import { CustomHeaderConfig } from './globals/Header/config'
import { CustomFooterConfig } from './globals/Footer/config'

asaasPlugin({
  // Option A (Recommended): Pass your own Payload GlobalConfig references directly
  header: CustomHeaderConfig,
  footer: CustomFooterConfig,

  // Option B: Extend built-in fields without replacing
  // header: { extraFields: [{ name: 'bannerText', type: 'text', label: 'Announcement' }] },
  // footer: { fields: (defaults) => [...] },

  // Option C: Disable / hide built-in global
  // header: false,
})
```

Passing a custom `GlobalConfig` automatically preserves Next.js cache tag revalidation (`revalidateTag('global_<slug>')`) and applies sensible public-read / admin-editor-update access and `Globals` sidebar group defaults when omitted.

#### 2. Frontend Layout Override with `getHeaderData<T>()` & `getFooterData<T>()`

In `src/app/(frontend)/layout.tsx`:

```tsx
import { AsaasLayout, asaasGenerateMetadata, asaasViewport } from '@bunyaan/asaas/views'
import { CustomHeader } from '@/globals/Header/Header'
import { CustomFooter } from '@/globals/Footer/Footer'

export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AsaasLayout headerComponent={CustomHeader} footerComponent={CustomFooter}>
      {children}
    </AsaasLayout>
  )
}
```

(You can also pass `<AsaasLayout header={<CustomHeader />} footer={<CustomFooter />}>` or `components={{ header: CustomHeader, footer: CustomFooter }}`.)

In `src/globals/Header/Header.tsx`:

```tsx
import { getHeaderData } from '@bunyaan/asaas/content' // or @bunyaan/asaas/utils
import type { Header as CustomHeaderType } from '@/payload-types'
import { HeaderClient } from './HeaderClient'

export async function CustomHeader() {
  const { header, logoURL, darkLogoURL, siteName, isLoggedIn, dir } =
    await getHeaderData<CustomHeaderType>()
  return (
    <HeaderClient
      data={header}
      logoURL={logoURL}
      darkLogoURL={darkLogoURL}
      siteName={siteName}
      isLoggedIn={isLoggedIn}
      dir={dir}
    />
  )
}
```

In client components, reuse Asaas widgets from `@bunyaan/asaas/ui` (`Logo`, `CMSLink`, `AsaasButton`, `LanguageSwitcher`, `LanguageMenu`, `CurrencyMenu`, `ThemeToggle`, `ThemeSwitcher`, `HeaderSearch`, `HeaderCartButton`, `HeaderNotificationBell`) and hooks from `@bunyaan/asaas/views` or `@bunyaan/asaas/ui` (`useLocale`, `useTheme`, `useHeaderTheme`, `useAppSettings`, `useCurrency`, `useCart`, `useSession`, `usePageUrl`).

#### 3. Theme System Integration with `useTheme`

In client components:

```tsx
import { useTheme, ThemeToggle, ThemeSelector } from '@bunyaan/asaas/theme'

const { isDark, toggleTheme, themeMode, palette, buttons } = useTheme()
```

#### 4. Language Switcher & Localization Integration (`<LanguageSwitcher />`, `useLocale()`, `switchLocale()`)

Developers and AI agents can add language switching to any header, footer, drawer, or block using three patterns:

1. **Drop-in UI Component (`<LanguageSwitcher />`)**:

   ```tsx
   import { LanguageSwitcher } from '@bunyaan/asaas/ui'

   <LanguageSwitcher variant="dropdown" showIcon />
   <LanguageSwitcher variant="segmented" />
   <LanguageSwitcher variant="toggle" showIcon />
   <LanguageSwitcher languages={['en', 'ar']} className="my-class" />
   ```

2. **React Hook (`useLocale()`)**:

   ```tsx
   import { useLocale } from '@bunyaan/asaas/ui'

   const { locale, dir, switchLocale, availableLocales } = useLocale()
   ```

3. **Programmatic Switching (`switchLocale()`)**:

   ```ts
   import { switchLocale, normalizeToLocaleCode } from '@bunyaan/asaas/utils'

   switchLocale('ar') // updates cookies, <html lang dir>, and reloads
   switchLocale('English') // automatically normalizes to 'en'
   ```

#### 5. The 8-Color Semantic Palette & Dual-Mode Architecture

The theme engine operates on an **8-color semantic architecture** with distinct colors for both Light and Dark modes:

| Slot            | Semantic Role            | CSS Custom Property                            | Best Practice & Purpose                                                        |
| --------------- | ------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------ |
| `primary`       | Primary Brand Action     | `--primary`, `--theme-primary`                 | Main buttons, active tabs, brand highlights.                                   |
| `secondary`     | Supporting Action        | `--secondary`, `--theme-secondary`             | Secondary buttons, badge backgrounds.                                          |
| `accent`        | Interactive Highlight    | `--accent`, `--theme-accent`                   | Callout pills, star ratings, indicators.                                       |
| `background`    | Canvas Background        | `--background`, `--theme-background`           | Root page background behind sections.                                          |
| `surface`       | Card / Container Surface | `--surface`, `--card`, `--theme-surface`       | Elevated containers, cards, modals (visually distinct from background).        |
| `textPrimary`   | Primary Readable Text    | `--foreground`, `--theme-text-primary`         | Headings and primary copy (>= 4.5:1 WCAG contrast against background/surface). |
| `textSecondary` | Muted Supporting Text    | `--muted-foreground`, `--theme-text-secondary` | Subtitles, timestamps, captions, placeholders.                                 |
| `border`        | Dividers & Outlines      | `--border`, `--input`, `--theme-border`        | Subtle card borders, dividers, form inputs.                                    |

- **Dedicated Header & Footer Styling**: Palettes define dedicated header and footer colors (`headerBg`, `headerText`, `footerBg`, `footerText` and `dark*` variants). Header text must NEVER be assumed to match main page body text.
- **Ordered Presets**: Default preset is `default_monochrome` ("Default"), followed by `watermelon` ("Watermelon" - inspired by the Palestinian flag and watermelon: crimson, deep green, crisp white canvas, seed black text).
- **Registering Custom Palettes via Plugin Options**:
  ```ts
  asaasPlugin({
    theme: {
      templates: {
        brand_emerald: {
          label: 'Brand Emerald',
          colors: [
            '#059669', // primary
            '#0f766e', // secondary
            '#f59e0b', // accent
            '#f8fafc', // background
            '#ffffff', // surface
            '#0f172a', // textPrimary
            '#475569', // textSecondary
            '#e2e8f0', // border
          ],
          darkColors: [
            '#10b981', // primary
            '#14b8a6', // secondary
            '#fbbf24', // accent
            '#090d16', // background
            '#131b2a', // surface
            '#f8fafc', // textPrimary
            '#94a3b8', // textSecondary
            '#1e293b', // border
          ],
          headerBg: '#ffffff',
          headerText: '#0f172a',
          footerBg: '#090d16',
          footerText: '#f8fafc',
          darkHeaderBg: '#131b2a',
          darkHeaderText: '#f8fafc',
          darkFooterBg: '#090d16',
          darkFooterText: '#f8fafc',
        },
      },
    },
  })
  ```
- **Rules for Building Theme-Compliant Blocks**:
  1. Always use Tailwind semantic utility classes: `bg-background text-foreground`, `bg-card text-card-foreground border border-border`, `text-muted-foreground`.
  2. Support `alternateBgColor` on full-width sections using `theme-alt-bg`.
  3. Never hardcode arbitrary colors (`text-black`, `bg-white`, `#fff`, `#000`) without responsive dark-mode overrides.
  4. Always use `<AsaasButton>` (`@bunyaan/asaas/ui`) for action buttons.
  5. Use `const { palette, isDark } = useTheme()` (`@bunyaan/asaas/theme`) for canvas, SVGs, or third-party chart libraries.

- **Complete Block Example**:

  ```tsx
  // src/components/blocks/PromoCardBlock.tsx
  import React from 'react'
  import { AsaasButton } from '@bunyaan/asaas/ui'

  export function PromoCardBlock({ title, description, button, alternateBgColor }: any) {
    return (
      <section className={`py-16 ${alternateBgColor ? 'theme-alt-bg' : 'bg-background'}`}>
        <div className="container max-w-4xl mx-auto px-4">
          <div className="bg-card text-card-foreground border border-border rounded-2xl p-8 shadow-sm">
            <h2 className="text-3xl font-bold text-foreground mb-3">{title}</h2>
            <p className="text-muted-foreground mb-6 text-lg">{description}</p>
            {button?.link?.label && (
              <AsaasButton variant="primary" href={button.link.url}>
                {button.link.label}
              </AsaasButton>
            )}
          </div>
        </div>
      </section>
    )
  }
  ```

- **Programmatic Palette Registration**:

  ```ts
  import { registerThemeTemplate } from '@bunyaan/asaas/theme'

  registerThemeTemplate('brand_custom', {
    label: 'Brand Custom',
    colors: [
      '#059669',
      '#0f766e',
      '#f59e0b',
      '#f8fafc',
      '#ffffff',
      '#0f172a',
      '#475569',
      '#e2e8f0',
    ],
    darkColors: [
      '#10b981',
      '#14b8a6',
      '#fbbf24',
      '#090d16',
      '#131b2a',
      '#f8fafc',
      '#94a3b8',
      '#1e293b',
    ],
    headerBg: '#ffffff',
    headerText: '#0f172a',
    footerBg: '#090d16',
    footerText: '#f8fafc',
  })
  ```

Developers can replace built-in UI components with their own brand-tailored designs, modify block schemas, customize the announcement bar/counter, and extend the Lexical Rich Text editor:

#### 1. Customizing Built-in Page Builder Blocks via `components`

Developers can override any of the 16 built-in block components directly in `asaasPlugin`:

```ts
// payload.config.ts
import { asaasPlugin } from '@bunyaan/asaas'
import { CustomLogin } from '@/components/auth/CustomLogin'
import { CustomSignup } from '@/components/auth/CustomSignup'
import { CustomCart } from '@/components/ecommerce/CustomCart'
import { CustomServicesGrid } from '@/components/booking/CustomServicesGrid'
import { CustomFaq } from '@/components/content/CustomFaq'

export default buildConfig({
  plugins: [
    asaasPlugin({
      components: {
        login: CustomLogin,
        signup: CustomSignup,
        forgotPassword: CustomForgotPassword,
        resetPassword: CustomResetPassword,
        profile: CustomProfile,
        account: CustomAccount,
        faq: CustomFaq,
        featuredProducts: CustomFeaturedProducts,
        productCategories: CustomProductCategories,
        singleProductHero: CustomSingleProductHero,
        cart: CustomCart,
        orderHistory: CustomOrderHistory,
        orderDetail: CustomOrderDetail,
        favouriteProducts: CustomFavouriteProducts,
        servicesGrid: CustomServicesGrid,
        bookingWizard: CustomBookingWizard,
        bookingHistory: CustomBookingHistory,
        bookingDetail: CustomBookingDetail,
        featuredServices: CustomFeaturedServices,
        maintenance: CustomMaintenance,
      },
    }),
  ],
})
```

> **Alias Normalization**: The plugin automatically handles aliases and casing formats (e.g. `signup` <-> `register`, `forgotPassword` <-> `forgetPassword`, `servicesGrid` <-> `services-grid`, etc.).
> **Per-Page Override**: Components can also be passed directly to `<RenderBlocks components={{ ... }} />`.

#### 2. Modifying Block Schemas via `overrides` or `blockOverrides`

To tweak field schemas, admin labels, or groups of built-in blocks:

```ts
asaasPlugin({
  overrides: {
    faq: (defaultBlock) => ({
      ...defaultBlock,
      labels: { singular: 'Help Question', plural: 'Help Questions' },
    }),
    login: {
      admin: { group: 'Authentication' },
    },
  },
})
```

#### 3. Customizing Announcements & Countdown Counters

Replace the announcement bar component or countdown timer:

```ts
// Via plugin options:
asaasPlugin({
  announcement: {
    component: CustomAnnouncementBar,
    counterComponent: CustomCountdownTimer,
  },
})
```

Or inject via `<AsaasLayout>` in `app/(frontend)/layout.tsx`:

```tsx
<AsaasLayout announcement={<CustomAnnouncementBar />} countdownComponent={CustomCountdownTimer}>
  {children}
</AsaasLayout>
```

#### 4. Extending the Lexical Rich Text Editor

Add custom blocks, remove unwanted default blocks, or configure inline blocks in the Rich Text editor:

```ts
// 1. In payload.config.ts:
asaasPlugin({
  richText: {
    extraBlocks: [MyCalloutBlock, MyTestimonialBlock],
    removeBlocks: ['cta'], // Remove default blocks from editor picker
    extraInlineBlocks: [MyMentionBlock],
  },
})

// 2. Register frontend JSX converters for custom rich text blocks:
import { registerRichTextBlockConverter } from '@bunyaan/asaas/content' // or @bunyaan/asaas/blocks

registerRichTextBlockConverter('myCallout', ({ node }) => (
  <aside className="p-4 border-s-4 border-primary bg-primary/10 rounded-e-lg">
    <h4>{node.fields.title}</h4>
    <p>{node.fields.body}</p>
  </aside>
))
```

### 4. Interactive Database Blocks & Developer Reusability Architecture

Asaas provides production-grade interactive blocks allowing users to retrieve data, view history, and perform self-service changes directly from frontend pages (e.g. customer dashboard, account, wishlist, appointments):

#### 1. The Interactive Blocks Catalog

| Block Slug          | Component                    | Category                | Key Capabilities & Features                                                                                                                                     |
| ------------------- | ---------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `orderHistory`      | `<OrderHistoryBlock />`      | `E-Commerce`            | Complete customer order & transaction history, status filtering pills, instant search, guest order claims, and receipt printing.                                |
| `orderDetail`       | `<OrderDetailBlock />`       | `E-Commerce`            | Deep order item breakdown, shipping lifecycle stepper, interactive cancel order modal, refund request modal, and issue/ticket reporting.                        |
| `favouriteProducts` | `<FavouriteProductsBlock />` | `E-Commerce` / `Social` | Customer wishlist powered by `@bunyaan/payload-social`, live heart toggles, dynamic rating summaries, and instant Add-to-Cart.                                  |
| `bookingHistory`    | `<BookingHistoryBlock />`    | `Reservations`          | Client appointment management with smart tabs (`Upcoming`, `Past`, `Cancelled`, `All`), localized dates, specialist avatars, and live reschedule/cancel modals. |
| `bookingDetail`     | `<BookingDetailBlock />`     | `Reservations`          | In-depth appointment breakdown, duration & specialist cards, reschedule wizard with slot selection, cancellation dialog, and Google Calendar / `.ics` export.   |

#### 2. Frontend In-Page Visual Editor Customization

All interactive blocks are designed for direct visual customization by authorized admins:

- **Schema Fields**: Blocks include `editableImageField({ asGroup: true, overrides: { name: 'bannerImage' } })` from `@bunyaan/payload-frontend-editor` for optional header banner media.
- **Frontend Components**:
  - Titles and subtitles are rendered with `<EditableText>` from `@bunyaan/payload-frontend-editor/client`.
  - Banners are rendered with `<EditableImage value={bannerImage}>` from `@bunyaan/payload-frontend-editor/client`.
  - All blocks honor `alternateBgColor` via the `theme-alt-bg` class.

#### 3. Developer Reusability: Server Actions & Server-Only Services

Developers can build bespoke UI components (such as custom mobile drawers, native apps, or alternate designs) by reusing the built-in logic:

##### A. Client-Safe Server Actions (`'use server'`)

Import directly in React client components (`'use client'`):

```tsx
import {
  cancelOrderAction,
  raiseOrderIssueAction,
  getUserOrdersAction,
  submitOrderRefundAction,
  claimGuestOrderAction,
  getUserFavouritesAction,
} from '@bunyaan/asaas/ecommerce'

import {
  userCancelBookingAction,
  userRescheduleBookingAction,
  getUserBookingsAction,
  getUserBookingByIdAction,
} from '@bunyaan/asaas/reservations'
```

##### B. Server-Only Services (`import 'only-server'`)

Import in Next.js route handlers, server components, background workers, or Payload lifecycle hooks:

```ts
import {
  cancelOrderService,
  raiseOrderIssueService,
  getUserOrdersService,
  getUserFavouritesService,
  submitCustomerRefundRequest,
  claimGuestOrderService,
  cancelUserBooking,
  rescheduleUserBooking,
  getUserBookingsService,
  getUserBookingByIdService,
} from '@bunyaan/asaas/server'
```

##### C. Recipe: Building & Registering a Custom Interactive Block

```tsx
// 1. Create your custom block UI reusing Asaas Server Actions:
'use client'

import React, { useState } from 'react'
import { cancelOrderAction } from '@bunyaan/asaas/ecommerce'
import { AsaasButton } from '@bunyaan/asaas/ui'

export function MyCustomOrderCard({ order }: { order: any }) {
  const [cancelling, setCancelling] = useState(false)

  const handleCancel = async () => {
    setCancelling(true)
    const res = await cancelOrderAction({
      orderId: order.id,
      reason: 'Cancelled via custom card',
    })
    setCancelling(false)
    if (res.success) alert('Order cancelled!')
    else alert(res.error)
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <h3 className="font-bold text-foreground">Order #{order.reference}</h3>
      <p className="text-sm text-muted-foreground">Status: {order.status}</p>
      {order.status === 'pending' && (
        <AsaasButton
          onClick={handleCancel}
          disabled={cancelling}
          label={cancelling ? 'Cancelling...' : 'Cancel Order'}
          variant="outline"
          size="small"
        />
      )}
    </div>
  )
}

// 2. Register your custom block UI in payload.config.ts:
asaasPlugin({
  components: {
    orderHistory: MyCustomOrderHistory,
    bookingHistory: MyCustomBookingHistory,
  },
})
```

#### 4. Dynamic Pages Social Reviews Integration

For auto-generated dynamic views that are not built with page blocks:

- **Product Detail (`/products/[id]`)**: Queries `social-settings` global; if `products.reviews !== false`, renders `<RatingSummary>` and `<ReviewsSection targetCollection="products">` in the Reviews tab.
- **Service Detail (`/services/[slug]`)**: Queries `social-settings` global; if `services.reviews !== false`, renders `<RatingSummary>` and `<ReviewsSection targetCollection="services">` below service description.
- **Post Detail (`/posts/[slug]`)**: Queries `social-settings` global; if `posts.reviews !== false`, renders `<RatingSummary>` and `<ReviewsSection targetCollection="posts">`.

> For complete block schemas, props, Server Action parameters, and developer integration recipes, refer to [2.1 Interactive Blocks & Services Guide](../../../docs/2.1-interactive-blocks-and-services.md).

### 5. Available Subpath Exports

Never use relative `../../` imports. Use the published subpaths:

| Subpath                       | Contents & Key Exports                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@bunyaan/asaas`              | `asaasPlugin`, `LicenseManager`, `useTheme`, `ThemeToggle`, `getHeaderData`, `getFooterData`, `buildHeaderGlobal`, `buildFooterGlobal`                                                                                                                                                                                                                                                                                                                                                      |
| `@bunyaan/asaas/ui`           | `<AsaasButton>`, `<ThemeToggle>`, `<ThemeSelector>`, `useTheme`, `<ImageMedia>`, `<MediaRenderer>`, `<UserProfile>`, `<SearchBar>`, `<Pagination>`, `<AsaasModal>`, `<Price>`, `<CurrencyMenu>`                                                                                                                                                                                                                                                                                             |
| `@bunyaan/asaas/blocks`       | `registerBlockComponent`, `findBlockComponent`, `resolvePageBlocks`, `BLOCK_SLUG_ALIASES`, `RenderBlocks`, `AsaasPage`                                                                                                                                                                                                                                                                                                                                                                      |
| `@bunyaan/asaas/core`         | `cn`, `deepMerge`, `createAsaasUploadCollection`, auth role checks, dynamic icon loader, 31-currency registry (`CURRENCY_MAP`, `formatAmount`, `toSmallestUnit`)                                                                                                                                                                                                                                                                                                                            |
| `@bunyaan/asaas/fields`       | `buttonField`, `link`, `linkGroup`, `categoryField`, `editableImageField`, `relationalMediaPreviewField`, `colourPickerField`, `iconField`, `countryField`, `currencyField`, `payableFields`, `telephoneField`, `seoField`, `seoTab`, `parentField`, `breadcrumbsField`, validators                                                                                                                                                                                                         |
| `@bunyaan/asaas/utils`        | `cn`, `getServerSideURL`, `getCachedGlobal`, `getRequestLocale`, `getHeaderData`, `getFooterData`, `normalizeHex`, `pickForeground`, `switchLocale`                                                                                                                                                                                                                                                                                                                                         |
| `@bunyaan/asaas/content`      | `Header`, `Footer`, `buildHeaderGlobal`, `buildFooterGlobal`, `getHeaderData`, `getFooterData`, `AsaasHeader`, `AsaasFooter`, Pages, Posts, FAQs, RichText helpers                                                                                                                                                                                                                                                                                                                          |
| `@bunyaan/asaas/theme`        | `useTheme`, `ThemeProvider`, `ThemeToggle`, `ThemeSelector`, `ThemeVariables`, palettes, `normalizeHex`, `pickForeground`                                                                                                                                                                                                                                                                                                                                                                   |
| `@bunyaan/asaas/payments`     | Payment adapters (Stripe, PayPal, Mollie, Cash), transactions, refunds, subscriptions, connect accounts                                                                                                                                                                                                                                                                                                                                                                                     |
| `@bunyaan/asaas/analytics`    | Analytics global, tracking endpoints, country visits map, page view counter                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `@bunyaan/asaas/reservations` | Booking engine, appointment slots, reservation collection                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `@bunyaan/asaas/ecommerce`    | Multi-currency helpers, product importer, order management, cash checkout                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `@bunyaan/asaas/accounts`     | Users, Profiles, NotificationPreferences collections, session helpers                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `@bunyaan/asaas/admin`        | Admin dashboard components, custom cells, navigation icons                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `@bunyaan/asaas/licensing`    | `LicenseManager` validation and billing portal integration                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `@bunyaan/asaas/server`       | `resolvePrice`, `validateCheckoutPricing`, `triggerFxSyncAction`, `registerPayableCollection`, `getPayableRegistry`, `productToPayableItem`, `serviceToPayableItem`, `docToPayableItem`, `cancelOrderService`, `raiseOrderIssueService`, `getUserOrdersService`, `getUserFavouritesService`, `submitCustomerRefundRequest`, `claimGuestOrderService`, `cancelUserBooking`, `rescheduleUserBooking`, `getUserBookingsService`, `getUserBookingByIdService`, `getDocument`, `getCachedGlobal` |

---

### Multi-Language & Locale Extension Architecture

Asaas provides built-in multilingual support with **English (`en`)** and **Arabic (`ar`)** as core defaults, while empowering developers to extend the platform with any number of additional locales across the **Payload Admin Panel**, **Frontend Pages**, **Website Settings**, and **all companion plugins** (including Frontend Editor).

#### 1. Configuring Extended Locales in `asaasPlugin`

Pass the `localization` option to `asaasPlugin`:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'
import { fr } from '@payloadcms/translations/languages/fr'
import { de } from '@payloadcms/translations/languages/de'

export default buildConfig({
  plugins: [
    asaasPlugin({
      localization: {
        // 1. Content locales in the database schema:
        locales: [
          { code: 'fr', label: 'Français', rtl: false },
          { code: 'de', label: 'Deutsch', rtl: false },
          { code: 'fa', label: 'فارسی', rtl: true }, // Auto-detects RTL if omitted
          'es', // String shorthand: auto-detects label 'Español' and LTR
        ],
        defaultLocale: 'en',
        fallback: true,

        // 2. Admin Panel UI Languages (Payload i18n):
        supportedLanguages: { fr, de },

        // 3. Frontend UI translations for page blocks & components:
        translations: {
          fr: {
            common: { search: 'Rechercher', home: 'Accueil', loading: 'Chargement…' },
          },
        },
      },
    }),
  ],
})
```

#### 2. Programmatic Runtime Registry

Exported from `@bunyaan/asaas`, `@bunyaan/asaas/utils`, and `@bunyaan/asaas/core`:

```typescript
import {
  registerLocales,
  registerTranslations,
  getSupportedLocales,
  getLocaleConfig,
  getLocaleLabel,
  isRtlLocale,
} from '@bunyaan/asaas'

// Dynamically register locales at runtime:
registerLocales([
  { code: 'fr', label: 'Français', rtl: false },
  { code: 'fa', label: 'فارسی' }, // RTL automatically deduced
])

// Register UI translation dictionaries:
registerTranslations('fr', {
  common: { search: 'Rechercher', home: 'Accueil' },
})
```

#### 3. Subsystem & Plugin Synchronization Rules

- **Website Settings Dynamic Options**: All registered locales are dynamically populated in **Website Settings → Languages & Currencies → Languages** select dropdown.
- **Frontend Header `<LanguageMenu />`**: Dynamically reflects all active languages configured by the admin, using native display labels (e.g. _English_, _العربية_, _Français_, _Deutsch_). On language switch, sets the `language` cookie, updates `<html lang="..." dir="...">`, and triggers RSC refresh.
- **Frontend Visual Editor (`@bunyaan/payload-frontend-editor`)**: When editing on any locale (e.g. `/fr` or with language set to `fr`), updates are saved into the exact matching locale field in Payload CMS via `/api/inline-edit`.
- **Underlying Plugins (`@bunyaan/payload-marketing`, etc.)**: Form validation, newsletters, and announcements detect the active frontend locale and use registered translations or fallback to English.
- **Theme Settings & Multi-Locale Typography**: When developers extend Asaas with additional frontend locales, the **Theme** global dynamically generates preset font dropdowns for each registered locale (`frFontFamily`, `faFontFamily`, etc.) matching their script direction (Latin or RTL). Admins can also configure custom fonts and dedicated Google Font URLs per locale via the `localeFonts` array. Programmatic registration is supported via `registerLocaleFonts({ fr: '...', fa: 'https://...' })` or `asaasPlugin({ theme: { fonts: { ... } } })`. All locale fonts automatically inject CSS variables (`--font-sans-${locale}`) and `html[lang='${locale}']` rules in `<head>`.

---

## 3. Supporting Plugins Reference

### 1. `@bunyaan/payload-social` (`plugins/social`)

Complete community engagement and social feedback suite.

- **Collections**:
  - `social-likes`: Document likes counter and per-user state.
  - `social-dislikes`: Optional downvotes.
  - `social-favourites`: User bookmarks and wishlist items.
  - `social-ratings`: Star ratings (1-5 or custom scale).
  - `social-reviews`: Verified customer reviews with optional media attachments.
  - `social-review-replies`: Staff/author replies to customer reviews.
  - `social-shares`: Tracks content shares across platforms.
- **Key Client Components** (`@bunyaan/payload-social/client`):
  - `<RatingSummary collection="posts" id={postId} />`: Star rating summary badge.
  - `<ReviewsSection collection="products" id={productId} />`: Full reviews list with submission form.
  - `<SocialActions collection="posts" id={postId} />`: Combined like, favourite, and share buttons.
  - `<ShareButton url={url} title={title} />`: Native Web Share API + social dropdown.
- **Server Actions** (`@bunyaan/payload-social`):
  - `toggleLike({ collection, id })`, `toggleFavourite({ collection, id })`, `submitReview({ collection, id, rating, content, media })`, `submitReviewReply({ reviewId, content })`.

### 2. `@bunyaan/payload-gamifications` (`plugins/gamification`)

Gamification and engagement engine.

- **Collections**:
  - `badges`: Badge definitions (XP threshold, icon/image, unlock criteria).
  - `user-badge-progress`: Per-user progress toward unlocking each badge.
  - `user-activity-logs`: Immutable audit log of all rewarded activities.
- **Options**:
  - `sharesCollectionSlug`: The collection slug to query/log for share events (defaults to `'social-shares'`).
  - `levels`: Configurable XP thresholds for user levels.
- **Integration**:
  - **Button Trigger**: `<AsaasButton triggerActivity="read_article">Read</AsaasButton>`
  - **Server Dispatch**:
    ```ts
    import { dispatch } from '@bunyaan/payload-gamifications'
    await dispatch({ userId, activityKey: 'purchase_completed', payload: { orderId } })
    ```
  - **UI Widget**: `<GamificationProgress userId={user.id} showBadges showLeaderboard />`

### 3. `@bunyaan/payload-categorization` (`plugins/categorization`)

Unified hierarchical taxonomy management.

- **Data Model**: All taxonomies live in a single unified `categories` collection. Root categories (`parent: null`) define the root scope (e.g. `'products'`, `'posts'`, `'faqs'`).
- **Field Generator**:
  ```ts
  import { categoryField } from '@bunyaan/payload-categorization'
  // Automatically injects root-scoped filtering and interactive admin tree selector
  categoryField({ rootSlug: 'products', name: 'categories', hasMany: true })
  ```
- **Admin Visual Tree**: `<CategoriesHierarchyView />` allows drag-and-drop / hierarchical tree viewing.
- **Server Services**: `getCategoriesByRootSlug`, `getCategoryTree`, `getCategoryBreadcrumb`.

### 4. `@bunyaan/payload-frontend-editor` (`plugins/frontend-editor`)

Visual in-page inline editing for Payload CMS documents directly on the frontend.

- **Components**:
  - `<EditableText collection="pages" id={pageId} field="title" value={title} tag="h1" />`
  - `<EditableImage collection="pages" id={pageId} field="heroImage" media={heroImage} />`
  - `<EditableBackground collection="pages" id={pageId} field="bgImage" media={bgImage}>...</EditableBackground>`
  - `<FrontendEditToolbar collection="pages" id={pageId} />`
- **Field Generator**: `editableImageField({ name: 'heroImage', label: 'Hero Image' })`.

### 5. `@bunyaan/payload-marketing` (`plugins/marketing`)

Audience engagement and announcement workflows.

- **Collections**: `newsletters` (email campaigns), `subscribers` (mailing list), `announcements` (rotating notification bar).
- **Components**:
  - `<AnnouncementBar />`: Animated rotating announcements from the `announcements` collection.
  - `<CountdownTimer targetDate="2026-12-31" />`: Event launch countdown.
  - `<NewsletterSender />`: Admin campaign broadcast trigger.
- **Server Actions**: `subscribeNewsletter({ email, locale })`, `sendNewsletter({ campaignId })`.

### 6. `@bunyaan/payload-realtime` (`plugins/realtime`)

Production-grade, zero-blocking multichannel notification dispatcher (Email, SMS, WebSockets/Soketi, Push, Telegram, WhatsApp) with bilingual EJS/Juice templating, live presence, and admin sound alerts.

#### 1. Core Architecture & Zero-Blocking Mandate

- **Zero-Blocking Execution**: Notification dispatching must **never** block primary request threads, database operations, or checkout pipelines. All collection hooks and server actions execute non-blockingly via unhandled rejection guards (`setImmediate` or detached promises with `.catch(...)`).
- **Subpath Architecture**:
  - Transports & Server Services: `@bunyaan/asaas/notifications` (or `@bunyaan/payload-realtime`)
  - Client-side React Hooks: `@bunyaan/payload-realtime/react` (zero Payload dependency)
  - Admin UI Components: `@bunyaan/payload-realtime/client`

#### 2. Mounting in `asaasPlugin` or Standalone

`asaasPlugin` automatically mounts `@bunyaan/payload-realtime` and propagates its unified `isAdmin` role predicate (`getRoleChecks().isAdmin`) alongside `usersCollection`, localized templates, and alert defaults. Standalone apps can pass `isAdmin: (user) => boolean` directly to `realtimePlugin(...)` (standalone mode checks `'admin'` only and does not assume `'editor'`).

```ts
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      plugins: {
        realtime: {
          usersCollection: 'users',
          settingsGlobal: 'notification-settings',
          adminGroup: { en: 'Notifications', ar: 'الإشعارات' },
          emailTemplate: './src/emails/custom-template.ejs', // string path or custom render function
          channels: {
            email: true,
            sms: true,
            realtime: true,
            database: true,
          },
          endpoints: {
            prefix: '/ws', // mounts /api/ws/auth, /api/ws/connections, etc.
            connections: true,
            auth: true,
            channels: true,
            webhooks: true,
          },
          injectCollections: {
            notificationPreferences: true,
            realtimeLogs: true,
          },
          collections: {
            orders: {
              events: ['create', 'update'],
              condition: ({ doc }) => doc.status === 'paid',
              transform: ({ doc }) => ({ orderId: doc.id, total: doc.total }),
              eventName: ({ operation }) => `orders.${operation}`,
            },
          },
        },
      },
    }),
  ],
})
```

#### 3. Unified Dispatcher API (`notify`)

Developers use `notify()` as the single entrypoint for multi-channel transactional dispatches:

```ts
import { notify } from '@bunyaan/asaas/notifications'

await notify({
  payload,
  event: 'orders.paid',
  recipients: 'admins', // 'admins' | 'user' | string userId | RecipientInfo | Array<RecipientInfo>
  channels: ['email', 'realtime', 'database'],
  locale: 'ar',
  subject: 'طلب جديد مؤكد #1042',
  content: 'قام العميل بإتمام عملية الدفع بنجاح.',
  cta: {
    url: 'https://example.com/admin/collections/orders/1042',
    buttonLabel: 'عرض تفاصيل الطلب',
  },
  data: {
    orderNumber: '1042',
    total: 350,
    currency: 'USD',
  },
})
```

#### 4. Transactional Presets

Pre-wired helpers with baked-in bilingual email templates and admin targeting:

```ts
import {
  notifyOrderPlaced,
  notifyBookingCreated,
  notifyRefundRaised,
  notifyBookingRescheduled,
  notifyBookingCancelled,
  sendEmailForAdmins,
} from '@bunyaan/asaas/notifications'

// Example: Trigger on successful checkout
await notifyOrderPlaced({
  payload,
  orderNumber: 'ORD-9821',
  customerName: 'Sarah Jenkins',
  customerEmail: 'sarah@example.com',
  total: 450,
  currency: 'USD',
  locale: 'en',
})

// Example: Direct broadcast to administrators
await sendEmailForAdmins({
  payload,
  subject: 'Critical Security Alert',
  content: 'Suspicious multiple failed login attempts detected.',
  locale: 'en',
})
```

#### 5. Email Setup & Branded Email Templates (Zero-Boilerplate Mandate)

- **Mandatory Rule — Use `@bunyaan/asaas/notifications` Instead of Raw `payload.sendEmail()`**:
  Never write raw `payload.sendEmail()` calls with manual HTML boilerplate in application features. Always use `sendNotification()`, `notify()`, `sendEmailNotification()`, or `sendEmailForAdmins()` from `@bunyaan/asaas/notifications`. The plugin uses Payload's configured email adapter (`payload.sendEmail()`) under the hood while automatically handling EJS + Juice CSS inlining, CMS brand/logo resolution, RTL/LTR localization, user preferences/quiet hours, runtime `NotificationSettings` overrides, and non-blocking error recovery.
- **Mail Server Credentials (`.env` + `src/payload.config.ts`) & Admin Overrides**:
  - `src/payload.config.ts` configures `@payloadcms/email-nodemailer` (`nodemailerAdapter`) using `.env` variables: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`, and `SMTP_ALLOW_INSECURE`.
  - In the Admin Panel under **Notification Settings → Email Channel Settings**, admins can toggle `emailEnabled` and override `emailFromAddress` and `emailFromName` at runtime.
- **EJS + Juice Engine**: Email HTML is compiled via EJS and transformed using `juice` to inline all CSS rules for universal client compatibility (Gmail, Outlook, iOS Mail).
- **Dynamic CMS Settings**: Automatically resolves brand logo, brand name, primary color, footer text, and social links from `site-settings` or `email-settings` globals.
- **RTL/LTR Bilingual Support**: Automatically handles directional typography (`dir="rtl"`, fonts, alignments) when `locale: 'ar'`.
- **Custom Template Registration**:
  Pass a file path to `emailTemplate: './src/emails/custom.ejs'` or a custom function:
  ```ts
  emailTemplate: ({ subject, content, cta, branding, locale }) => `
    <div dir="${locale === 'ar' ? 'rtl' : 'ltr'}" style="color: ${branding.primaryColor}">
      <h1>${branding.brandName}</h1>
      <h2>${subject}</h2>
      <p>${content}</p>
      ${cta ? `<a href="${cta.url}">${cta.buttonLabel}</a>` : ''}
    </div>
  `
  ```

#### 6. Remote Socket Server Integration (Soketi & Pusher-Compatible)

For self-hosted WebSockets at zero external SaaS cost:

1. **Deployment**: Run Soketi in Docker/Dokploy (`quay.io/soketi/soketi:1.6-16-alpine`).
2. **Server Configuration**: In `notification-settings` global (or plugin options):
   - `wsHost`: `soketi.internal` (or public URL)
   - `wsPort`: `6001`
   - `wsAppId`: `app-id`
   - `wsAppKey`: `app-key`
   - `wsAppSecret`: `app-secret`
3. **Client Configuration**: When connecting frontend clients via `pusher-js`, always set `disableStats: true` and specify the custom host/port:

   ```ts
   import Pusher from 'pusher-js'

   const client = new Pusher(process.env.NEXT_PUBLIC_WS_KEY!, {
     wsHost: process.env.NEXT_PUBLIC_WS_HOST,
     wsPort: Number(process.env.NEXT_PUBLIC_WS_PORT || 6001),
     forceTLS: false,
     disableStats: true,
     enabledTransports: ['ws', 'wss'],
     authEndpoint: '/api/ws/auth',
   })
   ```

#### 7. Remote Apprise Instance (Telegram, WhatsApp, Push)

Connect to an Apprise container (`caronc/apprise`) to dispatch across 80+ messaging services without adding heavy client SDKs:

- **Configuration**: Set `appriseUrl: 'http://apprise:8000/notify'` in `notification-settings`.
- **Service URLs**:
  - Telegram: `tgram://bot_token/chat_id`
  - WhatsApp: `whatsapp://...`
  - Slack: `slack://TokenA/TokenB/TokenC`
  - Discord: `discord://webhook_id/webhook_token`
- **Tag Routing**: Target specific notifications with `appriseTags` (e.g. `'urgent,billing'`).

#### 8. SMS Notifications

- **Twilio**: Configure `accountSid`, `authToken`, and `fromNumber` in `notification-settings`.
- **Dispatcher**: `dispatchSMS({ payload, to: '+1234567890', message: 'Your verification code is 4819' })`.
- **Apprise SMS**: Alternatively route SMS via Apprise using Twilio, AWS SNS, MessageBird, or Vonage.

#### 9. Frontend Client Hooks & Admin UI Components

Import client hooks from `@bunyaan/payload-realtime/react`:

```tsx
'use client'

import {
  NotificationProvider,
  useNotifications,
  usePresence,
  useTypingIndicator,
} from '@bunyaan/payload-realtime/react'

// 1. Wrap layout in NotificationProvider
export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <NotificationProvider
      wsKey={process.env.NEXT_PUBLIC_WS_KEY!}
      wsHost={process.env.NEXT_PUBLIC_WS_HOST}
      wsPort={6001}
    >
      {children}
    </NotificationProvider>
  )
}

// 2. Real-Time In-App Notification Bell
export function NotificationBell({ userId }: { userId: string }) {
  const { messages } = useNotifications({
    channel: `private-user-${userId}`,
  })
  const [unseenCount, setUnseenCount] = useState(0)

  return (
    <div className="relative">
      <button className="relative p-2">
        <span>🔔</span>
        {unseenCount > 0 && (
          <span className="absolute top-0 right-0 rounded-full bg-red-600 px-1.5 text-xs text-white">
            {unseenCount}
          </span>
        )}
      </button>
      {/* Notifications Drawer */}
    </div>
  )
}
```

Admin UI components (imported from `@bunyaan/payload-realtime/client`):

- `<AdminLiveToast />`: Mounts in Payload Admin to listen for high-priority broadcast events with audio alert and visual toast.
- `<NotificationDashboard />`: Full management and connection diagnostics view.

---

## 4. AI Developer Guide: How to Extend & Build Plugins

When an AI agent is tasked with building a new plugin or extending existing ones, adhere to the following architecture:

### 1. Curried Plugin Architecture Pattern

Every Payload plugin must export a curried function returning `Plugin`:

```ts
import type { Config, Plugin } from 'payload'

export interface MyPluginOptions {
  enabled?: boolean
  customSlug?: string
  isAdmin?: (user: any) => boolean
}

export const myPlugin =
  (options: MyPluginOptions = {}): Plugin =>
  async (incomingConfig: Config): Promise<Config> => {
    if (options.enabled === false) return incomingConfig

    let config = { ...incomingConfig }

    // 1. Store runtime options on config.custom
    config.custom = {
      ...(config.custom || {}),
      myPluginOptions: options,
    }

    // 2. Merge collections without overwriting host collections
    config.collections = [...(config.collections || []), myCollection]

    // 3. Merge globals and endpoints
    config.globals = [...(config.globals || []), myGlobal]
    config.endpoints = [...(config.endpoints || []), ...myEndpoints]

    return config
  }
```

### 2. Runtime Options Accessor Pattern

Never rely on global module state that leaks across requests. Instead, read from `payload.config.custom`:

```ts
import type { Payload } from 'payload'

export function getMyPluginOptions(payload: Payload): MyPluginOptions {
  return (payload.config.custom as any)?.myPluginOptions || {}
}
```

### 3. Strict Backend Layer Separation (SECURITY RULE)

```
plugins/<plugin-name>/src/
├── actions/                  # Client-facing Server Actions ('use server')
│   └── submitAction.action.ts
├── services/                 # Internal Business Services (import 'only-server')
│   └── submitService.service.ts
├── collections/              # Payload CMS Collection configs
├── components/               # Client and RSC UI components
└── index.ts                  # Main plugin export
```

- **Server Action (`*.action.ts`)**:

  ```ts
  'use server'
  import { getServerSession } from '@/auth/getServerSession' // or better-auth
  import { submitService } from '../services/submitService.service'

  export async function submitAction(input: InputType) {
    const session = await getServerSession()
    if (!session) throw new Error('Unauthorized')
    return submitService(input)
  }
  ```

- **Server Service (`*.service.ts`)**:

  ```ts
  import 'only-server'
  import { getPayload } from 'payload'
  import config from '@payload-config'

  export async function submitService(input: InputType) {
    const payload = await getPayload({ config })
    return payload.create({ collection: 'my-collection', data: input })
  }
  ```

### 4. Admin Component String Paths

When registering custom admin fields or views, use the published package path:

```ts
admin: {
  components: {
    Field: '@bunyaan/my-plugin/admin/MyField#MyField',
  },
}
```

After modifying admin paths, always run:

```bash
pnpm --filter @asaas/asaas-demo generate:importmap
```

### 5. Zero Legacy Backward Compatibility Shims

Do not add compatibility shims or alias properties for deprecated systems. Write clean, direct, modern TypeScript code.

### 6. Consolidated Export Directory Protocol (`plugins/asaas/src/export/`)

All developer-facing public exports of `@bunyaan/asaas` are unified inside `plugins/asaas/src/export/`.

**Mandatory Rules for AI Agents & Developers**:

1. **Never Create Dispersed Export Folders**: Do NOT create new folders under `plugins/asaas/src/` whose sole purpose is to export 1 or 2 files or re-export sub-modules. All public export barrels MUST reside in `plugins/asaas/src/export/`.
2. **Subsystem Barrels**: Each subsystem or domain must have its export entry point in `src/export/<domain>.ts` (e.g., `core.ts`, `content.ts`, `ui.ts`, `payments.ts`, `admin.ts`, `adminVisibility.ts`, `theme.ts`, `accounts.ts`, `reservations.ts`, `analytics.ts`, `auth.ts`, `notifications.ts`, `payloadConfig.ts`, `seed.ts`, `ecommerce.ts`, `server.ts`).
3. **Multi-File Feature Barrels**: Group multi-file features inside `src/export/<feature>/` paired with `src/export/<feature>.ts` (e.g., `fields/` + `fields.ts`, `pagination/` + `pagination.ts`, `plugins/` + `plugins.ts`).
4. **Implementation vs. Export Boundary**:
   - Subsystem folders (`src/core/`, `src/content/`, `src/theme/`, `src/ui/`, `src/payments/`) contain internal logic, actions, and services.
   - Any root `index.ts` inside a subsystem directory is strictly a 1-line re-export bridge (`export * from '../export/<domain>'`) ensuring backwards-compatibility for internal paths.
5. **How to Export New Functions or Components**:
   - Step 1: Implement the function/component in its subsystem directory (`src/<subsystem>/...`).
   - Step 2: Add a named export to the corresponding `plugins/asaas/src/export/<subsystem>.ts`.
   - Step 3: If exposing it from the root `@bunyaan/asaas`, re-export it in `plugins/asaas/src/export/index.ts`.
   - Step 4: If introducing a new subpath, register it in `plugins/asaas/package.json` under `"exports"`.

---

## 5. Reusable UI Components, Custom Fields & Admin Icons (MANDATORY REUSE RULE)

> **STRICT RULE FOR AI AGENTS**: Before writing any new Payload collection, custom block, or UI component, **NEVER declare raw ad-hoc schema fields or raw HTML elements** (`<button>`, custom pagination, raw `<select>`) when an official field or component exists in `@bunyaan/asaas`. Always import and re-use the pre-built solutions.

---

### 1. Mandatory Reusable UI & Client Components

Always use `@bunyaan/asaas/ui` and companion client components:

#### Universal Button (`<AsaasButton>`)

```tsx
import { AsaasButton } from '@bunyaan/asaas/ui'
;<AsaasButton
  button={doc.button} // Accepts raw Payload buttonField output directly
  // Or standalone props:
  label="Explore Platform"
  variant="primary" // 'primary' | 'secondary' | 'outline' | 'link'
  size="default" // 'default' | 'sm' | 'lg' | 'icon'
  icon="ArrowRight" // Lucide icon name
  iconPosition="right"
  triggerActivity="cta_click" // Automatic gamification XP dispatch
/>
```

#### Optimized Image Media (`<ImageMedia>`)

```tsx
import { ImageMedia } from '@bunyaan/asaas/ui'
;<ImageMedia
  resource={page.heroImage}
  size="(max-width: 768px) 100vw, 50vw"
  fill
  priority
  imgClassName="object-cover rounded-2xl"
/>
```

#### Lucide Icon Renderer (`<AsaasIcon>`)

```tsx
import { AsaasIcon } from '@bunyaan/asaas/ui'
;<AsaasIcon name="Sparkles" className="w-5 h-5 text-primary" />
```

#### Pagination & Search Controls (`<Pagination>`, `<SearchBar>`, `<SiteSearch>`)

```tsx
import { Pagination, SearchBar } from '@bunyaan/asaas/ui'
import { SiteSearch, SearchResultsBlock } from '@bunyaan/asaas/search'

<SearchBar placeholder="Search projects..." />
<SiteSearch placeholder="Search site..." />
<Pagination totalPages={totalPages} currentPage={currentPage} />
```

- **Extensible Search & Title/Tags Priority**: Add custom collections (e.g. `courses`) via `asaasPlugin({ plugins: { search: { extraCollections: ['courses'] } } })` and attach `tagField({ name: 'tags' })`. Asaas dynamically discovers all searchable collections (`getSearchableCollections(payload)`), backfills `tags` non-destructively (`backfillSearchTags`), and prioritizes `title` and `tags` matches in `performSearchAction` and `/api/search` (`sortSearchResultsByPriority`). See `docs/7.2-search-and-related-items.md`.

#### Theming Components (`<ThemeToggle>`, `<ThemeSelector>`, `useTheme`)

```tsx
import { ThemeToggle, ThemeSelector, useTheme } from '@bunyaan/asaas/theme' // or @bunyaan/asaas/ui

const { isDark, toggleTheme, themeMode, palette, buttons } = useTheme()
```

#### Master Layout Shell & Block Renderer

```tsx
import { AsaasLayout } from '@bunyaan/asaas/views'
import { RenderBlocks } from '@bunyaan/asaas/blocks'
;<AsaasLayout header={<CustomHeader />} footer={<CustomFooter />}>
  <RenderBlocks blocks={page.layout} />
</AsaasLayout>
```

---

### 2. The Unified `@bunyaan/asaas/fields` Catalog

All custom schema field generators are available from a single import:

```typescript
import {
  buttonField,
  link,
  linkGroup,
  categoryField,
  tagField,
  editableImageField,
  relationalMediaPreviewField,
  colourPickerField,
  iconField,
  countryField,
  currencyField,
  telephoneField,
  seoField,
  seoTab,
  parentField,
  breadcrumbsField,
  validateNonNegativeNumber,
  validatePositiveNumber,
  validateNumberBounds,
  validateTextLength,
  validateUsernameField,
} from '@bunyaan/asaas/fields'
```

| Field Generator                     | Subsystem / Source                 | Type                 | Description & Pairing                                                                                                                                                                                                                       |
| :---------------------------------- | :--------------------------------- | :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`buttonField()`**                 | Core / Asaas                       | `Group` or `Field[]` | Polymorphic button with internal/external link, variant, size, custom colors (`colourPickerField`), and icon (`iconField`). Pairs with `<AsaasButton>`.                                                                                     |
| **`link()`**                        | Core / Asaas                       | `Group`              | Dynamic link targeting internal documents (`pages`, `posts`) or external URLs with regex validation and `newTab` toggle.                                                                                                                    |
| **`linkGroup()`**                   | Core / Asaas                       | `Array`              | Array of `link()` items for header navigation, footer link groups, and CTA rows.                                                                                                                                                            |
| **`categoryField()`**               | `@bunyaan/payload-categorization`  | `Relationship`       | Restricts category selection strictly to descendants of a `rootSlug` (e.g. `'products'`, `'projects'`). Mounts `<CategorySelectField>` in Admin UI.                                                                                         |
| **`tagField()`**                    | `@bunyaan/payload-categorization`  | `JSON`               | Multi-tag assignment field with debounced autocomplete search, on-the-fly tag creation on Enter, pill badges with delete buttons, and structured object array persistence (`[{ id, tag, tagId, label }]`). Mounts `<TagField>` in Admin UI. |
| **`editableImageField()`**          | `@bunyaan/payload-frontend-editor` | `Group` or `Field[]` | Upload field wired to `page-media` with fit modes, enabling in-page frontend visual editing via `<EditableImage>`.                                                                                                                          |
| **`relationalMediaPreviewField()`** | Core / Asaas                       | `UI`                 | Interactive media preview box in Payload Admin with thumbnail gallery, PDF reader, and lightbox modal for related uploads.                                                                                                                  |
| **`colourPickerField()`**           | Core / Asaas                       | `Text`               | Text field pre-configured with interactive color swatch picker, hex validation, and clear button.                                                                                                                                           |
| **`iconField()`**                   | Core / Asaas                       | `Group`              | Lucide icon identifier field. Pairs directly with `<AsaasIcon>`.                                                                                                                                                                            |
| **`countryField()`**                | Core / Asaas                       | `Select`             | Standardized ISO 3166-1 alpha-2 country selector with localized country names.                                                                                                                                                              |
| **`currencyField()`**               | Core / Asaas                       | `Select`             | Multi-currency select with symbols (`USD`, `EUR`, `GBP`, `AED`, `SAR`, `JOD`).                                                                                                                                                              |
| **`telephoneField()`**              | Better Fields                      | `UI / Text`          | International telephone input with country dial codes and formatting.                                                                                                                                                                       |
| **`seoField()` / `seoTab()`**       | Plugin SEO                         | `Group` or `Tab`     | Complete SEO metadata suite (Meta Title, Description, Preview, Share Image).                                                                                                                                                                |
| **`parentField()`**                 | Nested Docs                        | `Relationship`       | Self-referencing relationship with cycle self-selection prevention.                                                                                                                                                                         |
| **`breadcrumbsField()`**            | Nested Docs                        | `Array`              | Read-only hierarchical breadcrumbs array.                                                                                                                                                                                                   |

---

### 3. Built-in Production Validators

Use these directly in Payload `Field.validate`:

```typescript
import {
  validateNonNegativeNumber,
  validatePositiveNumber,
  validateNumberBounds,
  validateTextLength,
  validateUsernameField,
} from '@bunyaan/asaas/fields'

fields: [
  { name: 'price', type: 'number', validate: validateNonNegativeNumber('Price') },
  { name: 'hours', type: 'number', validate: validatePositiveNumber('Hours') },
  { name: 'rating', type: 'number', validate: validateNumberBounds(1, 5, 'Rating') },
  { name: 'bio', type: 'text', validate: validateTextLength(500, 10, 'Bio') },
  { name: 'username', type: 'text', validate: validateUsernameField },
]
```

---

### 4. Three Methods for Passing Downstream Collection Icons

> **CRITICAL RULE**: NEVER hardcode downstream collection icons (e.g. `#nav-projects`) in core plugin SCSS (`plugins/asaas/src/theme/admin/asaas-icons.scss`). Always pass icons using one of the three supported methods:

1. **Method 1: Co-located on Collection Definition (`custom.icon` or `admin.custom.icon`)** _(Recommended)_:
   ```typescript
   export const Projects: CollectionConfig = {
     slug: 'projects',
     admin: {
       useAsTitle: 'title',
       custom: {
         icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ...>...</svg>',
       },
     },
     custom: {
       icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ...>...</svg>',
     },
     fields: [...],
   }
   // asaasPlugin({ collections: [Projects] }) automatically extracts and registers the icon!
   ```
2. **Method 2: Top-Level `icons` Shorthand**:
   ```typescript
   asaasPlugin({
     collections: [Projects],
     icons: { projects: '<svg ...>...</svg>' },
   })
   ```
3. **Method 3: Under `admin.icons`**:
   ```typescript
   asaasPlugin({
     collections: [Projects],
     admin: {
       icons: { projects: '<svg ...>...</svg>' },
     },
   })
   ```

### 5. Creating Custom Media & Upload Collections (`createAsaasUploadCollection`)

Whenever a plugin or host application introduces a new upload collection, **ALWAYS** use the `createAsaasUploadCollection` factory from `@bunyaan/asaas` (or `@bunyaan/asaas/core`). It guarantees uniform platform attributes:

```typescript
import path from 'path'
import { fileURLToPath } from 'url'
import { createAsaasUploadCollection } from '@bunyaan/asaas'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export const ProjectsMedia = createAsaasUploadCollection({
  slug: 'projects-media',
  labels: {
    singular: { en: 'Project Media', ar: 'وسائط المشروع' },
    plural: { en: 'Projects Media', ar: 'وسائط المشاريع' },
  },
  staticDir: path.resolve(dirname, '../../public/media'),
  // Optional: mimeTypes, imageSizes, custom fields
})
```

#### Enforced Standards & Architecture:

- **Folders Enabled**: `folders: true` for folder hierarchy.
- **Media Hub Auto-Discovery & Sidebar Cleanliness**: `admin: { group: false }` ensures the collection does not clutter the sidebar navigation. All upload collections are automatically grouped and managed via the unified **Media Hub** (`/admin/globals/media-hub`) under the "Content" group.
- **Standard Schema Fields**: Injects `alt` text (max 255 chars with validation, plus auto-fallback to filename on save) and `caption` (Lexical rich-text).
- **Consistent Hooks**: Injects `formatMediaUrl` into `afterRead` for CDN/S3/local path formatting.
- **Strict RBAC**: Defaults to `create/update/delete: adminOrEditor`, `read: anyone`.
- **Mounting in `asaasPlugin`**: Register in `uploadCollections: [ProjectsMedia]` in `payload.config.ts`. This automatically wires the collection into `@payloadcms/storage-s3`, cloud storage, and blurhash plugins.
- **Linking in Host Collections**: Use `type: 'relationship'`, `relationTo: '<slug>'`, `hasMany: true/false`, and pair with `relationalMediaPreviewField` for interactive document and thumbnail previews in the Admin UI.

---

### 6. Live In-Page Frontend Editing (`@bunyaan/payload-frontend-editor`)

Allow authorized administrators to edit text and upload images directly on the frontend:

```tsx
'use client'
import { EditableText, EditableImage } from '@bunyaan/payload-frontend-editor/client'

export function MyBlock({ id, pageId, title, headline, imageGroup }: any) {
  return (
    <div>
      <EditableText value={title} pageId={pageId} blockId={id} field="title" />
      <EditableText value={headline} pageId={pageId} blockId={id} field="headline" multiline />
      <EditableImage
        value={imageGroup?.image}
        fit={imageGroup?.fit}
        pageId={pageId}
        blockId={id}
        field="imageGroup.image"
      />
    </div>
  )
}
```

---

### 7. Social, Community & Gamification UI Components

Always reuse companion plugin UI components:

- `<RatingSummary collection="posts" id={postId} />` (`@bunyaan/payload-social/client`)
- `<ReviewsSection collection="products" id={productId} />` (`@bunyaan/payload-social/client`)
- `<SocialActions collection="posts" id={postId} />` (`@bunyaan/payload-social/client`)
- `<ShareButton url={url} title={title} />` (`@bunyaan/payload-social/client`)
- `<GamificationProgress userId={user.id} />` (`@bunyaan/payload-gamifications`)
- `<AnnouncementBar />` & `<CountdownTimer />` (`@bunyaan/payload-marketing`)

👉 **Full field options, TypeScript signatures, and complete downstream collection examples are documented in [`2.3-custom-fields-reference.md`](../../../docs/2.3-custom-fields-reference.md).**

---

## 6. eCommerce Subsystem & Store Architecture

The Asaas eCommerce engine integrates **`@payloadcms/plugin-ecommerce`**, multi-currency pricing, multi-platform bulk importing, and cash/online checkout workflows.

### 1. Data Model

- **`products`**: Catalog products with multi-currency fields (`priceInUSD`, `compareAtPriceInUSD`, etc.), `inventory`, `categories` (scoped via `categoryField`), and relations to `product-media`.
- **`product-media`**: Upload collection for product images and galleries. Uses custom `ProductThumbnailCell` for 38x38px live image previews in the admin list view.
- **`orders`**: Customer orders storing line items, currency, total, shipping/delivery address, and payment status (`pending` | `completed`).

### 2. Multi-Currency, Money Contract & Pricing Resolution

The Asaas pricing engine is governed by the authoritative **Money Contract** ([`4.0-money-contract.md`](../../../docs/4.0-money-contract.md)) and supports 31 ISO 4217 currencies (GCC, Levant, North Africa, Global):

- **Storage Unit Invariants**:
  - `products`, `variants`, `services`, and collections using `payableFields` store prices in **integer smallest units** (`priceIn<CUR>`, `compareAtPriceIn<CUR>`, and fixed `services.depositAmount`; `services.price` has been removed). Never call `toSmallestUnit()` on stored catalog prices (`depositType: 'percentage'` stays plain `1–100`).
  - `transactions`, `refunds`, `subscriptions`, `orders.total`, `reservations.amountPaid`, and `reservations.remainingBalance` store ledger amounts in **major units** (`orders.amount` stores smallest units for eCommerce compatibility).
- **Price Resolution & Multi-Currency Conversion Modes**:
  - **Conversion Mode Precedence**:
    - When `currencyConversionMode === 'static_rates'` (Lookup Table) or `'live_api'`: The automated FX rate conversion from Store Default Currency **ALWAYS strictly overrides** any manual fixed per-currency product prices (`priceIn<CUR>`).
    - When `currencyConversionMode === 'manual'` ("Fixed Price Per Currency"): Explicit per-currency prices (`priceIn<TARGET>Enabled === true` and `priceIn<TARGET> > 0`) are strictly required. Unpriced items return unavailable with zero fallback.
  - **Server-Side Price Retrieval**: Always use `await getItemPrice(item, options?)` from `@bunyaan/asaas/server`. Automatically inspects request cookies and active `WebsiteSettings` to return `ResolvedItemPrice`.
  - **Automatic Document Attachment (`doc.pricing`)**: Products, variants, and services automatically expose `doc.pricing` populated via the `populatePricing` `afterRead` hook. Developers querying Payload Local API or REST/GraphQL receive accurate prices without manual math. Custom collections can register `hooks: { afterRead: [populatePricing] }` and field `{ name: 'pricing', type: 'json', admin: { hidden: true, readOnly: true } }`.
  - **Isomorphic Synchronous Resolver**: Re-use `resolveItemPrice(item, options)` from `@bunyaan/asaas` for pure, synchronous conversions.
- **Admin Panel Store Default Currency Harmonization**:
  - `ProductPriceCell` (`@bunyaan/asaas/admin/ProductPriceCell`): Renders `storePrice` column in `/admin/collections/products`. Fast-paths `doc.pricing` attached by `populatePricing`, rendering the Store Default Currency (`£` for GBP) with strikethrough compare-at pricing and discount badges.
  - `ProductPriceSummaryField` (`@bunyaan/asaas/admin/ProductPriceCell#ProductPriceSummaryField`): Authoritative price summary banner rendered at the top of the Product edit form (`/admin/collections/products/:id`). Displays the Store Base Currency badge, active selling price, discounts, conversion mode, and unpriced alerts.
  - `CurrencyPricingNotice` (`@bunyaan/asaas/admin/CurrencyPricingNotice`): Placed above pricing fields on `/admin/collections/products/:id`. In automated modes (`static_rates`, `live_api`), displays a **red warning alert box** indicating manual secondary prices are overridden by exchange rates. In `manual` mode, displays an informative blue note.
  - `ServicePricingCell` (`@bunyaan/asaas/admin/ServicePricingCell`): Formats service pricing in `/admin/collections/services` list view, respecting the active Store Default Currency.
  - Bulk Editor: Initializes `activeCurrency` directly from `useAdminStoreCurrency().defaultCurrency` with animation frame coalescing and category caching.
  - Self-Healing Preferences: Automatically normalizes `payload-preferences` in Payload `onInit` so the dynamic `storePrice` column is active and legacy hardcoded columns (`priceInUSD`) are deactivated.
- **FX Sync**: Payload job task `asaas:fx-sync` and Server Action `triggerFxSyncAction` periodically sync live rates from Open Exchange Rates, ExchangeRate-API, or Fixer.io.

### 3. Multi-Platform Product Importer

- Supported Platforms: **Payload CMS** (`JSON`, `CSV`), **WP WooCommerce** (`CSV`, `XML`), **Shopify** (`CSV`, `JSON`), **Wix Stores** (`CSV`, `JSON`), **Magento** (`CSV`, `XML`), **OpenCart** (`XML`, `CSV`, `JSON`).
- Automatically downloads remote images into `product-media` and resolves/creates category hierarchies under `products` root slug.

### 4. Checkout Workflows

- **Cash on Delivery (`cash_on_delivery`)**: Captures delivery address; creates orders in `pending` status.
- **Instant Cash (`instant_cash`)**: For POS/in-person transactions; creates orders in `completed` status immediately.
- **Online Gateways**: Stripe, PayPal, Mollie with instant webhook reconciliation.

### 5. Invoicing, Receipts & Basic Accounting (Roadmap & Architectural Design)

For standard eCommerce operations, Asaas provides lightweight accounting essentials:

- **Receipt & Invoice Generation**:
  - Automatically generate downloadable/printable HTML & PDF invoices upon order completion.
  - Store sequential invoice numbers (`INV-2026-0001`) on `orders`.
- **Basic Cost & Profit Calculation**:
  - Product Cost of Goods Sold (`costOfGoodsIn{CODE}`) field on products.
  - Shipping cost field on orders (`shippingCost`).
  - Tax calculation (`taxRate` and `taxTotal`).
  - Automatic gross profit computation: `Gross Profit = Order Total - (Sum(COGS) + Shipping Cost + Taxes)`.

### 6. Polymorphic Payable Items & Custom Collections (Demonstrated via Courses in `dev/asaas-demo`)

Any collection can be sold through the Asaas cart and checkout pipeline without modifying the core `@bunyaan/asaas` plugin. Custom payable collections belong in user-land (e.g. `dev/asaas-demo/src/collections/Courses.ts`):

1. **Schema Injection (`payableFields`)**:

   ```typescript
   // dev/asaas-demo/src/collections/Courses.ts
   import { payableFields } from '@bunyaan/asaas/fields'
   import type { CollectionConfig } from 'payload'

   export const Courses: CollectionConfig = {
     slug: 'courses',
     fields: [
       { name: 'title', type: 'text', required: true },
       { name: 'slug', type: 'text', required: true, unique: true },
       ...payableFields({
         itemType: 'course',
         supportedCurrencies: ['USD', 'EUR', 'GBP', 'SAR', 'AED'],
         enableInventory: true,
         enableShipping: false,
       }),
     ],
   }
   ```

2. **Registration in `payload.config.ts`**:
   ```typescript
   asaasPlugin({
     payable: {
       collections: {
         courses: {
           itemType: 'course',
           titleField: 'title',
           validateAvailability: async ({ doc, quantity, payload }) => ({ available: true }),
           onPaymentSuccess: async ({ item, order, transaction, payload }) => {
             await payload.create({
               collection: 'course-enrollments',
               data: {
                 course: item.id,
                 user: order.orderedBy,
                 enrolledAt: new Date().toISOString(),
               },
             })
           },
         },
       },
     },
   })
   ```
3. **Batched Zero-N+1 Checkout Validation**:

   ```typescript
   import { validateCheckoutPricing } from '@bunyaan/asaas/server'

   const validation = await validateCheckoutPricing(payload, {
     items: [{ itemType: 'course', collectionSlug: 'courses', id: courseId, quantity: 1 }],
     targetCurrency: 'USD',
   })
   ```

### 7. Frontend Storefront Currency Architecture (`CurrencyProvider`, `useCurrency()` & Custom Blocks)

The storefront layout (`AsaasLayout` and `<Providers>`) automatically wraps all rendered pages in `<CurrencyProvider>`, establishing a reactive single-source-of-truth for active currency, exchange rates, and pricing conversion rules.

#### 1. The `useCurrency()` Hook Reference

Developers and AI models authoring custom blocks can import `useCurrency()` from `@bunyaan/asaas/blocks` (or `@bunyaan/asaas/ui`, `@bunyaan/asaas/providers`, `@bunyaan/asaas/client`, `@bunyaan/asaas`):

```tsx
'use client'
import { useCurrency, Price } from '@bunyaan/asaas/blocks'

export function MyCustomBlock() {
  const {
    currency, // Read active ISO 4217 code (e.g. 'USD', 'EUR')
    setCurrency, // Function to switch website currency
    defaultCurrency, // Store primary base currency (e.g. 'USD')
    supportedCurrencies, // All enabled currencies (e.g. ['USD', 'EUR', 'GBP'])
    conversionMode, // 'manual' | 'static_rates' | 'live_api'
    rates, // Exchange rate table
    resolvePrice, // Polymorphic price resolver
    formatPrice, // Currency string formatter
  } = useCurrency()

  return (
    <div>
      <p>Current Currency: {currency}</p>
      {/* Switch currency from custom block: */}
      <button onClick={() => setCurrency('EUR')}>Switch to EUR</button>
    </div>
  )
}
```

#### 2. Authoring Custom Blocks That Change the Currency

Custom blocks (such as currency bar announcements, localized header selectors, or floating currency switchers) can change the site currency by calling `setCurrency(code)`:

- Validates the currency against `supportedCurrencies`.
- Writes browser cookies (`currency` and `asaas_currency`, 1-year max-age, SameSite=Lax, path=/).
- Immediately and synchronously updates the React context across all rendered pricing blocks on the page without requiring a full page reload.
- Synchronizes with `useLocale()` and `<CurrencyMenu />`.

#### 3. Authoring Custom Blocks That Display Multi-Currency Prices

When authoring custom blocks that render catalog items, courses, or services:

- **Drop-in Component**: Use `<Price doc={item} />` or `<Price amount={amountInSmallestUnits} currency={currency} />`. `<Price />` automatically consumes `useCurrency()` and updates live when the currency changes.
- **Programmatic Resolver**: Use `resolvePrice(item)` to get `{ available, amount, amountSmallest, currency, formatted, hasDiscount, compareAtAmount, discountPercent }` for custom cart additions, badges, or checkout payloads.

```tsx
import { Price, useCurrency } from '@bunyaan/asaas/blocks'

export function CustomCourseCard({ course }: { course: any }) {
  const { resolvePrice } = useCurrency()
  const priceInfo = resolvePrice(course)

  return (
    <div className="rounded-lg border p-4 bg-card text-card-foreground">
      <h3>{course.title}</h3>
      <Price
        doc={course}
        showOriginalPrice={true}
        badgeClassName="text-emerald-700 bg-emerald-50"
      />
      <button onClick={() => addToCart({ id: course.id, unitPrice: priceInfo.amountSmallest })}>
        Enroll — {priceInfo.formatted}
      </button>
    </div>
  )
}
```

---

## 7. Reservations & Booking Subsystem Architecture

The Booking Subsystem in `@bunyaan/asaas` provides an enterprise appointment scheduling engine wrapped around **`payload-reserve` (4.4.2)** with direct checkout integration, multi-currency support, dynamic time-of-day slot grouping, and automated practitioner load balancing.

### 1. The Unified Golden Scheduling Formula (CRITICAL AGENT RULE)

> **MANDATORY**: When computing, generating, or validating slot availability, AI agents and custom components **MUST ALWAYS** follow the Unified Scheduling Formula. Neglecting `bufferBefore` or `bufferAfter` causes candidate slots to falsely overlap with neighbor buffers, resulting in erroneous strikethroughs on the frontend.

1. **First Slot Start Time**:
   $$\text{First Slot Start} = \text{Shift Open Time} + \text{Preparation Buffer Before}$$
   _If a practitioner's shift opens at 09:00 and the service requires 15 minutes of preparation, the practitioner prepares from 09:00 to 09:15, and the client's appointment starts at 09:15._

2. **Step Between Slot Starts**:
   $$\text{Slot Step} = \text{Duration} + \text{Preparation Buffer Before} + \text{Turnover Buffer After}$$
   _Example: 60 min session + 15 min buffer before + 0 min buffer after = 75 min step (`09:15–10:15`, `10:30–11:30`)._

3. **Shift Close Boundary**:
   $$\text{Slot Start} + \text{Duration} + \text{Turnover Buffer After} \le \text{Shift Close Time}$$
   _Guarantees that an appointment and its post-session turnover/cleanup never bleed beyond the practitioner's official shift._

4. **Dual-Window Conflict Checking (`payload-reserve` 4.4.2)**:
   - **Candidate Effective Window**: `[candStart - bufferBefore, candEnd + bufferAfter]`
   - **Existing Reservation Effective Window**: `[existStart - existBufferBefore, existEnd + existBufferAfter]`
   - Conflict condition: $\max(\text{candStart}_{\text{eff}}, \text{existStart}_{\text{eff}}) < \min(\text{candEnd}_{\text{eff}}, \text{existEnd}_{\text{eff}})$.

### 2. Smart Practitioner Auto-Assignment ("Any Specialist")

When a user selects "Any Specialist" (`resourceId: null`):

- `finalizeBookingAction` queries candidate practitioners linked to the service (either via `service.resources` or `resources` specifying `services: { in: [serviceId] }`).
- Pre-flight checks verify zero conflicts using `checkBookingConflict`.
- **Fair Load Balancing**: The practitioner with the lowest count of active appointments for today is assigned (`finalResourceId`).
- Prevents `resource: This field is required` Payload validation errors and ensures instant confirmation on checkout.

### 3. Server Actions & Client Components

```tsx
// Server Actions for Booking & Slot Management
import {
  finalizeBookingAction,
  getPublicSlotsAction,
  userCancelBookingAction,
  userRescheduleBookingAction,
  getUserBookingsAction,
  getUserBookingByIdAction,
} from '@bunyaan/asaas/reservations'

// Client Components
import {
  BookingWizard,
  ServiceCard,
  ServicesCollectionClient,
  ServiceDetailClient,
} from '@bunyaan/asaas/reservations'
import { OrderConfirmationClient } from '@bunyaan/asaas/ecommerce'
```

---

## 8. Developer Workflow & Dokploy Deployment

### Common Commands

```bash
# Start development across all packages
pnpm dev

# Typecheck a specific package
pnpm --filter @bunyaan/asaas typecheck
pnpm --filter @bunyaan/payload-social typecheck

# Generate Payload CMS TypeScript types
pnpm generate:types

# Sync generated types to @bunyaan/asaas
Copy-Item dev/asaas-demo/src/payload-types.ts plugins/asaas/src/payload-types.ts -Force

# Generate admin client import map
pnpm generate:importmap

# Run tests
pnpm test

# Format code
pnpm format
```

### Dokploy & Docker Deployment

The application is fully containerized for deployment on **Dokploy**:

- **Multi-Stage Dockerfile**: Builds Next.js in standalone mode at the root.
- **Environment Variables**: Injected via Dokploy environment manager (`DATABASE_URL`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SERVER_URL`, S3 credentials).
- **Persistent Media**: Cloudflare R2 / AWS S3 via `@payloadcms/storage-s3`.
- **Database**: MongoDB (local container or managed MongoDB Atlas).
- **Documentation**: See [`1.3-deployment-dokploy-guide.md`](../../../docs/1.3-deployment-dokploy-guide.md).
