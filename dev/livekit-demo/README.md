# LiveKit Demo Application (`@asaas/livekit-demo`)

Dedicated demo and integration testbed for **`@bunyaan/payload-livekit`** built on **Asaas Foundation**, **Payload CMS v3**, and **Next.js 16 (App Router)**.

Runs on **port `3050`** (alongside `asaas-demo` on `3030` and `multisites-hub` on `3040`).

## Features Showcased

- **Video Conferencing** (`/rooms/:slug` for `roomType: 'conference'`) — `<LiveConference />` with grid/speaker view, screen share, chat, participants sheet, and device settings.
- **Live Streaming & Broadcaster Studio** (`/rooms/:slug` and `/rooms/:slug?mode=studio` for `roomType: 'stream'`) — `<LiveStreamPlayer />` and `<LiveStreamStudio />` with live chat, reactions, and recording controls.
- **Audio Rooms** (`/rooms/:slug` for `roomType: 'audio_room'`) — `<LiveAudioRoom />` with mic controls, hand raise, and audio visualizers.
- **1:1 Video & Voice Calls** (`/calls`) — `<CallButton />` and `<IncomingCallListener />` for authenticated users.
- **CMS Page Builder Block** — `liveRoomBlock` registered into `asaasPlugin({ extraBlocks })` and rendered with `<LiveRoomBlockView />`.
- **HIPAA Audit Logs** — `live-audit-logs` collection enabled alongside `live-rooms`, `live-recordings`, `live-sessions`, and `livekit-settings`.
- **REST API Endpoints** — Mounted at `/api/livekit/token`, `/api/livekit/rooms`, `/api/livekit/call/start`, `/api/livekit/call/respond`, and `/api/livekit/webhooks`.

## Quick Start

1. Configure environment variables:
   ```bash
   cp dev/livekit-demo/.env.example dev/livekit-demo/.env
   ```
   Fill in `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and `LIVEKIT_WEBHOOK_SECRET` (and optionally clear `DATABASE_URL` in dev to use in-memory MongoDB).

2. Install dependencies from the monorepo root:
   ```bash
   pnpm install
   ```

3. Start the dev server on port `3050`:
   ```bash
   pnpm --filter @asaas/livekit-demo dev
   ```

4. Optionally seed sample LiveKit rooms and the `/live-showcase` CMS page:
   ```bash
   pnpm --filter @asaas/livekit-demo seed --pages
   ```

5. Open:
   - Demo Hub: `http://localhost:3050`
   - 1:1 Calls: `http://localhost:3050/calls`
   - Admin Panel: `http://localhost:3050/admin` (see **LiveKit → Live Rooms**, **Live Recordings**, **Live Sessions**, **Live Audit Logs**, and **Settings → LiveKit Settings**)

## Scripts

| Command | Purpose |
| :--- | :--- |
| `pnpm --filter @asaas/livekit-demo dev` | Start Next.js dev server on port `3050` |
| `pnpm --filter @asaas/livekit-demo seed --pages` | Seed sample LiveKit rooms and `/live-showcase` page |
| `pnpm --filter @asaas/livekit-demo generate:types` | Regenerate `src/payload-types.ts` |
| `pnpm --filter @asaas/livekit-demo generate:importmap` | Regenerate Payload admin import map |
| `pnpm --filter @asaas/livekit-demo build` | Build production bundle |
| `pnpm --filter @asaas/livekit-demo typecheck` | Run TypeScript check |
| `pnpm --filter @asaas/livekit-demo test` | Run integration and Playwright E2E tests |
