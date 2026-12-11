# Asaas Foundation — Claude Code Guide

This project is built on **Asaas Foundation** (@bunyaan/asaas), Next.js 16 App Router, and Payload CMS v3.

## Key Rules & Architectural Invariants
- Refer to `.agents/AGENTS.md` for the master monorepo engineering rules.
- Refer to `.agents/skills/asaas-template/SKILL.md` for complete subpath exports and API references.
- Refer to `.agents/skills/multisites/SKILL.md` when configuring or extending `@bunyaan/payload-multisites` (`plugins.multisites`).
- Always import from dedicated subpaths:
  - `import { asaasPlugin } from '@bunyaan/asaas'`
  - `import { AsaasButton, Price, ImageMedia } from '@bunyaan/asaas/ui'`
  - `import { payableFields, currencyField, buttonField } from '@bunyaan/asaas/fields'`
  - `import { cn, getServerSideURL, formatPrice } from '@bunyaan/asaas/utils'`
  - `import { isAdmin, isEditor, canAccessAdmin } from '@bunyaan/asaas/auth'`
  - `import { emitNetworkEvent, reportSecurityIncident } from '@bunyaan/asaas/multisites'`
- Use `pnpm dev` to run the development server on http://localhost:3030.
- Use `pnpm generate:types` to refresh Payload schema types.
