# Engineering Backlog & Implementation Roadmap — `@bunyaan/payload-marketing`

> **Last updated:** December 2026 · **Ecosystem Roadmap:** [`plugins/asaas/TODO.md`](../asaas/TODO.md)
>
> **Current state:** `@bunyaan/payload-marketing` (`v1.0.0`) is production-ready for newsletter subscribers (`subscribers` collection with category subscriptions via `@bunyaan/payload-categorization`), campaign emails, `coupons` collection + atomic discount service & `POST /api/coupons/validate`, GDPR `cookie-consent` global + banner/preferences UI, announcements, countdown timers, AdSense blocks, subscription forms, contact management, AI tools (`marketingAITools`), and security hardening (commit `2004bbb6`: IP rate limits, paginated sends, HTML sanitization, prototype-pollution & SSRF checks).

---

## Roadmap Overview

| Milestone | Scope & Domain | Status | Priority |
| :--- | :--- | :--- | :--- |
| **Build & Distribution** | `tsup` dual build, `package.json` (`src` dev / `dist` publish exports), `.npmignore` | ✅ **Done** | P0 |
| **Subscribers, Campaigns & Unsubscribe** | `subscribers`, `newsletters`, category filtering, HMAC unsubscribe view & backup export | ✅ **Done** | P0 |
| **Coupons & Validation Endpoint** | `coupons` collection, atomic `$inc` usage, `POST /api/coupons/validate` (`10/min` rate limit) | ✅ **Done** | P0 |
| **GDPR Cookie Consent** | `cookie-consent` global, `CookieConsentBanner`, `CookiePreferencesModal`, region/script blockers | ✅ **Done** | P0 |
| **Announcement, Contact, Blocks & AI** | `announcements`, `contact-media`, `SubscriptionBlock`, `AdsenseBlock`, `marketingAITools` | ✅ **Done** | P0 |
| **Security & Review Hardening** | Rate limiting (`rateLimit.ts`), Zod + SSRF (`validateServerUrl`), batch pagination, HTML sanitize | ✅ **Done** | P1 |
| **Asaas Integration** | Role checks propagation, `@bunyaan/asaas/marketing` barrel, `createNotificationHook` in Asaas | ✅ **Done** | P1 |
| **P1 — Full Preference Center & Opt-In** | Dedicated `newsletter-topics`, `/newsletter/preferences`, double opt-in, RFC 8058 headers | 🟡 **Partial** | P1 |
| **P1 — Affiliate Dashboard** | Self-service portal (`affiliate-profiles`), link generator, performance charts | 🔲 **Next** | P1 |
| **P1 — Multi-Level Referrals** | Tiered commission cascade (`affiliate-commissions`), DAG cycle detection | 🔲 Todo | P1 |
| **P2 — Affiliate Payout Pipeline** | `affiliate-payouts`, Stripe Connect / PayPal / Bank Wire / Store Credit | 🔲 Todo | P2 |
| **P2 — Fraud & Velocity Defense** | IP, card fingerprint, disposable email & velocity anomaly detection | 🔲 Todo | P2 |
| **P2 — Drip & Abandoned Cart** | `drip-sequences`, `user-drip-progress`, event-driven email sequences | 🔲 Todo | P2 |
| **P3 — Testing Suite** | Add `vitest` suite covering coupons, newsletter/unsubscribe, SSRF, affiliates & drips | 🔲 Todo | P3 |

---

## ✅ Completed Work

### Build & Distribution (P0)

- `tsup.config.ts` — dual server/client build with `'use client'` banner for React components
- `package.json`: root `exports` point 12 entry points to `./src/...`; `publishConfig.exports` map them to `./dist/...`
- `.npmignore` and clean `tsup` / `tsc --noEmit` build verified

### Subscribers, Campaigns & Category Unsubscribe (P0)

- `subscribers` (`src/collections/subscribers.ts`, `trash: true`) & `newsletters` (`src/collections/newsletters.ts`, `trash: true`) with optional `categoryField({ rootSlug: 'newsletter', hasMany: true })`
- `GET /api/subscribers/backup` admin CSV/JSON backup export
- `subscribeToNewsletter` (`src/actions/newsletters/subscribeToNewsletter.action.ts`): `5/min` IP rate limit, email regex & 254-char validation, immediately activates (`status: 'active'`) with optional category merge
- `sendNewsletterToSubscribers` (`src/actions/newsletters/sendNewsletterToSubscribers.action.ts`): paginated batches (`BATCH_SIZE = 200`), category filtering, HTML sanitization, HMAC-SHA256 unsubscribe URLs, dispatches directly via `payload.sendEmail` (no `@bunyaan/payload-realtime` dependency)
- `unsubscribeFromNewsletter` + `AsaasUnsubscribePage` / `UnsubscribeView` (`src/views/unsubscribe/`): timing-safe HMAC verification (`crypto.timingSafeEqual`) supporting per-category opt-out or full unsubscribe

### Coupons Engine (P0)

- `coupons` collection (`src/collections/coupons.ts`): uppercase `code` normalization, `type: 'percentage' | 'fixed'`, `value`, `minOrderAmount`, `isActive`, `startsAt`, `expiresAt`, `maxUses`, `usedCount`
- `POST /api/coupons/validate`: IP rate-limited (`10/min`) with `Retry-After` headers
- `src/services/coupons.ts`: `validateCoupon`, `calculateCouponDiscount`, `incrementCouponUsage` (atomic MongoDB `$inc` via `findByIdAndUpdate` with ORM fallback)

### GDPR Cookie Consent, Contacts, Blocks & Hardening (P0/P1)

- `cookie-consent` feature (`src/features/cookie-consent/`): `CookieConsentGlobal`, `CookieConsentProvider`, `useCookieConsent`, `CookieConsentBanner`, `CookiePreferencesModal`, `CookieSettingsButton`, `cookieManager.ts`, `regionDetection.ts`, `scriptBlocker.ts`, `en`/`ar` locales
- `announcements` collection (`AnnouncementBar`, `CountdownTimer`), `contact-media`, `SubscriptionBlock` / `SubscriptionForm`, `AdsenseBlock`, `NewsletterSender`
- Hardened actions & utilities: `addContact` (Zod validation, `__proto__`/`constructor`/`prototype` key stripping, SSRF check via `validateServerUrl`), `utils/{rateLimit.ts,sanitize.ts,url.ts,newsletter.ts,validators.ts}`
- AI & Asaas wiring: `marketingAITools` (`src/ai/tools.ts`), `isAdmin`/`isEditor` role propagation, full `@bunyaan/asaas/marketing` re-export barrel (`createNotificationHook` lives in `@bunyaan/asaas`)

---

## 🟡 P1 — Newsletter Preference Center & Email Compliance (Partial)

*(Category-based subscriptions & HMAC unsubscribe view already exist via `@bunyaan/payload-categorization`; items below remain for full GDPR consent lifecycle & standalone topics.)*

- [ ] **Double Opt-In Confirmation Flow**: optional verification email before setting `subscribers.status = 'active'`.
- [ ] **Standalone `newsletter-topics` Collection**: `name` (localized), `slug`, `description`, `isDefault`, `isActive`, `order` (useful when `@bunyaan/payload-categorization` is not installed).
- [ ] **Subscriber Consent Metadata**: store hashed `unsubscribeToken`, `globalUnsubscribe`, and `consentTimestamp`.
- [ ] **Self-Service `<PreferenceCenter />`**: `/newsletter/preferences?token=...`, `GET`/`POST /api/newsletter/preferences`, topic checkboxes + `"Unsubscribe from all"`.
- [ ] **RFC 8058 One-Click Email Headers**: inject `List-Unsubscribe` & `List-Unsubscribe-Post: List-Unsubscribe=One-Click` headers into outgoing campaign emails.

---

## 🔲 P1 — Affiliate Dashboard & Marketing Hub

### 1. Affiliate Collections & Portal

- **Priority**: P1
- **Location**: `src/collections/Affiliates.ts`, `src/collections/AffiliateCommissions.ts`, `src/components/AffiliateDashboard.tsx`, `src/services/affiliate.service.ts`

#### Implementation Plan:

- [ ] **`affiliate-profiles`, `affiliate-clicks`, & `affiliate-commissions` Collections**: referral codes, tier commission rates, hashed click IPs, conversion tracking, 30-day commission maturation (`matureAt`), payout linkage.
- [ ] **`<AffiliateDashboard />` Component**: custom link & `?ref=&subid=` generator, Recharts performance charts, 4-tile earnings ledger, downloadable marketing collateral.

### 2. Multi-Level Referrals & DAG Cascade (`src/referrals/multiTier.service.ts`, `src/referrals/cycleDetection.ts`)

- [ ] **Tiered Commission Cascade**: configurable `maxTiers`, Tier 1/2/3 rates, global max commission cap (`20%` default).
- [ ] **DAG Lineage Validation**: ancestor traversal cycle detection on `parentAffiliate` + daily commission maturation cron.

---

## 🔲 P2 — Payouts, Fraud Defense & Drip Automation

- [ ] **Automated Payouts (`affiliate-payouts`, `src/services/payouts.service.ts`)**: `minPayoutAmount` threshold, Stripe Connect, PayPal Payouts, Store Credit, SEPA/ACH Bank Wire CSV, `POST /api/marketing/affiliate/request-payout`, admin approval & monthly batch cron.
- [ ] **Multi-Vector Fraud & Velocity Checks (`src/referrals/fraudCheck.ts`)**: block self-referrals, `/24` IP subnet overlap, card fingerprint/PayPal email overlap, shipping/billing match, disposable email filter, and velocity spike flagging (`>20 conversions / 60 min`) notifying admins via `@bunyaan/payload-realtime`.
- [ ] **Automated Drip & Abandoned Cart Sequences (`drip-sequences`, `user-drip-progress`, `src/campaigns/dripEngine.ts`)**: scheduled multi-step sequences triggered on `cart_abandoned` / `signup` / `post_purchase` / `inactive_30d`, pausing automatically on order conversion or unsubscribe.

---

## 🔲 P3 — Testing Suite

### 3. Plugin Test Coverage

- **Location**: `plugins/marketing/src/__tests__/` *(no Vitest setup in `plugins/marketing` yet — coupon validation tests currently reside in `plugins/asaas/src/ecommerce/services/coupons.test.ts`)*

- [ ] Add `vitest` configuration and `test` script to `package.json`.
- [ ] Unit: `validateCoupon`, `calculateCouponDiscount`, `subscribeToNewsletter` rate limiting, `addContact` SSRF & prototype-pollution checks, HMAC unsubscribe tokens, future affiliate commissions & fraud checks.
- [ ] Integration: `POST /api/coupons/validate`, `GET /api/subscribers/backup`, paginated `sendNewsletterToSubscribers`, future `/api/marketing/affiliate/*` endpoints.
- [ ] Zero host imports: verify module boundary isolation.
