# LiveKit Demo App (`@asaas/livekit-demo`)

A focused, annotated developer reference app for **`@bunyaan/payload-livekit`** showcasing **conference rooms** (with frontend room creation, invite links, optional password, and waiting-room mode) and **1:1 audio/video calls**.

Runs on **port `3050`** (alongside `asaas-demo` on `3030` and `multisites-hub` on `3040`).

---

## 1. Where to Connect Your LiveKit Server

You can configure your LiveKit SFU connection in **either** place below (Option B overrides Option A at runtime with no server restart):

### Option A — Environment Variables (`dev/livekit-demo/.env`)
```bash
cp dev/livekit-demo/.env.example dev/livekit-demo/.env
```
Set these four variables in `dev/livekit-demo/.env`:
```env
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your-livekit-api-key
LIVEKIT_API_SECRET=your-livekit-api-secret
LIVEKIT_WEBHOOK_SECRET=your-livekit-webhook-secret
```

**No LiveKit Cloud account?** Run a local zero-account LiveKit SFU with Docker:
```bash
docker run --rm -p 7880:7880 -p 7881:7881 -p 7882:7882/udp livekit/livekit-server --dev
```
Then set:
```env
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
LIVEKIT_WEBHOOK_SECRET=secret
```

### Option B — Payload Admin Panel (Encrypted at Rest)
Open `http://localhost:3050/admin/globals/livekit-settings` and save your LiveKit URL, API Key, API Secret, and Webhook Secret. Secrets are encrypted with AES-256-GCM before being stored in MongoDB.

### Webhooks & Health Check
- **Webhook URL:** `https://<your-public-url>/api/livekit/webhooks` (use ngrok or Cloudflare Tunnel locally)
- **Health Check:** `GET http://localhost:3050/api/livekit/health`

---

## 2. Quick Start

```bash
# 1. Install dependencies from monorepo root
pnpm install

# 2. Start the demo app on port 3050 (uses in-memory MongoDB if DATABASE_URL is empty)
pnpm --filter @asaas/livekit-demo dev

# 3. Optional: seed two sample conference rooms + /live-showcase CMS block page
pnpm --filter @asaas/livekit-demo seed --pages
```

### Try Conference Rooms & 1:1 Calls
1. Open `http://localhost:3050` and sign in at `/admin/login` (first visit prompts creating your admin account).
2. In **Create a Conference Room**, enter a title (optionally enable password or waiting room) and click **Create Conference Room**.
3. Click **Copy Invite Link**, open the URL in a second browser tab/window, enter a display name, and join the live conference with audio, video, screen share, and chat.
4. For **1:1 Calls**, create a second user in `/admin/collections/users`, open `/calls` in two sessions (normal + incognito), and place a voice or video call. `<IncomingCallListener pollIntervalMs={3000} />` rings automatically.

---

## 3. Code Tour (Annotated Files)

| File | What It Demonstrates |
| :--- | :--- |
| [`src/payload.config.ts`](./src/payload.config.ts) | Plugin setup, LiveKit credentials, `isEditor: (u) => Boolean(u)` room creation rule, and a commented standalone Payload snippet (no Asaas required) |
| [`src/lib/livekitClient.ts`](./src/lib/livekitClient.ts) | Shared zero-dependency SDK client (`@bunyaan/payload-livekit/sdk`) with mobile `baseUrl`/`authToken` example |
| [`src/lib/getLiveKitConnectionStatus.ts`](./src/lib/getLiveKitConnectionStatus.ts) | Server-side check using `resolveRuntimeLiveKitConfig(payload)` (reads DB global + `.env`) |
| [`src/app/(frontend)/CreateRoomForm.tsx`](./src/app/(frontend)/CreateRoomForm.tsx) | Frontend conference room creation via `livekitClient.createRoom()` (`POST /api/livekit/rooms`) |
| [`src/app/(frontend)/rooms/[slug]/RoomClientView.tsx`](./src/app/(frontend)/rooms/[slug]/RoomClientView.tsx) | Pre-join lobby calling `livekitClient.getToken()`, waiting-room notice, host **End Room**, and `<LiveConference />` |
| [`src/app/(frontend)/calls/CallsClientView.tsx`](./src/app/(frontend)/calls/CallsClientView.tsx) | `<LiveCallProvider>`, `<CallButton />`, `<IncomingCallListener pollIntervalMs={3000} />`, and `<FloatingCallWindow />` |
| [`src/seed/seedLivekitDemo.ts`](./src/seed/seedLivekitDemo.ts) | Seeds `team-standup` (public) and `waiting-room-demo` (`enableWaitingRoom: true`) conference rooms |

---

## 4. Using Standalone or from a Mobile App

`@bunyaan/payload-livekit` has **zero dependency on Asaas or Next.js**:
- **Any Payload CMS project:** install `@bunyaan/payload-livekit` and add `livekitPlugin({ ... })` to `payload.config.ts` (see the commented example in [`src/payload.config.ts`](./src/payload.config.ts)).
- **Mobile apps (React Native / Expo / Flutter / Swift / Kotlin):** import `createLiveKitClient`, `LIVEKIT_DATA_TOPICS`, `encodeDataPacket`, and `decodeDataPacket` from `@bunyaan/payload-livekit/sdk` against this same `/api/livekit/*` REST API.

---

## 5. Scripts

| Command | Purpose |
| :--- | :--- |
| `pnpm --filter @asaas/livekit-demo dev` | Start Next.js dev server on port `3050` |
| `pnpm --filter @asaas/livekit-demo seed --pages` | Seed sample conference rooms and `/live-showcase` |
| `pnpm --filter @asaas/livekit-demo generate:types` | Regenerate `src/payload-types.ts` |
| `pnpm --filter @asaas/livekit-demo generate:importmap` | Regenerate Payload admin import map |
| `pnpm --filter @asaas/livekit-demo build` | Build production bundle |
| `pnpm --filter @asaas/livekit-demo test` | Run integration and Playwright E2E tests |
