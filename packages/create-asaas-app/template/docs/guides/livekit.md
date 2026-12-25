# LiveKit WebRTC & Calling Guide (`@bunyaan/payload-livekit`)

[← Back to Feature Guides](../README.md#-feature-guides)

Asaas includes opt-in integration for **`@bunyaan/payload-livekit`**, providing multi-party video conferencing, 1:1 audio/video calls, live streaming (RTMP/WHIP), audio rooms, cloud recording, waiting-room SFU enforcement, server-verified Super Chats, and immutable HIPAA/GDPR audit logs.

> **Opt-in by default:** When `plugins.livekit` is omitted or `false`, no LiveKit collections, globals, endpoints, hooks, or blocks are mounted, and non-LiveKit apps pay zero client bundle cost.

---

## 1. Enable LiveKit in `src/payload.config.ts`

```typescript
import { asaasPlugin } from '@bunyaan/asaas'
import { defaultIsAdmin, defaultIsEditor } from '@bunyaan/asaas/auth'

export default buildConfig({
  plugins: [
    asaasPlugin({
      plugins: {
        livekit: {
          // Optional fallback env vars (overridden by Admin → Settings → LiveKit Settings)
          serverUrl: process.env.LIVEKIT_URL,
          apiKey: process.env.LIVEKIT_API_KEY,
          apiSecret: process.env.LIVEKIT_API_SECRET,
          webhookSecret: process.env.LIVEKIT_WEBHOOK_SECRET,

          // Role rules (use `(user) => Boolean(user)` only if any signed-in user may create rooms)
          isAdmin: defaultIsAdmin,
          isEditor: defaultIsEditor,

          // Auto-create a private `members_only` call room when a reservation becomes `confirmed`
          autoCreateReservationRooms: true,

          // REST API mounted at `/api/livekit/*`
          enableRestApi: { basePath: '/livekit' },

          // Optional immutable HIPAA/GDPR audit log collection (`live-audit-logs`)
          collections: { liveAuditLogs: {} },

          // Optional payment verifier for Super Chats (fails closed in production without one)
          // verifySuperChatPayment: async ({ user, amount, currency, paymentReference }) => ({ verified: true }),
          // allowUnverifiedSuperChat: false,
        },
      },
    }),
  ],
})
```

### Automatic Asaas Ecosystem Bridges

When enabled through `asaasPlugin({ plugins: { livekit } })`, Asaas automatically wires:

- **Reservations → Virtual Room**: transitioning a reservation to `'confirmed'` idempotently provisions a private `live-rooms` call document linked via `integration.reservation` (disable with `autoCreateReservationRooms: false`).
- **Realtime Incoming Calls**: `onCallInitiated` dispatches a `LIVEKIT_INCOMING_CALL` event via `@bunyaan/payload-realtime`.
- **Gamification XP**: `onSessionEnded` registers `live_session_attended` (for sessions ≥ 30s) and `onSuperChatSent` registers `live_super_chat`.
- **CMS Page Builder Block**: `liveRoomBlock` is added automatically to `pages` layout blocks.
- **Stealth / Visibility**: pass `hidden: true` to keep endpoints/webhooks active while hiding LiveKit collections, global, and block from the Admin UI.

---

## 2. Connect Your LiveKit Server

Configure credentials in **either** place (Admin Settings overrides `.env` at runtime without restarting):

### Option A — Environment Variables (`.env`)

```env
# LiveKit Cloud (https://cloud.livekit.io)
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your-livekit-api-key
LIVEKIT_API_SECRET=your-livekit-api-secret
LIVEKIT_WEBHOOK_SECRET=your-livekit-webhook-secret

# Optional: S3 / Cloudflare R2 cloud recording egress
#LIVEKIT_EGRESS_S3_BUCKET=my-recordings
#LIVEKIT_EGRESS_S3_ACCESS_KEY=
#LIVEKIT_EGRESS_S3_SECRET_KEY=
#LIVEKIT_EGRESS_S3_REGION=us-east-1
#LIVEKIT_EGRESS_S3_ENDPOINT=
```

For local zero-account development with Docker:

```bash
docker run --rm -p 7880:7880 -p 7881:7881 -p 7882:7882/udp livekit/livekit-server --dev
```

```env
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
LIVEKIT_WEBHOOK_SECRET=secret
```

### Option B — Payload Admin UI

Save credentials in **`/admin/globals/livekit-settings`**. Secrets are encrypted at rest with AES-256-GCM (requires `FIELD_ENCRYPTION_KEY` or `PAYLOAD_SECRET`).

### Webhooks & Health Check

- Point LiveKit server webhooks to `https://<your-domain>/api/livekit/webhooks`.
- Check connectivity and capabilities at `GET /api/livekit/health`.

---

## 3. Update `Permissions-Policy` in `next.config.ts`

New Asaas apps ship with camera and microphone locked down by default. When you enable LiveKit, update the `Permissions-Policy` header in `next.config.ts`:

```typescript
{
  key: 'Permissions-Policy',
  value: 'camera=(self), microphone=(self), display-capture=(self), geolocation=()',
}
```

---

## 4. Subpath Exports & UI Usage

Import via `@bunyaan/asaas` (or directly from `@bunyaan/payload-livekit` if added as a direct dependency):

```tsx
// Server config / collections / block schema
import { livekitPlugin, liveRoomBlock } from '@bunyaan/asaas/livekit'

// Client UI components & providers
import {
  LiveConference,
  LiveStreamPlayer,
  LiveStreamStudio,
  LiveAudioRoom,
  LiveCallProvider,
  CallButton,
  IncomingCallListener,
  FloatingCallWindow,
} from '@bunyaan/asaas/livekit/client'
```

### Creating & Joining Rooms via the Zero-Dependency SDK

```ts
import { createLiveKitClient } from '@bunyaan/payload-livekit/sdk'

const livekit = createLiveKitClient({ apiBasePath: '/api/livekit' })

// 1. Create & provision a conference room (requires signed-in editor/admin)
const { room } = await livekit.createRoom({
  title: 'Team Standup',
  roomType: 'conference',
  access: 'public',
  settings: { enableWaitingRoom: true, enableChat: true, enableScreenShare: true },
})

// 2. Mint a role-enforced join token (returns `inWaitingRoom: true` with restricted SFU grants when waiting room is enabled)
const { token, serverUrl, role, inWaitingRoom } = await livekit.getToken({
  roomSlug: room.slug,
  participantName: 'Alice',
})
```

### 1:1 Calls

```tsx
<LiveCallProvider>
  <IncomingCallListener pollIntervalMs={3000} />
  <FloatingCallWindow />
  <CallButton targetUserId={user.id} targetName={user.name} callType="video" />
</LiveCallProvider>
```

For instant push ringing in production, pass a `subscribe` callback to `<IncomingCallListener />` wired to WebSockets (`@bunyaan/payload-realtime`), FCM, or CallKit.

---

## 5. Mobile Apps & Standalone Payload Usage

`@bunyaan/payload-livekit` follows full **MACH architecture** and has **no dependency on Asaas or Next.js**:

- **Mobile Apps (React Native / Expo / Flutter / Swift / Kotlin):** point `createLiveKitClient` from `@bunyaan/payload-livekit/sdk` at your backend:
  ```ts
  const livekit = createLiveKitClient({
    baseUrl: 'https://api.example.com',
    authToken: () => secureStore.getItem('auth_token'),
    authScheme: 'JWT', // or 'Bearer' when using custom `resolveUser`
  })
  ```
  Use `LIVEKIT_DATA_TOPICS`, `encodeDataPacket`, and `decodeDataPacket` from `/sdk` for cross-platform data-channel parity, and `GET /api/livekit/call/pending` on app resume / CallKit wakeup.
- **Standalone Payload CMS:** install `@bunyaan/payload-livekit` and mount `livekitPlugin({ ... })` directly in any Payload 3 project (supports custom `usersCollection`, `resolveUser`, `verifyTicket`, and `verifySuperChatPayment`).

---

## 6. Key REST Endpoints (`/api/livekit`)

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Connection status & capabilities |
| `POST` | `/token` | Mint LiveKit JWT (RBAC, password, ticket & waiting-room enforced) |
| `GET` / `POST` | `/rooms` | List active SFU rooms / create & provision a room |
| `GET` | `/rooms/:roomName` | Sanitized public room details |
| `POST` | `/rooms/:roomName/end` | End room (host/admin) |
| `POST` | `/rooms/:roomName/lobby/admit` & `/decline` | Waiting-room host admission controls |
| `POST` | `/rooms/:roomName/superchat` | Server-verified, non-spoofable Super Chat broadcast |
| `POST` | `/rooms/:roomName/data` | Server-originated data packet broadcast (polls, Q&A, shopping, breakouts) |
| `POST` | `/call/start`, `/respond`, `/end` | 1:1 call lifecycle |
| `GET` | `/call/pending` | Active incoming calls for mobile/polling |
| `GET` / `POST` | `/egress/*` & `/ingress/*` | Cloud recording, RTMP multistreaming, OBS/WHIP ingress |
| `POST` | `/agents/dispatch` & `/summary` | LiveKit AI agents & meeting summaries |
| `POST` | `/audit/consent` | Record HIPAA/GDPR consent audit log |
| `POST` | `/webhooks` | HMAC-verified LiveKit server events |
