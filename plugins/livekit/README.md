# @bunyaan/payload-livekit

[![npm version](https://img.shields.io/npm/v/@bunyaan/payload-livekit.svg)](https://www.npmjs.com/package/@bunyaan/payload-livekit)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Payload CMS 3.97](https://img.shields.io/badge/Payload%20CMS-3.97-black.svg)](https://payloadcms.com)
[![Next.js 16](https://img.shields.io/badge/Next.js-16%20App%20Router-black.svg)](https://nextjs.org)

LiveKit WebRTC video conferencing, live streaming, 1:1 calling, and real-time communication plugin for **Payload CMS 3.x**.

Equip your Payload CMS application with multi-party video conferencing, one-to-one audio/video calls, live streaming with RTMP/WHIP ingress, cloud recording via LiveKit Egress, multistreaming to YouTube/Twitch/Facebook, ticketed pay-per-view events, super chats and tipping, real-time AI subtitles, meeting transcripts, breakout rooms, polls, Q&A, virtual backgrounds, and end-to-end encryption for HIPAA-compliant telehealth.

---

## Table of Contents

1. [Features](#features)
2. [Requirements](#requirements)
3. [Installation](#installation)
4. [Quick Start](#quick-start)
5. [Environment Variables](#environment-variables)
6. [Plugin Configuration](#plugin-configuration)
7. [Collections & Globals](#collections--globals)
8. [Subpath Exports](#subpath-exports)
9. [Hooks Reference](#hooks-reference)
10. [UI Components](#ui-components)
11. [Server Actions](#server-actions)
12. [REST API Endpoints](#rest-api-endpoints)
13. [Webhooks](#webhooks)
14. [LiveKit Agents (AI)](#livekit-agents-ai)
15. [E2EE & HIPAA Compliance](#e2ee--hipaa-compliance)
16. [Live Shopping & Monetization](#live-shopping--monetization)
17. [Page Builder Block](#page-builder-block)
18. [Examples](#examples)
19. [License](#license)

---

## Features

### Core Video/Audio
- **Multi-party video conferencing** — grid/speaker layouts, up to 500 participants
- **1:1 audio/video calls** — private ephemeral rooms with caller/callee flow
- **Audio-only rooms** — Clubhouse-style spaces with hand raising
- **Screen sharing** — present slides, apps, or entire screens
- **Virtual backgrounds** — blur, images, custom CMS media

### Live Streaming
- **Go live from browser** — no encoder needed (WebRTC)
- **OBS/Streamlabs support** — RTMP ingress provisioning
- **Multistreaming** — simulcast to YouTube, Twitch, Facebook, LinkedIn, Kick
- **Cloud recording** — S3/R2 egress with layout options
- **Viewer reactions** — emoji reactions floating on screen

### Meeting Controls
- **Waiting room / lobby** — admit/decline participants before they join
- **Breakout rooms** — split participants into timed sub-groups
- **Live polls** — create, vote, close, publish results
- **Q&A** — audience questions with upvoting, pinning, answered state

### Monetization
- **Ticketed events** — pay-per-view gated by Payload orders
- **Free preview** — allow N seconds before paywall
- **Super Chats / Tipping** — colored badges by tier, 2-minute pin

### AI & Accessibility
- **Real-time subtitles** — via LiveKit Agents (Deepgram, Whisper)
- **Bilingual captions** — English/Arabic with RTL support
- **Post-meeting summary** — OpenAI gpt-4o-mini extraction

### Security & Compliance
- **End-to-end encryption** — AES-GCM 256-bit via WebRTC Insertable Streams
- **HIPAA audit logs** — immutable consent/session event trail
- **Role-based grants** — host, presenter, participant, viewer permissions

---

## Requirements

| Dependency | Version |
|------------|---------|
| **Node.js** | >= 22.x |
| **Payload CMS** | ^3.97.0 |
| **Next.js** | ^16.5.3 |
| **React** | ^19.3.1 |
| **LiveKit Cloud or Self-Hosted** | 1.7+ |

---

## Installation

```bash
pnpm add @bunyaan/payload-livekit
```

or with npm/yarn:

```bash
npm install @bunyaan/payload-livekit
yarn add @bunyaan/payload-livekit
```

### Peer Dependencies

The plugin expects these packages to be installed in your project:

```bash
pnpm add payload@^3.97.0 @payloadcms/ui@^3.97.0 next@^16.5.3 react@^19.3.1 react-dom@^19.3.1
```

### Optional Dependencies

For virtual backgrounds (blur/image replacement):

```bash
pnpm add @livekit/track-processors
```

---

## Quick Start

### 1. Add the plugin to your Payload config

```typescript
// src/payload.config.ts
import { buildConfig } from 'payload'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { livekitPlugin } from '@bunyaan/payload-livekit'

export default buildConfig({
  db: mongooseAdapter({ url: process.env.DATABASE_URL || '' }),
  plugins: [livekitPlugin()],
})
```

### 2. Configure LiveKit in Payload Admin

Open **Admin → Settings → LiveKit Settings** (`/admin/globals/livekit-settings`) and choose your **LiveKit Service Mode**:

- **Self-Hosted / Third-Party LiveKit Server** — enter your LiveKit server URL, API Key, API Secret, and Webhook Secret from your own self-hosted LiveKit instance or any third-party provider such as LiveKit Cloud (plus optional S3/R2 egress recording credentials).
- **Bunyaan Managed Service (Coming Soon)** — managed LiveKit hosting by `bunyaan.io` will be launching soon.

All secrets saved in **LiveKit Settings** are encrypted at rest with **AES-256-GCM** using `FIELD_ENCRYPTION_KEY` (or `PAYLOAD_SECRET`). No `LIVEKIT_*` environment variables are needed.

### 3. Use a turnkey component in your Next.js app

```tsx
// app/(frontend)/room/[slug]/page.tsx
import { LiveConference } from '@bunyaan/payload-livekit/client'

export default function RoomPage({ params }: { params: { slug: string } }) {
  return (
    <LiveConference
      slug={params.slug}
      enableChat
      enableScreenShare
      enableParticipantList
      layout="grid"
    />
  )
}
```

### 4. Configure LiveKit webhooks

In your LiveKit Cloud dashboard (or self-hosted config), set the webhook URL:

```
https://your-domain.com/api/livekit/webhooks
```

This enables automatic room status updates and session tracking.

---

## Environment Variables

LiveKit server credentials (`serverUrl`, `apiKey`, `apiSecret`, `webhookSecret`, and S3/R2 egress recording keys) are configured inside **Admin → Settings → LiveKit Settings** (encrypted at rest — no `LIVEKIT_*` environment variables are read).

| Variable | Required | Description |
|----------|----------|-------------|
| `FIELD_ENCRYPTION_KEY` | Recommended | Master key for AES-256-GCM encryption of LiveKit secrets in DB (falls back to `PAYLOAD_SECRET`) |
| `PAYLOAD_SECRET` | ✅ | Payload secret (also fallback encryption key for stored LiveKit secrets) |
| `OPENAI_API_KEY` | For AI summaries | OpenAI API key |

---

## Plugin Configuration

```typescript
livekitPlugin({
  // ── Optional ───────────────────────────────────────────────────────────────
  disabled: false,                      // Disable the entire plugin
  defaultMode: 'self-hosted',           // 'self-hosted' | 'managed'
  adminGroup: 'LiveKit',                // Admin panel sidebar group

  // Programmatic credential overrides (normally configured in Admin → Settings → LiveKit Settings)
  // serverUrl: 'wss://...',
  // apiKey: '...',
  // apiSecret: '...',
  // webhookSecret: '...',

  // REST API endpoints
  enableRestApi: true,                  // or { basePath: '/api/livekit' }

  // Role predicates (for custom role systems)
  isAdmin: (user) => user?.role === 'admin',
  isEditor: (user) => ['admin', 'editor'].includes(user?.role),

  // Default room settings
  roomDefaults: {
    maxParticipants: 50,
    emptyTimeout: 300,                  // seconds before auto-close
    enableRecording: false,
    enableChat: true,
    enableScreenShare: true,
    autoEndIdleMinutes: 15,
  },

  // Token generation defaults
  tokenDefaults: {
    ttl: 3600,                          // seconds (1 hour)
    permissions: {
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      canUpdateOwnMetadata: true,
    },
  },

  // S3/R2 egress for cloud recording
  egress: {
    bucket: 'my-recordings',
    accessKey: '...',
    secretKey: '...',
    region: 'us-east-1',
    endpoint: '',                       // For Cloudflare R2 or MinIO
    pathPrefix: 'recordings/',
  },

  // Collection customization
  collections: {
    liveRooms: {
      // Merge additional fields
      fields: [
        { name: 'customField', type: 'text' },
      ],
    },
    liveRecordings: false,               // Disable this collection
    liveSessions: {},                    // Use defaults
    liveAuditLogs: {},                   // Enable HIPAA audit logs (opt-in)
  },

  // Global customization
  globals: {
    liveKitSettings: false,              // Disable admin settings panel
  },
})
```

---

## Collections & Globals

### Collections

| Collection | Slug | Description |
|------------|------|-------------|
| **Live Rooms** | `live-rooms` | Video conferences, streams, calls, audio rooms |
| **Live Recordings** | `live-recordings` | Cloud recording metadata from Egress |
| **Live Sessions** | `live-sessions` | Participant join/leave audit log |
| **Live Audit Logs** | `live-audit-logs` | HIPAA compliance log (opt-in) |

### Globals

| Global | Slug | Description |
|--------|------|-------------|
| **LiveKit Settings** | `livekit-settings` | Admin-configurable credentials and egress settings |

### Live Rooms Schema

```typescript
{
  title: string;              // Localized room name
  slug: string;               // URL-friendly identifier
  roomType: 'conference' | 'stream' | 'call' | 'audio_room';
  status: 'scheduled' | 'live' | 'ended';
  scheduledStart?: Date;
  scheduledEnd?: Date;
  host: Relationship<'users'>;
  presenters?: Relationship<'users'>[];
  access: 'public' | 'members_only' | 'roles_only' | 'ticketed';
  allowedRoles?: string[];
  password?: string;
  settings: {
    maxParticipants: number;
    isRecordingEnabled: boolean;
    enableChat: boolean;
    enableScreenShare: boolean;
    muteOnEntry: boolean;
    autoEndIdleMinutes: number;
  };
  simulcastDestinations?: Array<{
    platform: 'youtube' | 'twitch' | 'facebook' | 'linkedin' | 'kick' | 'custom';
    label?: string;
    rtmpUrl: string;
    streamKey: string;
    enabled: boolean;
  }>;
  integration?: {
    reservation?: Relationship<'reservations'>;
    featuredProducts?: Relationship<'products'>[];
    ingress?: { serverUrl: string; streamKey: string; streamType: 'rtmp' | 'whip' };
  };
  ticketing?: {
    price: number;
    currency: string;
    ticketProduct?: Relationship<'products'>;
    maxTickets?: number;
    previewDurationSeconds: number;
    enableTipping: boolean;
  };
  livekitRoomName: string;    // Auto-generated LiveKit SFU room ID
}
```

---

## Subpath Exports

```typescript
// Main plugin factory (server-side Payload config)
import { livekitPlugin } from '@bunyaan/payload-livekit'

// Turnkey drop-in components (client-side)
import {
  LiveConference,
  LiveStreamPlayer,
  LiveStreamStudio,
  LiveAudioRoom,
  VoiceCallWidget,
  CallButton,
  IncomingCallListener,
  FloatingCallWindow,
  LiveRoomBlockView,
} from '@bunyaan/payload-livekit/client'

// Modular UI primitives (client-side)
import {
  LiveRoomProvider,
  useLiveRoomContext,
  VideoTrackView,
  AudioVisualizer,
  ParticipantTile,
  ScreenShareView,
  ControlBar,
  MicToggle,
  CameraToggle,
  ScreenShareToggle,
  LeaveButton,
  HandRaiseButton,
  DeviceSettingsModal,
  LiveChatBox,
  ReactionOverlay,
  ParticipantListSheet,
  NetworkQualityBadge,
  CallRingingDialog,
  LiveRoomLobby,
  WaitingRoomView,
  LobbyHostQueue,
  BreakoutRoomsPanel,
  LivePollsPanel,
  LiveQnAPanel,
  SuperChatModal,
  TipJarButton,
  PinnedSuperChatBanner,
  LiveSubtitlesOverlay,
  VirtualBackgroundSelector,
} from '@bunyaan/payload-livekit/ui'

// Headless React hooks (client-side)
import {
  useLiveRoom,
  useLiveMedia,
  useLiveParticipants,
  useLiveCall,
  useLiveChat,
  useLiveDevices,
  useLiveShopping,
  useLiveEgress,
  useLiveLobby,
  useBreakoutRooms,
  useLivePolls,
  useLiveQnA,
  useSuperChat,
  useLiveSubtitles,
  useVirtualBackground,
} from '@bunyaan/payload-livekit/hooks'

// Server Actions (Next.js App Router)
import {
  getJoinTokenAction,
  createLiveRoomAction,
  endLiveRoomAction,
  startRecordingAction,
  stopRecordingAction,
  startMultistreamAction,
  stopMultistreamAction,
  muteParticipantAction,
  kickParticipantAction,
} from '@bunyaan/payload-livekit/actions'

// Server-only services (DO NOT import in client components)
import {
  generateToken,
  generateRoomToken,
  createLiveKitRoom,
  deleteLiveKitRoom,
  listLiveKitRooms,
  getParticipants,
  removeParticipant,
  muteParticipantTrack,
  updateRoomMetadata,
  sendRoomData,
  initiateCall,
  joinCall,
  startRoomCompositeRecording,
  startMultistreamEgress,
  stopEgress,
  listEgresses,
  createRtmpIngress,
  createWhipIngress,
  deleteIngress,
  listIngresses,
  verifyAndParseWebhook,
  resolveRoomStatusFromEvent,
  generateMeetingSummary,
  dispatchAgent,
  getAgentWorkerTemplate,
  verifyTicketAccess,
  isE2EESupported,
  enableE2EE,
  disableE2EE,
} from '@bunyaan/payload-livekit/server'
```

---

## Hooks Reference

### `useLiveRoom(slug, options)`

Core hook for connecting to a LiveKit room.

```tsx
const {
  room,                // livekit-client Room instance
  connectionState,     // 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'
  error,               // Error | null
  participants,        // (LocalParticipant | RemoteParticipant)[]
  activeSpeaker,       // RemoteParticipant | null
  connect,             // (token, serverUrl) => Promise<void>
  disconnect,          // () => Promise<void>
} = useLiveRoom('my-room-slug', {
  token: 'optional-prefetched-token',
  autoConnect: true,
  onConnected: (room) => {},
  onDisconnected: () => {},
  onError: (error) => {},
})
```

### `useLiveMedia()`

Controls for local audio/video tracks. Must be inside `<LiveRoomProvider>`.

```tsx
const {
  localVideoTrack,
  localAudioTrack,
  isMicEnabled,
  isCameraEnabled,
  isScreenSharing,
  toggleMic,           // () => Promise<void>
  toggleCamera,        // () => Promise<void>
  toggleScreenShare,   // () => Promise<void>
} = useLiveMedia()
```

### `useLiveCall(options)`

Complete 1:1 calling flow with state machine.

```tsx
const {
  callState,           // 'idle' | 'calling' | 'ringing' | 'connected' | 'ended' | 'declined'
  caller,
  callee,
  callType,            // 'audio' | 'video'
  duration,            // "00:45" formatted
  startCall,           // ({ targetUserId, targetName, callType }) => Promise<void>
  acceptCall,          // () => Promise<void>
  declineCall,         // () => void
  endCall,             // () => void
} = useLiveCall({ onIncomingCall: (caller, callId, type) => {} })
```

### `useLiveChat()`

Data-channel chat over WebRTC.

```tsx
const {
  messages,            // ChatMessage[]
  sendMessage,         // (text: string) => void
  unreadCount,
  clearUnread,
} = useLiveChat()
```

### `useLiveParticipants()`

Access participant list and active speaker.

```tsx
const {
  participants,        // Participant[]
  activeSpeaker,       // Participant | null
  localParticipant,    // LocalParticipant
} = useLiveParticipants()
```

### `useLiveDevices()`

Enumerate and select media devices.

```tsx
const {
  audioInputs,         // MediaDevice[]
  audioOutputs,        // MediaDevice[]
  videoInputs,         // MediaDevice[]
  selectedAudioInput,
  selectedAudioOutput,
  selectedVideoInput,
  setAudioInput,       // (deviceId: string) => Promise<void>
  setAudioOutput,      // (deviceId: string) => Promise<void>
  setVideoInput,       // (deviceId: string) => Promise<void>
} = useLiveDevices()
```

### `useLiveShopping()`

Live commerce features for featured products and flash deals.

```tsx
const {
  pinnedProduct,       // PinnedProduct | null
  flashDeal,           // FlashDeal | null
  pinProduct,          // (productId: string) => void
  unpinProduct,        // () => void
  startFlashDeal,      // (deal: FlashDeal) => void
  endFlashDeal,        // () => void
} = useLiveShopping()
```

### `useLiveEgress()`

Control cloud recording and multistreaming.

```tsx
const {
  activeEgresses,      // ActiveEgress[]
  isRecording,
  isStreaming,
  startRecording,      // (options?) => Promise<void>
  stopRecording,       // () => Promise<void>
  startMultistream,    // (destinations) => Promise<void>
  stopMultistream,     // () => Promise<void>
} = useLiveEgress()
```

### `useLiveLobby()`

Waiting room management for hosts.

```tsx
const {
  waitingParticipants, // WaitingParticipant[]
  admitParticipant,    // (identity: string) => Promise<void>
  denyParticipant,     // (identity: string) => Promise<void>
  admitAll,            // () => Promise<void>
} = useLiveLobby()
```

### `useBreakoutRooms()`

Host-only breakout room management.

```tsx
const {
  breakoutRooms,       // BreakoutRoom[]
  activeBreakoutRoomId,
  timeRemaining,       // seconds
  createBreakoutRooms, // (count, durationSeconds, autoAssign?) => void
  transferParticipant, // (identity, targetRoomId) => void
  broadcastAnnouncement, // (message) => void
  endBreakoutRooms,    // () => void
} = useBreakoutRooms()
```

### `useLivePolls()`

Create and manage live polls.

```tsx
const {
  activePoll,          // Poll | null
  polls,               // Poll[]
  submitVote,          // (pollId, optionId) => void
  createPoll,          // (question, options[]) => void
  closePoll,           // (pollId) => void
  publishResults,      // (pollId) => void
} = useLivePolls()
```

### `useLiveQnA()`

Audience Q&A with upvoting.

```tsx
const {
  questions,           // QnAQuestion[]
  submitQuestion,      // (text: string) => void
  upvoteQuestion,      // (questionId: string) => void
  markAnswered,        // (questionId: string) => void
  pinQuestion,         // (questionId: string) => void
} = useLiveQnA()
```

### `useSuperChat()`

Tip messages with color badges.

```tsx
const {
  superChats,          // SuperChatMessage[]
  activePinnedTip,     // Currently pinned super chat (2-min timer)
  sendSuperChat,       // ({ text, amount, currency }) => Promise<void>
  isProcessing,
  error,
} = useSuperChat()
```

### `useLiveSubtitles(locale)`

Receive AI-generated captions from a LiveKit Agent.

```tsx
const {
  currentCaption,      // SubtitleSegment | null
  subtitles,           // SubtitleSegment[] (history)
  activeLanguage,      // 'en' | 'ar' | ...
  setLanguage,         // (locale) => void
  isSpeaking,
  isAgentConnected,
} = useLiveSubtitles('en')
```

### `useVirtualBackground()`

Blur or replace video background.

```tsx
const {
  isSupported,         // boolean
  mode,                // 'none' | 'blur' | 'image'
  blurRadius,
  backgroundImageUrl,
  setBackgroundBlur,   // (radius?) => Promise<void>
  setBackgroundImage,  // (imageUrl) => Promise<void>
  disableBackground,   // () => Promise<void>
} = useVirtualBackground()
```

---

## UI Components

### Turnkey Composites

| Component | Description |
|-----------|-------------|
| `<LiveConference>` | Full video conference with chat, participants list, controls |
| `<LiveStreamPlayer>` | Viewer experience for live streams with reactions and chat |
| `<LiveStreamStudio>` | Host/broadcaster view with recording controls |
| `<LiveAudioRoom>` | Audio-only room with visualizers |
| `<VoiceCallWidget>` | Floating mini-player for active calls |
| `<CallButton>` | One-click call initiation button |
| `<IncomingCallListener>` | Global listener for incoming call notifications |
| `<FloatingCallWindow>` | Draggable mini call window |
| `<LiveRoomBlockView>` | Page builder block renderer |

### UI Primitives

| Component | Description |
|-----------|-------------|
| `<LiveRoomProvider>` | Context provider for all hooks |
| `<VideoTrackView>` | Renders a video track to canvas |
| `<AudioVisualizer>` | Audio level visualization |
| `<ParticipantTile>` | Avatar, name, mute indicator |
| `<ScreenShareView>` | Screen share display |
| `<ControlBar>` | Floating or docked media controls |
| `<MicToggle>` / `<CameraToggle>` | Media toggle buttons |
| `<ScreenShareToggle>` | Screen share toggle |
| `<LeaveButton>` | Leave room button |
| `<HandRaiseButton>` | Hand raise toggle |
| `<DeviceSettingsModal>` | Audio/video device selector |
| `<LiveChatBox>` | Full chat interface |
| `<ReactionOverlay>` | Floating emoji reactions |
| `<ParticipantListSheet>` | Participant list sidebar |
| `<NetworkQualityBadge>` | Connection quality indicator |
| `<CallRingingDialog>` | Incoming call UI |
| `<LiveRoomLobby>` | Pre-join device check screen |
| `<WaitingRoomView>` | Waiting room animation |
| `<LobbyHostQueue>` | Host view of waiting participants |
| `<BreakoutRoomsPanel>` | Host breakout room controls |
| `<LivePollsPanel>` | Create and vote on polls |
| `<LiveQnAPanel>` | Audience Q&A with upvoting |
| `<SuperChatModal>` | Tip amount selector and message |
| `<TipJarButton>` | Opens super chat modal |
| `<PinnedSuperChatBanner>` | Pinned tip display |
| `<LiveSubtitlesOverlay>` | Bilingual AI captions |
| `<VirtualBackgroundSelector>` | Background picker with preview |

---

## Server Actions

Use these in Next.js App Router server components or client components via `'use server'`:

```typescript
import { getJoinTokenAction } from '@bunyaan/payload-livekit/actions'

// Server Component
const { token, serverUrl } = await getJoinTokenAction({
  roomSlug: 'my-room',
  participantName: 'John Doe',
  userId: '123',
  role: 'participant',
})

// Or in a Client Component
'use client'
import { getJoinTokenAction, createLiveRoomAction } from '@bunyaan/payload-livekit/actions'

async function handleJoin() {
  const { token, serverUrl } = await getJoinTokenAction({
    roomSlug: 'my-room',
    participantName: 'Jane',
  })
}

async function handleCreateRoom() {
  const room = await createLiveRoomAction({
    title: 'Team Standup',
    roomType: 'conference',
    hostUserId: currentUser.id,
    settings: { maxParticipants: 20, enableChat: true },
  })
}
```

### Available Actions

| Action | Description |
|--------|-------------|
| `getJoinTokenAction` | Generate a participant access token |
| `createLiveRoomAction` | Create a new live room |
| `endLiveRoomAction` | End an active room |
| `startRecordingAction` | Start cloud recording |
| `stopRecordingAction` | Stop cloud recording |
| `startMultistreamAction` | Start multistreaming to platforms |
| `stopMultistreamAction` | Stop multistreaming |
| `muteParticipantAction` | Mute a participant's track |
| `kickParticipantAction` | Remove a participant from room |

---

## REST API Endpoints

All endpoints are mounted under `/api/livekit` by default.

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/livekit/token` | Generate participant access token |
| `GET` | `/api/livekit/rooms` | List active LiveKit rooms |
| `GET` | `/api/livekit/rooms/:roomName/participants` | Get participants in a room |
| `DELETE` | `/api/livekit/rooms/:roomName/participants/:identity` | Kick a participant |
| `POST` | `/api/livekit/rooms/:roomName/mute` | Mute a participant's track |
| `POST` | `/api/livekit/call/start` | Initiate a 1:1 call |
| `POST` | `/api/livekit/call/respond` | Accept or decline a call |
| `POST` | `/api/livekit/webhooks` | LiveKit server webhook receiver |

### Token Request Example

```bash
curl -X POST https://your-site.com/api/livekit/token \
  -H "Content-Type: application/json" \
  -d '{
    "roomSlug": "my-room",
    "participantName": "John Doe",
    "role": "participant"
  }'
```

Response:

```json
{
  "token": "eyJ0eXAi...",
  "serverUrl": "wss://project.livekit.cloud",
  "roomName": "lk_my-room_1234567890",
  "participantIdentity": "participant_john_doe_1234567890",
  "expiresAt": 1735689600000
}
```

---

## Webhooks

The plugin automatically handles these LiveKit webhook events:

| Event | Plugin Action |
|-------|---------------|
| `room_started` | Updates room status to `live` |
| `room_finished` | Updates room status to `ended` |
| `participant_joined` | Creates a `live-sessions` record |
| `participant_left` | Updates session with `leftAt` and duration |
| `egress_ended` | Updates `live-recordings` with file URL and metadata |

Configure webhooks in your LiveKit Cloud dashboard or self-hosted config:

```
https://your-domain.com/api/livekit/webhooks
```

---

## LiveKit Agents (AI)

For real-time transcription and AI features, you need to run a LiveKit Agent worker. The plugin provides helpers:

```typescript
import { dispatchAgent, getAgentWorkerTemplate } from '@bunyaan/payload-livekit/server'

// Dispatch a transcription agent to a room
await dispatchAgent({
  roomName: 'lk_my-room_123',
  agentType: 'transcriber',
})

// Get a Python worker template
const template = getAgentWorkerTemplate('transcriber')
// Returns a Python code sample using livekit-agents + Deepgram
```

See the [LiveKit Agents documentation](https://docs.livekit.io/agents/) for full setup.

---

## E2EE & HIPAA Compliance

### Enable End-to-End Encryption

```typescript
import { enableE2EE, disableE2EE, isE2EESupported } from '@bunyaan/payload-livekit/server'

if (isE2EESupported()) {
  await enableE2EE(room, {
    passphrase: 'shared-secret-phrase',
    iterations: 100000,
  })
}
```

### HIPAA Audit Logs

Enable the audit logs collection:

```typescript
livekitPlugin({
  collections: {
    liveAuditLogs: {},  // Enables the collection
  },
})
```

The collection records:
- `session_started` / `session_ended`
- `patient_joined` / `practitioner_joined`
- `consent_captured` (with verbatim consent text)
- `recording_started` / `recording_stopped`
- `e2ee_enabled`
- `access_denied`

All records include IP address, user agent, and cannot be edited or deleted.

---

## Live Shopping & Monetization

### Ticketed Events

Set `access: 'ticketed'` on a room and configure the `ticketing` group:

```typescript
await payload.create({
  collection: 'live-rooms',
  data: {
    title: 'Exclusive Webinar',
    roomType: 'stream',
    access: 'ticketed',
    ticketing: {
      price: 29.99,
      currency: 'USD',
      ticketProduct: productId,  // Linked to your products collection
      maxTickets: 500,
      previewDurationSeconds: 180,  // 3-minute free preview
      enableTipping: true,
    },
  },
})
```

### Super Chats

```tsx
import { useSuperChat } from '@bunyaan/payload-livekit/hooks'
import { SuperChatModal, TipJarButton, PinnedSuperChatBanner } from '@bunyaan/payload-livekit/ui'

function StreamWithTipping() {
  const { superChats, activePinnedTip, sendSuperChat, isProcessing } = useSuperChat()
  const [showModal, setShowModal] = useState(false)

  return (
    <>
      <TipJarButton onClick={() => setShowModal(true)} />
      
      {activePinnedTip && (
        <PinnedSuperChatBanner superChat={activePinnedTip} />
      )}
      
      <SuperChatModal
        open={showModal}
        onOpenChange={setShowModal}
        onSend={sendSuperChat}
        currency="USD"
        isProcessing={isProcessing}
      />
    </>
  )
}
```

### Featured Products (Live Shopping)

```tsx
import { useLiveShopping } from '@bunyaan/payload-livekit/hooks'

function LiveShoppingStream() {
  const { pinnedProduct, flashDeal, pinProduct, startFlashDeal } = useLiveShopping()

  const handlePinProduct = (productId: string) => {
    pinProduct(productId)
  }

  const handleFlashDeal = () => {
    startFlashDeal({
      productId: 'product-123',
      discountPercent: 20,
      durationSeconds: 300,  // 5 minutes
    })
  }

  return (
    <div>
      {pinnedProduct && <ProductCard product={pinnedProduct} />}
      {flashDeal && <FlashDealBanner deal={flashDeal} />}
    </div>
  )
}
```

---

## Page Builder Block

The plugin exports a Payload block schema for use in page builders:

```typescript
import { liveRoomBlock } from '@bunyaan/payload-livekit'

// In your page collection config
{
  slug: 'pages',
  fields: [
    {
      name: 'layout',
      type: 'blocks',
      blocks: [
        liveRoomBlock,
        // ... other blocks
      ],
    },
  ],
}
```

Render with the provided component:

```tsx
import { LiveRoomBlockView } from '@bunyaan/payload-livekit/client'

function RenderBlock({ block }) {
  if (block.blockType === 'liveRoomBlock') {
    return (
      <LiveRoomBlockView
        room={block.room}
        displayMode={block.displayMode}
        height={block.height}
        enableChat={block.enableChat}
        enableReactions={block.enableReactions}
      />
    )
  }
}
```

---

## Examples

### Basic Video Conference

```tsx
import { LiveConference } from '@bunyaan/payload-livekit/client'

export default function MeetingPage() {
  return (
    <div className="h-screen">
      <LiveConference
        slug="team-standup"
        enableChat
        enableScreenShare
        enableParticipantList
        layout="speaker"
        onLeaveUrl="/dashboard"
      />
    </div>
  )
}
```

### Live Stream Viewer

```tsx
import { LiveStreamPlayer } from '@bunyaan/payload-livekit/client'

export default function WatchStream({ slug }: { slug: string }) {
  return (
    <LiveStreamPlayer
      slug={slug}
      enableChat
      enableReactions
      showViewerCount
    />
  )
}
```

### Custom UI with Hooks

```tsx
import { LiveRoomProvider, useLiveRoomContext } from '@bunyaan/payload-livekit/ui'
import { useLiveMedia, useLiveParticipants } from '@bunyaan/payload-livekit/hooks'

function MyCustomRoom() {
  return (
    <LiveRoomProvider slug="my-room">
      <CustomRoomUI />
    </LiveRoomProvider>
  )
}

function CustomRoomUI() {
  const { connectionState } = useLiveRoomContext()
  const { isMicEnabled, toggleMic, toggleCamera } = useLiveMedia()
  const { participants, activeSpeaker } = useLiveParticipants()

  if (connectionState !== 'connected') {
    return <div>Connecting...</div>
  }

  return (
    <div>
      <h2>Participants: {participants.length}</h2>
      <button onClick={toggleMic}>
        {isMicEnabled ? 'Mute' : 'Unmute'}
      </button>
      <button onClick={toggleCamera}>
        Toggle Camera
      </button>
    </div>
  )
}
```

### Server-Side Token Generation

```typescript
// app/api/join-room/route.ts
import { generateToken } from '@bunyaan/payload-livekit/server'

export async function POST(req: Request) {
  const { roomSlug, userName } = await req.json()
  
  const { token, serverUrl } = await generateToken({
    roomSlug,
    participantName: userName,
    role: 'participant',
  })

  return Response.json({ token, serverUrl })
}
```

### 1:1 Video Call

```tsx
import { useLiveCall } from '@bunyaan/payload-livekit/hooks'
import { CallButton, IncomingCallListener, FloatingCallWindow } from '@bunyaan/payload-livekit/client'

function ChatWithCallButton({ targetUserId, targetName }) {
  const { callState, startCall, acceptCall, declineCall, endCall } = useLiveCall({
    onIncomingCall: (caller, callId, type) => {
      // Show incoming call UI
    },
  })

  return (
    <>
      <IncomingCallListener />
      
      <CallButton
        targetUserId={targetUserId}
        targetName={targetName}
        callType="video"
      />
      
      {callState === 'connected' && (
        <FloatingCallWindow onEnd={endCall} />
      )}
    </>
  )
}
```

---

## MACH Architecture & Standalone Payload CMS

`@bunyaan/payload-livekit` is completely **independent from Asaas** and follows **MACH** principles (**M**icroservices, **A**PI-first, **C**loud-native, **H**eadless):

- **Zero Asaas dependency**: Works in any Payload CMS 3.x project (`users` or any custom `usersCollection`, localized or non-localized, with or without `orders`/`reservations`).
- **Optional peers**: `next`, `react`, `react-dom`, and `@payloadcms/ui` are optional peer dependencies — pure headless Payload API servers only need `payload` + `livekit-server-sdk`.
- **Multi-instance / cloud-native config**: Runtime configuration is resolved per-Payload-instance from `payload.config.custom.livekitPlugin` before falling back to any module singleton.
- **API-first parity**: Every room, call, lobby, egress, ingress, agent dispatch, AI summary, and compliance consent operation is exposed over HTTP REST under `/api/livekit/*`.
- **Headless SDK (`@bunyaan/payload-livekit/sdk`)**: Zero-dependency TypeScript HTTP client + canonical WebRTC data-channel protocol for Web, React Native / Expo, Node.js, Deno, Bun, and Edge runtimes.

### Standalone Payload CMS Setup (No Asaas, No Next.js Required)

```typescript
import { buildConfig } from 'payload'
import { livekitPlugin } from '@bunyaan/payload-livekit'

export default buildConfig({
  plugins: [
    livekitPlugin({
      serverUrl: process.env.LIVEKIT_URL,
      apiKey: process.env.LIVEKIT_API_KEY,
      apiSecret: process.env.LIVEKIT_API_SECRET,
      webhookSecret: process.env.LIVEKIT_WEBHOOK_SECRET,
      // Auto-detected from config.admin.user, or override explicitly:
      usersCollection: 'members',
      allowedRoleOptions: [
        { label: 'Admin', value: 'admin' },
        { label: 'Doctor', value: 'doctor' },
        { label: 'Patient', value: 'patient' },
      ],
      // Optional: support external mobile JWTs (Firebase, Auth0, Better Auth, etc.)
      resolveUser: async (req) => {
        const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
        if (!bearer) return null
        return verifyExternalJwt(bearer)
      },
      // Optional: custom ticket verification for `access: 'ticketed'` rooms
      verifyTicket: async ({ user, room }) => ({
        hasAccess: await checkSubscription(user.id, room.id),
        previewDurationSeconds: 120,
      }),
      // Optional lifecycle hooks for APNs/FCM/CallKit push alerts, analytics, etc.
      hooks: {
        onCallInitiated: async ({ callId, callerName, calleeUserId, callType }) => {
          await sendPushNotification(calleeUserId, { callId, callerName, callType })
        },
        onCallAccepted: async ({ callId }) => {},
        onCallDeclined: async ({ callId }) => {},
        onCallEnded: async ({ callId }) => {},
        onRoomCreated: async ({ roomId, slug }) => {},
        onRoomEnded: async ({ roomId, slug }) => {},
        onSessionEnded: async ({ userId, durationSeconds }) => {},
      },
    }),
  ],
})
```

### Mobile App Integration (React Native / Expo / Flutter / Swift / Kotlin)

Install `@bunyaan/payload-livekit` (or copy the REST contract) and use the zero-dependency `@bunyaan/payload-livekit/sdk` entry point with your native LiveKit SDK (`@livekit/react-native`, `livekit_client` for Flutter, `livekit-client-sdk-swift`, or `livekit-android`):

```typescript
import {
  createLiveKitClient,
  LIVEKIT_DATA_TOPICS,
  encodeDataPacket,
  decodeDataPacket,
} from '@bunyaan/payload-livekit/sdk'

const livekit = createLiveKitClient({
  baseUrl: 'https://api.example.com',
  authToken: () => secureStore.getItem('auth_token'),
  authScheme: 'JWT', // or 'Bearer' when using custom resolveUser
})

// 1. Check capabilities / health
const health = await livekit.getHealth()

// 2. Fetch public room info (secrets stripped server-side)
const { room } = await livekit.getRoom('standup-daily')

// 3. Mint a LiveKit join token (server enforces role & access control)
const { token, serverUrl, role } = await livekit.getToken({
  roomSlug: 'standup-daily',
  participantName: 'Mobile User',
})

// 4. Hydrate incoming calls on CallKit / FCM wakeup or app resume
const { calls } = await livekit.getPendingCalls()

// 5. Capture HIPAA/GDPR consent before joining
await livekit.recordConsent({ roomSlug: 'standup-daily', consentVersion: 'v1' })

// 6. Encode/decode shared data-channel packets across Web & Mobile
const bytes = encodeDataPacket({
  type: LIVEKIT_DATA_TOPICS.chat,
  id: 'msg-1',
  text: 'Hello from mobile!',
  senderIdentity: 'user_42',
  senderName: 'Alice',
  timestamp: Date.now(),
})
const packet = decodeDataPacket(bytes)
```

For cross-origin web apps, wrap your tree in `<LiveKitClientProvider config={{ baseUrl, authToken }}>` so all built-in components and hooks (`<LiveRoomProvider>`, `<LiveCallProvider>`, `<CallButton>`, `useLiveRoom`, `useLiveEgress`, `useLiveLobby`) automatically use your configured client.

### Complete REST API Reference (Base Path: `/api/livekit`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/health` | Public | Plugin status & enabled capabilities |
| `POST` | `/token` | Access-based | Mint LiveKit JWT (returns `role` & `previewDurationSeconds`) |
| `GET` | `/rooms` | Admin / Editor | List active SFU rooms |
| `POST` | `/rooms` | Admin / Editor | Create DB room + provision SFU room |
| `GET` | `/rooms/:roomName` | Public | Sanitized public room DTO |
| `POST` | `/rooms/:roomName/end` | Host / Admin | End SFU room + update status |
| `GET` | `/rooms/:roomName/participants` | Host / Admin | List room participants |
| `GET` | `/directory` | Public / Auth | Sanitized room directory (excludes 1:1 `call` rooms, supports `status`, `roomType`, `access`, `search`, `limit`, `page`) |
| `POST` | `/rooms/:roomName/start` | Host / Admin | Transition a `scheduled` room to `live` |
| `GET` | `/rooms/:roomName/recordings` | Host / Admin | List persisted cloud recordings for a room |
| `DELETE` | `/rooms/:roomName/participants/:identity` | Host / Admin | Remove participant |
| `POST` | `/rooms/:roomName/mute` | Host / Admin | Mute/unmute participant track |
| `POST` | `/rooms/:roomName/lobby/admit` | Host / Admin | Upgrade permissions & admit waiting user |
| `POST` | `/rooms/:roomName/lobby/decline` | Host / Admin | Decline waiting user & disconnect |
| `POST` | `/rooms/:roomName/data` | Host / Admin | Send server-originated data packet |
| `POST` | `/call/start` | Authenticated | Initiate 1:1 call |
| `GET` | `/call/pending` | Authenticated | List active incoming calls (mobile wakeup) |
| `POST` | `/call/respond` | Caller / Callee / Admin | Accept or decline call |
| `POST` | `/call/end` | Caller / Callee / Admin | End active 1:1 call |
| `GET` | `/egress/:roomName` | Host / Admin | List egress jobs |
| `POST` | `/egress/recording/start` | Host / Admin | Start S3/R2 cloud recording |
| `POST` | `/egress/multistream/start` | Host / Admin | Start RTMP multistream |
| `POST` | `/egress/stop` | Host / Admin | Stop egress job |
| `POST` | `/ingress` | Host / Admin | Create RTMP / WHIP ingress |
| `GET` | `/ingress/:roomName` | Host / Admin | List ingresses |
| `DELETE` | `/ingress/:ingressId` | Admin / Editor | Delete ingress |
| `POST` | `/agents/dispatch` | Host / Admin | Dispatch LiveKit AI agent |
| `POST` | `/summary` | Host / Admin | Generate meeting summary (supports `redactPII`) |
| `POST` | `/audit/consent` | Public / Auth | Record HIPAA/GDPR consent event |
| `POST` | `/webhooks` | HMAC Verified | LiveKit server lifecycle webhooks |

---

## Standalone Payload CMS Setup (Without Asaas)

`@bunyaan/payload-livekit` has **zero dependency on `@bunyaan/asaas`**. Add it directly to any Payload CMS 3.x project:

```typescript
import { buildConfig } from 'payload'
import { livekitPlugin } from '@bunyaan/payload-livekit'

export default buildConfig({
  collections: [
    {
      slug: 'members',
      auth: true,
      fields: [{ name: 'role', type: 'select', options: ['admin', 'editor', 'member'] }],
    },
  ],
  admin: { user: 'members' },
  plugins: [
    livekitPlugin({
      usersCollection: 'members', // auto-detected from admin.user if omitted
      adminGroup: 'Video & Live', // applied to all collections AND LiveKit Settings global
      hidden: false,              // set true for pure headless/mobile API servers (keeps REST routes active)
      isAdmin: (user) => user?.role === 'admin',
      resolveUser: async (req) => {
        // Optional: verify external Bearer JWTs (Firebase, Auth0, Better Auth, etc.)
        return req.user ?? null
      },
      verifyTicket: async ({ payload, user, room }) => {
        // Optional: custom pay-per-view verification when you don't use an `orders` collection
        return { hasAccess: false, previewDurationSeconds: 180 }
      },
      globals: {
        liveKitSettings: { label: 'Streaming Settings' }, // or false to disable DB settings global
      },
    }),
  ],
})
```

---

## Customizing the UI (Colors, Fonts, Icons, Labels & Components)

Every turnkey component (`LiveConference`, `LiveAudioRoom`, `LiveStreamStudio`, `LiveStreamPlayer`, `LiveRoomBlockView`) and primitive accepts customization props directly **or** via `<LiveKitUIProvider>` (which supports clean nesting).

```tsx
import { LiveKitUIProvider, LiveConference } from '@bunyaan/payload-livekit/client'
import { Mic, MicOff, Video, VideoOff, PhoneOff } from 'lucide-react'

export function CustomMeeting({ slug, token, serverUrl }: { slug: string; token: string; serverUrl: string }) {
  return (
    <LiveKitUIProvider
      theme={{
        primary: '#0ea5e9',
        primaryText: '#ffffff',
        bg: '#09090b',
        surface: '#18181b',
        text: '#fafafa',
        radius: '12px',
        fontSans: '"Inter", system-ui, sans-serif',
      }}
      icons={{
        micOn: <Mic size={18} />,
        micOff: <MicOff size={18} />,
        cameraOn: <Video size={18} />,
        cameraOff: <VideoOff size={18} />,
        leave: <PhoneOff size={16} />,
      }}
      strings={{
        host: 'Moderator',
        leaveOnly: 'Step Out',
        endForAll: 'Close Meeting for Everyone',
      }}
      components={{
        RoomEndedView: ({ title, message, onReturn }) => (
          <div className="my-ended-screen">
            <h1>{title}</h1>
            <p>{message}</p>
            {onReturn && <button onClick={onReturn}>Go Home</button>}
          </div>
        ),
        // Also replaceable: ParticipantTile, ScreenShareView, ControlBar,
        // MicToggle, CameraToggle, ScreenShareToggle, LeaveButton,
        // HandRaiseButton, LiveChatBox, ParticipantListSheet,
        // DeviceSettingsModal, WaitingRoomView, LobbyHostQueue,
        // ReactionOverlay, AudioVisualizer, RoomLeftView
      }}
    >
      <LiveConference slug={slug} token={token} serverUrl={serverUrl} />
    </LiveKitUIProvider>
  )
}
```

You can also override any `--lk-*` CSS variable globally in your stylesheet (without React props), or build a **100% custom UI** from scratch using the zero-CSS headless hooks exported from `@bunyaan/payload-livekit/hooks` (`useLiveRoom`, `useLiveMedia`, `useLiveParticipants`, `useLiveChat`, `useLiveLobby`, `useLiveReactions`, `useLiveCall`, etc.) and modular primitives from `@bunyaan/payload-livekit/ui`.

---

## MACH Architecture & Mobile Apps

Use `@bunyaan/payload-livekit` as your standalone headless backend for **React Native / Expo, Flutter, Swift, Kotlin, or decoupled web frontends** via the zero-dependency SDK (`@bunyaan/payload-livekit/sdk` — zero React, Next.js, Payload, or LiveKit imports):

```typescript
import { createLiveKitClient, LIVEKIT_DATA_TOPICS, decodeDataPacket } from '@bunyaan/payload-livekit/sdk'

const livekit = createLiveKitClient({
  baseUrl: 'https://api.your-domain.com',
  authScheme: 'Bearer', // or 'JWT' for native Payload auth tokens
  authToken: async () => getStoredAccessToken(),
})

// Browse sanitized live & scheduled rooms (1:1 private calls are automatically excluded)
const directory = await livekit.listDirectory({ status: ['live', 'scheduled'], roomType: ['conference'] })

// Host explicitly starts a scheduled room from mobile or web
await livekit.startRoom('team-standup')

// Request a signed LiveKit JWT (RBAC, passwords, and waiting-room grants enforced server-side)
const { token, serverUrl } = await livekit.getToken({
  roomSlug: 'team-standup',
  participantName: 'Mobile User',
})

// Host lists cloud recordings for a room
const { recordings } = await livekit.listRecordings('team-standup')
```

All real-time data-channel topics (`LIVEKIT_DATA_TOPICS`: `chat`, `lobby`, `poll`, `qna`, `shopping`, `superchat`, `breakout`, `subtitle`, `reaction`, `room`) and JSON packet codecs (`encodeDataPacket`, `decodeDataPacket`) are shared across web and mobile clients.

---

## TypeScript Support

The plugin is fully typed. Import types from the main package:

```typescript
import type {
  LiveKitPluginOptions,
  LiveRoom,
  LiveRecording,
  LiveSession,
  RoomType,
  RoomStatus,
  RoomAccess,
  ParticipantRole,
  TokenRequest,
  TokenResponse,
  CallType,
  CallStatus,
  SimulcastPlatform,
  SimulcastDestination,
} from '@bunyaan/payload-livekit'
```

---

## License

**MIT** — Copyright © 2025 [Bunyaan](https://bunyaan.io)

---

## Support

- **Documentation**: [github.com/bunyaan-labs/asaas](https://github.com/bunyaan-labs/asaas)
- **Issues**: [github.com/bunyaan-labs/asaas/issues](https://github.com/bunyaan-labs/asaas/issues)
- **LiveKit Docs**: [docs.livekit.io](https://docs.livekit.io)
