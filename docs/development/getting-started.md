← [Back to Documentation](../README.md)

---

# Development Setup

Get the Asaas monorepo running locally for development.

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | ≥ 20.9.0 | Node 24+ recommended |
| pnpm | ≥ 10.0.0 | Required (not npm/yarn) |
| MongoDB | Any recent | Local or Atlas; in-memory fallback in dev |
| Git | Any recent | For version control |

### Install pnpm

```bash
# Using Corepack (recommended)
corepack enable
corepack prepare pnpm@latest --activate

# Or via npm
npm install -g pnpm
```

## Clone and Install

```bash
# Clone the repository
git clone https://github.com/your-org/asaas.git
cd asaas

# Install all workspace dependencies
pnpm install
```

## Environment Variables

Create `.env` in `dev/asaas-demo/`:

```bash
# Database (optional - falls back to in-memory MongoDB)
DATABASE_URL=mongodb://localhost:27017/asaas-dev

# Payload
PAYLOAD_SECRET=your-secret-key-here-min-32-chars

# Better Auth
BETTER_AUTH_SECRET=another-secret-key-min-32-chars
BETTER_AUTH_URL=http://localhost:3030

# Optional: Payment Providers
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...

# Optional: Notifications
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
RESEND_API_KEY=...
```

> **Tip**: For local development without MongoDB, the demo app uses an in-memory database. Data resets on restart.

## Start Development Server

```bash
# Start the demo app (all plugins hot-reload)
pnpm --filter @asaas/asaas-demo dev
```

Access points:
- **Frontend**: http://localhost:3030
- **Admin Panel**: http://localhost:3030/admin
- **REST API**: http://localhost:3030/api
- **GraphQL**: http://localhost:3030/api/graphql-playground

## Project Structure

```
asaas/
├── dev/
│   └── asaas-demo/              # Test harness app
│       ├── src/app/(frontend)/  # Next.js routes
│       ├── src/app/(payload)/   # Payload admin
│       └── src/payload.config.ts
│
├── plugins/                     # Published packages
│   ├── asaas/                   # @bunyaan/asaas
│   ├── categorization/          # @bunyaan/payload-categorization
│   ├── frontend-editor/         # @bunyaan/payload-frontend-editor
│   ├── gamification/            # @bunyaan/payload-gamifications
│   ├── marketing/               # @bunyaan/payload-marketing
│   ├── realtime/                # @bunyaan/payload-realtime
│   └── social/                  # @bunyaan/payload-social
│
├── packages/
│   ├── create-asaas-app/        # CLI + template
│   └── locale-utils/            # Shared i18n utilities
│
├── docs/                        # Contributor documentation
├── pnpm-workspace.yaml          # Workspace config
└── turbo.json                   # Turborepo pipelines
```

## Common Commands

### Development

```bash
# Start all packages in dev mode
pnpm dev

# Start only the demo app
pnpm --filter @asaas/asaas-demo dev

# Watch a specific plugin
pnpm --filter @bunyaan/asaas dev
```

### Building

```bash
# Build all packages
pnpm build

# Build specific package
pnpm --filter @bunyaan/asaas build
```

### Type Checking

```bash
# Check all packages
pnpm turbo typecheck

# Check specific package
pnpm --filter @bunyaan/asaas typecheck
```

### Testing

```bash
# Run all tests
pnpm test

# Run demo app integration tests
pnpm --filter @asaas/asaas-demo test:int

# Run E2E tests
pnpm --filter @asaas/asaas-demo test:e2e
```

### Code Generation

```bash
# Generate Payload types (after schema changes)
pnpm generate:types

# Regenerate admin import map (after adding admin components)
pnpm --filter @asaas/asaas-demo generate:importmap
```

### Linting

```bash
# Lint all packages
pnpm lint

# Fix lint issues
pnpm lint --fix
```

## Hot Reloading

The demo app's `next.config.ts` includes all plugins in `transpilePackages`:

```typescript
transpilePackages: [
  '@bunyaan/asaas',
  '@bunyaan/payload-categorization',
  '@bunyaan/payload-frontend-editor',
  '@bunyaan/payload-gamifications',
  '@bunyaan/payload-marketing',
  '@bunyaan/payload-social',
  '@bunyaan/payload-realtime',
]
```

Changes to any file in `plugins/*/src/` hot-reload immediately in the browser.

## IDE Setup

### VS Code

Recommended extensions:
- ESLint
- Prettier
- TypeScript and JavaScript Language Features
- Tailwind CSS IntelliSense

Workspace settings (`.vscode/settings.json`):

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "typescript.tsdk": "node_modules/typescript/lib",
  "eslint.workingDirectories": [
    { "mode": "auto" }
  ]
}
```

### Cursor/Kiro

The workspace includes steering files in `.kiro/steering/` with project-specific guidance for AI assistants.

## Troubleshooting

### "Module not found" errors

```bash
# Clear node_modules and reinstall
pnpm clean
pnpm install
```

### TypeScript errors after schema changes

```bash
# Regenerate types
pnpm generate:types
```

### Admin components not showing

```bash
# Regenerate import map
pnpm --filter @asaas/asaas-demo generate:importmap
```

### Port already in use

The demo app runs on port 3030. Kill existing processes:

```bash
# macOS/Linux
lsof -i :3030 | grep LISTEN | awk '{print $2}' | xargs kill

# Windows
netstat -ano | findstr :3030
taskkill /PID <PID> /F
```

## Next Steps

- Read the [Code Conventions](./code-conventions.md)
- Understand the [System Design](../architecture/system-design.md)
- Explore the [Plugin System](../architecture/plugin-system.md)

---

← [Back to Documentation](../README.md)
