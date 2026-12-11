# Engineering Backlog & Implementation Roadmap — `@bunyaan/payload-social`

> **Last updated:** December 2026 · **Ecosystem Roadmap:** [`plugins/asaas/TODO.md`](../asaas/TODO.md)
>
> **Current state:** `@bunyaan/payload-social` (`v1.0.0`, review commit `85cd87a7`) is production-ready for likes, dislikes, favourites, star ratings, moderated reviews, threaded review replies, shares, testimonials, GDPR user export/erasure (`GET /api/social/export`, `cascadeDeleteUserInteractions`), `social-settings` global, rate-limited endpoints (`rateLimit.ts`), MongoDB atomic `$inc` & aggregation pipelines, AI review tools (`socialAITools`), client UI components, and `@bunyaan/asaas/social` integration. _(Note: Discussion groups, direct messaging, live chat, automated tests, and `package.json` `"./rsc"` cleanup are remaining work.)_

---

## Roadmap Overview

| Milestone                                       | Scope & Domain                                                                                                   | Status                | Priority |
| :---------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- | :-------------------- | :------- |
| **Build & Distribution**                        | `tsup`, `package.json` (`src` dev / `dist` publish exports), `.npmignore` _(fix stale `./rsc` entry)_            | ✅ **Done** _(1 fix)_ | P0       |
| **Collection Factories & Settings**             | 7 collection factories (`SanitizedSocialConfig`) + `social-settings` global                                      | ✅ **Done**           | P0       |
| **Aggregates, Hooks & Security**                | MongoDB `$inc` & aggregate pipelines, `rateLimit.ts`, `sanitizeText.ts`, GDPR export/cascade                     | ✅ **Done**           | P0       |
| **Endpoints, UI, Admin & AI**                   | 18–21 `/social/*` endpoints, 12 client components, `SocialStatusWidget`, `ReviewModerationView`, `socialAITools` | ✅ **Done**           | P1       |
| **Asaas Integration**                           | `@bunyaan/asaas/social` barrel, `defineSocialCollection`, docs & README                                          | ✅ **Done**           | P1       |
| **P1 — Slug Customization & Package Fixes**     | De-hardcode `ReviewModerationView` & `ai/tools.ts`, fix `./rsc` export, i18n `adminGroup`, README sync           | 🔲 **Next**           | P1       |
| **P1 — Interactions, Admin Export & Analytics** | Multi-reactions (`ReactionPicker`), admin CSV/JSON review export (`ExportButton`), `SocialAnalyticsWidget`       | 🔲 Todo               | P1       |
| **P1 — SSE Updates & AI Moderation Hook**       | Live `/social/stream` SSE updates, automated review toxicity/sentiment hook                                      | 🔲 Todo               | P1       |
| **P2 — Social Graph & Community Feeds**         | `social-follows`, `social-friendships`, `social-posts`, multi-stream cursor feeds                                | 🔲 Todo               | P2       |
| **P2 — Discussion Groups & Comments**           | `discussion-groups`, `group-memberships`, `social-comments` (`@mentions`)                                        | 🔲 Todo               | P2       |
| **P3 — Live Messaging & Optimistic Bus**        | 1-on-1 & group live text chats (`realtime`)                                                                      | 🔲 Todo               | P3       |
| **P3 — Testing Suite**                          | Vitest unit/integration suite (`tests/`) — zero tests in `plugins/social` yet                                    | 🔲 Todo               | P3       |

---

## ✅ Completed Work

### Build & Distribution (P0)

- `tsup.config.ts` — dual server/client build with `'use client'` banner injection and CSS module types (`src/declarations.d.ts`)
- `package.json`: root `exports` map entry points to `./src/...`; `publishConfig.exports` map them to `./dist/...`
- `.npmignore` excluding source, tooling, and docs

### Collections, Settings, Aggregates & Hardening (P0/P1)

- **7 Factory Collections** (`src/collections/`): `likes`, optional `dislikes`, `favourites`, `reviews`, optional `replies`, optional `shares`, `testimonials` (`collectionSlugs` & `adminGroup` configurable)
- **`social-settings` Global** (`src/globals/SocialSettings.ts`) + `SocialSettingsCache.ts` (30s cache) + `statusCache.ts` (5s client dedup cache)
- **Aggregates & Hooks** (`src/fields/aggregateFields.ts`, `src/hooks/`): `recalculateAggregates.ts` (MongoDB aggregation pipeline + `select: { score: true }` fallback), `atomicUpdate.ts` (MongoDB `$inc` + fallback), `recalculateRepliesCount.ts`, `preserveSocialAggregates.ts`, `cascadeDelete.ts`, `enforceUser.ts`, `enforceUniqueness.ts`, `validateScore.ts`, `validateTarget.ts`, `validateReviewMedia.ts` _(note: `src/fields/joinFields.ts` `createJoinFields` is currently stubbed to `return []`)_
- **GDPR & Security**:
  - `GET /api/social/export` (`src/endpoints/export.ts`): authenticated user GDPR self-service JSON data export
  - `cascadeDeleteUserInteractions.ts`: removes user interactions on user deletion
  - `rateLimit.ts` (`30/min` like/dislike/favourite/share, `20/min` reply, `10/min` review), `sanitizeText.ts` (`stripHtml`), `resolveFeatureAccess.ts`

### Endpoints, Client Components, Admin Views, AI & Asaas (P1)

- **REST Endpoints** (`src/endpoints/`): `/social/like`, `/dislike`, `/favourite`, `/review`, `/reply`, `/share`, `/shares-count`, `/status`, `/interactions`, `/distribution`, `/user-favourites`, `/likes-count`, `/likes-users`, `/dislikes-count`, `/dislikes-users`, `/user-reviews`, `/testimonials`, `/testimonials/submit`, `/export`
- **Client Components (`src/exports/client.ts`)**: `ComposeReply`, `ComposeReview`, `Favourite`, `LikeDislike`, `Rating`, `RatingSummary`, `ReplyCard`, `ReviewCard`, `ReviewsSection`, `Share`, `TestimonialForm`, `Testimonials`
- **Admin & AI**: `SocialStatusWidget` (`StatusWidget`), `ReviewModerationView` (`/social-moderation`), `socialAITools` (`src/ai/tools.ts`: `social_summarizeReviews`, `social_draftReviewReply`, `social_flagReview`)
- **Asaas Integration**: `@bunyaan/asaas/social` barrel, `defineSocialCollection`, `docs/asaas-integration.md`

---

## 🔲 P1 — Package Fixes, Slug Customization Consistency & UX

### 1. Package Exports, Hardcoded Slugs & Doc Hygiene

- **Location**: `plugins/social/package.json`, `src/admin/ReviewModerationView.tsx`, `src/ai/tools.ts`, `src/types.ts`, `plugins/social/README.md`

_(Note: `src/endpoints/_.ts`, `src/hooks/_.ts`, and `reviews.ts`already use`sanitized.collectionSlugs._`; the remaining gaps below need cleanup.)\*

- [ ] **Fix Stale `"./rsc"` Export in `package.json`**: remove missing `./src/exports/rsc.ts` / `./dist/exports/rsc.js` entry (or implement/build `src/exports/rsc.ts` in `tsup.config.ts`).
- [ ] **De-Hardcode `ReviewModerationView.tsx`**: pass configured `collectionSlugs` instead of hardcoded `/api/social-reviews`, `/api/social-replies`, `/api/social-likes`, `/api/social-dislikes`, `/api/social-favourites`.
- [ ] **Fix Slug Typo in `src/ai/tools.ts`**: `social_summarizeReviews`, `social_draftReviewReply`, and `social_flagReview` currently query `'social-ratings'` / `'social-review-replies'` instead of configured `collectionSlugs.reviews` / `collectionSlugs.replies`.
- [ ] **Add `sharesCount` to `SocialStatusWidget`**: currently renders likes/dislikes/favourites/ratings/reviews only.
- [ ] **Decide on `createJoinFields()` (`src/fields/joinFields.ts`)**: either implement clean join fields using `config.collectionSlugs` or remove the empty stub.
- [ ] **Admin Group i18n (`adminGroup`)**: extend `SocialPluginConfig.adminGroup` from `string` to `string | { en: string; ar: string }` resolved in `sanitizePluginConfig`.
- [ ] **Sync `README.md`**: update line 7 in `plugins/social/README.md` so it does not claim unimplemented features (direct messaging, live chat, discussion groups) already ship.

### 2. Multi-Reactions, Admin Review Export, Analytics, SSE & AI Moderation

- [ ] **Custom Emoji & Multi-Reaction System** (`reactionTypes`, `social-likes.reactionType`, `<ReactionPicker />`, aggregate `reactions` map).
- [ ] **Admin Review CSV/JSON Export & `<ExportButton />`**: extend export beyond user GDPR JSON (`GET /api/social/export`) to support admin-only `?collection=&format=csv|json` review exports with an action button in `ReviewModerationView` (keeping GDPR user export intact).
- [ ] **Admin Analytics Dashboard** (`GET /api/social/analytics`, `<SocialAnalyticsWidget />`): 30-day engagement velocity, top liked/reviewed items, star rating distribution.
- [ ] **Real-Time Live Interaction Updates (SSE)** (`GET /api/social/stream`, `useRealtimeSocialStatus` hook).
- [ ] **Automated AI Spam & Sentiment Hook** (`src/hooks/moderationHooks.ts`): auto-flag reviews above toxicity threshold and store `sentimentScore`.

---

## 🔲 P2 — Social Graph, Community Feeds, Groups & Comments

- [ ] **Social Graph (`social-follows`, `social-friendships`)**: `POST/DELETE /api/social/follow`, `POST /api/social/friendship/{request,accept,decline,block}`, `GET /api/social/friends`, `followersCount` / `followingCount`, `useFollow(userId)` hook.
- [ ] **Community Posts & Feeds (`social-posts`, `src/services/feed.service.ts`)**: author/group/visibility posts with Lexical + media, `<SocialPost />`, `<PostComposer />`, `<SocialFeed />`, and `GET /api/social/feed?stream=home|following|friends|groups|discovery` cursor pagination.
- [ ] **Discussion Groups (`discussion-groups`, `group-memberships`)**: public/private/secret spaces, moderator roles, `createGroupAction`, `joinGroupAction`, `reviewMembershipRequestAction`, `pinGroupPostAction`.
- [ ] **Threaded Comments (`social-comments`)**: nested target comments (distinct from `social-replies` on reviews), `@username` mention parser + `@bunyaan/payload-realtime` alerts, unified moderation queue.

---

## 🔲 P3 — Live Messaging & Optimistic Bus

- [ ] **1-on-1 Live Text Messaging** _(depends on [`@bunyaan/payload-realtime`](../realtime/TODO.md))_: `conversations` (`direct`) and `messages` collections (attachments, read receipts, soft deletes), `<DirectMessagingInbox />`, `chat:conversation_{id}` realtime channel, typing indicators, and 20s presence heartbeat (`useLiveChat`).
- [ ] **Group Live Text Chats** _(depends on [`@bunyaan/payload-realtime`](../realtime/TODO.md))_: multi-participant `group` conversations bridged with `discussion-groups`, role-scoped chat channels, unread counters, and instant message delivery.
- [ ] **Optimistic UI Hook (`useSocialAction`)**: instant optimistic state updates with rollback toast + realtime social milestone events.

---

## 🔲 P3 — Testing Suite

### 3. Scope Isolation & Coverage

- **Location**: `plugins/social/src/__tests__/` _(no `vitest` config or tests in `plugins/social` currently)_

- [ ] Add `vitest` configuration and `test` script to `package.json`.
- [ ] Unit: `recalculateAggregates` like/unlike/re-like cycles, `cascadeDelete`, `cascadeDeleteUserInteractions`, `enforceUniqueness`, `validateScore`, `sanitizeText`, `rateLimit`.
- [ ] Integration: custom `collectionSlugs` end-to-end persistence, GDPR `GET /api/social/export`, review submit -> moderation approval flow, future social graph/feed privacy & DM chat.
- [ ] Zero host imports: verify module boundary isolation.
