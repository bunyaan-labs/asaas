# Asaas Foundation — AI Agent Context & Engineering Rules

You are operating within the **Asaas (أساس) Foundation** monorepo, a production-grade, multilingual (EN/AR), RTL/LTR-aware, SEO-optimized, CMS-driven architecture built on **Payload CMS v3**, **Next.js 16 (App Router)**, **Shadcn/UI**, and **Tailwind CSS v4**.

The repository is structured as a **pnpm + Turborepo monorepo** producing the modular **`@bunyaan`** plugin ecosystem and the unified master platform plugin **`@bunyaan/asaas`**.

---

## 1. Monorepo Topology & Package Directory

| Package                                | Path                      | Purpose                                                                                                                                                                      |
| :------------------------------------- | :------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`@bunyaan/asaas`**                   | `plugins/asaas`           | **Master Platform Plugin**. Bundles payments, analytics, reservations, eCommerce, licensing, content, theming, and auto-mounts supporting plugins.                           |
| **`@bunyaan/payload-social`**          | `plugins/social`          | **Social & Community Suite**. Likes, dislikes, favourites, ratings, reviews, review replies, and social shares (strictly `social-*` collections, zero legacy shims).         |
| **`@bunyaan/payload-gamifications`**   | `plugins/gamification`    | **Gamification Engine**. XP, levels, badges, activity tracking rules, user progress, and leaderboards. Configurable `sharesCollectionSlug` (default: `'social-shares'`).     |
| **`@bunyaan/payload-categorization`**  | `plugins/categorization`  | **Unified Hierarchical Taxonomy**. Multi-root category trees, admin visual tree selector (`CategoriesHierarchyView`), and `categoryField()`.                                 |
| **`@bunyaan/payload-frontend-editor`** | `plugins/frontend-editor` | **Visual In-Page Editor**. Inline text/image editing directly on the frontend for authorized admins (`EditableText`, `EditableImage`, `FrontendEditToolbar`).                |
| **`@bunyaan/payload-marketing`**       | `plugins/marketing`       | **Marketing & Engagement**. Newsletters, subscribers, rotating announcements, and countdown timer.                                                                           |
| **`@bunyaan/payload-realtime`**        | `plugins/realtime`        | **Notification Dispatcher**. Real-time multichannel notifications (Email via Nodemailer, SMS via Twilio, WebSockets/Pusher).                                                 |
| **`@bunyaan/payload-multisites`**      | `plugins/multisites`      | **Fleet Control Plane**. Opt-in Hub-and-Spoke monitoring, live KPIs via Bunyaan Realtime Cloud, security posture & 7 auto-wired incident detectors, and POST-only Admin SSO. |
| **`@bunyaan/payload-livekit`**         | `plugins/livekit`         | **LiveKit WebRTC Suite**. Standalone MACH plugin (optional in Asaas) for conferencing, 1:1 calls, streaming, waiting rooms, Super Chats, audit logs, and zero-dep `/sdk` for mobile. |
| **`@asaas/asaas-demo`**                | `dev/asaas-demo`          | **Testbed & Reference Application**. Next.js 16 App Router + Payload 3 consumer application (Spoke).                                                                         |
| **`@asaas/livekit-demo`**              | `dev/livekit-demo`        | **LiveKit Demo App**. Annotated conference rooms & 1:1 calls reference app running on port 3050.                                                                             |
| **`@asaas/multisites-hub`**            | `dev/multisites-hub`      | **Multisites Hub Demo**. Standalone Hub Control Plane running on port 3040 (`role: 'hub'`).                                                                                  |

---

## 2. Core (Plugins) vs. User-Land (Consumer App) Architecture

This is the most critical structural rule when editing or extending this codebase:

### Core Code: `plugins/*` (`@bunyaan/*`)

- Every file under `plugins/` is part of a **reusable, publishable npm package**.
- **Rules**:
  - Must remain strictly generic, modular, and configurable via plugin options.
  - Never hardcode project-specific URLs, tenant secrets, or consumer database assumptions.
  - Must support strict typing with exported types and explicit subpath exports in `package.json`.
  - Must never contain backward compatibility shims or legacy aliases (e.g. no legacy `lfrs` naming, no alias options).

### User-Land Code: `dev/asaas-demo` (or downstream consumer apps)

- Acts as the consumer and integration harness for the plugins.
- **Rules**:
  - Imports plugins via workspace dependencies (`@bunyaan/asaas: "workspace:*"`).
  - Mounts `asaasPlugin(options)` in `src/payload.config.ts`.
  - Implements custom access control predicates (`isAdmin`, `isEditor`), custom front-end page routes under `src/app/(frontend)/`, and brand-specific layouts.

---

## 3. Subpath Exports of `@bunyaan/asaas`

The master platform plugin provides clean, tree-shakeable subpath exports. Always import from the dedicated subpath instead of deep internal file paths:

```ts
import { asaasPlugin } from '@bunyaan/asaas'
import {
  useAsaas,
  asaas,
  useBookingFlow,
  useCheckoutFlow,
  useOrderConfirmation,
  useAccountSecurity,
  useCatalog,
  useUserPortal,
} from '@bunyaan/asaas/sdk'
import { asaasServer } from '@bunyaan/asaas/sdk/server'
import { defineBlock, commonBlockFields } from '@bunyaan/asaas/sdk/schema'
import { AsaasButton, ImageMedia, SearchBar, Pagination } from '@bunyaan/asaas/ui'
import { buttonField, categoryField, currencyField, iconField, link } from '@bunyaan/asaas/fields'
import { cn, getServerSideURL, getCachedGlobal, getRequestLocale } from '@bunyaan/asaas/utils'
import { asaasPaymentsPlugin } from '@bunyaan/asaas/payments'
import { asaasAnalyticsPlugin } from '@bunyaan/asaas/analytics'
import { reservePlugin } from '@bunyaan/asaas/reservations'
import { LicenseManager } from '@bunyaan/asaas/licensing'
```

All `@bunyaan/asaas` subpaths are resolved directly from `plugins/asaas/src/export/*`:
`./core`, `./ui`, `./sdk`, `./sdk/server`, `./sdk/schema`, `./admin`, `./adminVisibility`, `./licensing`, `./payments`, `./analytics`, `./reservations`, `./ecommerce`, `./accounts`, `./content`, `./form-builder`, `./essentials`, `./theme`, `./search`, `./collections`, `./globals`, `./blocks`, `./blocks/registry`, `./views`, `./providers`, `./client`, `./fields`, `./pagination`, `./plugins`, `./auth`, `./notifications`, `./multisites`, `./multisites/client`, `./multisites/admin`, `./multisites.scss`, `./livekit`, `./livekit/client`, `./seed`, `./payload-config`, `./utils`, `./server`, `./export/*`.

---

## 4. AI Developer Guide: How to Extend & Develop Plugins

When an AI agent is asked to build a new plugin or extend existing ones, follow this strict protocol:

### 1. Curried Plugin Pattern

Every Payload plugin must follow the standard curried factory function pattern:

```ts
import type { Config, Plugin } from 'payload'

export interface MyPluginOptions {
  enabled?: boolean
  myOption?: string
  isAdmin?: (user: any) => boolean
}

export const myPlugin =
  (options: MyPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.enabled === false) return incomingConfig

    let config = { ...incomingConfig }

    // 1. Store resolved options on config.custom for downstream runtime access
    config.custom = {
      ...(config.custom || {}),
      myPluginOptions: options,
    }

    // 2. Safely merge collections, globals, endpoints, hooks, admin components
    config.collections = [...(config.collections || []), myNewCollection]
    config.globals = [...(config.globals || []), myNewGlobal]
    config.endpoints = [...(config.endpoints || []), ...myNewEndpoints]

    return config
  }
```

### 2. Runtime Options Storage Pattern

Plugins should avoid relying on module-scoped global variables that break in multi-tenant or serverless edge environments. Store options inside `config.custom.<pluginKey>Options`, and export a helper function to read them from Payload:

```ts
export function getMyPluginOptions(payload: Payload): MyPluginOptions {
  return (payload.config.custom as any)?.myPluginOptions || {}
}
```

### 3. Server Actions vs. Server-Only Services (MANDATORY SECURITY RULE)

Backend logic must always be split into two distinct tiers:

1. **Server Actions (`src/actions/`, `*.action.ts`)** _(v1.0 legacy boundary — frozen for new features)_:
   - **Directive**: Must place `'use server'` at the very top.
   - **Access**: Exposes an HTTP POST RPC endpoint accessible to client components (`'use client'`).
   - **Responsibilities**:
     - Validates incoming parameters (using Zod or strict runtime guards).
     - Performs session authentication checks (`getServerSession` or Better Auth).
     - Delegates business execution to server-only services.
     - Never performs raw, unrestricted database mutations directly.

2. **Server-Only Services (`src/services/`, `*.service.ts`)**:
   - **Directive**: Must place `import 'only-server'` at the top. **NEVER add `'use server'`**.
   - **Access**: Pure server-side business logic; **zero HTTP endpoint exposure**. Fails the build immediately if accidentally imported into a client component.
   - **Responsibilities**:
     - Database operations (Payload CMS Local API: `payload.find()`, `payload.create()`, etc.).
     - External API communications (Stripe, Mollie, PayPal, Twilio, Resend).
     - Reusable across REST Endpoints, existing Server Actions, background jobs, and Payload hooks.

#### Asaas v1.x → v2.0 MACH-Readiness Guidelines (Payload v4 Prep)

Asaas v1.0 stays on Payload v3 + Next.js without breaking existing consumers; full 100% MACH restructuring (removing legacy Server Actions, splitting headless backend packages from Next.js/TanStack storefront kits, and introducing versioned `/api/v1/*` SDK contracts) is scheduled for **Asaas v2.0 (Payload CMS v4)**. To avoid growing migration debt during v1.x:

- **Freeze new `'use server'` actions**: Keep existing v1.0 Server Actions intact, but implement **new** backend features as pure `only-server` services (`*.service.ts`) fronted by Payload REST `Endpoint`s (following `@bunyaan/payload-social` and `@bunyaan/payload-multisites`). Never place `'use server'` on React Server Components.
- **Keep backend services framework-agnostic**: All new or modified `*.service.ts` modules should accept `{ payload, user, locale }` explicitly via dependency injection (e.g., from `req.payload` / `req.user`) and avoid introducing new `next/headers`, `next/cache`, `next/navigation`, or `@payload-config` imports so they port cleanly into Payload v4 (Next.js and TanStack Start).
- **Avoid stateful/local-disk anti-patterns**: New backend endpoints and services must stay cloud-native—do not write runtime assets to local disk (`fs.writeFile` into `public/`) or keep cross-request state in module-level `Map`s/`setInterval`s; use Payload upload collections (S3/R2), Redis/DB-backed stores, and `config.custom` options instead.
- **Keep UI coupling out of backend services**: Trigger UI/cache refreshes from thin framework adapters or webhook events rather than embedding `revalidatePath`/`revalidateTag` inside pure domain services.

### 4. Client Components & Colocation

- Any interactive component using React hooks (`useState`, `useEffect`, `useRouter`, etc.) or event handlers (`onClick`, `onChange`) must declare `'use client'` at the top.
- Client components intended for consumers should be re-exported in `src/client.ts` or registered under `./client` in `package.json` exports.
- Colocate single-use helper hooks or subcomponents in the same directory as the parent component using `kebab-case` naming.

### 5. Admin Component String Paths & Import Maps

Payload CMS 3 compiles admin UI components via static string paths:

```ts
admin: {
  components: {
    Field: '@bunyaan/payload-categorization/admin/CategorySelectField#CategorySelectField',
    views: {
      hierarchy: {
        Component: '@bunyaan/payload-categorization/admin/CategoriesHierarchyView#CategoriesHierarchyView',
        path: '/hierarchy',
      }
    }
  }
}
```

**Rule**: The package name and subpath must match `exports` in the plugin's `package.json`. When modifying admin components, always regenerate the import map:

```bash
pnpm --filter @asaas/asaas-demo generate:importmap
```

### 6. No Backward Compatibility Shims

Do not preserve obsolete aliases, legacy collection slugs, or deprecated configuration keys (e.g. do not introduce `Lfrs*` shims for `Social*` or `sharesSlug` aliases for `sharesCollectionSlug`). Keep APIs clean, explicit, and modern.

### 7. Admin Visibility & Module Deactivation Rules

When building or integrating plugins with `@bunyaan/asaas`:

- **Automated Hiding**: Disabling any subsystem module (`modules: { <name>: false }`) or companion plugin (`plugins: { <name>: false }`) must automatically hide all related collections, blocks, globals, and dashboard widgets from the Payload Admin UI via `admin.hidden = true` and dynamic blocks field filtering across both `pages` and `page-templates`.
- **Developer Overrides**: Developers can hide arbitrary collections, page builder blocks, and globals via `hideCollections`, `hideBlocks`, and `hideGlobals` (accepting `string[]`, `Record<string, boolean>`, or `(slug: string) => boolean`), or programmatically via `hideBlock(slug)` / `extendAsaasPlugin({ hiddenBlocks, blocks, components })` (`@bunyaan/asaas/core`).
- **Database Safety**: Never delete or drop collection definitions from Payload config solely for admin hiding. Always use `collection.admin.hidden = true` and field-level block filtering (`resolvePageBlocks()`) to keep schemas and database relationships safe.

### 8. Header, Footer & Theme Customization Rules

- **Admin Schema Replacement & Customization**: Developers can replace Header/Footer globals cleanly by passing a reference to their own Payload `GlobalConfig` directly to `asaasPlugin({ header: CustomHeaderConfig, footer: CustomFooterConfig })` (or `{ config: CustomHeaderConfig, revalidate?: boolean }`), disable them with `header: false` / `footer: false`, or extend built-in fields with `{ extraFields, fields: (defaults) => Field[], hidden, hooks, access }`. Automatic `revalidateTag('global_<slug>')` caching and sensible `access` / `admin.group` defaults are preserved automatically.
- **Frontend UI Overrides**: Pass component or element references in `app/(frontend)/layout.tsx` via `<AsaasLayout headerComponent={CustomHeader} footerComponent={CustomFooter}>`, `<AsaasLayout header={<CustomHeader />} footer={<CustomFooter />}>`, or `<AsaasLayout components={{ header: CustomHeader, footer: CustomFooter }}>` (or hide via `hideHeader` / `hideFooter`). Keep React UI imports in `layout.tsx` rather than `payload.config.ts` so Payload CLI scripts stay decoupled from frontend bundles.
- **Data Helpers & Ecosystem Widgets**: Use `getHeaderData<MyHeader>()` and `getFooterData<MyFooter>()` from `@bunyaan/asaas/content` or `@bunyaan/asaas/utils` to retrieve cached CMS data, logos (`logoURL`, `darkLogoURL`), settings, contact info, social links, auth state, and locale/dir. Reuse drop-in header/footer widgets from `@bunyaan/asaas/ui` (`<Logo />`, `<CMSLink />`, `<AsaasButton />`, `<LanguageSwitcher />`, `<LanguageMenu />`, `<CurrencyMenu />`, `<ThemeToggle />`, `<ThemeSwitcher />`, `<HeaderSearch />`, `<HeaderCartButton />`, `<HeaderNotificationBell />`) and hooks (`useLocale`, `useTheme`, `useHeaderTheme`, `useAppSettings`, `useCurrency`, `useCart`, `useSession`, `usePageUrl`). See `docs/2.9-custom-header-and-footer.md`.
- **Theme Integration**: Use `useTheme()` from `@bunyaan/asaas/theme` or `@bunyaan/asaas/ui` for instant access to `isDark`, `toggleTheme`, `themeMode`, `palette`, and `buttons`. Provide `<ThemeToggle />` for instant, accessible light/dark switching.
- **Language Switchers & Localization**: Provide `<LanguageSwitcher />` from `@bunyaan/asaas/ui` for drop-in bilingual/multilingual switching (`variant="dropdown" | "segmented" | "toggle"`). In custom components, use `useLocale()` from `@bunyaan/asaas/ui` (`locale`, `dir`, `switchLocale`, `availableLocales`) or call `switchLocale(locale)` from `@bunyaan/asaas/utils` to write all standard cookies (`language`, `payload-lng`, `NEXT_LOCALE`, `locale`), update `<html lang dir>`, and reload server components. Always normalize language inputs using `normalizeToLocaleCode(input)`.

#### Theme System & Palette Architecture (MANDATORY RULES FOR AI AGENTS & DEVELOPERS)

The Asaas theming engine is driven by a refined **8-color semantic architecture** with distinct Light and Dark modes, dedicated Header/Footer styling, and strict anti-collision contrast rules:

1. **The 8 Semantic Color Slots**:
   - `primary`: Main brand action (buttons, active tabs, highlights).
   - `secondary`: Supporting action (secondary buttons, badge backgrounds).
   - `accent`: Interactive highlight (star ratings, notification pills, callouts).
   - `background`: Canvas background for the page body.
   - `surface`: Elevated container / card surface (distinct from `background`).
   - `textPrimary`: Main readable text and headings (>= 4.5:1 WCAG contrast against background/surface).
   - `textSecondary`: Muted supporting text (subtitles, captions, dates).
   - `border`: Dividers, card outlines, and form input borders.

2. **Dual-Mode Light/Dark Palettes**:
   - Every theme palette MUST author explicit `colors` (for Light Mode) AND explicit `darkColors` (for Dark Mode).
   - **Never rely on naive automated color inversion**. In Dark Mode, `background` is deep canvas, `surface` is an elevated dark container, `textPrimary` is crisp high-contrast off-white, and `primary`/`accent` use tuned high-luminance hues.
   - Built-in presets are ordered with **`default_monochrome` ("Default") as first/default**, followed by **`watermelon` ("Watermelon" - second)** inspired by the Palestinian flag and watermelon (crimson, deep green, crisp white canvas, seed black text).

3. **Dedicated Header & Footer Styling**:
   - Palettes must define dedicated header and footer colors (`headerBg`, `headerText`, `footerBg`, `footerText` and `dark*` equivalents).
   - **MANDATORY RULE**: NEVER assume Header text color matches main page text color. If Header background is dark on a light website, header text must be white.

4. **Zero-Collision & Contrast Rules**:
   - Text color MUST NEVER match or blend into its container background (minimum 4.5:1 WCAG contrast).
   - Primary button background MUST NEVER blend into its container background. Text on `<AsaasButton variant="primary">` is automatically computed via `pickForeground()` for 100% readability.
   - Card/container `surface` MUST be visually distinct from `background` (using subtle shade delta and/or `border-border`).

5. **Protocol for Creating & Extending Theme Palettes**:
   - **Where to register**: In downstream consumer apps, pass custom templates via `asaasPlugin({ theme: { templates: { [name]: { label, colors, darkColors, headerBg, headerText, footerBg, footerText } } } })` or call `registerThemeTemplate(name, template)` from `@bunyaan/asaas/theme`.
   - **Required properties**:
     - `label`: Human-readable display name for the admin preset dropdown.
     - `colors`: 8 hex strings for Light Mode `[primary, secondary, accent, background, surface, textPrimary, textSecondary, border]`.
     - `darkColors`: 8 hex strings for Dark Mode `[primary, secondary, accent, background, surface, textPrimary, textSecondary, border]`.
     - `headerBg`, `headerText`, `footerBg`, `footerText` and optional `darkHeaderBg`, `darkHeaderText`, `darkFooterBg`, `darkFooterText`.
   - **AI Rule**: When an AI agent is asked to create a palette, it MUST provide all 8 slots for both light and dark modes, ensuring dark mode has dedicated high-contrast colors, rather than omitting darkColors.

6. **Protocol for Building Theme-Compliant Blocks & Components**:
   - **MUST USE SEMANTIC TAILWIND TOKENS**:
     - Canvas background: `bg-background text-foreground`
     - Alternate background: `theme-alt-bg` (when `alternateBgColor` is true)
     - Cards / containers: `bg-card text-card-foreground border border-border`
     - Primary text / titles: `text-foreground`
     - Subtitles / metadata / dates: `text-muted-foreground`
     - Form inputs: `bg-background border border-border text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring`
     - Dividers: `border-border`
     - Badges / chips: `bg-accent/10 text-accent border border-accent/20`
     - Action buttons: Always `<AsaasButton variant="primary">`, `<AsaasButton variant="secondary">`, or `<AsaasButton variant="outline">` from `@bunyaan/asaas/ui`.
   - **STRICT PROHIBITION**: NEVER use hardcoded colors (e.g. `text-black`, `bg-white`, `border-gray-200`, `style={{ color: '#000' }}`) without responsive dark-mode overrides, as this breaks dark mode and alternative palettes.
   - **Dynamic Styling (Canvas, SVGs, Charts)**: In client components where Tailwind classes cannot reach (such as canvas animations, Recharts, or inline SVGs), use `const { palette, isDark } = useTheme()` from `@bunyaan/asaas/theme` to access active hex colors directly (`palette.primary`, `palette.surface`, `palette.border`).

- **Overriding Built-in Block Components via Plugin Options**:
  Developers can supply their own frontend React components for any of the built-in page builder blocks (and header/footer/announcement) directly in `asaasPlugin({ components: { ... } })` or on `<RenderBlocks components={...}>`:
  - Blocks supported: `login`, `signup` (or `register`), `forgotPassword` (or `forgetPassword`), `resetPassword`, `profile`, `account`, `faq`, `featuredProducts`, `productCategories`, `singleProductHero`, `cart`, `orderHistory`, `orderDetail`, `favouriteProducts`, `servicesGrid`, `bookingWizard`, `bookingHistory`, `bookingDetail`, `featuredServices`, `maintenance`.
  - All alias variations and casing formats (e.g. kebab-case `services-grid` vs camelCase `servicesGrid`, `signup` vs `register`, `order-history` vs `orderHistory`) are normalized automatically by `BLOCK_SLUG_ALIASES` and `getSlugCandidates()`.
- **Overriding Block Schemas**:
  Developers can modify or augment the Payload block schema definitions via `overrides` or `blockOverrides` in `asaasPlugin`:
  ```ts
  asaasPlugin({
    overrides: {
      faq: (defaultBlock) => ({
        ...defaultBlock,
        labels: { singular: 'Help Item', plural: 'Help Items' },
      }),
      login: { labels: { singular: 'Sign In' } },
    },
  })
  ```
- **Announcement & Countdown Customization**:
  - In plugin config: `announcement: { component: CustomAnnouncementBar, counterComponent: CustomCountdownTimer }` or `components: { announcement: CustomAnnouncementBar, counter: CustomCountdownTimer }`.
  - In frontend layouts: `<AsaasLayout announcement={<CustomAnnouncementBar />} countdownComponent={CustomCountdownTimer}>`.
- **Extending the Rich Text (Lexical) Editor**:
  - Extend blocks in `payload.config.ts` via `richText` (or `editor`):
    ```ts
    asaasPlugin({
      richText: {
        extraBlocks: [MyCalloutBlock, MyHeroBlock],
        removeBlocks: ['cta'], // remove built-in blocks from editor
        extraInlineBlocks: [MyMentionBlock],
      },
    })
    ```
  - Register frontend JSX rendering converters for custom rich text blocks:
    ```ts
    import { registerRichTextBlockConverter } from '@bunyaan/asaas/content' // or @bunyaan/asaas/blocks
    registerRichTextBlockConverter('myCallout', ({ node }) => <MyCallout {...node.fields} />)
    ```

### 9. Interactive Database Blocks, Frontend In-Page Editing & Server Action / Service Reusability

Asaas provides self-service interactive blocks (`orderHistory`, `orderDetail`, `favouriteProducts`, `bookingHistory`, `bookingDetail`) empowering frontend users to retrieve, track, reschedule, and manage records:

1. **Frontend Visual Editing on Blocks**:
   - Schema integration: Every interactive block incorporates `editableImageField({ asGroup: true, overrides: { name: 'bannerImage' } })` from `@bunyaan/payload-frontend-editor`.
   - UI components: Headings and subtitles use `<EditableText>` and banners use `<EditableImage value={bannerImage}>` from `@bunyaan/payload-frontend-editor/client` with full `pageId` and `blockId` support.
   - All blocks support `alternateBgColor` (`theme-alt-bg`).

2. **Developer Reusability: Server Actions vs. Server Services**:
   - **Client Components**: Re-use client-safe Server Actions (`'use server'`) from `@bunyaan/asaas/ecommerce` or `@bunyaan/asaas/reservations`:
     - eCommerce: `cancelOrderAction`, `raiseOrderIssueAction`, `getUserOrdersAction`, `submitOrderRefundAction`, `claimGuestOrderAction`, `getUserFavouritesAction`.
     - Reservations: `userCancelBookingAction`, `userRescheduleBookingAction`, `getUserBookingsAction`, `getUserBookingByIdAction`.
   - **Backend / APIs**: Re-use Server-Only Services (`import 'only-server'`) from `@bunyaan/asaas/server`:
     - eCommerce: `cancelOrderService`, `raiseOrderIssueService`, `getUserOrdersService`, `getUserFavouritesService`, `submitCustomerRefundRequest`, `claimGuestOrderService`.
     - Reservations: `cancelUserBooking`, `rescheduleUserBooking`, `getUserBookingsService`, `getUserBookingByIdService`.

3. **Dynamic Pages Social Reviews Integration**:
   - `/products/[id]`, `/services/[slug]`, and `/posts/[slug]` automatically query the `social-settings` global before rendering `RatingSummary` and `ReviewsSection`. When reviews are disabled in `social-settings`, review sections and review tabs are cleanly omitted without layout breakage.

> For complete block schemas, props, Server Action parameters, and developer integration recipes, refer to [2.1 Interactive Blocks & Services Guide](../docs/2.1-interactive-blocks-and-services.md).

### 9.1 Frontend UI, Dynamic Pages & Block Development Principles (MANDATORY FOR ALL UI & BLOCKS)

When designing or implementing ANY frontend UI in Asaas, AI agents and developers **MUST** follow all ten foundational Asaas UI principles:

1. **Dynamic Pages Only (`pages` & `page-templates`)**: All frontend pages are dynamic CMS documents stored in `pages` (standalone/portal routes like `/cart`, `/checkout`, `/login`, `/two-factor`, `/two-factor/setup`, `/account/security`) or `page-templates` (collection detail routes like `/products/[slug]`, `/posts/[slug]`, `/services/[slug]`, `/courses/[slug]`), served through `AsaasCatchAllPage`. Never hardcode standalone Next.js frontend page UI files when a CMS page or block handles the route.
2. **Every Frontend UI Must Be a Payload Block**: Any UI displayed on the frontend must be implemented as a Payload Block (`config.ts` + `config.locales.ts` + `Component.tsx`) rendered via `<RenderBlocks>`.
3. **Complete Backend Decoupling**: Frontend block UI components must stay completely decoupled from backend internals — **NEVER** import `payload`, `@payload-config`, database clients, `@delmaredigital/payload-better-auth`, or `'only-server'` services (`*.service.ts` / `@bunyaan/asaas/server`) inside Client Components or client-rendered blocks. Communicate solely via HTTP endpoints (`/api/*`, typed client fetch/Better Auth helpers) or Next.js `'use server'` Server Actions (`*.action.ts`) and React context hooks. When initial server data is needed, split into a thin async Server wrapper (`Component.tsx`) passing plain serializable props to a decoupled client block (`Component.client.tsx`).
4. **Use Asaas Basic UI Components (`@bunyaan/asaas/ui`)**: Always build forms, buttons, modals, media, and copy with Asaas UI primitives — `<AsaasButton>`, `<AsaasInput>`, `<AsaasField>`, `<AsaasFieldLabel>`, `<AsaasFieldDescription>`, `<AsaasFieldError>`, `<AsaasSelect>`, `<AsaasModal>`, `<MediaRenderer>` / `<ImageMedia>`, `<MultilineText>`, `<Price>`, `<CountryFlag>`, and `<AsaasIcon>`. Do not render raw unstyled `<button>` or `<input>` elements.
5. **Asaas Theme System (Light & Dark Modes + Semantic Colors)**: Implement both light and dark modes (`[data-theme='dark']`, `useTheme()`) strictly using Asaas semantic tokens (`bg-background`, `bg-surface` / `theme-alt-bg`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `bg-primary/10`, `text-primary`, `text-destructive`, `bg-destructive/10`). Never hardcode palette classes or hex colors (`bg-white`, `text-black`, `bg-gray-*`, `bg-green-50`).
6. **Locale System, LTR/RTL & Responsiveness**: Localize all schema labels, defaults, and content fields (`localized: true` + EN/AR `config.locales.ts`), read `useLocale()` (`t`, `dir`, `locale`) and/or `getRequestLocale()`, apply `dir={dir}` and logical CSS utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`; preserve `dir="ltr"` only on numeric OTP/verification codes or secrets), and design mobile-first responsive layouts across all breakpoints (`sm`, `md`, `lg`, `xl`).
7. **Frontend-Editor Integration**: Use `editableImageField({ relationTo: 'page-media' })` from `@bunyaan/payload-frontend-editor` (`@bunyaan/asaas/fields`) in block schemas, and wrap editable text and media with `<EditableText>` (with `multiline` for `textarea` fields), `<EditableImage>`, `<MediaRenderer editable={...}>`, `<EditableBackground>`, and `useFrontendEdit()` from `@bunyaan/payload-frontend-editor/client` (`@bunyaan/asaas/frontend-editor`) wherever inline frontend editing applies.
8. **Reuse Asaas Custom Fields, Utils, Hooks & Components**: Always leverage `@bunyaan/asaas/fields` (`buttonField`, `link`, `linkGroup`, `iconField`, `pasteTextField`, `colourPickerField`, `countryField`, `currencyField`, `phoneField`, `telephoneField`, `seoTab`), hooks (`usePageUrls`, `useOptionalPageUrls`, `usePageUrl`, `usePageDocument`, `useRedirectAfterLogin`, `useAuthSettings`, `useAppSettings`, `useOptionalAppSettings`, `useCurrency`, `useTheme`, `useLocale`), and helpers (`resolveLink`, `resolveButtonFieldProps`, `resolveAuthErrorMessage`, `isSafeInternalRedirectPath`, `formatPrice`).
9. **Feature-Specific Dynamic Pages -> Website Settings Page Slugs + `seedPages`**: Whenever a feature introduces a dedicated dynamic route (e.g., `/two-factor`, `/two-factor/setup`, `/account/security`, `/forgot-password`, `/password-reset`), register its configurable slug field in `Globals → Website Settings` (`settings` Page Slugs: e.g. `twoFactorSlug`, `twoFactorSetupSlug`, `securitySlug`), expose it in `PageUrls` (`pageUrls.service.ts` / `usePageUrls()`), and seed + sync the CMS page in `seedPages.ts` (`seedPages`) and `migratePages.ts`.
10. **Code-Level Block Hiding & Custom Block Extensibility**: Every block (built-in or custom) can be hidden via code (`asaasPlugin({ hideBlocks: [...] })`, `hideBlock('slug')`, or `extendAsaasPlugin({ hiddenBlocks: [...] })`) — filtered uniformly across both `pages` and `page-templates` via `resolvePageBlocks()` while preserving renderability for existing documents — and developers can easily register, extend, or override blocks (`extraBlocks`, `blocks`, `registerBlock()`, `registerBlockComponents()`, `extendAsaasPlugin({ blocks, components })`, `<RenderBlocks components={...} />`).

#### Block File Structure

Every block requires 3 files in `plugins/asaas/src/<section>/blocks/<block-name>/`:

- `config.ts` — Payload Block schema definition
- `config.locales.ts` — Bilingual labels (EN/AR)
- `Component.tsx` (or `<BlockName>Block.tsx`) — Decoupled React component implementation

#### Rule 1: Theme System Compliance

Blocks **MUST** use Asaas semantic theme tokens in both light and dark modes. **NEVER** hardcode colors.

```tsx
// ✅ CORRECT
<div className="bg-background text-foreground">
  <div className="bg-card border border-border rounded-xl">
    <h2 className="text-foreground">Title</h2>
    <p className="text-muted-foreground">Subtitle</p>
  </div>
</div>

// ❌ FORBIDDEN - Breaks dark mode and custom themes
<div className="bg-white text-black">
<div style={{ color: '#333', background: '#fff' }}>
```

#### Rule 2: Locale System Integration

ALL user-facing text **MUST** be localized with `config.locales.ts`:

```typescript
// config.locales.ts
export const myBlockLocales = {
  singular: { en: 'My Block', ar: 'كتلتي' },
  plural: { en: 'My Blocks', ar: 'كتلاتي' },
  labelTitle: { en: 'Title', ar: 'العنوان' },
}

// config.ts - Use localized labels
fields: [
  {
    name: 'title',
    type: 'text',
    localized: true, // ← REQUIRED for content fields
    label: myBlockLocales.labelTitle,
  },
]
```

#### Rule 3: Responsive Design

Blocks **MUST** be fully responsive using mobile-first approach:

```tsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
  <h1 className="text-2xl md:text-3xl lg:text-4xl">
```

#### Rule 4: Asaas Basic UI Components

**ALWAYS** use Asaas basic UI components from `@bunyaan/asaas/ui` (never raw `<button>`/`<input>`):

- `<AsaasButton>` for all buttons and CTAs (`resolveButtonFieldProps`)
- `<AsaasInput>` for all form inputs
- `<AsaasField>`, `<AsaasFieldLabel>`, `<AsaasFieldDescription>`, `<AsaasFieldError>` for accessible form fields
- `<MediaRenderer>` / `<ImageMedia>` for images
- `<MultilineText>` for `textarea` copy preservation
- `<Price>` for currency-aware pricing
- `<AsaasSelect>`, `<AsaasModal>`, `<CountryFlag>`, `<Pagination>`, `<SearchBar>`, `<AsaasIcon>`

#### Rule 5: Frontend Editor Fields & Components

Blocks **MUST** support inline frontend editing whenever text or media can be customized:

```typescript
// config.ts
import { editableImageField } from '@bunyaan/payload-frontend-editor'
fields: [
  editableImageField({ relationTo: 'page-media', overrides: { name: 'heroImage' } }),
]

// Component.tsx (client-safe import)
import { EditableText, EditableBackground, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { MediaRenderer } from '@bunyaan/asaas/ui'
<EditableText value={title} pageId={pageId} blockId={blockId} field="title" locale={locale} />
<MediaRenderer src={image} editable={{ pageId, blockId, field: 'image', locale }} />
```

#### Rule 6: Block Grouping & Code-Level Hiding / Extension

- Assign blocks to the correct admin group (`Hero`, `Content`, `eCommerce`, `Auth & Accounts`, `Reservations`, `Marketing`, `Essentials`).
- All blocks must be filterable via `hideBlocks`, `hideBlock(slug)`, and `extendAsaasPlugin({ hiddenBlocks })` across both `pages` and `page-templates`, and developers must be able to register or override blocks via `extraBlocks`, `registerBlock()`, `extendAsaasPlugin({ blocks, components })`, and `<RenderBlocks components={...} />`.

#### Rule 7: Backend Decoupling, Data Fetching & Website Settings Slugs

Client block UIs **MUST** be completely decoupled from backend code (never import `payload`, `@payload-config`, server-only services, or `@delmaredigital/payload-better-auth` in `'use client'` files). Use HTTP endpoints (`/api/*`), `'use server'` Server Actions, or React context hooks (`useLocale`, `useTheme`, `useAppSettings`, `useAuthSettings`, `usePageUrls` / `useOptionalPageUrls`, `useRedirectAfterLogin`), and split Server data-fetching wrappers (`Component.tsx`) from interactive client blocks (`Component.client.tsx`) when SSR data is needed:

```tsx
// Thin Server Wrapper (Component.tsx) — only runs on server
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { getPayload } from 'payload'
const settings = await appSettingsCache()
const payload = await getPayload({ config })
const data = await payload.find({ collection: 'products', overrideAccess: false })

// Decoupled Client Block (Component.client.tsx) — zero backend imports
import { useAppSettings, useAuthSettings, usePageUrls } from '@bunyaan/asaas/providers'
const { settings } = useAppSettings()
const urls = usePageUrls() // e.g. urls.twoFactor, urls.twoFactorSetup, urls.accountSecurity
```

If the block requires a dedicated frontend route (such as `two-factor`, `two-factor/setup`, or `account/security`), add its configurable slug field to `Website Settings` (`settings`), expose it via `pageUrls.service.ts` (`usePageUrls()`), and seed the default CMS page in `seedPages.ts` / `migratePages.ts`.

#### Rule 8: Media Collection

Image uploads **MUST** use `page-media` collection:

```typescript
{ name: 'image', type: 'upload', relationTo: 'page-media' }
```

> **Full block & custom UI development guides**: See [2.8 Block Development Guide](../docs/2.8-block-development-guide.md), [2.12 Custom Blocks, Headers & Footers SDK](../docs/2.12-custom-blocks-headers-footers-sdk.md), `.agents/skills/block-development/SKILL.md`, and `.agents/skills/custom-ui-sdk/SKILL.md` for complete SDK references, Header/Footer customization, and block replacement examples.

### 10. Role-Based Access Control Architecture (Admin, Editor, Member)

Asaas enforces a standardized 3-tier authorization model:

1. **The Three Core Asaas Roles**:
   - **`Admin` (`'admin'`)**: Full platform administration. Can access Payload Admin panel, configure payment gateways, manage system settings, and delete users/orders.
   - **`Editor` (`'editor'`)**: Editorial and content control. Can access Payload Admin panel to author and manage content (pages, posts, media, FAQs, categories), but **cannot** manage payment settings, change system configurations, or delete users.
   - **`Member` (`'member'`)**: Regular authenticated frontend user (customers, subscribers, clients, booking visitors). **MANDATORY SECURITY RULE**: Member users are **STRICTLY NOT ALLOWED** to access the Payload Admin panel under any circumstance.

2. **Extending Roles & Building on Top of Asaas Roles**:
   Developers should use existing Asaas roles (`Admin`, `Editor`, `Member`) and extend them rather than creating conflicting or disconnected role systems:
   - **Programmatic Extension**: Use `extendRoles({ Doctor: 'doctor', Nurse: 'nurse' })` or `registerRoles(['doctor', 'nurse'])` from `@bunyaan/asaas` or `@bunyaan/asaas/auth`.
   - **Plugin Configuration**: Pass `roles: { Doctor: 'doctor', Nurse: 'nurse' }` or `roles: ['doctor', 'nurse']` to `asaasPlugin`.
   - **Dynamic Select Options**: Extended roles automatically populate the `role` select field in the `users` collection and admin panel dropdown.
   - **Role Helpers**: Use `hasRole(user, 'doctor')`, `hasAnyRole(user, ['doctor', 'nurse'])`, and `hasAllRoles(user, [...])` for uniform role verification across both single `user.role` strings and `user.roles` arrays.

3. **Editing Access Control of Collections & Underlying Plugins**:
   Developers can edit, extend, or replace the access control of ANY Asaas collection, underlying plugin collection (`categories`, `orders`, `products`, `reservations`, `badges`, `newsletters`, `social-likes`, `shipping-zones`, etc.), or global via `collectionAccess` and `globalAccess` (or under `options.access`):

   ```ts
   asaasPlugin({
     roles: {
       Doctor: 'doctor',
       Manager: 'manager',
     },
     canAccessAdminRoles: ['admin', 'editor', 'manager'],
     collectionAccess: {
       // Edit access on Asaas collection:
       posts: {
         delete: allowRoles(['admin', 'editor']), // allow editors to delete posts
       },
       // Edit access on underlying plugin collection:
       reservations: (defaultAccess) => ({
         ...defaultAccess,
         read: allowRoles(['admin', 'doctor', 'manager']),
         update: allowRoles(['admin', 'doctor']),
       }),
     },
     globalAccess: {
       'payment-settings': {
         read: allowRoles(['admin', 'manager']),
       },
     },
   })
   ```

   - **Helper Functions**: Use `allowRoles(['admin', 'doctor'])` to generate Payload access predicates, or `allowRoleAccess({ read: [...], create: [...] })` for complete operation matrices.

4. **Admin Panel Access Verification**:
   - Always use `canAccessAdmin(user)` to check if a user is allowed to access the admin panel.
   - Grants access to `admin`, `editor`, and any roles listed in `canAccessAdminRoles` (e.g. `['admin', 'editor', 'manager', 'doctor']`).
   - Supports custom predicate overrides via `canAccessAdmin: (user) => boolean`.
   - Regular `Member` users (and unauthenticated visitors) who do not hold an authorized admin role are **strictly prohibited** from accessing the admin panel.

### 10.1 AI Copilot Data Access Configuration (CRITICAL FOR CUSTOM COLLECTIONS)

> **IMPORTANT**: The AI Copilot is **unaware of custom collections by default**. You must explicitly grant access via `plugins.ai.dataAccess.collections` for the AI to query or propose changes to your collections.

The AI plugin follows a **deny-by-default** security model:

- Collections not listed in `dataAccess.collections` have `access: 'none'` (hidden from AI)
- Asaas built-in collections (`products`, `orders`, `posts`, etc.) have sensible defaults
- Custom collections (e.g., `courses`, `projects`, `memberships`) must be granted access explicitly

#### Access Levels

| Level       | AI Capabilities                                     | Use Case                                |
| ----------- | --------------------------------------------------- | --------------------------------------- |
| `'none'`    | Hidden from AI (default)                            | Sensitive internal collections          |
| `'read'`    | Query documents, generate charts, answer questions  | Analytics, reporting, read-only lookups |
| `'propose'` | Read + propose create/update/delete via Trust Layer | Full AI assistance with human review    |

#### Configuration Example

```typescript
asaasPlugin({
  collections: [Courses, CourseEnrollments], // Register your collections
  plugins: {
    ai: {
      platformName: 'My Learning Platform',
      dataAccess: {
        collections: {
          // Full AI assistance for course management
          courses: {
            access: 'propose',
            description: 'Course catalog with pricing, instructor, and enrollment limits',
            maxItemsPerProposal: 10, // Limit bulk operations
            allowDelete: false, // Block delete proposals (default)
          },
          // Read-only for sensitive records
          'course-enrollments': {
            access: 'read',
            description: 'Student enrollment records',
            excludeFields: ['studentEmail', 'paymentDetails'], // Hide PII from AI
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

#### What the AI Can Do With Access

**With `'read'` access:**

- _"Show me all courses with less than 5 seats remaining"_
- _"Chart enrollments by course this month"_
- _"What's our most popular course?"_

**With `'propose'` access (includes read):**

- _"Create a new JavaScript course priced at $99"_
- _"Update the React course description to mention hooks"_
- _"Increase all course prices by 10%"_

All mutations go through the **Trust Layer** for human review in the AI Review Queue.

#### Built-in PII Protection

Fields in `DEFAULT_PII_EXCLUDES` are automatically hidden from the AI: `password`, `hash`, `salt`, `resetPasswordToken`, `apiKey`, `sessions`, etc. Your `excludeFields` are merged with these defaults.

#### Full Documentation

See [`docs/7.0-ai-copilot-integration.md`](../docs/7.0-ai-copilot-integration.md) Section 3.1 for complete configuration options.

### 11. Consolidated Export Directory Protocol (`plugins/asaas/src/export/`)

All developer-facing public exports of `@bunyaan/asaas` are unified inside a single dedicated directory: `plugins/asaas/src/export/`.

**MANDATORY RULES FOR AI AGENTS & DEVELOPERS**:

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

### 12. Multi-Currency Architecture & Money Contract Rules (CRITICAL FINANCIAL INVARIANTS)

All financial, commerce, and catalog pricing operations across `@bunyaan/asaas` and consumer applications must follow the authoritative Money Contract ([`4.0-money-contract.md`](../docs/4.0-money-contract.md)):

1. **Storage Unit Invariants**:
   - **Catalog Products, Variants, Services & Payable Collections** (`products`, `variants`, `services`, and any collection using `payableFields` such as `courses`):
     - `priceIn<CUR>` and `compareAtPriceIn<CUR>` are stored as **integers in minor/smallest units** (e.g. cents, pence, fils, yen).
     - **MANDATORY RULE**: NEVER call `toSmallestUnit()` on catalog prices or `payableFields` values — they are already in smallest units.
     - **Unified Pricing Model (January 2025)**: Products, variants, and services all use the same canonical triad (`priceInUSD`, `priceInSAR`, `priceInAED`). Legacy scalar `price` + `currency` fields on services have been removed.
   - **Financial Ledger & Transaction Collections** (`transactions`, `refunds`, `subscriptions`, reservation `amountPaid`/`remainingBalance`):
     - Stored as numbers in **major units**.
2. **Zero-Inflation & Re-Conversion Rule**:
   - **NEVER** convert an already-converted amount. Price conversions must always originate from the base catalog smallest unit using `resolvePrice()` from `@bunyaan/asaas/server`.
3. **Variant Price Inheritance (`parentDoc` Option)**:
   - When resolving variant prices, pass the parent product as `parentDoc` to enable fallback inheritance:
     ```typescript
     const pricing = resolveItemPrice(variant, {
       targetCurrency: 'SAR',
       parentDoc: parentProduct, // Falls back to parent pricing if variant has no explicit price
     })
     ```
   - Resolution priority: variant explicit price → parent explicit price → FX conversion from base currency
4. **ISO 4217 Currency Standards**:
   - All currency codes must be uppercase 3-letter strings matching the 31 registered currencies in `@bunyaan/asaas/core` (`CURRENCY_MAP`).
   - Never hardcode currency symbols (e.g. `$`, `€`, `ر.س`) in UI components — always use `formatAmount()`, `useCurrency().formatPrice()`, `useLocale().formatCurrency()`, or `<Price doc={...} />`.
5. **Frontend Currency Context & Custom Blocks Architecture (`CurrencyProvider` & `useCurrency`)**:
   - All frontend pages rendered with `@bunyaan/asaas` (`AsaasLayout` and `<Providers>`) automatically mount `<CurrencyProvider>`, establishing a reactive single-source-of-truth for active currency, exchange rates, and conversion rules.
   - **Hook Access**: Developers and AI agents authoring custom blocks must import `useCurrency()` from `@bunyaan/asaas/blocks` or `@bunyaan/asaas/ui`.
   - **Reading Currency State**: `const { currency, defaultCurrency, supportedCurrencies, conversionMode, rates } = useCurrency()`.
   - **Changing Active Currency**: Blocks can change the website currency by calling `setCurrency(newCurrencyCode)`. This updates cookies (`currency`, `asaas_currency`), synchronously updates React context, and re-renders all pricing blocks instantly.
   - **Rendering Dynamic Prices**: Custom blocks MUST render prices via `<Price doc={customDoc} />` or resolve amounts via `const { resolvePrice } = useCurrency()`. Never perform naive inline math or manual conversions.
6. **Currency Conversion Mode & Developer Price Retrieval Rules**:
   - **Conversion Mode Precedence**:
     - When `currencyConversionMode === 'static_rates'` (Lookup Table) or `'live_api'`: The automated FX rate conversion from Store Default Currency **ALWAYS strictly overrides** any manual fixed per-currency product prices (`priceIn<CUR>`).
     - When `currencyConversionMode === 'manual'` ("Fixed Price Per Currency"): Explicit per-currency prices (`priceIn<TARGET>Enabled === true` and `priceIn<TARGET> > 0`) are strictly required. Unpriced items return unavailable with zero fallback.
   - **Server-Side Price Retrieval**: Always use `await getItemPrice(item, options?)` from `@bunyaan/asaas/server`. Automatically inspects request cookies and active `WebsiteSettings` to return `ResolvedItemPrice`.
   - **Automatic Document Attachment (`doc.pricing`)**: Products, variants, and services automatically expose `doc.pricing` populated via the `populatePricing` `afterRead` hook. Developers querying Payload Local API or REST/GraphQL receive accurate prices without manual math. Custom collections can register `hooks: { afterRead: [populatePricing] }` and field `{ name: 'pricing', type: 'json', admin: { hidden: true, readOnly: true } }`.
   - **Isomorphic Synchronous Resolver**: Re-use `resolveItemPrice(item, options)` from `@bunyaan/asaas` for pure, synchronous conversions.
7. **Admin Panel Store Default Currency Harmonization**:
   - **`ProductPriceCell`** (`@bunyaan/asaas/admin/ProductPriceCell`): Renders the `storePrice` column in `/admin/collections/products`. Fast-paths `doc.pricing` attached by `populatePricing`, rendering the Store Default Currency (`£` for GBP) with strikethrough compare-at pricing and discount badges.
   - **`ProductPriceSummaryField`** (`@bunyaan/asaas/admin/ProductPriceCell#ProductPriceSummaryField`): Authoritative price summary banner rendered at the top of the Product edit form (`/admin/collections/products/:id`). Displays the Store Base Currency badge, active selling price, discounts, conversion mode, and unpriced alerts.
   - **`CurrencyPricingNotice`** (`@bunyaan/asaas/admin/CurrencyPricingNotice`): Renders above pricing fields on `/admin/collections/products/:id`. In automated modes (`static_rates`, `live_api`), displays a **red warning alert box** indicating manual secondary prices are overridden by exchange rates. In `manual` mode, displays an informative blue note.
   - **`ServicePricingCell`** (`@bunyaan/asaas/admin/ServicePricingCell`): Formats service pricing in `/admin/collections/services` list view, respecting the active Store Default Currency.
   - **Bulk Editor Initialization**: Initializes `activeCurrency` directly from `useAdminStoreCurrency().defaultCurrency`.
   - **Self-Healing Preferences**: Automatically migrates stale `payload-preferences` in Payload `onInit` so the dynamic `storePrice` column is active and legacy hardcoded columns (`priceInUSD`) are deactivated.

---

### 13. Polymorphic PayableItem Integration Pattern (Core vs. User-Land Architecture)

To maintain clean architectural boundaries between core reusable plugins and user-land business applications:

1. **Core Domain Separation**:
   - `@bunyaan/asaas` provides generic polymorphic primitives (`payableFields()`, `payableRegistry`, `validateCheckoutPricing`, `resolvePrice`, and built-in adapters `productToPayableItem`, `serviceToPayableItem`, `docToPayableItem`).
   - Custom business collections (e.g. `Courses`, `Memberships`, `EventTickets`) **MUST NEVER** be placed in `plugins/asaas`. They belong strictly in the consumer application (e.g. `dev/asaas-demo/src/collections/Courses.ts`).
2. **Schema Integration via `payableFields`**:
   - Apply `payableFields({ itemType: '<type>', supportedCurrencies: [...] })` from `@bunyaan/asaas/fields` to add standard pricing, compare-at pricing, inventory, tax, and shipping tabs.
   - All injected pricing fields enforce §13.6 write locks (`lockPricingFields: true`) to prevent unauthorized tampering.
3. **Registration in `payload.config.ts`**:
   - Register custom payable collections in `asaasPlugin({ payable: { collections: { [slug]: descriptor } } })`.
   - Provide `validateAvailability({ doc, quantity, payload })` for runtime stock/prerequisite checks.
   - Provide `onPaymentSuccess({ item, order, transaction, payload })` for automated business fulfillment (e.g. creating `course-enrollments`).
4. **Batched Zero-N+1 Checkout Validation**:
   - Checkout endpoints and Server Actions must call `validateCheckoutPricing(payload, { items, targetCurrency })` from `@bunyaan/asaas/server`.
   - Groups lookups into single batched queries (`where: { id: { in: ids } }`) per distinct collection slug + 1 query for `variants`.

---

### 14. Product Variations & Visual Swatches System (January 2025)

The Product Variations system provides a complete visual swatch and aggregated selector experience for eCommerce storefronts:

#### 1. Data Model Fields (on `variant-types` and variant attribute collections)

| Field         | Type                           | Purpose                                             |
| :------------ | :----------------------------- | :-------------------------------------------------- |
| `displayType` | `'color' \| 'pill' \| 'image'` | Determines swatch rendering style                   |
| `colorValue`  | `string` (hex)                 | Hex color for color-type swatches (e.g., `#1a365d`) |
| `swatchImage` | `relationship`                 | Upload reference for image-type swatches            |

#### 2. Multi-Currency Pricing Inheritance

Variants inherit pricing from their parent product when no explicit variant price is set:

```typescript
import { resolveItemPrice } from '@bunyaan/asaas'

// In a product detail page or cart calculation
const variantPricing = resolveItemPrice(variant, {
  targetCurrency: 'SAR',
  parentDoc: parentProduct, // Falls back to parent pricing if variant has no explicit price
})

if (variantPricing.available) {
  console.log(variantPricing.amount) // Major units (e.g. 374.99)
  console.log(variantPricing.formatted) // "374.99 ر.س"
}
```

**Resolution Priority**:

1. Variant explicit `priceIn<TARGET>` (if enabled and > 0)
2. Parent product `priceIn<TARGET>` via `parentDoc` (if enabled and > 0)
3. FX conversion from base currency

#### 3. Inventory Aggregation

- **Listing Pages (`ProductCard`)**: Aggregates `stockOnHand` across all variants for accurate availability display
- **Detail Pages (`VariantAttributeSelector`)**: Shows individual variant stock so customers see exact availability per combination

#### 4. Aggregated Step-by-Step Selector (`VariantAttributeSelector`)

The `VariantAttributeSelector` component provides a UX-optimized variant selection experience:

```tsx
import { VariantAttributeSelector } from '@bunyaan/asaas/ecommerce'
;<VariantAttributeSelector
  product={product}
  variants={variants}
  variantTypes={variantTypes}
  onSelectionChange={(selectedVariant) => {
    // Handle variant selection
  }}
/>
```

**Features**:

- **Visual Swatches**: Color circles, text pills, image thumbnails based on `displayType`
- **Smart Combination Filtering**: Unavailable options automatically disabled based on prior selections
- **URL Sync**: Selection persisted via query params (`?color=navy&size=M`)
- **Out-of-Stock Indication**: Visual treatment for unavailable combinations
- **Configured Order Respect**: Variation types follow the product's sort priority and option values follow their drag-and-drop order in Values Definition

#### 5. Admin Configuration

Merchants configure variant attributes in the Payload Admin panel:

1. Navigate to **eCommerce → Variant Types** (e.g., Size, Color, Material)
2. Set `displayType` for each attribute type
3. For color attributes: set `colorValue` hex codes
4. For image attributes: upload `swatchImage` thumbnails
5. Drag and drop Attribute Options rows to control value display sequence (and set per-product Sort by priority on products with multiple attributes)

---

- **Strict Mode**: All packages are configured with `strict: true`. Never use `any` unless working with dynamic Payload spread types.
- **Explicit Interfaces**: Every component prop and service input parameter must have an explicit TypeScript interface.
- **Workflow for Schema Changes**:
  1. Modify collection or global fields in `plugins/*`.
  2. Run type generation from the demo app:
     ```bash
     pnpm --filter @asaas/asaas-demo generate:types
     ```
  3. Sync the generated types to `@bunyaan/asaas` if needed:
     ```bash
     Copy-Item dev/asaas-demo/src/payload-types.ts plugins/asaas/src/payload-types.ts -Force
     ```
  4. Verify typing across packages:
     ```bash
     pnpm --filter @bunyaan/<package-name> typecheck
     ```

---

## 6. Code Reuse & Ecosystem Integration Rules

Before creating any new component, hook, helper, Payload field, or API endpoint, **you MUST search the codebase using `semble search` to check for pre-existing implementations.** Never duplicate existing functionality or reinvent the wheel.

### 1. UI Components & Base Controls

- **Buttons**: ALWAYS use `<AsaasButton>` (`@bunyaan/asaas/ui`) or Shadcn `<Button>` (`@/components/ui/button`). Never write raw HTML `<button>` tags with ad-hoc classes.
- **Pricing & Currency**: ALWAYS use `<Price doc={item} />` (`@bunyaan/asaas/ui`) for formatted catalog pricing with strike-through compare-at pricing, savings badges, and automatic visitor currency conversion. Never render raw price numbers with manual `$` symbols.
- **Visitor Currency & Formatting**: Use `useLocale()` (`@bunyaan/asaas/ui`) for reactive access to `currency`, `setCurrency(code)`, and `formatCurrency(smallestUnitAmount)`. Use `<CurrencyMenu />` for the navbar currency selector dropdown.
- **Media & Images**: Use `<ImageMedia>` (`@bunyaan/asaas/ui`) for responsive blur placeholders, aspect ratios, and CDN delivery.
- **Pagination & Filters**: Re-use `<Pagination>` (`@bunyaan/asaas/ui`) and `<SearchBar>` (`@bunyaan/asaas/ui`).
- **Icons**: Re-use `<AsaasIcon>` (`@bunyaan/asaas/ui`) for Lucide icons.

### 2. Social & Community Engine (`@bunyaan/payload-social`)

- Re-use `<RatingSummary />`, `<ReviewsSection />`, `<SocialActions />`, and `<ShareButton />`.
- Collections are strictly: `social-likes`, `social-dislikes`, `social-favourites`, `social-ratings`, `social-reviews`, `social-review-replies`, and `social-shares`.

### 3. Gamification Engine (`@bunyaan/payload-gamifications`)

- Trigger gamification activities via the `triggerActivity` prop on `<AsaasButton>` or server-side `dispatch({ userId, activityKey, payload })`.
- Display progress via `<GamificationProgress />`.
- When integrating with shares, use the configurable `sharesCollectionSlug` (default: `'social-shares'`).

### 4. Categorization, Taxonomies & Tagging (`@bunyaan/payload-categorization`)

- **Categories**: Always use `categoryField({ rootSlug: '...' })` from `@bunyaan/asaas/fields` or `@bunyaan/payload-categorization` rather than declaring standalone category collections. Visual tree management is provided via `<CategoriesHierarchyView />`.
- **Tags & Autocomplete**: Always use `tagField()` from `@bunyaan/asaas/fields` or `@bunyaan/payload-categorization` for document tagging. Provides an autocomplete search dropdown over the central `tags` collection, on-the-fly tag creation on Enter, pill badges with remove (`x`) icons above the input, and persists tags as an array of objects (`[{ id, tag, tagId, label }]`). Never create bespoke or redundant tag collections or raw unindexed string arrays.

### 5. Frontend Visual Editing (`@bunyaan/payload-frontend-editor`)

- Use `<EditableText />`, `<EditableImage />`, and `<EditableBackground />` for inline frontend CMS updates.
- Include `<FrontendEditToolbar />` in layouts for authorized editors.

### 6. Marketing & Engagement (`@bunyaan/payload-marketing`)

- Use `<AnnouncementBar />` for top banners, `<CountdownTimer />` for event counters, and `<NewsletterSender />` for admin campaigns.

### 7. Real-Time Notifications (`@bunyaan/payload-realtime`)

The Asaas notification engine provides production-grade, zero-blocking omnichannel dispatching (Email, SMS, WebSockets/Soketi, Push, Telegram, WhatsApp) with bilingual (EN/AR) templating, admin live alerts, and user presence:

1. **Zero-Blocking Execution & Serverless Safety (MANDATORY RULE)**:
   - Notification dispatching must **NEVER** block HTTP request lifecycles, database mutations, or checkout pipelines.
   - All collection hooks (`afterChange`, `afterDelete`) and server actions MUST execute dispatch operations non-blockingly using unhandled rejection guards (`setImmediate` or detached promises with `.catch(...)`).
   - If an external transport (Soketi, Twilio, Apprise, SMTP) fails or times out, the primary database transaction must remain completely successful.

2. **Unified Omnichannel Dispatching (`notify`)**:
   - Use `notify({ event, payload, recipients, channels, locale, data, cta })` from `@bunyaan/asaas/notifications` (or `@bunyaan/payload-realtime`) as the single entrypoint for programmatic dispatch.
   - Supported channels: `'email'`, `'sms'`, `'realtime'`, `'database'`.
   - Dynamic recipient resolution: `'admins'` (automatically resolves all admin/editor users respecting `notification-preferences`), `'user'`, user ID string, phone number, or explicit `{ email, phone, userId }` object.
   - Out-of-the-box transactional presets: `notifyOrderPlaced()`, `notifyBookingCreated()`, `notifyRefundRaised()`, `notifyBookingRescheduled()`, `notifyBookingCancelled()`.

3. **Branded Email Templating with Dynamic CMS Fallback**:
   - Compiles via **EJS** with automatic **Juice CSS inlining** for 100% email client compatibility (Gmail, Outlook, Apple Mail).
   - Dynamic branding: Automatically reads `logo`, `brandName`, `primaryColor`, and `footer` from the `site-settings` or `email-settings` global; never hardcode email headers/footers.
   - RTL/LTR Multilingual: Templates automatically adapt layout direction and typography based on `locale: 'ar' | 'en'`.
   - Developer customization: Provide custom templates via `emailTemplate: './path/to/template.ejs'` or pass a custom render function `emailTemplate: (options) => string` in `realtime` plugin options.

4. **Remote Socket Server (Soketi & Pusher-Compatible)**:
   - Self-hosted WebSockets run via **Soketi** (open-source, high-performance Pusher-compatible server) in Docker/Dokploy.
   - Config: Configure `wsHost`, `wsPort`, `wsAppId`, `wsAppKey`, `wsAppSecret`. Set `useTLS: false` for internal container networking, and always set `disableStats: true` on client connections.
   - Endpoints: Secure channel authorization at `/api/ws/auth` and serverless webhook ingest at `/api/ws/webhooks`.

5. **Remote Apprise Instance (Push, Telegram, WhatsApp)**:
   - Connect to a self-hosted Apprise container (`caronc/apprise`) via `appriseUrl: 'http://apprise:8000/notify'`.
   - Dispatch to 80+ providers without SDK bloat: Telegram (`tgram://bot_token/chat_id`), WhatsApp (`whatsapp://...`), Discord, Slack, Pushover, Gotify.
   - Tag-based routing: Route alerts using `appriseTags` (e.g. `'urgent,billing'`).

6. **Client-Side React Hooks & UI Components**:
   - Root wrapper: `<NotificationProvider>` from `@bunyaan/payload-realtime/react` wrapping consumer app layouts.
   - In-app live alerts: `useNotifications({ userId, channel })` for unseen counts, realtime event reception, and mark-as-seen mutations.
   - Collaboration & Presence: `usePresence(channelName, currentUser)` and `useTypingIndicator(channelName)`.
   - Admin UI live toasts: `<AdminLiveToast />` from `@bunyaan/payload-realtime/client` mounts in Payload admin views for real-time sound/toast alerts.

7. **Persistent In-App Alerts Engine & Admin Bell Action**:
   - Database storage: `alerts` collection stores in-app notifications with seen tracking, priority (`'1'` to `'5'`), visual classification (`'info' | 'warning' | 'danger'`), polymorphic document reference, and `isDismissible` guard.
   - Programmatic dispatching: Use `addAlert(payload, input)` (or `dispatchAlert()`) from `@bunyaan/asaas/notifications` or `@bunyaan/asaas/server` for user-targeted or admin alerts. Use `sendAlertForAdmins(alert, payload)` for admin broadcasts (which creates persistent alerts AND triggers real-time WebSocket toast/chime) and `sendAlertNotification(userId, alert, payload)` for frontend customers.
   - Admin UI components:
     - Header bell: `NotificationBellAction` auto-injected into admin header with live unseen badge, popover dropdown, audio chime, and a floating bottom portal live toast banner (12s duration, hover-to-pause, theme-matching CSS variables).
     - Full alerts manager: `/admin/my-alerts` (`AlertsPageView`).
     - Dashboard widget: `AlertsWidget`.
     - Frontend integration: Use `getNotificationClientConfigAction()` to safely fetch WebSocket credentials, wrap with `<NotificationProvider>`, and use `useNotifications({ channel })` to render live toasts on customer portal pages. See [`6.0-notifications-and-alerts.md`](../docs/6.0-notifications-and-alerts.md).

### 8. Custom Schema Fields & Built-in Validators (`@bunyaan/asaas/fields`)

Always import and reuse custom fields and validators from `@bunyaan/asaas/fields`. Never declare duplicate schema structures:

- **Polymorphic Payable Schema**: Use `payableFields({ itemType: '...' })` for unified pricing tabs, multi-currency support, inventory, tax, and §13.6 write security.
- **Action Buttons & Links**: Use `buttonField({ asGroup: true })` paired with `<AsaasButton>` (`@bunyaan/asaas/ui`), `link()`, and `linkGroup()`.
- **Categorization**: Use `categoryField({ rootSlug: '...' })` for scoped hierarchical categories with `<CategorySelectField>`.
- **Tagging & Autocomplete**: Use `tagField({ name: 'tags', maxTags: 10 })` paired with the central `tags` collection and `<TagField>` admin component.
- **Frontend Editing**: Use `editableImageField({ asGroup: true })` paired with `<EditableImage>`.
- **Relational Media Preview**: Use `relationalMediaPreviewField({ relationTo: '...', targetField: '...' })` or `RelationalMediaPreview` in admin UI fields for related uploads.
- **Theming, Color & Icons**: Use `colourPickerField()` (with clear button) and `iconField()` paired with `<AsaasIcon>`.
- **Localization & Geographic**: Use `countryField()` for standardized ISO countries and `currencyField({ scope: 'store' | 'all' })` paired with `<StoreCurrencySelectField>` for store currency.
- **Contact & Forms**: Use `telephoneField()` for international phone input with country dial codes.
- **SEO & Nested Docs**: Use `seoField()`, `seoTab()`, `parentField()`, and `breadcrumbsField()`.
- **Production Validators**: Use `validateNonNegativeNumber`, `validatePositiveNumber`, `validateNumberBounds`, `validateTextLength`, and `validateUsernameField`.
- **Reference Documentation**: See [2.3 Custom Fields Reference](../docs/2.3-custom-fields-reference.md) and [4.1 Currency System](../docs/4.1-currency-system.md) for full options and types.

### 9. Three Methods for Passing Downstream Collection Icons

**MANDATORY RULE**: NEVER hardcode downstream collection icons (e.g. `#nav-projects`) in core plugin SCSS (`plugins/asaas/src/theme/admin/asaas-icons.scss`). Always pass icons using one of the three supported methods:

1. **Method 1 (Co-located)**: Set `custom.icon` (or `admin.custom.icon`) on the `CollectionConfig` object itself. Auto-extracted when mounted via `asaasPlugin({ collections: [MyCol] })`.
2. **Method 2 (Top-Level Shorthand)**: `asaasPlugin({ icons: { [slug]: '<svg...>' } })`.
3. **Method 3 (Admin Namespace)**: `asaasPlugin({ admin: { icons: { [slug]: '<svg...>' } } })`.

### 10. Upload & Media Collections Protocol (`createAsaasUploadCollection`)

**MANDATORY RULE**: When creating upload (media) collections in `@bunyaan/*` plugins or downstream consumer apps, **ALWAYS** use the factory helper `createAsaasUploadCollection` from `@bunyaan/asaas` (or `@bunyaan/asaas/core`). Never declare raw, unstandardized upload collections with ad-hoc access rules, missing `alt`/`caption`, or divergent hooks:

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
})
```

- **Injected Standards**:
  - `folders: true` enabled for asset organization.
  - `admin: { group: false }` to avoid sidebar navigation clutter and route through the centralized **Media Hub** (`/admin/globals/media-hub`).
  - Standard fields: `alt` text (max 255 chars with `validateTextLength` + automatic `data.filename` fallback on save) and `caption` (Lexical rich-text).
  - Standard hooks: `formatMediaUrl` on `afterRead` for uniform CDN/S3/local URL resolution.
  - Standard RBAC: `create/update/delete: adminOrEditor`, `read: anyone`.
- **Mounting in `asaasPlugin`**: Always pass the upload collection to `uploadCollections: [ProjectsMedia]` in `asaasPlugin(...)` so official plugins (`@payloadcms/storage-s3`, cloud storage, blurhash) automatically detect and bind to it.
- **Relating from Collections**: Use `type: 'relationship'`, `relationTo: '<slug>'`, `hasMany: true/false`, and pair with `relationalMediaPreviewField({ relationTo: '<slug>', targetField: '<fieldName>' })` for visual media preview cards in the Admin UI.

### 11. Extensible Search & Title/Tags Prioritization Protocol

**MANDATORY RULE**: Search logic in `@bunyaan/asaas` (`plugins/asaas/src/search/`) must **never** be hardcoded to specific collections (such as `posts`, `products`, `pages`, `services`). Always keep search extensible for downstream developer collections (e.g., `courses`, `projects`, `articles`):

- **Dynamic Collection Discovery**: Use `getSearchableCollections(payload)` (which reads `search.config` `doc.relationTo`) and `collectionHasField(config, 'tags')` instead of hardcoding collection arrays.
- **Title & Tags Prioritization**: `beforeSyncWithSearch` indexes `titleEn`, `titleAr`, and `tags` (via `extractTagsText`). Both `performSearchAction` and `searchEndpoint` use `sortSearchResultsByPriority()` so documents matching in **title** and **tags** always rank ahead of `meta`, `slug`, `categories`, or body `content` matches.
- **Custom Collection Adoption**: Developers enable search and `tagField()` prioritization on any custom collection simply by adding its slug to `asaasPlugin({ plugins: { search: { extraCollections: ['courses'] } } })`.
- **Non-Destructive Backfill**: `ensureSearchTagsBackfilled(payload)` / `backfillSearchTags(payload)` safely updates `tags` on existing `search` documents without deleting or overwriting other indexed fields.
- **Reference Documentation**: See [7.2 Search & Related Items](../docs/7.2-search-and-related-items.md).

---

## 7. Common Developer Commands

| Task                         | Command                                             |
| :--------------------------- | :-------------------------------------------------- |
| **Start dev environment**    | `pnpm dev` or `pnpm --filter @asaas/asaas-demo dev` |
| **Build all packages**       | `pnpm build`                                        |
| **Run tests**                | `pnpm test` (vitest + playwright)                   |
| **Check types in a package** | `pnpm --filter @bunyaan/<package-name> typecheck`   |
| **Generate Payload types**   | `pnpm generate:types`                               |
| **Generate import map**      | `pnpm generate:importmap`                           |
| **Format codebase**          | `pnpm format`                                       |
| **Create release changeset** | `pnpm changeset`                                    |

---

## 8. Dokploy & Docker Deployment Standards

The project is dockerized for automated deployment on **Dokploy** (or any Docker/Kubernetes container host):

- **Dockerfile**: Root multi-stage Docker build utilizing Next.js standalone output.
- **Environment Variables**: Managed directly in Dokploy dashboard and passed into the container at runtime.
- **Persistent Media Storage**: Cloudflare R2 or S3-compatible object storage via `@payloadcms/storage-s3`.
- **Database**: MongoDB instance (connection string passed via `DATABASE_URL`).
- **Production Guide**: See [`1.3-deployment-dokploy-guide.md`](../docs/1.3-deployment-dokploy-guide.md).
