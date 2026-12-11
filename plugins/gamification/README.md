# @bunyaan/payload-gamifications

[![npm version](https://img.shields.io/npm/v/@bunyaan/payload-gamifications.svg)](https://www.npmjs.com/package/@bunyaan/payload-gamifications)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Payload CMS 3.x](https://img.shields.io/badge/Payload%20CMS-3.x-blue.svg)](https://payloadcms.com)

A complete gamification, badge progression, user activity tracking, and XP engine for **Payload CMS 3.x** and **Next.js 16 (App Router)**.

Reward users for engagement — daily logins, social shares, button clicks, donations, course completions, or any custom activity — with automated badge unlocks, progress tracking, and customisable reward notifications.

---

## Table of Contents

1. [Features](#features)
2. [Installation](#installation)
3. [Quick Start](#quick-start)
4. [Collections & Globals](#collections--globals)
5. [Plugin Options Reference](#plugin-options-reference)
6. [Activity Keys](#activity-keys)
7. [Triggering Activities](#triggering-activities)
   - [Client — Event Bus](#option-a-client-side-event-bus)
   - [Client — Built-in Listeners](#option-b-built-in-react-listeners)
   - [Server — Server Actions](#option-c-server-actions)
   - [Server — Direct Engine Call](#option-d-direct-engine-call-hooks--route-handlers)
8. [REST API Endpoints](#rest-api-endpoints)
9. [Server Utilities](#server-utilities)
10. [Reading Plugin Config at Runtime](#reading-plugin-config-at-runtime)
11. [Collection Factories & Subpath Exports](#collection-factories)
12. [Documentation](#documentation)
13. [License](#license)

---

## Features

- 🏆 **Rule-Based Badges** — define criteria in the Admin panel: count, sum, streak, unique count, or top-rank aggregation over any activity key and time window.
- ⚡ **Dual Event Triggering** — client-side `dispatch()` event bus _and_ server-side `registerGamificationActivityAction()` / `GamificationEngine.registerEvent()`.
- 📊 **Progress Engine** — automatically calculates per-user progress percentage towards each badge and marks achievement when the operator condition is met.
- 🎨 **Drop-in UI Component** — `<GamificationProgress />` renders the user's badge showcase, progress bars, and activity stats with zero configuration.
- 🎧 **Zero-Boilerplate Listeners** — `useDailyLoginListener()`, `useShareContentListener()`, `useButtonClickListener()` mount in your layout and handle deduplication server-side.
- 🛡️ **Fraud Guard** — the share-content action verifies a matching record in the shares collection and prevents double-counting the same URL per user.
- 🔒 **Serverless-Safe Config** — resolved options are stored in `payload.config.custom` at build time; no module-level mutable state that could bleed between requests.

---

## Installation

```bash
pnpm add @bunyaan/payload-gamifications lucide-react react-icons
```

---

## Quick Start

### 1. Register the plugin

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { gamificationPlugin } from '@bunyaan/payload-gamifications'

export default buildConfig({
  plugins: [
    gamificationPlugin({
      isAdmin: (user) => user?.role === 'admin',
      isEditor: (user) => ['admin', 'editor'].includes(user?.role as string),
    }),
  ],
})
```

This injects four collections and two REST endpoints into your Payload config. See [Collections & Globals](#collections--globals) for the full list.

### 2. Mount listeners in your frontend layout

```tsx
// app/(frontend)/layout.tsx  (or any persistent client component)
'use client'

import {
  useDailyLoginListener,
  useShareContentListener,
  useButtonClickListener,
} from '@bunyaan/payload-gamifications/client'

export function GamificationListeners() {
  useDailyLoginListener() // credits daily_login once per UTC day
  useShareContentListener() // credits share_content, verifies via shares collection
  useButtonClickListener() // credits button_click on every dispatch(['button_click'])
  return null
}
```

### 3. Display a user's progress

```tsx
'use client'

import { GamificationProgress } from '@bunyaan/payload-gamifications/client'

export default function Dashboard() {
  return <GamificationProgress />
}
```

---

## Collections & Globals

Four collections are injected automatically (each can be disabled via `options.collections`):

| Slug                  | Purpose                                                                             |
| --------------------- | ----------------------------------------------------------------------------------- |
| `badges`              | Badge definitions — activity key, action type, operator, target value, period, icon |
| `badge-media`         | Uploaded badge icons (SVG / PNG / WebP, max 2 MB)                                   |
| `user-activity-logs`  | Immutable audit log of every user activity event                                    |
| `user-badge-progress` | Per-user progress snapshot for each badge (current value, %, achieved flag)         |

Two REST endpoints are injected (each can be disabled via `options.endpoints`):

| Method | Path                             | Description                                         |
| ------ | -------------------------------- | --------------------------------------------------- |
| `POST` | `/api/gamification/register`     | Register an activity event for a user               |
| `GET`  | `/api/gamification/user/:userId` | Fetch a user's badges, progress, and activity stats |

---

## Plugin Options Reference

```typescript
interface GamificationPluginOptions {
  /**
   * Set true to disable the plugin entirely and skip all collection/endpoint injection.
   * @default false
   */
  disabled?: boolean

  /**
   * Bunyaan licence key (reserved for future Pro-tier features).
   */
  licenseKey?: string

  /**
   * Slug of the collection that holds user documents.
   *
   * Controls the `relationTo` on both `user-activity-logs.user` and
   * `user-badge-progress.user`. Change this if your project uses a slug
   * other than `'users'` for authenticated accounts.
   *
   * @default 'users'
   */
  usersCollection?: string

  /**
   * Slug of the collection where share events are recorded.
   *
   * The `handleShareContentActivityAction` server action queries this
   * collection to verify a share exists before crediting the user.
   *
   * @default 'social-shares'
   */
  sharesCollectionSlug?: string

  /**
   * Custom admin-role predicate.
   *
   * Called with the Payload user object on every access-control check.
   * Omit to use the built-in check: `user.role === 'admin'` or
   * `user.roles.includes('admin')`.
   */
  isAdmin?: (user: { role?: unknown; roles?: unknown } | null | undefined) => boolean

  /**
   * Custom editor-role predicate.
   *
   * Omit to use the built-in check: `user.role === 'editor'` or
   * `user.roles.includes('editor')`.
   */
  isEditor?: (user: { role?: unknown; roles?: unknown } | null | undefined) => boolean

  /**
   * Toggle individual collections on or off.
   *
   * All four are enabled by default. Set a key to `false` to skip injecting
   * that collection (useful when you manage it manually or it conflicts with
   * an existing collection in your config).
   *
   * @default { badges: true, badgeMedia: true, userActivityLogs: true, userBadgeProgress: true }
   */
  collections?: {
    badges?: boolean
    badgeMedia?: boolean
    userActivityLogs?: boolean
    userBadgeProgress?: boolean
  }

  /**
   * Toggle individual REST endpoints on or off.
   *
   * @default { register: true, user: true }
   */
  endpoints?: {
    /** POST /api/gamification/register */
    register?: boolean
    /** GET  /api/gamification/user/:userId */
    user?: boolean
  }
}
```

All string options (`usersCollection`, `sharesCollectionSlug`) and function options (`isAdmin`, `isEditor`) are validated at startup — an invalid type throws an error with a descriptive message rather than silently falling back.

---

## Activity Keys

Seven activity keys ship pre-configured:

| Key                | Description                                                         |
| ------------------ | ------------------------------------------------------------------- |
| `daily_login`      | Awarded once per UTC calendar day when an authenticated user visits |
| `button_click`     | Generic interaction event — dispatch from any CTA                   |
| `share_content`    | Social/link sharing — server-verified against the shares collection |
| `donation`         | Financial contribution                                              |
| `course_completed` | Educational milestone completion                                    |
| `user_referral`    | New user invited by referral                                        |
| `top_rank`         | Leaderboard standing achievement                                    |

You can pass **any arbitrary string** as an activity key — the engine will process it as long as an enabled badge is configured for that key.

---

## Triggering Activities

### Option A: Client-side Event Bus

`dispatch()` fires events from any client component. Registered listeners call the matching server action automatically.

```tsx
'use client'

import { dispatch } from '@bunyaan/payload-gamifications/client'

export function ShareButton({ url }: { url: string }) {
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(url)
        dispatch(['share_content'], { url, platform: 'clipboard' })
      }}
    >
      Share
    </button>
  )
}
```

### Option B: Built-in React Listeners

Mount once — typically in your root layout — to handle standard activity events automatically:

```tsx
'use client'

import {
  useDailyLoginListener,
  useShareContentListener,
  useButtonClickListener,
  useActivityListener,
} from '@bunyaan/payload-gamifications/client'

export function GamificationListeners() {
  useDailyLoginListener()
  useShareContentListener()
  useButtonClickListener()

  // Custom listener for any activity key:
  useActivityListener('course_completed', async ({ metadata }) => {
    // called whenever dispatch(['course_completed'], metadata) fires
  })

  return null
}
```

### Option C: Server Actions

Call directly inside any Next.js Server Action:

```typescript
'use server'

import { registerGamificationActivityAction } from '@bunyaan/payload-gamifications'

export async function completeCourseAction(courseId: string) {
  const result = await registerGamificationActivityAction({
    activity: 'course_completed',
    metadata: { courseId },
    value: 1,
  })

  if (result.newlyAchievedBadges?.length) {
    console.log('Newly unlocked:', result.newlyAchievedBadges)
  }

  return result
}
```

### Option D: Direct Engine Call (hooks / route handlers)

Use `GamificationEngine.registerEvent()` anywhere you have a Payload instance:

```typescript
import { GamificationEngine } from '@bunyaan/payload-gamifications'

// Inside a Payload afterChange hook or custom endpoint:
await GamificationEngine.registerEvent({
  userId: req.user.id as string,
  activityKey: 'donation',
  value: 1,
  metadata: { amount: order.total, currency: 'USD' },
  payload: req.payload,
})
```

---

## REST API Endpoints

### `POST /api/gamification/register`

Registers an activity event for a user. Requires authentication.

**Request body:**

```json
{
  "userId": "abc123",
  "activityKey": "button_click",
  "value": 1,
  "metadata": { "buttonId": "hero-cta" }
}
```

Non-admin users can only register events for their own `userId` — the server silently overrides `userId` with `req.user.id` for non-admins.

**Response:**

```json
{
  "success": true,
  "rulesEvaluated": 3,
  "newlyAchievedBadges": [{ "id": "...", "name": "Click Champion", "levelName": "Bronze" }],
  "badgeProgress": [{ "id": "...", "badgeId": "...", "progressPercentage": 100, "achieved": true }]
}
```

### `GET /api/gamification/user/:userId`

Returns badge progress and activity stats for a user. Users can only fetch their own data; admins can fetch any user.

**Response:**

```json
{
  "success": true,
  "userId": "abc123",
  "badges": [
    /* achieved UserBadgeProgress docs with populated badge */
  ],
  "progress": [
    /* all active UserBadgeProgress docs */
  ],
  "activityStats": {
    "daily_login": { "count": 14, "sum": 14 },
    "share_content": { "count": 3, "sum": 3 }
  }
}
```

---

## Server Utilities

Import from `@bunyaan/payload-gamifications` in any server context:

```typescript
import {
  getUserGamificationProfile,
  getOrCreateUserProfile,
  getUsersCollectionSlug,
} from '@bunyaan/payload-gamifications'
```

### `getUserGamificationProfile({ userId, payload, autoCreate? })`

Returns a `UserGamificationProfile` summary aggregated from `user-badge-progress` and `user-activity-logs`.

- Returns `null` when the user has no records **and** `autoCreate` is `false` (the default).
- Returns an empty profile (zero badges, zero activity) when `autoCreate` is `true`.

```typescript
const profile = await getUserGamificationProfile({ userId, payload })
// null if user has never triggered an activity

const profile = await getUserGamificationProfile({ userId, payload, autoCreate: true })
// always a valid object
```

### `getOrCreateUserProfile({ userId, payload })`

Convenience alias for `getUserGamificationProfile({ ..., autoCreate: true })`. Always returns a non-null `UserGamificationProfile`.

```typescript
const { earnedBadges, inProgressBadges, activityStats, totalActivityCount } =
  await getOrCreateUserProfile({ userId, payload })
```

### `getUsersCollectionSlug(payload)`

Returns the configured `usersCollection` slug read safely from `payload.config.custom`.

```typescript
const usersSlug = getUsersCollectionSlug(payload) // 'users' (or custom value)
```

### `UserGamificationProfile` shape

```typescript
interface UserGamificationProfile {
  userId: string
  earnedBadges: UserBadgeProgress[] // achieved === true
  inProgressBadges: UserBadgeProgress[] // achieved === false, badge enabled
  activityStats: Record<
    string,
    {
      count: number // total log entries for this activity key
      totalValue: number // sum of all value fields
    }
  >
  totalActivityCount: number
}
```

---

## Reading Plugin Config at Runtime

All resolved options are stored in `payload.config.custom.gamificationPlugin` at build time. Use the safe accessor in any server context:

```typescript
import { getGamificationConfigFromPayload } from '@bunyaan/payload-gamifications'

// Inside a Payload hook, endpoint, or Server Action with access to `payload`:
const { options, usersCollection, roleChecks } = getGamificationConfigFromPayload(payload)

console.log(usersCollection) // 'users'
console.log(options.sharesCollectionSlug) // 'social-shares'
console.log(roleChecks.isAdmin(req.user)) // true / false
```

Other helpers exported from the same package:

| Helper                                        | Returns                                  |
| --------------------------------------------- | ---------------------------------------- |
| `getRoleChecksFromPayload(payload)`           | `{ isAdmin, isEditor }` predicates       |
| `getSharesCollectionSlugFromPayload(payload)` | configured `sharesCollectionSlug` string |
| `getUsersCollectionSlugFromPayload(payload)`  | configured `usersCollection` string      |

---

## Collection Factories

When you need the `CollectionConfig` objects for `user-activity-logs` or `user-badge-progress` — for example to inspect the schema, extend fields, or pass to a test harness — use the factory functions instead of the static exports:

```typescript
import {
  createUserActivityLogsCollection,
  createUserBadgeProgressCollection,
} from '@bunyaan/payload-gamifications'

// Static exports (always use 'users' as relationship target):
import { UserActivityLogs, UserBadgeProgress } from '@bunyaan/payload-gamifications'

// Factory exports (pass any collection slug):
const UserActivityLogs = createUserActivityLogsCollection('customers')
const UserBadgeProgress = createUserBadgeProgressCollection('customers')
```

### Peer Dependencies & Subpath Exports

- **Peer Dependencies**: `payload@^3.93.0`, `@payloadcms/ui@^3.93.0`, `next@^16.4.2`, `react@^19.3.1`, `react-dom@^19.3.1`
- **Exports**:
  - `@bunyaan/payload-gamifications` — `gamificationPlugin`, `GamificationEngine`, `activityKeys`, `getUserGamificationProfile`, `getGamificationConfigFromPayload`, collection factories, and types
  - `@bunyaan/payload-gamifications/client` — client utilities, `dispatch()`, and `<GamificationProgress />`
  - `@bunyaan/payload-gamifications/listeners` — drop-in React activity listeners
  - `@bunyaan/payload-gamifications/actions` — `registerGamificationActivityAction()` server action
  - `@bunyaan/payload-gamifications/components/GamificationProgress` — standalone badge & XP progress widget

---

## Documentation

Full documentation for the gamification engine, rules, and user progress tracking is available in the central documentation repository:

- 📖 **[Master Documentation Index](../../packages/create-asaas-app/template/docs/index.md)**
- 🏆 **[5.2 Gamification & Achievement Engine Guide](../../packages/create-asaas-app/template/docs/5.2-gamification-system.md)**
- 🏛️ **[1.1 Platform Architecture Overview](../../packages/create-asaas-app/template/docs/1.1-architecture.md)**

---

## License

MIT © [Bunyaan](https://github.com/levantX)
