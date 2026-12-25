# create-asaas-app

The official scaffolding CLI for **Asaas Foundation** (Next.js 16 App Router + Payload CMS v3 + Tailwind CSS v4 + Shadcn/UI).

Creates a production-ready, multilingual, AI-agent-ready enterprise application in seconds.

---

## System Requirements

Before scaffolding a new Asaas project, ensure your environment meets these requirements:

| Dependency  | Required Version | Notes                                                                     |
| :---------- | :--------------- | :------------------------------------------------------------------------ |
| **Node.js** | `>= 22.23.5`     | LTS recommended. Check with `node -v`                                     |
| **pnpm**    | `>= 10.0.0`      | Recommended package manager. Check with `pnpm -v`                         |
| **MongoDB** | `>= 7.0`         | Required when using MongoDB (default). Mongoose 9.x requires MongoDB 7.0+ |

> **Why these versions?**
>
> - **Node.js 22.23.5+**: Required by Payload CMS 3.97.0 and Next.js 16 for native ESM support, stable `fetch`, and performance improvements.
> - **pnpm 10+**: Ensures proper workspace protocol resolution and faster dependency installation. npm, yarn, and bun are also supported.
> - **MongoDB 7.0+**: Payload CMS 3.97.0 uses `@payloadcms/db-mongodb` with Mongoose 9.x, which requires MongoDB 7.0+ for full compatibility. Use `--db postgres` if you prefer PostgreSQL.

---

## Quick Start

Run any of the following in your terminal:

### With `pnpm` (Recommended)

```bash
pnpm create @bunyaan/asaas-app my-app
```

### With `npx`

```bash
npx @bunyaan/create-asaas-app my-app
```

### With `bun`

```bash
bun create @bunyaan/asaas-app my-app
```

### With `npm`

```bash
npm create @bunyaan/asaas-app my-app
```

---

## Features Included Out of the Box

- ⚡ **Next.js 16 (App Router)** + **Payload CMS v3**
- 🤖 **AI-Agent Ready**: Pre-packages `.agents/AGENTS.md`, `.agents/skills/asaas-template`, `.cursor/rules/asaas.mdc`, `CLAUDE.md`, and `.github/copilot-instructions.md`. Your AI assistant in Cursor, Antigravity, or VS Code knows all Asaas architecture rules on Day 1.
- 🔐 **Zero-Config Cryptographic Security**: Automatically generates 256-bit secure keys for `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, `CRON_SECRET`, and `PREVIEW_SECRET` directly in `.env`.
- 🌍 **Multilingual & RTL/LTR**: Dynamic locale routing with English (`en`) and Arabic (`ar`) core defaults and drop-in language switchers.
- 🎨 **8-Slot Semantic Theme Engine**: Auto light/dark modes with WCAG contrast enforcement and Palestinian watermelon preset.
- 💰 **Universal Currency Engine**: Multi-currency conversion, FX sync, and polymorphic payable support (`products`, `variants`, `services`, `courses`).
- 📚 **Comprehensive Documentation**: Bundles the complete system guides under `docs/`.

---

## CLI Options & Flags

```
Usage: create-asaas-app [options] [dir]

Arguments:
  dir                    Directory where the new project should be created

Options:
  --no-install           Skip automatic dependency installation
  --no-git               Skip git repository initialization
  --pm <packageManager>  Package manager to use (pnpm, npm, yarn, bun)
  --db <database>        Database engine (mongodb, postgres)
  --multisites <mode>    Multisites mode: disabled (default), agent (spoke), or hub
  -h, --help             Display help for command
```

| Option / Argument       | Default                              | Accepted Values & Behavior                                                                                                                                         |
| :---------------------- | :----------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[dir]`                 | Prompt (`my-asaas-app`)              | Target directory for the scaffolded project                                                                                                                        |
| `--pm <packageManager>` | Interactive prompt (detected runner) | `pnpm`, `npm`, `yarn`, or `bun`                                                                                                                                    |
| `--db <database>`       | Interactive prompt (`mongodb`)       | `mongodb` or `postgres`                                                                                                                                            |
| `--multisites <mode>`   | `disabled`                           | `disabled` (`off`, `false`) for single-site; `agent` (`spoke`) for Spoke mode; `hub` for Hub Control Plane mode (also uncomments `@bunyaan/asaas/multisites.scss`) |
| `--no-install`          | Installs automatically               | Skip running `<pm> install` after scaffolding                                                                                                                      |
| `--no-git`              | Initializes Git automatically        | Skip `git init` and initial commit creation                                                                                                                        |
| `-h, --help`            | —                                    | Print CLI help and exit                                                                                                                                            |

> **Existing Non-Empty Directory Behavior**: If `[dir]` already exists and is non-empty, `create-asaas-app` refuses to overwrite your project files and instead prompts to refresh only `./docs/` with the latest Asaas documentation.

### Non-Interactive Examples

```bash
pnpm create asaas-app my-store --pm pnpm --db mongodb --no-install
pnpm create asaas-app my-spoke --pm pnpm --db mongodb --multisites agent --no-install
pnpm create asaas-app my-hub --pm pnpm --db mongodb --multisites hub --no-install
```

---

## Publishing to NPM

To publish updates to the npm registry:

```bash
# 1. Build the standalone bundle
pnpm --filter create-asaas-app build

# 2. Publish to npm (public unscoped)
pnpm --filter create-asaas-app publish --access public
```
