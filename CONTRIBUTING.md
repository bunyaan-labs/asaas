# Contributing to Asaas Foundation

Thank you for your interest in contributing to **Asaas (أساس) Foundation**!

We welcome contributions of all kinds: bug fixes, new standalone Payload CMS plugins, UI components, documentation, translations, and feature enhancements.

## Complete Developer & Contributing Guide

For comprehensive instructions on setting up your local environment, monorepo Turborepo scripts, coding conventions, plugin development, Changesets, and our PR checklist, please see the monorepo documentation:

- 👉 **[Asaas Monorepo Developer & Contributing Guide](docs/monorepo-developer-guide.md)**
- **[Monorepo Build, Run & Testing Guide](docs/build-and-run.md)**
- **[Publishing & Testing Guide for @bunyaan Plugins](docs/publishing-and-testing-guide.md)**

---

## Quick Contribution Checklist

1. **Fork & Branch**: Create a feature branch (`feat/my-feature` or `fix/issue-description`) from `main`.
2. **Install Dependencies**: `pnpm install`
3. **Follow Conventions**:
   - Server Actions (`src/actions/*.action.ts` with `'use server'`) vs Server Services (`src/services/*.service.ts` with `import 'only-server'`)
   - Reusable Shadcn UI & `@asaas/ui` components (`<AsaasButton>`, `<ImageMedia>`)
   - Directional-agnostic Tailwind logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`) for RTL & LTR support
   - English & Arabic translations for all user-facing strings
4. **Create a Changeset**: Run `pnpm changeset` if modifying packages (`packages/*`) or plugins (`plugins/*`).
5. **Run Verification**:
   ```bash
   pnpm format
   pnpm lint
   pnpm turbo typecheck
   pnpm test
   pnpm build
   ```
6. **Submit PR**: Open a Pull Request on GitHub with a description of the changes and testing steps.
