<div align="center">
  <a href="https://bunyaan.io" target="_blank" rel="noopener noreferrer">
    <img src="https://avatars.githubusercontent.com/u/280482889?s=200&v=4" alt="Bunyaan Ltd Logo" width="110" height="110" style="border-radius: 22px;" />
  </a>
  <br />
  <p>
    <strong>Developed, Maintained, and Owned by <a href="https://bunyaan.io" target="_blank" rel="noopener noreferrer">Bunyaan Ltd</a></strong>
  </p>
</div>

# <a href="https://asaas.foundation" target="_blank" rel="noopener noreferrer"><img src="https://asaas.foundation/api/page-media/file/asaas-logo-small-1.png" alt="Asaas Foundation Logo" width="38" align="absmiddle" /></a> Asaas (أساس) Foundation

> **The modular, enterprise-ready foundation for modern web platforms on Payload CMS v3 and Next.js 16.**

[![Turborepo](https://img.shields.io/badge/Turborepo-v2.10-blue?logo=turborepo)](https://turbo.build/)
[![Next.js](https://img.shields.io/badge/Next.js-v16.4-black?logo=next.js)](https://nextjs.org/)
[![Payload CMS](https://img.shields.io/badge/Payload_CMS-v3.93-black?logo=payloadcms)](https://payloadcms.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-v10.5-orange?logo=pnpm)](https://pnpm.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[**Demo**](https://asaas.foundation) · [**Docs**](packages/create-asaas-app/template/docs/index.md) · [**Road Map**](plugins/asaas/TODO.md) · [**Support the Project**](https://asaas.foundation/support-us)

**Asaas (أساس — meaning "Foundation")** is an open, composable web platform ecosystem and Turborepo monorepo designed to take teams from idea to production in days rather than months. Built natively on **Payload CMS v3**, **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4**, and **TypeScript**, Asaas brings together content publishing, multi-currency commerce, booking workflows, community engagement, real-time messaging, inline visual editing, AI tooling, multilingual RTL/LTR theming, and zero-boilerplate delivery inside a clean suite of interoperable `@bunyaan` npm packages.

Whether you consume the unified platform plugin (`@bunyaan/asaas`), install individual standalone `@bunyaan/*` packages inside your own Payload CMS v3 codebase, or scaffold a fresh production project with `create-asaas-app`, every layer is engineered for clean upgrades, strict client/server isolation, and end-to-end type safety.

---

## What This Monorepo Contains

```text
ASAS-Template/
├── plugins/                        # Independently versioned @bunyaan/* Payload CMS plugins
│   ├── asaas/                      # @bunyaan/asaas
│   ├── categorization/             # @bunyaan/payload-categorization
│   ├── frontend-editor/            # @bunyaan/payload-frontend-editor
│   ├── gamification/               # @bunyaan/payload-gamifications
│   ├── social/                     # @bunyaan/payload-social
│   ├── marketing/                  # @bunyaan/payload-marketing
│   ├── multisites/                 # @bunyaan/payload-multisites (Hub-and-Spoke Fleet Control Plane)
│   ├── realtime/                   # @bunyaan/payload-realtime
│   ├── ai/                         # @bunyaan/payload-ai (Experimental)
├── packages/
│   └── create-asaas-app/           # CLI project scaffolder & bundled template/docs library
├── dev/
│   ├── asaas-demo/                 # Reference storefront & CMS integration harness (Spoke)
│   └── multisites-hub/             # Standalone Multisites Hub Control Plane demo (port 3040)
├── docs/                           # Monorepo contributor guides (build, run, release)
├── CONTRIBUTING.md                 # Contributor quick checklist & PR workflow
├── package.json                    # pnpm + Turborepo workspace configuration
└── turbo.json                      # Monorepo build, lint, test & typecheck pipeline
```

---

## Ecosystem Directory (Packages & Plugins)

Each package below has its own isolated README covering installation, configuration, and developer APIs:

| Package                                | Status                   | README                                                                     |
| :------------------------------------- | :----------------------- | :------------------------------------------------------------------------- |
| **`@bunyaan/asaas`**                   | Stable (`1.0.5`)         | [plugins/asaas/README.md](plugins/asaas/README.md)                         |
| **`@bunyaan/payload-categorization`**  | Stable (`1.0.5`)         | [plugins/categorization/README.md](plugins/categorization/README.md)       |
| **`@bunyaan/payload-frontend-editor`** | Stable (`1.0.5`)         | [plugins/frontend-editor/README.md](plugins/frontend-editor/README.md)     |
| **`@bunyaan/payload-gamifications`**   | Stable (`1.0.5`)         | [plugins/gamification/README.md](plugins/gamification/README.md)           |
| **`@bunyaan/payload-social`**          | Stable (`1.0.5`)         | [plugins/social/README.md](plugins/social/README.md)                       |
| **`@bunyaan/payload-marketing`**       | Stable (`1.0.5`)         | [plugins/marketing/README.md](plugins/marketing/README.md)                 |
| **`@bunyaan/payload-multisites`**      | Stable (`1.0.5`)         | [plugins/multisites/README.md](plugins/multisites/README.md)               |
| **`@bunyaan/payload-realtime`**        | Stable (`1.0.5`)         | [plugins/realtime/README.md](plugins/realtime/README.md)                   |
| **`@bunyaan/payload-ai`**              | Experimental (`1.0.5`)   | [plugins/ai/README.md](plugins/ai/README.md)                               |
| **`@bunyaan/create-asaas-app`**        | CLI Scaffolder (`1.0.5`) | [packages/create-asaas-app/README.md](packages/create-asaas-app/README.md) |
| **`@asaas/asaas-demo`**                | Demo Spoke (`port 3030`) | [dev/asaas-demo/README.md](dev/asaas-demo/README.md)                       |
| **`@asaas/multisites-hub`**            | Demo Hub (`port 3040`)   | [dev/multisites-hub/README.md](dev/multisites-hub/README.md)               |

---

## Documentation

### Application Developer & CMS Admin Documentation

All end-user documentation—covering architecture, design philosophy, plugin configuration, collections, globals, blocks, fields, hooks, deployment, and CMS Admin workflows—is organized in sequence under the main documentation index:

- 📖 **[Main Documentation Index](packages/create-asaas-app/template/docs/README.md)** — Start here for app developers
- 🏥 **[Tutorial: Build a Clinic Website](packages/create-asaas-app/template/docs/tutorial/00-overview.md)** — Step-by-step guide building a complete booking website
- 📚 **[API Reference](packages/create-asaas-app/template/docs/api/README.md)** — SDK hooks, UI components, custom fields, server utilities, providers
- 🧩 **[Feature Guides](packages/create-asaas-app/template/docs/guides/)** — Authentication, payments, e-commerce, bookings, notifications, and more

### Contributor Documentation

For contributors working on the monorepo itself:

- 🛠️ **[Monorepo Developer Guide](docs/monorepo-developer-guide.md)** — Repository layout, core vs. user-land boundaries, and export conventions
- 💻 **[Build & Run Guide](docs/build-and-run.md)** — Running workspace tasks and local test harnesses
- 🚀 **[Publishing & Testing Guide](docs/publishing-and-testing-guide.md)** — Tarball verification (`pnpm pack`), Changesets, and npm releases
- 📐 **[Architecture Docs](docs/architecture/)** — System design and plugin architecture

### Legacy Documentation Links

- 🧩 **[Frontend UI & Block Architecture Principles](packages/create-asaas-app/template/docs/2.8-block-development-guide.md)** · **[CMS Pages & Routing](packages/create-asaas-app/template/docs/2.0-cms-pages-and-routing.md)** · **[AI Agent Rules (`.agents/AGENTS.md`)](packages/create-asaas-app/template/.agents/AGENTS.md)** — All frontend UI lives inside decoupled Payload Blocks rendered dynamically via `pages` / `page-templates`, using `@bunyaan/asaas/ui`, dual light/dark semantic tokens, RTL/LTR localization, Frontend Inline Editing, Website Settings slugs + `seedPages`, and code-level block hiding/extensibility.

### Creating a New Project with Bunyaan Asaas

If you want to build an application powered by Bunyaan Asaas rather than contribute to the monorepo itself, scaffold a starter project directly:

```bash
pnpm create @bunyaan/asaas-app my-app
```

See [`packages/create-asaas-app/README.md`](packages/create-asaas-app/README.md) for CLI options and [`packages/create-asaas-app/template/docs/1.0-project-setup-guide.md`](packages/create-asaas-app/template/docs/1.0-project-setup-guide.md) for setup details.

---

## Working in This Monorepo

### Prerequisites

- **Node.js**: `>= 24.22.2`
- **pnpm**: `>= 10.0.0` (`packageManager: pnpm@10.5.2`)
- **Database**: MongoDB or PostgreSQL (local development supports in-memory MongoDB fallback)

### Quick Commands

```bash
# Install and link all workspace packages
pnpm install

# Build all plugins and packages via Turborepo
pnpm build

# Start development servers
pnpm dev

# Run workspace linting, typechecking, and tests
pnpm lint
pnpm turbo typecheck
pnpm test

# Format codebase
pnpm format
```

---

## How to Contribute

We welcome pull requests for bug fixes, new standalone plugins, UI components, translations, and documentation improvements:

1. **Read the Contribution Guide**: Start with [`CONTRIBUTING.md`](CONTRIBUTING.md) for our branching workflow, coding standards, and verification checklist.
2. **Consult Monorepo Engineering Docs**:
   - 🛠️ **[Monorepo Developer Guide](docs/monorepo-developer-guide.md)** — Repository layout, core vs. user-land boundaries, and export conventions
   - 💻 **[Build & Run Guide](docs/build-and-run.md)** — Running workspace tasks and local test harnesses
   - 🚀 **[Publishing & Testing Guide](docs/publishing-and-testing-guide.md)** — Tarball verification (`pnpm pack`), Changesets, and npm releases
3. **Verify Before Opening a PR**: Run `pnpm format`, `pnpm lint`, `pnpm turbo typecheck`, `pnpm test`, and `pnpm build` (or include a Changeset via `pnpm changeset` for package changes).

---

## Maintainer & License

**Asaas** is developed, maintained, and owned by **[Bunyaan Ltd](https://bunyaan.io)**.

- **Website**: [https://bunyaan.io](https://bunyaan.io)
- **GitHub**: [@bunyaan](https://github.com/bunyaan)
- **License**: [MIT](LICENSE) — Copyright © 2026 Bunyaan Ltd
