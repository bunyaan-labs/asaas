# Asaas Demo Application (`@asaas/asaas-demo`)

> Reference consumer application and interactive testbed for **Payload CMS v3**, **Next.js 16 (App Router)**, **Shadcn/UI**, **Tailwind CSS v4**, and the **`@bunyaan`** plugin suite.

This application acts as a real-world integration harness for the master platform plugin [`@bunyaan/asaas`](../../plugins/asaas) and companion plugins (Social, Gamification, Categorization, Marketing, Frontend Editor, and Real-Time Notifications).

---

## 📑 Table of Contents

1. [Features Overview](#-features-overview)
2. [Frontend Architecture: Universal Dynamic Catch-All Routing](#-frontend-architecture-universal-dynamic-catch-all-routing)
3. [Admin Guide: Managing Content & Website Settings](#-admin-guide-managing-content--website-settings)
4. [Developer Guide: Customization & Route Overrides](#-developer-guide-customization--route-overrides)
5. [Prerequisites](#-prerequisites)
6. [Running Locally](#-running-locally)
   - [Environment Setup](#1-environment-setup)
   - [Zero-Config In-Memory Database](#2-zero-config-in-memory-database)
   - [Starting Development Server](#3-starting-development-server)
   - [Accessing Admin & Storefront](#4-accessing-admin--storefront)
   - [Seeding Demo Data](#5-seeding-demo-data)
   - [Useful Development Scripts](#6-useful-development-scripts)
7. [Production Deployment with Docker](#-production-deployment-with-docker)
   - [Option A: Dokploy Deployment (Recommended)](#option-a-deploying-to-dokploy-recommended)
   - [Option B: Running with Docker Compose](#option-b-running-with-docker-compose)
   - [Option C: Manual Docker Build & Run](#option-c-manual-docker-build--run)
8. [Environment Variables Reference](#-environment-variables-reference)
9. [Production Considerations & Gotchas](#-production-considerations--gotchas)

---

## ✨ Features Overview

- **Full-Stack Next.js 16 + Payload CMS 3**: Unified App Router architecture serving both the public frontend and the `/admin` CMS control panel.
- **Zero-Boilerplate Routing**: 100% database-driven pages and resource detail views routed dynamically via a single `[...slug]/page.tsx` catch-all route.
- **Multilingual & RTL/LTR**: Dynamic English/Arabic localization with automated text direction handling.
- **Master Platform Plugin (`@bunyaan/asaas`)**: Bundles payments, analytics, reservations, eCommerce, licensing, and auto-mounts supporting plugins.
- **eCommerce & Payments**: Multi-currency pricing, compare-at pricing, product importer, Stripe, PayPal, Mollie, and Cash on Delivery / POS checkout workflows.
- **Social & Community Suite**: Document ratings, reviews, moderation, likes, favourites, and social shares.
- **Gamification Engine**: Points, badges, user activity tracking, level progression, and leaderboards.
- **Visual In-Page Editor**: Live inline text and image editing directly on frontend pages for authorized editors.
- **Hierarchical Taxonomy**: Multi-root categories with interactive admin tree selector and breadcrumbs.
- **Multisites Fleet Agent (`@bunyaan/payload-multisites`)**: Runs in Spoke (`agent`) mode by default pairing with [`dev/multisites-hub`](../multisites-hub) on port `3040`, or set `ENABLE_MULTISITES_DEMO=true` for standalone self-monitoring (`role: 'both'`, or `MULTISITES_ENABLED=false` to disable).

---

## 🌐 Frontend Architecture: Universal Dynamic Catch-All Routing

The demo application features a **zero-boilerplate frontend directory structure**. Downstream consumer apps no longer need to write or maintain separate Next.js route folders for `/account`, `/newsletter`, `/offline`, `/order-confirmation`, `/posts`, `/products`, `/profile`, or `/services`.

### 1. File Structure

```
dev/asaas-demo/src/app/(frontend)/
├── (sitemaps)/                  # Automated XML sitemaps (pages, posts, products, services)
├── [...slug]/
│   └── page.tsx                 # Universal Catch-All Router (AsaasCatchAllPage)
├── globals.css                  # Global Tailwind CSS v4 styling
├── layout.tsx                   # AsaasLayout shell (Header, Footer, Announcement)
├── not-found.tsx                # Branded 404 page
└── page.tsx                     # Homepage (slug: 'home' or '/')
```

### 2. How the Catch-All Router Works

In `src/app/(frontend)/[...slug]/page.tsx`, the entire page lifecycle is delegated to `@bunyaan/asaas/views`:

```tsx
import {
  AsaasCatchAllPage,
  asaasCatchAllGenerateMetadata as generateMetadata,
  asaasCatchAllGenerateStaticParams as generateStaticParams,
} from '@bunyaan/asaas/views'

export default AsaasCatchAllPage
export { generateMetadata, generateStaticParams }
```

### 3. Route Resolution Matrix

| URL Pattern                                                                                                                                                      | Routing Logic              | Rendered Component / View                                                                                                                            |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`/`**                                                                                                                                                          | Root homepage (`page.tsx`) | Queries `pages` collection where `slug == 'home'`                                                                                                    |
| **`/:slug`** (e.g. `/about`, `/contact`, `/pricing`, `/cart`, `/checkout`, `/booking`, `/order-confirmation`, `/profile`, `/offline`) | Single-segment route       | Resolves `pages` collection by `slug`, rendering its drag-and-drop `layout` blocks via `<RenderBlocks>`                                              |
| **`/:postsPrefix/:slug`** (e.g. `/posts/my-article`)                                                                                                             | Blog post detail           | Fetches document from `posts` collection and renders `<AsaasPostBySlugPage>` with rich text, author bio, social interactions, and related items      |
| **`/:productsPrefix/:id`** (e.g. `/products/wireless-headphones`)                                                                                                | Product detail             | Fetches document from `products` collection and renders `<AsaasProductByIdPage>` with variant selector, gallery, multi-currency pricing, and reviews |
| **`/:servicesPrefix/:slug`** (e.g. `/services/consultation`)                                                                                                     | Service detail             | Fetches document from `services` collection and renders its CMS page template (`<SingleServiceBlock>`) with booking wizard CTA and practitioner roster                   |
| **`/account/:subview?`** (e.g. `/account`, `/account/orders`, `/account/bookings`)                                                                               | Customer portal            | Renders `<UserDashboard subview={...} />` with tabs for profile, orders, bookings, addresses, and security                                           |
| **`/newsletter/unsubscribe`**                                                                                                                                    | Newsletter opt-out         | Renders `<AsaasUnsubscribePage>` with token verification and one-click unsubscription                                                                |
| **`/:parent/:child`** (e.g. `/company/careers`)                                                                                                                  | Hierarchical CMS pages     | Resolves nested pages via `breadcrumbs.url` matching                                                                                                 |

> 📘 For the complete architectural specification, see the **[2.0 CMS-Driven Pages & Dynamic Routing Guide](../../packages/create-asaas-app/template/docs/2.0-cms-pages-and-routing.md)**.

---

## 🎛️ Admin Guide: Managing Content & Website Settings

Content creators and store managers have complete control over the storefront directly from the **Payload Admin Panel** (`/admin`):

### 1. Creating and Managing Pages (`/admin/collections/pages`)

1. Go to **Content → Pages**.
2. Click **Create New**.
3. Set the **Page Title** and URL **Slug** (e.g. `services`, `about`, `order-confirmation`).
4. In the **Layout** field, click **Add Block** to assemble the page from over 20+ built-in blocks:
   - **Content & Layout**: `Rich Text`, `Hero Carousel`, `Hero Video`, `CTA Banner`, `FAQ Accordion`, `Feature Cards Grid`.
   - **eCommerce**: `Featured Products`, `Product Categories`, `Cart`, `Checkout`, `Order Confirmation`.
   - **Reservations**: `Services Grid`, `Booking Wizard`, `Featured Service`.
   - **Auth & Account**: `Login`, `Register`, `Profile`, `Account Dashboard`, `Forgot Password`.
   - **Marketing**: `Subscription Banner`, `AdSense Block`.
5. Re-order blocks using drag-and-drop, configure their options, and click **Publish**.

### 2. Dedicated Confirmation & System Blocks

- **Order Confirmation Block (`orderConfirmation`)**:
  - Unified post-checkout and post-booking confirmation screen. Displays order transaction receipts, purchased items, appointment details, specialist roster, payment status (paid, deposit, or pay-on-arrival), and automated notification dispatches.
  - Used on the page with slug matching `orderConfirmationSlug` (default: `order-confirmation`).
- **Profile Block (`profile`)**:
  - Enables user profile editing, avatar upload, password change, and personal settings.
- **Offline Fallback Page (`/offline`)**:
  - Automatically served by the Next-PWA service worker when a visitor loses Internet connection.

### 3. Website Settings Global (`/admin/globals/settings`)

Configure global routing slugs, catalog prefixes, and brand identities under **Settings → Website Settings**:

| Setting                     | Default Value               | Purpose                                                                        |
| :-------------------------- | :-------------------------- | :----------------------------------------------------------------------------- |
| **Order Confirmation Slug** | `order-confirmation`        | Unified target URL after completing payments or appointment bookings.          |
| **Posts Route Prefix**      | `posts`                     | URL prefix for individual blog articles (e.g. `/posts/my-article`).            |
| **Products Route Prefix**     | `products`                  | URL prefix for individual eCommerce products (e.g. `/products/my-product`).    |
| **Services Route Prefix**     | `services`                  | URL prefix for individual bookable services (e.g. `/services/consultation`).   |
| **Store Currency**            | `USD`                       | Default active store currency.                                                 |
| **Business Details**          | Name, Phone, Email, Address | Contact info rendered automatically in Header, Footer, and Schema.org JSON-LD. |

#### 3.1 Maintenance Mode (`Site Status`)

Close the entire storefront for maintenance directly from the admin panel — no code changes or redeployments required. The bundled proxy middleware reads the status from Payload and handles all routing automatically.

**To enable maintenance mode:**

1. **Create the maintenance page** under **Pages** (`/admin/collections/pages`) — e.g. slug `maintenance` with a friendly "We'll be back soon" message (use the built-in **Maintenance** block or any content).
2. Go to **Settings → Website Settings** and scroll to the **Site Status** section.
3. Enable **Maintenance Mode** — a **Maintenance Page** selector appears.
4. Pick the page you created in step 1 and **Save**.

**What happens while maintenance mode is on:**

- Every visitor is redirected to the maintenance page — regardless of any other middleware the app composes.
- **Admin-role users bypass** the block and can preview the live website (other logged-in roles are still redirected).
- The Payload admin panel (`/admin`), API routes and static assets remain fully reachable.
- Disable the toggle and **Save** to re-open the site instantly.

> 💡 The feature is powered by the proxy middleware shipped in `@bunyaan/asaas/proxy` — the demo app already includes the required one-line `src/proxy.ts`. See the developer section below if you need to extend it.

### 4. Live Frontend Editing (`@bunyaan/payload-frontend-editor`)

Authorized administrators and editors can edit content directly on the live storefront:

1. Log into `/admin`, then open the frontend website in another tab.
2. An **Admin Bar** appears at the top, along with a floating **Edit Toolbar** in the bottom-right corner.
3. Click **Enable Edit Mode**: editable text and images will show dashed outlines.
4. Click any text to edit in-place, or click any image to upload a new asset. Changes sync to Payload CMS immediately!

---

## 👨‍💻 Developer Guide: Customization & Route Overrides

> 🛡️ **Proxy middleware is pre-wired.** The app ships a one-line `src/proxy.ts`:
>
> ```ts
> import { asaasProxy } from '@bunyaan/asaas/proxy'
> ```

export const proxy = asaasProxy

export const config = {
matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}

> ````
>
> It handles admin-panel thumbnail rewrites, admin-panel pass-through, and **Maintenance Mode** (see the Admin Guide above) — all managed from the admin panel with zero app code. To add your own middleware logic (i18n rewrites, session refresh, ...), compose it with `withAsaasProxy` instead of re-declaring `proxy`:
>
> ```ts
> import { withAsaasProxy, asaasProxyConfig } from '@bunyaan/asaas/proxy'
>
> export const proxy = withAsaasProxy(intlMiddleware)
> export const config = {
>   matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
> }
> ````
>
> The Asaas gate always runs first — an enabled maintenance window blocks every other middleware concern, while locale rewrites etc. apply normally once the site is open. All exports are `asaas`-prefixed, so they cannot collide with your own code.

### 1. Overriding Built-in Block Components

Downstream developers can replace any built-in block's UI with a custom React component via `asaasPlugin({ components: { ... } })` in `src/payload.config.ts`:

```typescript
// dev/asaas-demo/src/payload.config.ts
import { asaasPlugin } from '@bunyaan/asaas'
import { CustomServicesGrid } from '@/components/CustomServicesGrid'
import { CustomOrderConfirmation } from '@/components/CustomOrderConfirmation'

export default buildConfig({
  plugins: [
    asaasPlugin({
      components: {
        servicesGrid: CustomServicesGrid,
        orderConfirmation: CustomOrderConfirmation,
      },
    }),
  ],
})
```

### 2. Creating Hardcoded Route Overrides

If a page requires unique server-side logic, custom third-party integrations, or non-CMS rendering, simply create an explicit route folder in `src/app/(frontend)/`:

```
dev/asaas-demo/src/app/(frontend)/
├── custom-calculator/
│   └── page.tsx        # Takes PRECEDENCE over [...slug]!
└── [...slug]/
    └── page.tsx        # Catch-all fallback for CMS pages
```

Because Next.js App Router evaluates explicit filesystem routes before dynamic catch-all (`[...slug]`) routes, `/custom-calculator` will execute your custom page file without any conflicts.

### 3. Adding Custom Blocks to the Page Builder

```typescript
// 1. Define block schema
import { createBlock } from '@bunyaan/asaas/blocks'

export const PricingCalculatorBlock = createBlock({
  slug: 'pricingCalculator',
  label: 'Pricing Calculator',
  group: 'Marketing',
  fields: [{ name: 'basePrice', type: 'number', required: true }],
})

// 2. Register in payload.config.ts
asaasPlugin({
  blocks: {
    extra: [PricingCalculatorBlock],
  },
})

// 3. Register frontend component
import { registerBlockComponent } from '@bunyaan/asaas/blocks'
registerBlockComponent('pricingCalculator', PricingCalculatorComponent)
```

---

## 📋 Prerequisites

Before running the application, ensure you have the following installed on your machine:

- **Node.js**: `>= 20.x` or `>= 22.x` (Recommended: `22.x` or `24.x`)
- **pnpm**: `>= 9.0.0` (Recommended: `9.15.9`)
- **Docker & Docker Compose**: Required for containerized execution or production deployment.
- **MongoDB** _(Optional for local dev)_: A local MongoDB instance or MongoDB Atlas cluster. If omitted in local dev, an in-memory database will boot automatically!

---

## 💻 Running Locally

### 1. Environment Setup

From the monorepo root or inside `dev/asaas-demo`:

```bash
# Copy example environment file
cp dev/asaas-demo/.env.example dev/asaas-demo/.env
```

Review `dev/asaas-demo/.env` and configure key variables:

```bash
# App & Server Configuration
NEXT_PUBLIC_SERVER_URL=http://localhost:3030
PORT=3030

# Security Secrets
PAYLOAD_SECRET=your_32_character_payload_secret_here
BETTER_AUTH_SECRET=your_random_better_auth_secret_here
BETTER_AUTH_ALLOWED_HOSTS=*

# Database Connection (Optional in development)
# DATABASE_URL=mongodb://127.0.0.1:27017/asaas-demo
```

### 2. Zero-Config In-Memory Database

If `DATABASE_URL` is omitted or empty in development mode, the demo application automatically boots an embedded **`mongodb-memory-server`** instance.

> [!NOTE]
> This provides instant zero-config startup without needing a running MongoDB daemon on your computer. Data stored in-memory is temporary and resets when the server stops. To persist data locally, provide a real `DATABASE_URL=mongodb://127.0.0.1:27017/asaas-demo`.

### 3. Starting Development Server

From the **monorepo root**:

```bash
# 1. Install all dependencies across workspace
pnpm install

# 2. Start demo app with Turbopack (runs on port 3030)
pnpm --filter @asaas/asaas-demo dev

# Or start all workspace packages simultaneously
pnpm dev
```

### 4. Accessing Admin & Storefront

Once the server is running:

| Interface               | URL                                                        | Description                                                             |
| :---------------------- | :--------------------------------------------------------- | :---------------------------------------------------------------------- |
| **Frontend Storefront** | [http://localhost:3030](http://localhost:3030)             | Public website, dynamic pages, catalog, cart, and booking flows.        |
| **Payload Admin Panel** | [http://localhost:3030/admin](http://localhost:3030/admin) | CMS control panel. On first visit, register your initial admin account. |

### 5. Seeding Demo Data

The demo application leverages the Asaas built-in master seeder (`@bunyaan/asaas/seed` via `src/seed.ts`) to populate complete production-grade data for all platform subsystems:

```bash
# Option 1: Seed interactively (lists all flags, prompts for flag, then asks whether to override existing data)
pnpm --filter @asaas/asaas-demo seed

# Option 2: Seed ALL sample datasets (skips existing records by default; add --override to overwrite)
pnpm --filter @asaas/asaas-demo seed --all
pnpm --filter @asaas/asaas-demo seed --all --override

# Option 3: Seed ONLY CMS Database Pages & Settings (clean foundation, zero dummy store products)
pnpm --filter @asaas/asaas-demo seed --pages

# Option 4: Seed specific subsystems:
pnpm --filter @asaas/asaas-demo seed --clinic    # Specialists, schedules, medical services & bookings
pnpm --filter @asaas/asaas-demo seed --products  # Categories, attributes, products & variants
pnpm --filter @asaas/asaas-demo seed --posts     # 30 sample blog posts for pagination testing
```

> [!TIP]
> **Not Using the Seeder?** If you are launching a production store and prefer creating your database manually from scratch in the Payload Admin panel (`/admin/collections/pages`), refer to the **[Essential Pages & Blocks Checklist](../../packages/create-asaas-app/template/docs/2.0-cms-pages-and-routing.md#25-automatic-seeding-vs-manual-creation)**. It details all mandatory pages (`home`, `cart`, `checkout`, `order-confirmation`, `booking`, `account`, `profile`, `login`, `register`, `forgot-password`, `password-reset`, `posts`, `products`, `services`, `search`, `offline`) and their required blocks to avoid 404s.

### 6. Useful Development Scripts

Run these commands from the monorepo root:

| Command                                              | Purpose                                                            |
| :--------------------------------------------------- | :----------------------------------------------------------------- |
| `pnpm --filter @asaas/asaas-demo dev`                | Runs Next.js 16 in development mode with Turbopack on port `3030`. |
| `pnpm --filter @asaas/asaas-demo seed`               | Interactive seed CLI (or pass `--all`, `--pages`, `--products`, etc.). |
| `pnpm --filter @asaas/asaas-demo seed --clinic`      | Seeds clinic specialists, services, and appointment bookings.      |
| `pnpm --filter @asaas/asaas-demo seed --products`    | Seeds eCommerce categories, attributes, products, and variants.    |
| `pnpm --filter @asaas/asaas-demo seed --posts`       | Seeds 30 sample posts for pagination/feed testing.                 |
| `pnpm --filter @asaas/asaas-demo generate:types`     | Regenerates Payload TypeScript types (`src/payload-types.ts`).     |
| `pnpm --filter @asaas/asaas-demo generate:importmap` | Regenerates Payload CMS admin client component import map.         |
| `pnpm --filter @asaas/asaas-demo test:int`           | Runs Vitest integration test suite.                                |
| `pnpm --filter @asaas/asaas-demo test:e2e`           | Runs Playwright end-to-end browser test suite.                     |
| `pnpm --filter @asaas/asaas-demo build`              | Compiles production Next.js standalone bundle.                     |
| `pnpm --filter @asaas/asaas-demo start`              | Starts compiled production server locally on port `3030`.          |
| `pnpm --filter @asaas/asaas-demo lint`               | Lints demo codebase with ESLint.                                   |

---

## 🐳 Production Deployment with Docker

The application includes a production-ready, multi-stage **`Dockerfile`** optimized for monorepos and Next.js standalone builds. It compiles the required `@bunyaan/*` packages and executes the app as a non-privileged `nextjs` system user for maximum security.

### Option A: Deploying to Dokploy (Recommended)

[Dokploy](https://dokploy.com/) is an open-source self-hosted Platform-as-a-Service (alternative to Vercel/Coolify).

#### Step 1: Create an Application in Dokploy

1. Log into your Dokploy Dashboard.
2. Select your Project and Environment.
3. Click **Create Application** → Select **GitHub / Git Provider**.
4. Choose the repository (`ASAS-Template`) and target branch (`main`).

#### Step 2: Configure Build Settings

In the application's **General** tab:

- **Build Type**: `Dockerfile`
- **Dockerfile Path**: `./Dockerfile` _(or `dev/asaas-demo/Dockerfile`)_
- **Context Path**: `.` _(the monorepo root)_
- **Port**: `3030` _(Traefik will forward incoming HTTP/HTTPS traffic to this container port)_

#### Step 3: Configure Environment Variables

Navigate to the **Environment** tab in Dokploy and paste the variables from [`dev/asaas-demo/.env.dokploy.example`](.env.dokploy.example):

```bash
# ── Core Database & Security (REQUIRED) ──────────────────────────────────────
DATABASE_URL=mongodb://mongo:27017/asaas-production   # Or your MongoDB Atlas connection string
PAYLOAD_SECRET=your_secure_random_32_character_string
PORT=3030
NEXT_PUBLIC_SERVER_URL=https://your-domain.com

# ── Better Auth Security (REQUIRED) ──────────────────────────────────────────
BETTER_AUTH_SECRET=your_secure_better_auth_secret
BETTER_AUTH_ALLOWED_HOSTS=your-domain.com

# ── Admin Secrets ────────────────────────────────────────────────────────────
CRON_SECRET=your_secure_cron_secret
PREVIEW_SECRET=your_secure_preview_secret

# ── S3 / Cloudflare R2 Persistent Uploads (STRONGLY RECOMMENDED) ─────────────
S3_BUCKET_NAME=your-bucket-name
S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
S3_ACCESS_KEY=your-access-key-id
S3_SECRET_KEY=your-secret-access-key
NEXT_PUBLIC_S3_URL=https://cdn.yourdomain.com/your-bucket-name
```

> [!IMPORTANT]
> Next.js inlines `NEXT_PUBLIC_*` variables at **build time**. Because the `Dockerfile` specifies `ARG NEXT_PUBLIC_SERVER_URL` and other public arguments, Dokploy will automatically pass these from your Environment tab into the build stage.

#### Step 4: Add Domain & Deploy

1. Go to the **Domains** tab in Dokploy and add your domain (e.g. `demo.yourdomain.com` with Port `3030` and Certificate `Let's Encrypt`).
2. Click **Deploy**. Dokploy pulls the repo, executes the multi-stage Docker build, spins up the container, and provisions SSL automatically.

---

### Option B: Running with Docker Compose

A production-ready [`docker-compose.yml`](../../docker-compose.yml) is provided at the repository root. It boots both a **MongoDB 7.0** database container (with persistent volume) and the **Next.js demo app**.

#### 1. Setup Environment File

Create a `.env` file at the root or configure `dev/asaas-demo/.env`:

```bash
NEXT_PUBLIC_SERVER_URL=http://localhost:3030
PORT=3030
PAYLOAD_SECRET=super_secret_payload_production_key_12345
BETTER_AUTH_SECRET=super_secret_better_auth_production_key_12345
```

#### 2. Start Containers

```bash
# Build and run in detached mode
docker compose up --build -d

# Check status of containers
docker compose ps

# Follow application logs
docker compose logs -f app
```

#### 3. Stop Containers

```bash
# Stop containers (preserves database volume)
docker compose down

# Stop and wipe database volume
docker compose down -v
```

---

### Option C: Manual Docker Build & Run

If you want to build and run the standalone Docker container manually:

#### 1. Build the Docker Image

From the **monorepo root**:

```bash
docker build \
  --build-arg NEXT_PUBLIC_SERVER_URL=https://your-domain.com \
  --build-arg DATABASE_URL="mongodb+srv://user:pass@cluster.mongodb.net/asaas" \
  --build-arg PAYLOAD_SECRET="secure_random_32_characters_secret_key" \
  -t asaas-demo:latest \
  -f Dockerfile .
```

#### 2. Run the Container

```bash
docker run -d \
  -p 3030:3030 \
  --name asaas-demo \
  -e NODE_ENV=production \
  -e PORT=3030 \
  -e DATABASE_URL="mongodb+srv://user:pass@cluster.mongodb.net/asaas" \
  -e PAYLOAD_SECRET="secure_random_32_characters_secret_key" \
  -e NEXT_PUBLIC_SERVER_URL="https://your-domain.com" \
  -e BETTER_AUTH_SECRET="secure_better_auth_secret" \
  -e BETTER_AUTH_ALLOWED_HOSTS="your-domain.com" \
  asaas-demo:latest
```

---

## ⚙️ Environment Variables Reference

| Variable                             |     Required      | Description                                                                             |
| :----------------------------------- | :---------------: | :-------------------------------------------------------------------------------------- |
| `DATABASE_URL`                       | **Yes (in prod)** | MongoDB connection URI (`mongodb://...` or `mongodb+srv://...`).                        |
| `PAYLOAD_SECRET`                     |      **Yes**      | 32+ character string used to encrypt tokens and sessions.                               |
| `NEXT_PUBLIC_SERVER_URL`             |      **Yes**      | Fully qualified public domain without trailing slash (e.g. `https://your-domain.com`).  |
| `PORT`                               |        No         | HTTP listening port (Default: `3030`).                                                  |
| `BETTER_AUTH_SECRET`                 |      **Yes**      | Encryption secret for Better Auth authentication sessions.                              |
| `BETTER_AUTH_ALLOWED_HOSTS`          |      **Yes**      | Domain or wildcard (e.g. `your-domain.com` or `*`) allowed for authentication requests. |
| `CRON_SECRET`                        |     Optional      | Bearer secret for authenticating scheduled Payload jobs and cron tasks.                 |
| `PREVIEW_SECRET`                     |     Optional      | Shared token for validating CMS live preview sessions.                                  |
| `S3_BUCKET_NAME`                     |     Optional      | S3 / Cloudflare R2 bucket name for persistent media storage.                            |
| `S3_ENDPOINT`                        |     Optional      | S3 API endpoint URL (e.g. `https://<id>.r2.cloudflarestorage.com`).                     |
| `S3_ACCESS_KEY`                      |     Optional      | S3 API access key ID.                                                                   |
| `S3_SECRET_KEY`                      |     Optional      | S3 API secret access key.                                                               |
| `NEXT_PUBLIC_S3_URL`                 |     Optional      | Public CDN URL for accessing stored media files.                                        |
| `STRIPE_SECRET_KEY`                  |     Optional      | Stripe secret key (`sk_live_...` or `sk_test_...`).                                     |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` |     Optional      | Stripe publishable key (`pk_live_...` or `pk_test_...`).                                |
| `STRIPE_WEBHOOK_SECRET`              |     Optional      | Stripe webhook signing secret (`whsec_...`).                                            |
| `MOLLIE_WEBHOOK_SECRET`              |     Optional      | Mollie payment webhook secret.                                                          |
| `TWILIO_ACCOUNT_SID`                 |     Optional      | Twilio account SID for SMS notifications.                                               |
| `TWILIO_AUTH_TOKEN`                  |     Optional      | Twilio auth token.                                                                      |
| `TWILIO_FROM`                        |     Optional      | Originating SMS phone number.                                                           |
| `SMTP_HOST`                          |     Optional      | SMTP mail server hostname (e.g. `smtp.resend.com`).                                     |
| `SMTP_PORT`                          |     Optional      | SMTP port (`587` or `465`).                                                             |
| `SMTP_USER`                          |     Optional      | SMTP username.                                                                          |
| `SMTP_PASS`                          |     Optional      | SMTP password or API key.                                                               |

---

## 🛡️ Production Considerations & Gotchas

1. **Persistent Media Storage**:
   - In containerized environments (Docker, Dokploy, Kubernetes), local filesystem writes inside the container are **ephemeral** and will be lost on redeployment.
   - For production, configure **Cloudflare R2** or an **S3-compatible bucket** (`S3_*` environment variables). The `@payloadcms/storage-s3` adapter will automatically route all uploads to your bucket.
2. **Build-Time vs. Runtime Variables**:
   - Variables prefixed with `NEXT_PUBLIC_*` are baked into the frontend JavaScript bundle during the `next build` step. Ensure `NEXT_PUBLIC_SERVER_URL` is passed as a build argument or declared in your Dokploy Environment tab.
3. **Database in Production**:
   - In development, an in-memory MongoDB boots if no `DATABASE_URL` is provided.
   - In production (`NODE_ENV=production`), the application will strictly fail to start if `DATABASE_URL` is omitted. Ensure your MongoDB connection string is provided.
4. **Payload Admin User**:
   - On the first deployment, navigate to `https://your-domain.com/admin` to register the first Super Administrator account.
