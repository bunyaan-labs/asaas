← [Back to Documentation](./README.md)

---

# Monorepo Build, Run & Testing Guide

> Practical manual for running the development server, compiling production builds, running test suites, and validating `@bunyaan` plugins.
>
> **Requirements**: Node.js `≥ 20.9.0` (Node 24+ recommended) and **pnpm v10** (`pnpm ≥ 10.0.0`).

---

## 1. Running the Development Server

### Running `dev/asaas-demo`
The primary application harness is `dev/asaas-demo`. It consumes all `@bunyaan/*` plugins via pnpm workspace symlinks (`workspace:*`) and runs Next.js 16 with Turbopack fast refresh on port **3030**:

```bash
# Start the demo app with Turbopack
pnpm --filter @asaas/asaas-demo dev
```

- **Frontend Website**: [http://localhost:3030](http://localhost:3030)
- **Payload Admin**: [http://localhost:3030/admin](http://localhost:3030/admin)
- **REST API Base**: [http://localhost:3030/api](http://localhost:3030/api)
- **GraphQL Playground**: [http://localhost:3030/api/graphql-playground](http://localhost:3030/api/graphql-playground)

### Fast-Refresh Plugin Development
Because `dev/asaas-demo/next.config.ts` declares all plugins under `transpilePackages`:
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
Any changes made to source files inside `plugins/*/src/` will hot-reload immediately in the browser without requiring manual rebuilding or re-installing!

---

## 2. Compiling Production Builds

### Build the Full Monorepo
To compile all packages and apps through Turborepo:

```bash
pnpm build
```

### Build Only the Demo App
```bash
pnpm --filter @asaas/asaas-demo build
```

### Test Production Server Locally
```bash
# Build and run Next.js production server on port 3030
pnpm --filter @asaas/asaas-demo dev:prod
```

---

## 3. Running Test Suites

### Vitest Unit & Integration Tests
Runs test files (`*.spec.ts`, `*.test.ts`) using the Payload Local API and in-memory MongoDB:

```bash
# Run tests across entire monorepo
pnpm test

# Run tests in demo app
pnpm --filter @asaas/asaas-demo test:int
```

### Playwright End-to-End Tests
Executes browser-based automated tests validating registration, checkout, and admin login flows:

```bash
pnpm --filter @asaas/asaas-demo test:e2e
```

---

## 4. TypeScript Type Checking

Validate TypeScript types across all 7 plugins and the application shell:

```bash
# Typecheck all projects via Turborepo
pnpm turbo typecheck

# Or typecheck plugins specifically
pnpm --filter "@bunyaan/*" typecheck

# Or typecheck the demo app
pnpm --filter @asaas/asaas-demo exec tsc --noEmit
```

---

## 5. Testing Plugins in an External Project via Tarball (`pnpm pack`)

To test that any `@bunyaan` plugin installs and operates correctly in an external, isolated Payload CMS application:

### Step 1: Pack the Plugin
```bash
cd plugins/marketing
pnpm pack
# Generates bunyaan-payload-marketing-1.0.0.tgz
```

### Step 2: Install the Tarball Externally
```bash
cd /path/to/my-external-payload-app
pnpm add /path/to/ASAS-Template/plugins/marketing/bunyaan-payload-marketing-1.0.0.tgz
```

### Step 3: Register in External `payload.config.ts`
```typescript
import { marketingPlugin } from '@bunyaan/payload-marketing'

export default buildConfig({
  // ...
  plugins: [
    marketingPlugin(),
  ],
})
```

---

← [Back to Documentation](./README.md)
