← [Back to Documentation](../README.md)

---

# Installation

Create a new Asaas project in under 5 minutes.

## Prerequisites

- **Node.js** ≥ 20.9.0 (Node 24+ recommended)
- **pnpm** ≥ 10.0.0
- **Database**: MongoDB (local or Atlas) or PostgreSQL

```bash
# Install pnpm if needed
npm install -g pnpm@latest
```

## Quick Start

```bash
npx create-asaas-app@latest my-app
cd my-app
pnpm install
```

The CLI will prompt for:
- **Package manager**: pnpm, npm, yarn, or bun
- **Database**: MongoDB or PostgreSQL

## CLI Options

Skip prompts with flags:

```bash
# Full command with options
npx create-asaas-app my-app --pm pnpm --db mongodb

# Skip dependency installation
npx create-asaas-app my-app --no-install

# Skip git initialization
npx create-asaas-app my-app --no-git
```

| Flag | Values | Description |
|------|--------|-------------|
| `--pm` | `pnpm`, `npm`, `yarn`, `bun` | Package manager |
| `--db` | `mongodb`, `postgres` | Database type |
| `--no-install` | — | Skip `pnpm install` |
| `--no-git` | — | Skip `git init` |

## Configure Environment

Edit `.env` with your database connection:

```env
# Required
DATABASE_URL=mongodb://127.0.0.1:27017/my-app
PAYLOAD_SECRET=your-secret-key-at-least-32-characters

# Optional for dev (required for production)
SMTP_HOST=smtp.example.com
SMTP_USER=user@example.com
SMTP_PASS=password
```

## Next Steps

→ [Project Structure](./02-project-structure.md) — Understand the codebase  
→ [First Run](./03-first-run.md) — Seed data and start the server

---

← [Back to Documentation](../README.md)
