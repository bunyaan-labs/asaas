# Engineering Backlog & Implementation Roadmap — `@bunyaan/payload-realtime`

> **Last updated:** December 2026 · **Ecosystem Roadmap:** [`plugins/asaas/TODO.md`](../asaas/TODO.md)
>
> **Current state:** `@bunyaan/payload-realtime` (`v1.0.0`) is production-ready as a **standalone, zero-Asaas-dependency** omnichannel notification & SaaS metering engine for Payload CMS 3.x & Next.js. Includes `sendNotification(event, [channels], options)`, external template registry (`registerNotificationTemplates` + `siteInfoResolver`), Email (Payload / **Resend** / Apprise / SaaS), SMS (Payload / Twilio REST / **Telnyx** / Apprise / SaaS), Real-Time WebSockets (Soketi/Pusher private channels, `/api/ws/auth`, payload sanitization/10KB cap, chime, reconnect replay), Persistent In-App Alerts (`alerts` + `<NotificationBell />` + `AlertsWidget`), Native Web Push (RFC 8291 + ES256 VAPID), WhatsApp & Telegram (`ConnectTelegramButton` + `/api/ws/telegram/*`), Category/Channel User Preferences with Quiet Hours, Outbound/Inbound Webhooks, Client-Side Managed Quota & Billing Endpoints (`managedQuota.ts`, `billingEndpoints.ts`, `notification-analytics` global), and `2,256`-line Vitest suite (`src/__tests__/realtime.test.ts`).

---

## Roadmap Overview

| Milestone | Scope & Domain | Status | Priority |
| :--- | :--- | :--- | :--- |
| **Build & Distribution** | `tsup`, `package.json` (`src` dev / `dist` publish, 37 exports), `.npmignore` | ✅ **Done** | P0 |
| **Standalone Decoupling & Template API** | Zero Asaas deps/templates, `sendNotification(event, [...])`, `isAdmin` callback | ✅ **Done** | P0 |
| **WebSocket, Email (Resend) & SMS (Telnyx/Twilio)** | Soketi/Pusher private channels, multi-provider Email & SMS, E.164 & URL hardening | ✅ **Done** | P0 |
| **Persistent Alerts & In-App Notification Center** | `alerts` (`seen`/`dismissed`), `<NotificationBell />`, `AlertsWidget`, `AlertsPageView` | ✅ **Done** | P1 |
| **Web Push Notifications (Pure `node:crypto`)** | `push-subscriptions`, native RFC 8291 + ES256 VAPID, `usePushSubscription` hook, toggle | ✅ **Done** | P1 |
| **Messaging Apps & Telegram Onboarding** | WhatsApp (Apprise), Telegram (`Bot API` + `ConnectTelegramButton` + `/telegram/*`) | ✅ **Done** | P1 |
| **SaaS Gateway Client, Quota & Billing Endpoints** | `dispatchViaSaasGateway`, `managedQuota.ts` (Redis/memory), `billingEndpoints.ts`, `notification-analytics` | ✅ **Done** | P1 |
| **Webhooks, User Preferences & Reconnect Replay** | `PATCH /alerts/mark-all-read`, `/webhooks/inbound/:source`, quiet hours, replay buffer | ✅ **Done** | P2 |
| **Unit Test Suite (Core & Asaas)** | `src/__tests__/realtime.test.ts` + Asaas `notifications/{presets,templates}.test.ts` | ✅ **Done** | P3 |
| **P1 (Cloud Repo) — Hosted SaaS Control Plane** | External `bunyaan.io` backend: `/v1/notify`, `/v1/auto-enroll`, Stripe checkout, provider pools | 🔲 **Next** | P1 |

---

## ✅ Completed Work

### Build, Architecture & Channel Hardening (P0)

- `tsup.config.ts` — dual server/client builds across `index`, `react`, `client`, `admin`, subpath channels & components; root `exports` map `./src/...` and `publishConfig.exports` map all 37 entry points to `./dist/...`
- Clean `tsc --noEmit`, `tsup`, and Vitest (`src/__tests__/realtime.test.ts`) verification
- Standalone `isAdmin?: (user: unknown) => boolean` callback (`getIsAdminFromPayload`, `resolveAdminUsers`, `isRequestAdmin`) with zero hardcoded Asaas assumptions
- `sendNotification(event, [channels], options?)` supporting `'email' | 'sms' | 'realtime' | 'socket' | 'in-app' | 'push' | 'whatsapp' | 'telegram' | 'apprise' | 'alert' | 'database'` + `notify({ ... })` + `channelDispatchers.ts`
- Validation & safety (`src/utils/validation.ts`, `sanitizeData.ts`, `constants/limits.ts`): E.164 normalization (`isValidE164`, `normalizePhoneToE164`), HTTP/HTTPS protocol checks (`isSafeUrl`, `sanitizeUrl`), `logChannelWarning`/`logChannelError`, `createAfterChangeHook` / `createAfterDeleteHook`

### Channels, Collections, Globals & UI (P0/P1/P2)

- **Dispatchers (`src/channels/`, `src/dispatcher/`)**:
  - **Email (`email.ts`)**: Payload email adapter, **Resend**, Apprise, SaaS Gateway
  - **SMS (`sms.ts`)**: Payload SMS, Twilio REST, **Telnyx**, Apprise, SaaS Gateway
  - **WebSockets (`realtime.ts`)**: Soketi / Sockudo / Pusher HMAC-SHA256, privacy-scoped `private-admin-notifications` & `private-user-<id>` channels, 10KB capped sanitized events
  - **Web Push (`push.ts`)**: pure `node:crypto` RFC 8291 (`aes128gcm`) + RFC 8292 ES256 VAPID (`dispatchPush`, `generateVapidKeys`, `buildVapidAuthHeader`, `encryptWebPushPayload`), deactivates (`active: false`) expired subscriptions on HTTP `404`/`410`
  - **Messaging (`apprise.ts`, `utils/telegramOnboarding.ts`)**: WhatsApp via Apprise (`whatsapp://`), direct Telegram Bot API & `tgram://`, general Apprise tags
  - **Database & In-App Alerts (`alerts.ts`, `database.ts`)**: persistent `alerts` collection (`seen`, `seenAt`, `dismissed`, `dismissedAt`, `priority`, `classification`, `alertType`, `reference`, `expiresAt`, `isDismissible`)
- **Collections & Globals**:
  - Collections (4): `alerts`, `notification-preferences` (`categories` matrix + `quietHours` + `critical: true` bypass), `push-subscriptions`, `realtime-logs`
  - Globals (2): `notification-settings` & `notification-analytics`
- **REST Endpoints (default `endpointPrefix = '/ws'`, mounted under `/api/ws/...`)**:
  - WebSockets: `POST /api/admin-alert`, `GET /api/ws/connections` (+ `/soketi/*`), `POST /api/ws/auth`, `GET /api/ws/channels`, `POST /api/ws/webhooks`
  - Alerts: `GET /api/ws/alerts/unread-count`, `PATCH /api/ws/alerts/mark-all-read`
  - Web Push: `GET /api/ws/push/vapid-public-key`, `POST /api/ws/push/subscribe`, `DELETE /api/ws/push/unsubscribe`
  - Telegram: `GET /api/ws/telegram/status`, `POST /api/ws/telegram/connect`, `DELETE /api/ws/telegram/disconnect`
  - Webhooks: `POST /api/ws/webhooks/inbound/:source` + HMAC-signed `outboundWebhook.ts`
  - Billing & Usage (`src/endpoints/billingEndpoints.ts`): `GET /api/ws/billing/status`, `GET /api/ws/billing/analytics`, `POST /api/ws/billing/connect`, `POST /api/ws/billing/subscription`, `POST /api/ws/billing/webhook`
- **UI Components & Hooks**:
  - Hooks: `useNotifications`, `usePresence`, `useTypingIndicator`, `useConnectionStatus`, `usePushSubscription` (`@bunyaan/payload-realtime/react`), `useTelegramConnection`
  - Storefront / Shared Components: `<NotificationProvider />` (reconnect replay), `<RealtimeToastListener />`, `<AdminLiveToast />`, `<NotificationBell />`, `<NotificationPreferencesForm />`, `<PushNotificationToggle />`, `<ConnectTelegramButton />`, `<LiveIndicator />`, `<ConnectedView />`, `<DisconnectedView />`
  - Admin Views & Fields: `AlertsWidget`, `AlertsPageView`, `AlertsPageViewServer`, `NotificationBellAction`, `UserPickerField`, `UsageAnalyticsPageView`, `UsageAnalyticsViewServer`

### Plugin-Side SaaS Metering & Managed Tiers (`managedQuota.ts`, `managedPublic.ts`)

- [x] **Plugin Tier Catalog (`src/constants/managedPublic.ts`, `managedCloud.ts`)**: `Free` (`$0/mo`, 1,000 WS / 100 push), `Starter` (`$15/mo`, 25,000 WS / 5,000 push / 2,000 chat apps), `Growth` (`$49/mo`, 150,000 WS / 25,000 push / 10,000 chat apps), `Pro` (`$129/mo`, 1,000,000 WS / 100,000 push / 50,000 chat apps) *(note: Email & SMS managed limits default to `0` on current public tiers until hosted email/SMS pools launch)*.
- [x] **Managed Quota Service (`src/services/managedQuota.ts`)**: Redis REST & RESP2 TCP/TLS client with in-memory fallback, burst rate limiting, monthly usage counters, 80%/100% admin threshold alerts, billing status, and multi-period analytics.
- [x] **Gateway Dispatcher & UI**: `dispatchViaSaasGateway()` (`src/dispatcher/saasGateway.ts`), HTTP `429` quota exhaustion warnings, `<ConnectedView />` & `<UsageAnalyticsPageView />`.

### Unit Test Suite (`src/__tests__/realtime.test.ts` + Asaas Companion Tests)

- [x] `plugins/realtime/src/__tests__/realtime.test.ts` (`2,256` lines): tests standalone defaults, template registration/overrides, `sendNotification`, Web Push RFC 8291/8292 crypto, quiet hours + `critical` bypass, SaaS quota / 429 handling, payload sanitization / 10KB capping, private channel routing & `/ws/auth` authorization, Telegram onboarding, E.164 & URL checks, and managed quota billing logic.
- [x] `plugins/asaas/src/notifications/{templates,presets}.test.ts`: tests Asaas bilingual template registration (`overrideAsaasNotificationTemplates()`), site resolver, deep-link CTAs, and domain event presets.

---

## 🔲 Next — Hosted SaaS Control Plane Microservice (External Service)

The Payload plugin and client-side quota/billing endpoints are complete. Remaining work lives in the **external Managed SaaS Control Plane service** (`bunyaan.io`, documented in [`docs/6.3-realtime-deployment.md`](../../packages/create-asaas-app/template/docs/6.3-realtime-deployment.md)):

- [ ] **Hosted Provisioning & Billing Gateway**: implement `POST /v1/notify`, `POST /v1/auto-enroll`, `POST /v1/verify-key`, `GET /v1/usage`, Stripe Checkout provisioning, and webhook synchronization into plugin `/api/ws/billing/webhook`.
- [ ] **Shared Multi-Tenant Provider Clusters**:
  - Horizontally scaled Soketi / Sockudo cluster backed by Redis adapter.
  - Managed Email (Resend / SendGrid / AWS SES dedicated sending domains + DKIM) and SMS (Twilio / Telnyx pools) enabling paid email/SMS tier quotas.
  - Containerized Apprise worker pool + Meta WhatsApp Business API template registry (`GET /v1/whatsapp/templates`).
- [ ] **Upstream Delivery Receipts**: forward provider delivery/bounce callbacks into tenant `POST /api/ws/webhooks/inbound/:source` endpoints.
