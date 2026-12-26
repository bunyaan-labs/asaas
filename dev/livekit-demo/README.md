# LiveKit Demo App (`@asaas/livekit-demo`)

A focused, annotated developer reference app for **`@bunyaan/payload-livekit`** showcasing **conference rooms** (with frontend room creation, invite links, optional password, and waiting-room mode) and **1:1 audio/video calls**.

Runs on **port `3050`** (alongside `asaas-demo` on `3030` and `multisites-hub` on `3040`).

---

## 1. Where to Connect Your LiveKit Server

Configure your LiveKit SFU connection directly in Payload Admin (**no `LIVEKIT_*` env variables required**):

Open `http://localhost:3050/admin/globals/livekit-settings` and select your **LiveKit Service Mode**:

- **Self-Hosted LiveKit Server** — enter your own LiveKit server URL, API Key, API Secret, and Webhook Secret (secrets are encrypted at rest with AES-256-GCM in MongoDB).
- **Third-Party LiveKit Service** — connect LiveKit Cloud or any LiveKit-compatible provider.
- **Bunyaan Managed Service (Coming Soon)** — preview upcoming managed LiveKit hosting plans and join the Early Access waitlist at `bunyaan.io`.

**No LiveKit Cloud account?** Run a local zero-account LiveKit SFU with Docker:
```bash
docker run --rm -p 7880:7880 -p 7881:7881 -p 7882:7882/udp livekit/livekit-server --dev
```
Then enter in **Admin → Settings → LiveKit Settings**:
- **Server URL:** `ws://localhost:7880`
- **API Key:** `devkey`
- **API Secret:** `secret`
- **Webhook Secret:** `secret`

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
| [`src/lib/getLiveKitConnectionStatus.ts`](./src/lib/getLiveKitConnectionStatus.ts) | Server-side check using `resolveRuntimeLiveKitConfig(payload)` (reads encrypted `livekit-settings` global) |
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
