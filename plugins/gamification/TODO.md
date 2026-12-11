# Engineering Backlog & Implementation Roadmap — `@bunyaan/payload-gamifications`

> **Last updated:** December 2026 · **Ecosystem Roadmap:** [`plugins/asaas/TODO.md`](../asaas/TODO.md)
>
> **Current state:** `@bunyaan/payload-gamifications` (`v1.0.0`) is production-ready for badge criteria rules, XP/count/sum/streak/unique-count/top-rank evaluation, atomic activity deduplication (`dedupeKey`), user badge progress, rate-limited endpoints (`/gamification/register`, `/gamification/user/:userId`), client React listeners & `<GamificationProgress />`, AI badge rule tools (`gamificationAITools`), and eCommerce/booking activity triggers in `@bunyaan/asaas` (commit `df36e555`).

---

## Roadmap Overview

| Milestone | Scope & Domain | Status | Priority |
| :--- | :--- | :--- | :--- |
| **Build & Distribution** | `tsup`, `package.json` (`src` dev / `dist` publish exports), `.npmignore` | ✅ **Done** | P0 |
| **Core Engine & Collections** | `badges`, `badge-media`, `user-badge-progress`, `user-activity-logs`, `GamificationEngine` | ✅ **Done** | P0 |
| **Deduplication, Indexes & Targets** | `dedupeKey`, `[user, activityKey, createdAt]` & `[activityKey, createdAt]` indexes, `targetCollections` | ✅ **Done** | P0 |
| **REST Endpoints, Actions & UI** | `/gamification/register` (rate-limited), `/gamification/user/:userId`, React listeners, `<GamificationProgress />` | ✅ **Done** | P1 |
| **Asaas eCommerce, Booking & AI** | **11** activity keys (`order_placed`, `service_booked`, etc.), `gamificationAITools`, `isAdmin`/`isEditor` | ✅ **Done** | P1 |
| **P1 — Leaderboards** | Multi-period, multi-scope rankings with caching & `<LeaderboardWidget />` | 🔲 **Next** | P1 |
| **P1 — Challenges & Quests** | Time-bounded quests (`gamification-challenges`) with rewards & countdown UI | 🔲 Todo | P1 |
| **P1 — Competitions** | Platform-run tournaments (`gamification-competitions`) with prize disbursement | 🔲 Todo | P1 |
| **P1 — Peer Challenges** | User-created competitions (`peer-challenges`) with point escrow | 🔲 Todo | P1 |
| **P2 — Standalone Streak Engine** | `user-streaks` collection, freeze tokens & optional point decay cron | 🔲 Todo | P2 |
| **P2 — Loyalty Tiers** | `loyalty-tiers`, `user-tier-status`, `useUserTier` benefit unlocks | 🔲 Todo | P2 |
| **P2 — Referral Event Keys** | `referral_signup`, `referral_first_order`, `affiliate_milestone` | 🔲 Todo | P2 |
| **P2 — Async Event Queue & TTL** | Background queue (`src/engine/queue.ts`) + configurable TTL index on activity logs | 🔲 Todo | P2 |
| **P3 — Plugin Tests & Doc Hygiene** | Local `vitest` suite + sync `README.md` (`7` -> `11` activity keys) & `ai/tools.ts` | 🔲 Todo | P3 |

---

## ✅ Completed Work

### Build & Distribution (P0)

- `tsup.config.ts` with server/client split builds (`index`, `client`, `actions`, `listeners`, `components/GamificationProgress`)
- `package.json`: root `exports` point to `./src/...`; `publishConfig.exports` map all 5 entry points to `./dist/...`
- `.npmignore` and clean `tsup` / `tsc --noEmit` build verified

### Core Collections, Indexes & Engine (P0)

- Factory collections (`src/collections/`):
  - `badges` (`createBadgesCollection(targetCollections)`): duplicate `(activity, actionType, sortOrder, target)` check, `versions: { drafts: true }` (no autosave), async `setImmediate` re-evaluation via MongoDB aggregation or 200-doc paginated fallback, conditional `targetItem` / `targetId` for `product_purchased` & `service_booked`
  - `badge-media`: upload collection (2MB cap)
  - `user-badge-progress`: compound unique index `['user', 'badge']`
  - `user-activity-logs`: immutable log (`update: () => false`) with atomic `dedupeKey` unique index and compound indexes `['user', 'activityKey', 'createdAt']` and `['activityKey', 'createdAt']`
- **11 Built-In Activity Keys** (`src/activityKeys.ts`): `daily_login`, `donation`, `top_rank`, `user_referral`, `course_completed`, `button_click`, `share_content`, `order_placed`, `product_purchased`, `total_purchases`, `service_booked`
- `GamificationEngine` (`src/GamificationEngine.ts`): `registerEvent({ userId, value, activityKey?, activityId?, metadata?, payload? })`, `updateProgress`, `evaluateRules`, MongoDB aggregations (`count`, `sum`, `unique_count`, `top_rank`) + ORM fallbacks, monotonic `achieved`, idempotent `achievedAt`, `sanitizeMetadata` (depth 1, max 10 keys, 64-char keys, 200-char string values)

### Endpoints, Client UI, AI Tools & Asaas Wiring (P1)

- REST Endpoints (`src/endpoints/`):
  - `POST /api/gamification/register`: per-user+IP rate limit (`30/min` via `src/utils/rateLimit.ts`), `activityKey` regex check, `value` clamped `1–100`, non-admin user scoping
  - `GET /api/gamification/user/:userId`: owner/admin gate, `depth: 2`, `activityStats` MongoDB aggregation / 5,000-row fallback, `Cache-Control: private, no-store`
- Server Actions & React Client (`src/actions/`, `src/listeners/`, `src/components/`):
  - `registerGamificationActivityAction`, `handleDailyLoginActivityAction`, `handleShareContentActivityAction`
  - `dispatch`, `useActivityListener`, `useButtonClickListener`, `useDailyLoginListener`, `useShareContentListener`
  - `<GamificationProgress />`, `<BadgeIcon />`, plus `utils/config.ts`, `utils/dates.ts`, `utils/server.ts`
- AI Tools (`src/ai/tools.ts`): `gamificationAITools` (`gamification_proposeBadge`, `gamification_proposeActivityRule`)
- `@bunyaan/asaas` Integration: `isAdmin`/`isEditor` role propagation, `createGamificationHook` (in `plugins/asaas/src/export/plugins/helpers.ts`), automated order triggers (`recordOrderGamification` -> `order_placed`, `total_purchases`, `product_purchased`), and automated reservation triggers (`recordBookingGamification` -> `service_booked`)

---

## 🔲 P1 — Multi-Scope Dynamic Leaderboards

### 1. Leaderboard Engine

- **Location**: `src/collections/Leaderboards.ts`, `src/services/leaderboard.service.ts`, `src/components/LeaderboardWidget.tsx`

#### Implementation Plan:

- [ ] Implement `getLeaderboardRankings({ metric, timeframe, scope, targetId?, page, limit })`:
  - Timeframes: `daily`, `weekly`, `monthly`, `all_time`.
  - Metrics: `xp`, `points`, `badges_count`, `streak_days`.
  - Scopes: `global`, `friends` (`@bunyaan/payload-social`), `group`.
- [ ] Snapshot cache (Redis or LRU, 60s TTL), `GET /api/gamification/leaderboard`, and `useLeaderboard()` React hook.
- [ ] `<LeaderboardWidget />`: top-3 podium, paginated list, sticky current-user rank bar, privacy toggle (`hideFromLeaderboards`), scope tabs.

---

## 🔲 P1 — Time-Based Challenges, Competitions & Peer Challenges

### 2. Challenges System (`src/collections/Challenges.ts`, `src/services/challenges.service.ts`)

- [ ] **`gamification-challenges` & `user-challenge-progress`** collections with `[user, challenge]` unique index.
- [ ] Evaluate active challenges inside `GamificationEngine.registerEvent`, grant rewards, and emit realtime celebrations via `@bunyaan/payload-realtime`.
- [ ] `<ChallengeCard />` (countdown timer, progress bar, reward display) & `<ActiveChallenges />`.

### 3. Platform Competitions (`src/collections/Competitions.ts`, `src/services/competitions.service.ts`)

- [ ] **`gamification-competitions`** collection (`activity_race | leaderboard_points | submission_voting`, prize pools), cached standings (30s TTL), end-of-window prize disbursement cron, `GET /api/gamification/competitions` & `/:slug/standings`.

### 4. Peer Competitions & Point Escrow (`src/collections/PeerChallenges.ts`, `src/services/peerCompetitions.service.ts`)

- [ ] **`peer-challenges` & `peer-challenge-entries`** collections with escrow deduction on creation, `POST /api/gamification/peer-challenge/create`, `/join?code=...`, `GET /api/gamification/peer-challenges`, and winner escrow disbursement.

---

## 🔲 P2 — Streaks, Tiers, Referrals & Async Queue

### 5. Dedicated Streak Tracking & Point Decay (`src/engine/streaks.service.ts`, `src/collections/UserStreaks.ts`)

*(Note: basic consecutive-day/week streak evaluation already works in `GamificationEngine`; dedicated freeze tokens and inactivity decay remain.)*

- [ ] **`user-streaks` Collection**: `currentStreak`, `longestStreak`, `lastActiveDate`, `graceUsedToday`, `freezeTokensAvailable`.
- [ ] Streak freeze token consumption & optional `pointDecay` inactivity cron.

### 6. Loyalty Tiers (`src/collections/Tiers.ts`, `src/services/tiers.service.ts`)

- [ ] **`loyalty-tiers` & `user-tier-status`** collections, tier promotion evaluator on `registerEvent`, `useUserTier(userId)` hook, and avatar tier frame.

### 7. Specific Referral Event Keys (`src/activityKeys.ts`)

*(Note: generic `user_referral` exists; granular marketing funnel keys remain.)*

- [ ] Add `referral_signup`, `referral_first_order`, and `affiliate_milestone` keys integrated with `@bunyaan/payload-marketing`.

### 8. Async Event Queue & Log TTL (`src/engine/queue.ts`)

*(Note: compound indexes `[user, activityKey, createdAt]` & `[activityKey, createdAt]` are **already implemented** in `src/collections/userActivityLogs.ts`.)*

- [x] Compound indexes `['user', 'activityKey', 'createdAt']`, `['activityKey', 'createdAt']`, and unique `['dedupeKey']` on `user-activity-logs`.
- [ ] Async queue (`queue.ts`) for high-volume event ingestion (batches of 50) with sync fallback.
- [ ] Optional TTL index (`365d` configurable) to auto-expire old `user-activity-logs`.

---

## 🔲 P3 — Local Test Suite & Doc/Tool Cleanup

### 9. Package Testing & Hygiene

- **Location**: `plugins/gamification/src/__tests__/`, `plugins/gamification/README.md`, `plugins/gamification/src/ai/tools.ts`

*(Currently Badges creation/drafts regression tests live in `plugins/asaas/src/export/gamifications.test.ts`; `plugins/gamification` itself has no Vitest runner yet.)*

- [ ] Add `vitest` and `test` script to `plugins/gamification/package.json`.
- [ ] Unit tests: rule operators, streak calculation, deduplication (`dedupeKey`), `sanitizeMetadata`, `/gamification/register` rate limiting, and concurrent `registerEvent` safety.
- [ ] Integration tests: `Badges` create/update hooks, eCommerce/booking triggers, future challenges/tiers/leaderboards.
- [ ] Update `plugins/gamification/README.md` line 219 (`Seven activity keys` -> `Eleven activity keys`) and review `gamification_proposeActivityRule` in `src/ai/tools.ts` (currently targets `'activity-rules'` instead of `'badges'`).
