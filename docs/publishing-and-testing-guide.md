← [Back to Documentation](./README.md)

---

# Publishing & Testing Guide for @bunyaan Plugins

> Complete step-by-step instructions for testing, packaging, and publishing all `@bunyaan/*` Payload CMS plugins to the npm registry—both all at once and individually.

---

## 1. Overview of @bunyaan Plugins

The workspace maintains 7 modular, production-ready plugins published under the **`@bunyaan`** npm organization scope:

| Plugin Name | Directory | Description | Target Registry |
| :--- | :--- | :--- | :--- |
| **`@bunyaan/asaas`** | `plugins/asaas` | Unified core platform plugin (Accounts, Essentials, Theme, Providers, Payments, etc.) | npm Public Registry |
| **`@bunyaan/payload-categorization`** | `plugins/categorization` | Hierarchical category management & tree relationship field | npm Public Registry |
| **`@bunyaan/payload-frontend-editor`** | `plugins/frontend-editor` | Live in-page visual inline editing toolbar & components | npm Public Registry |
| **`@bunyaan/payload-gamifications`** | `plugins/gamification` | Points engine, badge progression milestones, activity tracking & progress | npm Public Registry |
| **`@bunyaan/payload-social`** | `plugins/social` | Social, Community, Discussions, Messaging, Likes & Reviews for Payload CMS | npm Public Registry |
| **`@bunyaan/payload-marketing`** | `plugins/marketing` | Newsletters, subscribers, countdown timers, announcements & marketing blocks | npm Public Registry |
| **`@bunyaan/payload-realtime`** | `plugins/realtime` | Real-time push, in-app drawer, WebSockets & Twilio SMS notifications | npm Public Registry |

> [!NOTE]
> **npm Package Naming Rule**: The npm registry strictly enforces lowercase characters for all package names (per the `validate-npm-package-name` specification). All 7 packages in the Bunyaan suite strictly adhere to lowercase names. Publishing uppercase characters will cause npm to reject the publish with `HTTP 400 Bad Request`.

---

## 2. Prerequisites & npm Authentication

### 1. npm Account & Organization Access
Ensure you have an account on [npmjs.com](https://www.npmjs.com) and have permissions to publish under the `@bunyaan` organization.

### 2. Login via Terminal
Log in to npm on your development machine:
```bash
npm login
```
Verify the authenticated user:
```bash
npm whoami
```

### 3. Public Access Configuration
Scoped packages (prefixed with `@<scope>/`) are published as **private** by default on npm unless specified as **public**.
All 7 plugins in this repository are already pre-configured in their respective `package.json` with:
```json
"publishConfig": {
  "access": "public"
}
```
This ensures safe publication without accidentally triggering private package billing errors.

---

## 3. Publishing All Plugins to npm at Once

There are two recommended approaches to publish all plugins simultaneously:

### Method A: Automated Release via Changesets (Recommended)

The monorepo uses `@changesets/cli` to manage semantic version bumps and automated changelog generation.

#### Step 1: Create a Changeset
When changes have been made to one or more plugins:
```bash
pnpm changeset
```
- Use the arrow keys and spacebar to select the plugins you want to publish.
- Choose whether the change is a `major`, `minor`, or `patch` bump.
- Enter a concise summary of the changes.

#### Step 2: Version Bump
Apply the changesets to bump package versions and generate changelog entries:
```bash
pnpm changeset version
```
This updates the `version` field in each affected `package.json` and creates or updates `CHANGELOG.md`.

#### Step 3: Build & Publish All Changed Packages
```bash
# Typecheck & verify all plugins
pnpm turbo typecheck

# Publish all version-bumped packages to npm
pnpm changeset publish
```

---

### Method B: Direct Batch Publish using pnpm Filter

If you need to publish all plugins in one command without creating changesets:

#### 1. Dry Run (Recommended First Step)
Simulate the publish process across all plugin directories to catch any missing files or metadata issues:
```bash
pnpm --filter "./plugins/*" publish --dry-run
```

#### 2. Publish All Plugins
Run the batch publish command across all 7 plugins:
```bash
pnpm --filter "./plugins/*" publish --access public --no-git-checks
```

---

## 4. Publishing Plugins Individually

You can publish any plugin individually either using `pnpm --filter` from the root or by navigating into the plugin directory.

### Option A: Using `pnpm --filter` from Workspace Root (Fastest)

#### 1. `@bunyaan/asaas`
```bash
pnpm --filter @bunyaan/asaas publish --access public
```

#### 2. `@bunyaan/payload-categorization`
```bash
pnpm --filter @bunyaan/payload-categorization publish --access public
```

#### 3. `@bunyaan/payload-frontend-editor`
```bash
pnpm --filter @bunyaan/payload-frontend-editor publish --access public
```

#### 4. `@bunyaan/payload-gamifications`
```bash
pnpm --filter @bunyaan/payload-gamifications publish --access public
```

#### 5. `@bunyaan/payload-social`
```bash
pnpm --filter @bunyaan/payload-social publish --access public
```

#### 6. `@bunyaan/payload-marketing`
```bash
pnpm --filter @bunyaan/payload-marketing publish --access public
```

#### 7. `@bunyaan/payload-realtime`
```bash
pnpm --filter @bunyaan/payload-realtime publish --access public
```

---

### Option B: Publishing from Inside the Plugin Directory

Navigate directly into the plugin directory and publish with npm:

```bash
# Example: Publishing @bunyaan/payload-marketing
cd plugins/marketing

# Optional: Run dry-run to preview tarball contents
npm publish --dry-run

# Publish to npm
npm publish --access public
```

---

## 5. Local Development & Testing

### 1. Testing Inside the Monorepo Demo App (`dev/asaas-demo`)

The demo app at `dev/asaas-demo` consumes all 7 `@bunyaan` plugins via pnpm workspace protocol:
```json
{
  "dependencies": {
    "@bunyaan/asaas": "workspace:*",
    "@bunyaan/payload-categorization": "workspace:*",
    "@bunyaan/payload-frontend-editor": "workspace:*",
    "@bunyaan/payload-gamifications": "workspace:*",
    "@bunyaan/payload-social": "workspace:*",
    "@bunyaan/payload-marketing": "workspace:*",
    "@bunyaan/payload-realtime": "workspace:*"
  }
}
```

#### Start the Dev Server
```bash
# Start Next.js + Payload CMS demo app
pnpm --filter @asaas/asaas-demo dev
```
- **Demo Frontend**: [http://localhost:3030](http://localhost:3030)
- **Payload Admin**: [http://localhost:3030/admin](http://localhost:3030/admin)

Any changes made to source files inside `plugins/*/src/` will hot-reload immediately in the demo application thanks to Next.js `transpilePackages`.

---

### 2. Testing in an External Application via Tarball (`pnpm pack`)

To test a plugin in an external, independent Payload CMS project before publishing to npm:

#### Step 1: Pack the plugin into a `.tgz` archive
```bash
cd plugins/marketing
pnpm pack
# Creates bunyaan-payload-marketing-1.0.0.tgz
```

#### Step 2: Install the tarball in your external project
```bash
cd /path/to/my-external-payload-app
pnpm add /path/to/plugins/marketing/bunyaan-payload-marketing-1.0.0.tgz
```

#### Step 3: Register and use in `payload.config.ts`
```ts
import { marketingPlugin } from '@bunyaan/payload-marketing'

export default buildConfig({
  // ...
  plugins: [
    marketingPlugin(),
  ],
})
```

---

## 6. Pre-Publish Checklist & Verification

Before publishing to npm, verify the following checklist:

1. **Type Checking**:
   ```bash
   pnpm turbo typecheck
   ```
2. **Import Map Regeneration** (if admin components changed):
   ```bash
   pnpm --filter @asaas/asaas-demo generate:importmap
   ```
3. **Payload CMS Import Map Strings**:
   Ensure any admin component reference strings in collection configs or field builders match the published package name (e.g. `'@bunyaan/payload-categorization/admin/CategorySelectField#CategorySelectField'`).
4. **Version Increment**:
   Ensure `version` in `package.json` is bumped and does not conflict with an already published version on npm.
5. **Clean Working Tree**:
   Ensure there are no untracked or uncommitted changes when running changeset releases.

---

← [Back to Documentation](./README.md)
