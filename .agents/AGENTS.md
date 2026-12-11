# Asaas Foundation — AI Agent Context Redirect

> **Important**: This is the development monorepo root. The authoritative AI agent context and engineering rules are maintained in the application template.

---

## 📍 Primary Documentation Location

All AI agent skills, engineering rules, and architectural guidelines are located at:

```
packages/create-asaas-app/template/.agents/
├── AGENTS.md          # Complete engineering rules & coding standards
├── README.md          # Skills overview and usage guide
└── skills/            # Domain-specific skill documents
    ├── asaas-template/
    ├── payload/
    ├── cms-migration/
    ├── realtime/
    └── multisites/
```

**Always reference the template `.agents/` folder for:**
- Monorepo topology & package directory
- Core vs. User-Land architecture rules
- Subpath exports reference
- AI Developer Guide (plugin patterns, server actions, client components)
- Multi-Currency Architecture & Money Contract
- Theme System & Palette Architecture
- Role-Based Access Control
- Code reuse & ecosystem integration rules

---

## 🔗 Quick Links

| Resource | Path |
| :--- | :--- |
| **Full AGENTS.md** | [`packages/create-asaas-app/template/.agents/AGENTS.md`](packages/create-asaas-app/template/.agents/AGENTS.md) |
| **Skills README** | [`packages/create-asaas-app/template/.agents/README.md`](packages/create-asaas-app/template/.agents/README.md) |
| **Documentation Library** | [`packages/create-asaas-app/template/docs/`](packages/create-asaas-app/template/docs/) |
| **Plugin README** | [`plugins/asaas/README.md`](plugins/asaas/README.md) |
| **Engineering Backlog** | [`plugins/asaas/TODO.md`](plugins/asaas/TODO.md) |

---

## 📦 Monorepo Package Overview

| Package | Path | Purpose |
| :--- | :--- | :--- |
| `@bunyaan/asaas` | `plugins/asaas` | Master Platform Plugin |
| `@bunyaan/payload-social` | `plugins/social` | Social & Community Suite |
| `@bunyaan/payload-gamifications` | `plugins/gamification` | Gamification Engine |
| `@bunyaan/payload-categorization` | `plugins/categorization` | Unified Hierarchical Taxonomy |
| `@bunyaan/payload-frontend-editor` | `plugins/frontend-editor` | Visual In-Page Editor |
| `@bunyaan/payload-marketing` | `plugins/marketing` | Marketing & Engagement |
| `@bunyaan/payload-realtime` | `plugins/realtime` | Real-Time Notification Dispatcher |
| `@bunyaan/payload-multisites` | `plugins/multisites` | Hub-and-Spoke Fleet Control Plane (`role: 'hub' \| 'agent' \| 'both'`) |
| `@asaas/asaas-demo` | `dev/asaas-demo` | Testbed & Reference Application (Spoke) |
| `@asaas/multisites-hub` | `dev/multisites-hub` | Multisites Hub Demo Application (Port 3040) |

---

## 🆕 Recent Updates (January 2025)

### Multi-Currency Services (P0 ✅)
- Services now use the same canonical pricing triad (`priceInUSD`, `priceInSAR`, `priceInAED`) as Products
- Unified `resolvePrice()` utility with `parentDoc` option for variant inheritance
- All checkout flows share the same currency resolution logic

### Product Variations System (P1 ✅)
- Visual swatches: `displayType` (color/pill/image), `colorValue`, `swatchImage`
- Aggregated step-by-step selector (`VariantAttributeSelector`)
- Variant inventory aggregation in `ProductCard`
- Admin sorting via `sortOrder` field

### Realtime Plugin Hardening
- E.164 phone number validation
- URL protocol validation (http/https enforcement)
- Extracted channel dispatchers for maintainability
- Named constants for rate limits
- Batch recipient enrichment

### Asaas v1.x → v2.0 MACH-Readiness Guardrails
- Keep existing v1.0 Server Actions intact (Payload v3 + Next.js), but build **new** backend features as pure `only-server` services (`*.service.ts`) exposed via Payload REST `Endpoint`s.
- Keep new/updated backend services framework-agnostic (pass `{ payload, user, locale }` explicitly; avoid new `next/*` or `@payload-config` imports) and cloud-native (no local disk writes or process-local state) to ease the Asaas v2.0 / Payload v4 (Next.js + TanStack Start) migration.

---

*For the complete engineering context, navigate to the template `.agents/` folder.*
