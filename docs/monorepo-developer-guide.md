← [Back to Documentation](./README.md)

---

# Asaas Monorepo — Developer & AI Agent Guide

> The definitive developer manual and coding standard for human contributors and AI agents working on the **Asaas (أساس) Foundation** and **`@bunyaan`** plugin monorepo.

---

## 1. Monorepo Structure & Topology

The workspace is organized into a demonstration application shell (`dev/`) and seven modular npm packages (`plugins/`):

```
ASAS-Template/
├── dev/
│   └── asaas-demo/                  # Official Next.js 16 + Payload CMS v3 starter demo app
│       ├── src/app/(frontend)/      # Next.js App Router frontend routes & views
│       ├── src/app/(payload)/       # Payload CMS admin routes, import map & CSS
│       └── src/payload.config.ts    # Demo Payload config mounting asaasPlugin()
│
├── plugins/
│   ├── asaas/                       # @bunyaan/asaas (The Master Platform Plugin)
│   │   ├── src/export/              # Consolidated developer exports & subpath entry files
│   │   ├── src/accounts/            # Better Auth, user profiles, address management
│   │   ├── src/analytics/           # Visitor tracking, session heatmaps, SVG world map
│   │   ├── src/content/             # Page blocks, FAQs, Contacts, Lexical converters
│   │   ├── src/core/                # Platform core utilities, media collections, getGlobals
│   │   ├── src/ecommerce/           # Storefront, cart drawer, checkout flow
│   │   ├── src/essentials/          # App Settings, AsaasLayout, master RenderBlocks
│   │   ├── src/form-builder/        # Dynamic form fields, validation, recovery
│   │   ├── src/notifications/       # Facade bridge to @bunyaan/payload-realtime
│   │   ├── src/payments/            # Stripe, PayPal, Mollie, COD, Bank Transfer
│   │   ├── src/reservations/        # Services catalog, schedules, booking calendar
│   │   ├── src/theme/               # 5-color theme engine, SCSS variables, font presets
│   │   └── src/ui/                  # Unified UI components, filters, and primitives
│   ├── categorization/              # @bunyaan/payload-categorization
│   ├── frontend-editor/             # @bunyaan/payload-frontend-editor
│   ├── gamification/                # @bunyaan/payload-gamifications
│   ├── social/                      # @bunyaan/payload-social
│   ├── marketing/                   # @bunyaan/payload-marketing
│   └── realtime/      # @bunyaan/payload-realtime
│
├── docs/                            # Deep-dive architecture and subsystem documentation
├── package.json                     # Monorepo root scripts & devDependencies
├── pnpm-workspace.yaml              # Workspace package definitions
└── turbo.json                       # Turborepo task pipelines
```

---

## 2. Core vs. User-Land Architecture Rule

This is the most critical principle of the repository:
1. **Plugins are Core (`plugins/*`)**:
   - Every file under `plugins/` must be generic, modular, reusable, and free of hardcoded project-specific secrets or single-tenant assumptions.
   - Core files are published to the npm registry under the `@bunyaan` scope.
2. **Demo App is User-Land (`dev/asaas-demo`)**:
   - The demo application acts as a consuming project.
   - It **never** contains core business logic or raw database collections that should belong in a plugin.
   - It imports plugins via workspace dependencies (`@bunyaan/asaas: "workspace:*"`), mounts views, passes custom role predicates (`isAdmin`, `isEditor`), and renders pages.
   - **Zero-Boilerplate Routing**: Uses a single universal catch-all route `src/app/(frontend)/[...slug]/page.tsx` delegating to `AsaasCatchAllPage` from `@bunyaan/asaas/views`. All CMS pages, blog articles, product details, services, account dashboards, and confirmation views are database-driven. See [`2.0-cms-pages-and-routing.md`](../packages/create-asaas-app/template/docs/2.0-cms-pages-and-routing.md).

---

## 3. Local Development & Turborepo Pipelines

### 1. Prerequisites
- **Node.js**: `>= 24.19.0` (LTS)
- **pnpm**: `>= 10.0.0` (pnpm v10 required)
- **Database**: Local MongoDB or MongoDB Atlas URI (falls back to in-memory MongoDB in dev if no `DATABASE_URL` is set).

### 2. Quick Start Commands

```bash
# Install and link all workspace dependencies
pnpm install

# Start development server across all packages
pnpm dev

# Or run the demo app specifically on port 3030
pnpm --filter @asaas/asaas-demo dev
```

- **Frontend Website**: [http://localhost:3030](http://localhost:3030)
- **Payload Admin**: [http://localhost:3030/admin](http://localhost:3030/admin)

### 3. Turborepo Tasks

| Command | Purpose |
| :--- | :--- |
| `pnpm build` | Compiles and builds all workspace packages and apps. |
| `pnpm dev` | Starts fast-refresh dev servers across the workspace. |
| `pnpm lint` | Runs ESLint across all projects. |
| `pnpm test` | Runs unit, integration, and E2E tests. |
| `pnpm generate:types` | Generates TypeScript types from Payload collections. |
| `pnpm generate:importmap`| Generates Payload CMS admin client import maps. |

---

## 4. Coding Conventions & Best Practices

### 1. Server Actions vs. Server-Only Services
To prevent security leaks, backend code must be strictly divided:

#### Server Actions (`src/actions/`, `*.action.ts`)
- Directive: **Must** place `'use server'` at the very top.
- Purpose: HTTP POST RPC endpoints callable from client components (`'use client'`).
- Rules:
  - Always validate incoming arguments using Zod or schema checks.
  - Perform session authentication checks (`getServerSession` or Better Auth).
  - Delegate database mutations and business logic to server-only services.

#### Server-Only Services (`src/services/`, `*.service.ts`)
- Directive: **Must** include `import 'only-server'` at the very top. **NEVER** use `'use server'`.
- Purpose: Internal business logic, direct Payload Local API calls, payment gateway communications, SMS/Email dispatching.
- Safety: If accidentally imported into a client component, the bundler will fail the build immediately.

### 2. Client Components (`'use client'`)
- All interactive UI components (buttons with state, modals, form inputs, drawers, dropdowns) must declare `'use client'` at the top.
- Client components should be exported under `./client` in `package.json` subpath exports so consumers can import them without bundling server code.

### 3. TypeScript & Typing Standards
- Monorepo operates with `strict: true`.
- Avoid `any` where possible.
- All component props must have an explicit TypeScript interface.
- When changing a Payload CMS collection or field schema, run:
  ```bash
  pnpm generate:types
  ```

### 4. Admin Component String Paths
Payload CMS compiles client and admin components (e.g. custom field components, logo icons, views) using static string paths:
```typescript
admin: {
  components: {
    Field: '@bunyaan/payload-categorization/admin/CategorySelectField#CategorySelectField',
  },
}
```
**Rule**: Always verify that the string path matches the exact published package name and subpath export. After modifying admin component paths, run:
```bash
pnpm --filter @asaas/asaas-demo generate:importmap
```

---

## 5. Adding & Extending Plugins

### Step 1: Create or Modify the Plugin in `plugins/<plugin-name>`
1. Ensure `package.json` specifies:
   ```json
   {
     "name": "@bunyaan/<plugin-name>",
     "version": "1.0.0",
     "type": "module",
     "publishConfig": {
       "access": "public"
     },
     "exports": {
       ".": "./src/index.ts",
       "./client": "./src/client.ts"
     }
   }
   ```
2. Write the plugin factory function:
   ```typescript
   export const myPlugin = (options: MyPluginOptions = {}): Plugin =>
     (incomingConfig: Config): Config => {
       if (options.disabled) return incomingConfig
       const config = { ...incomingConfig }
       // Inject collections, endpoints, globals, hooks
       return config
     }
   ```

### Step 2: Link into the Demo App
In `dev/asaas-demo/package.json`:
```json
{
  "dependencies": {
    "@bunyaan/<plugin-name>": "workspace:*"
  }
}
```
In `dev/asaas-demo/next.config.ts`:
```typescript
transpilePackages: [
  '@bunyaan/<plugin-name>',
]
```

### Step 3: Verify Integrity
```bash
# Typecheck plugin
pnpm --filter @bunyaan/<plugin-name> typecheck

# Regenerate import map in demo
pnpm --filter @asaas/asaas-demo generate:importmap

# Run full workspace typecheck
pnpm turbo typecheck
```

---

## 6. Versioning & Changesets Workflow

All releases are automated using `@changesets/cli`:

```bash
# 1. Generate a changeset when you make changes
pnpm changeset

# 2. Bump package versions and generate changelogs
pnpm changeset version

# 3. Publish changed packages to npm
pnpm changeset publish
```

Refer to [Publishing & Testing Guide](publishing-and-testing-guide.md) for full instructions on publishing plugins individually or in batch.

---

## 7. Configuring Bundled Plugins in Downstream Apps

When developing or integrating downstream applications using `@bunyaan/asaas`, developers have complete access to configure the 18 bundled Payload CMS plugins (SEO, Search, Nested Docs, Form Builder, Storage, Reservations, Better Auth, Gamifications, Social, Categorization, Marketing, and Notifications) via `asaasPlugin({ plugins: { ... } })`.

- **Control Modes**: Toggle with boolean flags, pass partial option objects with `extraCollections: ['my-collection']`, or supply transform functions `(defaults) => ({ ...defaults, ...customOptions })`.
- **Pre-Engineered Field Helpers**: Import `seoTab`, `parentField`, `breadcrumbsField`, `telephoneField`, and `buttonField` directly from `@bunyaan/asaas/fields`.
- **Ecosystem Guides**:
  - [1.2 Plugin Ecosystem Controls](../packages/create-asaas-app/template/docs/1.2-plugin-ecosystem-controls.md)
  - [7.3 Official & Third-Party Plugins Reference](../packages/create-asaas-app/template/docs/7.3-official-and-third-party-plugins.md)

---

## 8. Developer-Facing APIs & Subpath Exports

The `@bunyaan/asaas` platform plugin exports all platform features directly to developers. Developers never need to manually install or wire up disparate companion packages.

### 1. Custom Payload Fields (`@bunyaan/asaas/fields` & `@bunyaan/asaas`)
Every pre-engineered field generator can be imported directly for custom collections:
```ts
import {
  buttonField,
  categoryField,
  currencyField,
  countryField,
  iconField,
  colourPickerField,
  editableImageField,
  link,
  linkGroup,
  seoField,
  seoTab,
  seoFields,
  parentField,
  breadcrumbsField,
  telephoneField,
} from '@bunyaan/asaas/fields' // or from '@bunyaan/asaas'
```

### 2. UI Components & Base Controls (`@bunyaan/asaas/ui` & `@bunyaan/asaas`)
Standardized components with dark mode, animations, and accessible styling:
```tsx
import {
  AsaasButton,
  buttonVariants,
  ImageMedia,
  AsaasIcon,
  SearchBar,
  Pagination,
  PaginationControls,
  PaginationSkeleton,
  PaginationPageRange,
  CategoryFilter,
  SelectFilter,
  MyFavouritesFilter,
  useSearch,
  useDebounce,
} from '@bunyaan/asaas/ui' // or from '@bunyaan/asaas'
```

### 3. Generic Pagination & Filter Engine (`@bunyaan/asaas/pagination` & `@bunyaan/asaas`)
Works out of the box on **any** developer collection (posts, products, events, custom records):
```tsx
import {
  PaginatedCollection,
  usePagination,
  fetchPaginated,
  buildCollectionWhereQuery,
} from '@bunyaan/asaas/pagination' // or from '@bunyaan/asaas'

// Build a dynamic Payload where query with search, category filtering, and custom filters:
const where = buildCollectionWhereQuery({
  search: query,
  searchFields: ['title', 'description'],
  category: selectedCategoryId,
  filters: { status: 'published' },
})

// Render any collection with built-in loading states, skeletons, and error handling:
<PaginatedCollection
  collection="my-custom-collection"
  where={where}
  limit={12}
  mode="page" // or "infinite"
  renderItem={(doc) => <CustomCard key={doc.id} item={doc} />}
/>
```

### 4. Categorization Subsystem (`@bunyaan/asaas/categorization` & `@bunyaan/asaas`)
Zero setup requirement for `@bunyaan/payload-categorization`. Everything is exposed directly:
```ts
import {
  categorizationPlugin,
  categoryField,
  CategoriesCollection,
  CategoriesHierarchyView,
  CategorySelectField,
} from '@bunyaan/asaas/categorization' // or from '@bunyaan/asaas'
```

### 5. Companion Subsystems
Companion capabilities are accessible via dedicated subpaths and from the root `@bunyaan/asaas`:
- `@bunyaan/asaas/social`: Social likes, dislikes, ratings, reviews, replies, and shares.
- `@bunyaan/asaas/gamification`: XP, levels, badges, leaderboards, and user progress.
- `@bunyaan/asaas/frontend-editor`: Inline editing components (`EditableText`, `EditableImage`, `FrontendEditToolbar`).
- `@bunyaan/asaas/marketing`: Newsletters, announcements, subscriber management, and countdown timer.
- `@bunyaan/asaas/notifications`: Multi-channel alerts (Email, SMS, WebSockets) and transactional notifiers.

### 6. Theming Subsystem & Custom Theme Templates (`@bunyaan/asaas/theme` & `@bunyaan/asaas`)
Full access to the Asaas theming engine in both server and client components, plus custom theme template registration:
```tsx
import {
  useTheme,
  ThemeProvider,
  ThemeVariables,
  ThemeToggle,
  ThemeSelector,
  InitTheme,
  getThemeData,
  resolveThemeData,
  registerThemeTemplate,
  registerThemeTemplates,
} from '@bunyaan/asaas/theme' // or from '@bunyaan/asaas'

// 1. In custom server layouts or pages:
const themeData = await getThemeData()

// 2. Register custom theme templates (via plugin options or programmatically):
registerThemeTemplate('brand_luxury', {
  label: 'Brand Luxury',
  colors: {
    primary: '#d4af37',
    secondary: '#1a1a1a',
    accent: '#f3e5ab',
    background: '#ffffff',
    surface: '#fafafa',
  },
  // Optional explicit dark mode colors:
  darkColors: {
    primary: '#d4af37',
    secondary: '#111111',
    accent: '#f3e5ab',
    background: '#0d0d16',
    surface: '#181828',
  },
})

// 3. In client components:
const { isDark, toggleTheme, themeMode, palette, buttons } = useTheme()
```

---

## 9. Asaas Plugin Export Architecture & Developer Standards

To maintain a clean, organized, and scalable codebase, **`@bunyaan/asaas` consolidates all developer-facing export entry points inside a dedicated directory: `plugins/asaas/src/export/`**.

### 1. The Single Export Directory Principle

In earlier iterations, creating folders in `plugins/asaas/src/` with only 1 or 2 files (such as an `index.ts` re-export) led to directory bloat and made finding public APIs confusing. Under the Asaas Export Architecture:

- **All public export barrel files live in `plugins/asaas/src/export/`**:
  - `src/export/index.ts`: The primary entry point for `@bunyaan/asaas` (mounted in `payload.config.ts`).
  - `src/export/<subsystem>.ts`: Domain-specific subpath barrels (`core.ts`, `content.ts`, `ui.ts`, `payments.ts`, `admin.ts`, `accounts.ts`, `analytics.ts`, `reservations.ts`, `theme.ts`, `ecommerce.ts`, `licensing.ts`, `notifications.ts`, `auth.ts`, `seed.ts`, `payloadConfig.ts`, `server.ts`).
  - `src/export/<feature>.ts` & `src/export/<feature>/`: Multi-file features (`fields.ts` + `fields/`, `pagination.ts` + `pagination/`, `plugins.ts` + `plugins/`).
  - `src/export/blocks.ts` & `src/export/blocksRegistry.ts`: Page builder blocks and dynamic block registry.
  - `src/export/adminVisibility.ts`: Admin visibility, module hiding, and role permission predicates.
  - Companion plugin facades: `categorization.ts`, `frontendEditor.ts`, `gamifications.ts`, `marketing.ts`, `social.ts`, `providers.ts`, `collections.ts`, `globals.ts`, `components.ts`, `views.ts`, `utils.ts`, `payload.ts`.

- **Subsystem Folders Contain Implementations, Not Standalone Barrel Dumps**:
  Subsystem implementation directories (such as `src/core/`, `src/content/`, `src/payments/`, `src/theme/`, `src/ui/`, etc.) contain the actual services, collections, globals, actions, and internal logic. Their root `index.ts` files act as lightweight backward-compatibility bridges:
  ```ts
  // plugins/asaas/src/content/index.ts
  export * from '../export/content'
  ```

### 2. How to Export New Functions, Components, and Types

When adding new capabilities, components, utilities, or types to the Asaas platform plugin, developers and AI agents must follow this strict workflow:

#### Step 1: Implement the Logic in the Appropriate Subsystem
Write the component, action, service, or helper in its logical home under `plugins/asaas/src/`:
- UI components $\rightarrow$ `src/ui/components/`
- Payment adapters/services $\rightarrow$ `src/payments/`
- Content blocks/collections $\rightarrow$ `src/content/`
- Theming utilities $\rightarrow$ `src/theme/`
- Core helpers $\rightarrow$ `src/core/utils/`

#### Step 2: Expose Through the Corresponding Export File in `src/export/`
Add explicit, named exports to the relevant domain file in `plugins/asaas/src/export/`:
```ts
// Example: Adding a new currency helper to plugins/asaas/src/export/core.ts
export { convertCurrency, type CurrencyConversionOptions } from '../core/utils/convertCurrency'
```
If the export should also be available directly from the root package `@bunyaan/asaas`, re-export it in `plugins/asaas/src/export/index.ts`:
```ts
// plugins/asaas/src/export/index.ts
export { convertCurrency, type CurrencyConversionOptions } from './core'
```

#### Step 3: Register in `package.json` Subpath Exports (If New Subpath)
If introducing a new public subpath export, configure it in `plugins/asaas/package.json`:
```json
"./my-subpath": {
  "types": "./src/export/mySubpath.ts",
  "import": "./src/export/mySubpath.ts",
  "default": "./src/export/mySubpath.ts"
}
```

#### Step 4: Golden Rules for Developers & AI Agents
1. **NEVER create new top-level folders in `plugins/asaas/src/` solely to hold an `index.ts` re-export**. All export entry files must be placed directly inside `src/export/`.
2. **Always use named exports**: Avoid default exports for library functions, utilities, and components (the main plugin factory in `src/export/index.ts` is the only standard default export).
3. **Keep `src/export/` tree-shakeable**: Avoid circular dependencies between export files; import from the original subsystem implementation file rather than chaining imports through multiple export barrels.
4. **Always verify with TypeScript and tests**:
   ```bash
   pnpm --filter @bunyaan/asaas typecheck
   pnpm --filter @asaas/asaas-demo test:int
   ```




---

← [Back to Documentation](./README.md)
