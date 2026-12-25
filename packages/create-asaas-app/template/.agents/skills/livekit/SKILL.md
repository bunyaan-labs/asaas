# LiveKit WebRTC & Calling Skill (`@bunyaan/payload-livekit`)

Use this skill when adding or customizing video conferencing, 1:1 audio/video calls, live streaming, audio rooms, cloud recording, waiting rooms, Super Chats, or mobile WebRTC integration via `@bunyaan/payload-livekit` or `asaasPlugin({ plugins: { livekit } })`.

---

## Core Architectural Rules

1. **Strictly Opt-In**: Keep `plugins.livekit` disabled (`false` / omitted) unless the app explicitly enables it. Never import `@bunyaan/payload-livekit/client` into `blocksRegistry.ts` or shared layout bundles for non-LiveKit apps.
2. **MACH & Standalone Independence**: `@bunyaan/payload-livekit` must never depend on `@bunyaan/asaas` or require Next.js/React at runtime on headless API servers. All ecosystem integrations (Realtime, Gamification, Reservations) live in `plugins/asaas/src/livekit/asaasLivekitBridges.ts` or user-land `hooks` callbacks.
3. **API-First / Zero-Dependency SDK**: For creating rooms, fetching tokens, polling pending calls, or calling privileged endpoints from web or mobile apps, prefer `createLiveKitClient` and packet helpers (`LIVEKIT_DATA_TOPICS`, `encodeDataPacket`, `decodeDataPacket`) from `@bunyaan/payload-livekit/sdk`.
4. **Never Hardcode Credentials or Bypass Auth**:
   - Credentials resolve per Payload instance (`config.custom.livekitPlugin`), overlaying encrypted values from `/admin/globals/livekit-settings` onto `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `LIVEKIT_WEBHOOK_SECRET`.
   - Always let `POST /api/livekit/token` assign participant identity, role, and waiting-room SFU grants (`canPublish: false, canSubscribe: false`) server-side.
   - Route privileged data-channel actions (lobby admit/decline, Super Chat, poll create/close/results, Q&A moderation, shopping pins/flash sales, breakout rooms) through server endpoints (`POST /rooms/:roomName/data`, `/lobby/admit`, `/superchat`) and reject peer-sent packets (`if (participant) return`).
5. **Browser Media Permissions**: When enabling LiveKit in a consumer Next.js app, update `Permissions-Policy` in `next.config.ts` from `camera=(), microphone=()` to `camera=(self), microphone=(self), display-capture=(self), geolocation=()`.

---

## Integration Patterns

### Inside Asaas (`src/payload.config.ts`)
- Enable via `asaasPlugin({ plugins: { livekit: { ... } } })`.
- Import server exports from `@bunyaan/asaas/livekit` and client UI from `@bunyaan/asaas/livekit/client`.
- Automatically attaches Reservations auto-room hook (`autoCreateReservationRooms: true`), Realtime `LIVEKIT_INCOMING_CALL` alerts, Gamification `live_session_attended` / `live_super_chat` XP, and `liveRoomBlock`.

### Standalone Payload CMS (No Asaas)
- Import `livekitPlugin` from `@bunyaan/payload-livekit`.
- Supports `usersCollection` (auto-detected from `config.admin.user`), `allowedRoleOptions`, `resolveUser` (external mobile JWT/Bearer), `verifyTicket`, `verifySuperChatPayment`, and lifecycle `hooks`.

### Reference Implementation & Guide
- Full reference app: `dev/livekit-demo` (port `3050`, Conference Rooms & 1:1 Calls).
- Developer guide: [`docs/guides/livekit.md`](../../../docs/guides/livekit.md).
