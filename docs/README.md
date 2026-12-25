# Asaas Contributor Documentation

Welcome to the Asaas (أساس) contributor documentation. This section is for developers who want to contribute to the Asaas ecosystem — the core plugins, tooling, and infrastructure.

> **Building an app with Asaas?** See the [App Developer Documentation](../packages/create-asaas-app/template/docs/README.md) for guides and tutorials.

> **Looking for the API Reference?** See the [API Reference](../packages/create-asaas-app/template/docs/api/README.md) for SDK documentation.

## What is Asaas?

Asaas is a full-stack foundation for building multi-tenant SaaS applications with Payload CMS and Next.js. It provides:

- **7 modular plugins** published under the `@bunyaan` npm scope
- **A starter template** via `create-asaas-app`
- **Pre-built features**: authentication, ecommerce, bookings, theming, notifications, gamification, social features, and marketing tools

## Repository Structure

```
asaas/
├── dev/
│   └── asaas-demo/              # Demo app for testing plugins
├── plugins/
│   ├── asaas/                   # @bunyaan/asaas - Core platform plugin
│   ├── ai/                      # @bunyaan/payload-ai - AI copilot
│   ├── categorization/          # @bunyaan/payload-categorization
│   ├── frontend-editor/         # @bunyaan/payload-frontend-editor
│   ├── gamification/            # @bunyaan/payload-gamifications
│   ├── marketing/               # @bunyaan/payload-marketing
│   ├── realtime/                # @bunyaan/payload-realtime
│   └── social/                  # @bunyaan/payload-social
├── packages/
│   ├── create-asaas-app/        # CLI + starter template
│   └── locale-utils/            # Shared locale utilities
└── docs/                        # This documentation (contributor-focused)
```

## Quick Links

### Getting Started
- [Development Setup](./development/getting-started.md) — Clone, install, run
- [Code Conventions](./development/code-conventions.md) — Style guide and patterns
- [Build & Run](./build-and-run.md) — Commands and scripts

### Extension Guides
- [Payment Adapters](./development/payment-adapters.md) — Adding payment gateways
- [LiveKit Plugin](./development/livekit-plugin.md) — WebRTC video/streaming architecture

### Architecture
- [System Design](./architecture/system-design.md) — High-level overview
- [Plugin System](./architecture/plugin-system.md) — How plugins work
- [Block System](./architecture/block-system.md) — Page builder architecture

### Plugin Reference (for standalone use)
Each `@bunyaan/*` plugin can be used independently in any Payload CMS project. See the README in each plugin directory:

- [@bunyaan/asaas](../plugins/asaas/README.md) — Core platform plugin
- [@bunyaan/payload-ai](../plugins/ai/README.md) — AI copilot (experimental)
- [@bunyaan/payload-categorization](../plugins/categorization/README.md) — Hierarchical categories and tags
- [@bunyaan/payload-frontend-editor](../plugins/frontend-editor/README.md) — Inline visual editing
- [@bunyaan/payload-gamifications](../plugins/gamification/README.md) — Badges, points, achievements
- [@bunyaan/payload-marketing](../plugins/marketing/README.md) — Newsletters, announcements, contacts
- [@bunyaan/payload-multisites](../plugins/multisites/README.md) — Hub & Spoke fleet management
- [@bunyaan/payload-realtime](../plugins/realtime/README.md) — Notifications, WebSocket, push
- [@bunyaan/payload-social](../plugins/social/README.md) — Reviews, likes, shares
- [@bunyaan/payload-livekit](../plugins/livekit/README.md) — WebRTC video conferencing and live streaming

### Publishing
- [Publishing Guide](./publishing-and-testing-guide.md) — npm releases
- [Monorepo Guide](./monorepo-developer-guide.md) — Workspace conventions

## Core Principles

### 1. Core vs. User-Land Separation

**Plugins are core** — generic, reusable, published to npm. No hardcoded secrets or single-tenant assumptions.

**Demo app is user-land** — consumes plugins via workspace dependencies, mounts views, passes configuration.

### 2. Block-Centric UI

All frontend rendering lives in blocks. Views are routing shells that delegate to `RenderBlocks`. This keeps the page builder as the single source of truth.

### 3. Dynamic Everything

No hardcoded URLs, slugs, or settings. All configuration comes from the Settings global or plugin options.

### 4. Export Architecture

All public APIs are exposed through `plugins/asaas/src/export/`. Subsystem folders contain implementations, not standalone barrel files.

## Prerequisites

- **Node.js** ≥ 20.9.0 (Node 24+ recommended)
- **pnpm** ≥ 10.0.0
- **MongoDB** (local or Atlas) — falls back to in-memory in dev

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes following the [code conventions](./development/code-conventions.md)
4. Run tests: `pnpm test`
5. Run type check: `pnpm turbo typecheck`
6. Submit a pull request

## Questions?

Open an issue on GitHub or check the existing documentation for answers.
