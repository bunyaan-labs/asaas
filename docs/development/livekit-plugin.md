← [Back to Documentation](../README.md)

---

# LiveKit Plugin — Developer Guide

This guide documents the internal architecture of `@bunyaan/payload-livekit` for developers who want to understand, maintain, or extend the plugin.

## Table of Contents

1. [Overview](#overview)
2. [Directory Structure](#directory-structure)
3. [Architecture Layers](#architecture-layers)
4. [Plugin Entry Point](#plugin-entry-point)
5. [Configuration System](#configuration-system)
6. [Server Layer](#server-layer)
7. [Client Layer](#client-layer)
8. [Data Layer](#data-layer)
9. [Export Architecture](#export-architecture)
10. [Adding New Features](#adding-new-features)
11. [Testing Guidelines](#testing-guidelines)
12. [Common Patterns](#common-patterns)

---

## Overview

The LiveKit plugin follows a layered architecture that separates concerns between:

- **Server Layer** — Services that run on Node.js and communicate with LiveKit Server SDK
- **Client Layer** — React hooks and components that run in the browser
- **Data Layer** — Payload collections, globals, and REST endpoints

The plugin is designed to be tree-shakeable with 6 distinct export paths, allowing consumers to import only what they need.

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Consumer Application                         │
├─────────────────────────────────────────────────────────────────────┤
│   @bunyaan/payload-livekit          (Plugin Factory + Types)        │
│   @bunyaan/payload-livekit/client   (Turnkey Components)            │
│   @bunyaan/payload-livekit/ui       (UI Primitives)                 │
│   @bunyaan/payload-livekit/hooks    (Headless Hooks)                │
│   @bunyaan/payload-livekit/actions  (Server Actions)                │
│   @bunyaan/payload-livekit/server   (Server-only Services)          │
├─────────────────────────────────────────────────────────────────────┤
│                         LiveKit Cloud / Self-Hosted                  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Directory Structure

```
plugins/livekit/
├── src/
│   ├── index.ts                 # Plugin factory + main exports
│   ├── types.ts                 # TypeScript definitions
│   ├── config.ts                # Configuration resolution
│   │
│   ├── actions/                 # Next.js Server Actions
│   │   ├── createLiveRoom.action.ts
│   │   ├── endLiveRoom.action.ts
│   │   ├── getJoinToken.action.ts
│   │   ├── kickParticipant.action.ts
│   │   ├── manageMultistream.action.ts
│   │   ├── manageRecording.action.ts
│   │   └── muteParticipant.action.ts
│   │
│   ├── blocks/                  # Payload Block schema + React view
│   │   ├── liveRoomBlock.ts     # CMS block definition
│   │   └── LiveRoomBlockView.tsx # Frontend renderer
│   │
│   ├── collections/             # Payload Collections
│   │   ├── LiveRooms.ts         # Main room collection
│   │   ├── LiveRecordings.ts    # Cloud recording metadata
│   │   ├── LiveSessions.ts      # Participant join/leave audit
│   │   └── LiveAuditLogs.ts     # HIPAA compliance (opt-in)
│   │
│   ├── components/
│   │   ├── composite/           # Turnkey drop-in components
│   │   │   ├── CallButton.tsx
│   │   │   ├── FloatingCallWindow.tsx
│   │   │   ├── IncomingCallListener.tsx
│   │   │   ├── LiveAudioRoom.tsx
│   │   │   ├── LiveConference.tsx
│   │   │   ├── LiveStreamPlayer.tsx
│   │   │   ├── LiveStreamStudio.tsx
│   │   │   └── VoiceCallWidget.tsx
│   │   │
│   │   └── primitives/          # UI building blocks
│   │       ├── LiveRoomProvider.tsx   # Context provider
│   │       ├── VideoTrackView.tsx
│   │       ├── AudioVisualizer.tsx
│   │       ├── ControlBar.tsx
│   │       ├── MicToggle.tsx
│   │       ├── CameraToggle.tsx
│   │       ├── LiveChatBox.tsx
│   │       ├── BreakoutRoomsPanel.tsx
│   │       ├── LivePollsPanel.tsx
│   │       ├── LiveQnAPanel.tsx
│   │       ├── SuperChatModal.tsx
│   │       ├── LiveSubtitlesOverlay.tsx
│   │       ├── VirtualBackgroundSelector.tsx
│   │       └── ... (28 total)
│   │
│   ├── endpoints/               # Payload REST endpoints
│   │   ├── token.endpoint.ts    # POST /api/livekit/token
│   │   ├── room.endpoint.ts     # Room management endpoints
│   │   ├── call.endpoint.ts     # 1:1 call initiation
│   │   └── webhook.endpoint.ts  # LiveKit server callbacks
│   │
│   ├── exports/                 # Barrel files for subpath exports
│   │   ├── actions.ts           # @bunyaan/payload-livekit/actions
│   │   ├── client.ts            # @bunyaan/payload-livekit/client
│   │   ├── hooks.ts             # @bunyaan/payload-livekit/hooks
│   │   ├── server.ts            # @bunyaan/payload-livekit/server
│   │   └── ui.ts                # @bunyaan/payload-livekit/ui
│   │
│   ├── globals/                 # Payload Globals
│   │   └── LiveKitSettings.ts   # Admin settings panel
│   │
│   ├── hooks/                   # React hooks (headless)
│   │   ├── useLiveRoom.ts       # Core room connection
│   │   ├── useLiveMedia.ts      # Mic/camera control
│   │   ├── useLiveParticipants.ts
│   │   ├── useLiveCall.ts       # 1:1 calling flow
│   │   ├── useLiveChat.ts       # Data channel messaging
│   │   ├── useLiveDevices.ts    # Device enumeration
│   │   ├── useLiveEgress.ts     # Recording control
│   │   ├── useLiveLobby.ts      # Waiting room
│   │   ├── useBreakoutRooms.ts
│   │   ├── useLivePolls.ts
│   │   ├── useLiveQnA.ts
│   │   ├── useSuperChat.ts
│   │   ├── useLiveShopping.ts
│   │   ├── useLiveSubtitles.ts
│   │   └── useVirtualBackground.ts
│   │
│   ├── services/                # Server-only business logic
│   │   ├── token.service.ts     # JWT generation
│   │   ├── room.service.ts      # Room CRUD via LiveKit API
│   │   ├── call.service.ts      # 1:1 call orchestration
│   │   ├── egress.service.ts    # Recording / multistream
│   │   ├── ingress.service.ts   # RTMP/WHIP ingress
│   │   ├── webhook.service.ts   # Event verification
│   │   ├── agent.service.ts     # AI agent dispatch
│   │   ├── ai.service.ts        # Meeting summaries
│   │   ├── e2ee.service.ts      # End-to-end encryption
│   │   └── ticket.service.ts    # Pay-per-view verification
│   │
│   └── __stubs__/               # Type stubs for optional deps
│
├── package.json
├── tsconfig.json
└── README.md                    # User-facing documentation
```

---

## Architecture Layers

### 1. Plugin Factory Layer

The entry point (`src/index.ts`) is a standard Payload plugin factory:

```typescript
export const livekitPlugin =
  (options: LiveKitPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled) return incomingConfig

    // 1. Resolve and cache configuration
    const resolved = resolveConfig(options)
    setResolvedConfig(resolved)

    // 2. Add collections, globals, endpoints
    const config = { ...incomingConfig }
    config.collections.push(createLiveRoomsCollection())
    config.globals.push(LiveKitSettings)
    config.endpoints.push(...createTokenEndpoints())

    return config
  }
```

**Key principle**: The plugin factory only registers Payload configuration. It does not execute side effects or start connections.

### 2. Configuration Layer

The configuration system (`src/config.ts`) uses a singleton pattern:

```typescript
// Resolution happens once during plugin initialization
const resolved = resolveConfig(options)
setResolvedConfig(resolved)

// Services access config via getter
const config = getResolvedConfig()
```

Configuration sources (in priority order):
1. Plugin options passed to `livekitPlugin()`
2. Environment variables (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, etc.)
3. Hardcoded defaults

### 3. Server Layer

Services under `src/services/` are **server-only** and use the `only-server` package to prevent accidental client bundling:

```typescript
// src/services/token.service.ts
import 'only-server'  // Build fails if imported in client code
import { AccessToken } from 'livekit-server-sdk'

export async function generateToken(request: TokenRequest): Promise<TokenResponse> {
  const config = getResolvedConfig()
  const token = new AccessToken(config.apiKey, config.apiSecret, { ... })
  // ...
}
```

**Server services** communicate with:
- LiveKit Server SDK (`livekit-server-sdk`)
- Payload Local API (`payload.find()`, `payload.create()`)
- External APIs (OpenAI for summaries)

### 4. Client Layer

The client layer is split into three tiers:

#### Hooks (Headless)
Pure logic, zero UI. Consumers bring their own components.

```typescript
// src/hooks/useLiveRoom.ts
'use client'
import { Room, RoomEvent } from 'livekit-client'

export function useLiveRoom(slug: string, options = {}) {
  const [room] = useState(() => new Room())
  // Event listeners, state management, callbacks
  return { room, connectionState, participants, connect, disconnect }
}
```

#### Primitives (Building Blocks)
Single-purpose UI components with minimal styling.

```typescript
// src/components/primitives/MicToggle.tsx
'use client'
export function MicToggle({ className }: MicToggleProps) {
  const { isMicEnabled, toggleMic } = useLiveMedia()
  return (
    <button onClick={toggleMic} className={className}>
      {isMicEnabled ? <MicOnIcon /> : <MicOffIcon />}
    </button>
  )
}
```

#### Composites (Turnkey)
Full-featured, ready-to-use components.

```typescript
// src/components/composite/LiveConference.tsx
'use client'
export function LiveConference({ slug, enableChat, layout }: LiveConferenceProps) {
  return (
    <LiveRoomProvider slug={slug}>
      <ParticipantGrid layout={layout} />
      {enableChat && <LiveChatBox />}
      <ControlBar />
    </LiveRoomProvider>
  )
}
```

### 5. Data Layer

Collections and endpoints define the Payload CMS integration.

#### Collections
- `live-rooms` — Core room entity with settings, access control, ticketing
- `live-recordings` — Egress recording metadata
- `live-sessions` — Participant join/leave audit trail
- `live-audit-logs` — HIPAA compliance (opt-in)

#### Endpoints
REST endpoints under `/api/livekit/*`:

| Endpoint | Purpose |
|----------|---------|
| `POST /api/livekit/token` | Generate participant JWT |
| `GET /api/livekit/rooms` | List active LiveKit rooms |
| `POST /api/livekit/call/start` | Initiate 1:1 call |
| `POST /api/livekit/webhooks` | Receive LiveKit callbacks |

---

## Plugin Entry Point

The main export (`src/index.ts`) handles:

1. **Plugin registration** — Collections, globals, endpoints
2. **Configuration resolution** — Options → resolved config
3. **Core re-exports** — Types and collection factories

```typescript
// Plugin factory
export const livekitPlugin = (options) => (config) => { ... }

// Re-exports
export * from './types'
export { resolveConfig, getResolvedConfig } from './config'
export { createLiveRoomsCollection } from './collections/LiveRooms'
export { liveRoomBlock } from './blocks/liveRoomBlock'
```

---

## Configuration System

### Type Definition

```typescript
interface LiveKitPluginOptions {
  disabled?: boolean
  serverUrl?: string
  apiKey?: string
  apiSecret?: string
  webhookSecret?: string
  adminGroup?: string
  enableRestApi?: boolean | { basePath?: string }
  roomDefaults?: { maxParticipants?: number; ... }
  tokenDefaults?: { ttl?: number; permissions?: { ... } }
  egress?: { bucket?: string; accessKey?: string; ... }
  collections?: {
    liveRooms?: false | Partial<CollectionConfig>
    liveRecordings?: false | Partial<CollectionConfig>
    // ...
  }
}
```

### Resolution Flow

```typescript
function resolveConfig(options: LiveKitPluginOptions): ResolvedLiveKitConfig {
  return {
    serverUrl: options.serverUrl || process.env.LIVEKIT_URL || '',
    apiKey: options.apiKey || process.env.LIVEKIT_API_KEY || '',
    // ... merge with defaults
  }
}
```

### Singleton Access

```typescript
let _resolvedConfig: ResolvedLiveKitConfig | null = null

export function setResolvedConfig(config) { _resolvedConfig = config }
export function getResolvedConfig() {
  if (!_resolvedConfig) throw new Error('Plugin not initialized')
  return _resolvedConfig
}
```

---

## Server Layer

### Service Pattern

All services follow this pattern:

```typescript
// src/services/[name].service.ts
import 'only-server'
import { getResolvedConfig } from '../config'

export async function doSomething(params: Input): Promise<Output> {
  const config = getResolvedConfig()
  // Use livekit-server-sdk
  // Return typed result
}
```

### Key Services

| Service | Responsibility |
|---------|----------------|
| `token.service.ts` | Generate AccessToken JWTs with role-based grants |
| `room.service.ts` | CRUD rooms via RoomServiceClient |
| `egress.service.ts` | Start/stop cloud recording and multistreaming |
| `ingress.service.ts` | Provision RTMP/WHIP ingress for OBS |
| `webhook.service.ts` | Verify signatures and parse events |
| `e2ee.service.ts` | Enable/disable end-to-end encryption |

### Token Generation

```typescript
export async function generateToken(request: TokenRequest): Promise<TokenResponse> {
  const config = getResolvedConfig()

  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity,
    name: participantName,
    ttl: effectiveTtl,
  })

  // Role-based grants
  token.addGrant(buildGrants(role, roomName))

  return {
    token: await token.toJwt(),
    serverUrl: config.serverUrl,
    roomName,
    participantIdentity: identity,
    expiresAt: Date.now() + effectiveTtl * 1000,
  }
}

function buildGrants(role: ParticipantRole, roomName: string) {
  switch (role) {
    case 'host':
      return { roomAdmin: true, roomRecord: true, canPublish: true, ... }
    case 'viewer':
      return { canPublish: false, canSubscribe: true, ... }
    // ...
  }
}
```

---

## Client Layer

### Context Architecture

The `LiveRoomProvider` creates a context that all hooks and primitives consume:

```typescript
// src/components/primitives/LiveRoomProvider.tsx
export const LiveRoomContext = createContext<LiveRoomContextValue | null>(null)

export function LiveRoomProvider({ slug, children }) {
  const [room] = useState(() => new Room())
  const [connectionState, setConnectionState] = useState(ConnectionState.Disconnected)

  // Event subscriptions
  useEffect(() => {
    room.on(RoomEvent.ConnectionStateChanged, setConnectionState)
    room.on(RoomEvent.ParticipantConnected, updateRemote)
    // ...
  }, [])

  // Auto-fetch token and connect
  useEffect(() => {
    if (autoConnect) {
      fetch('/api/livekit/token', { body: { roomSlug: slug } })
        .then((data) => room.connect(data.serverUrl, data.token))
    }
  }, [slug])

  return (
    <LiveRoomContext.Provider value={{ room, connectionState, ... }}>
      {children}
    </LiveRoomContext.Provider>
  )
}
```

### Hook Hierarchy

```
LiveRoomProvider (context)
├── useLiveRoomContext()     # Direct context access
├── useLiveRoom()            # Standalone room connection
├── useLiveMedia()           # Requires LiveRoomProvider
├── useLiveParticipants()    # Requires LiveRoomProvider
├── useLiveChat()            # Requires LiveRoomProvider
├── useLiveCall()            # Standalone (creates ephemeral rooms)
└── useLiveDevices()         # Standalone (device enumeration)
```

### Component Composition

Composite components assemble primitives:

```typescript
// src/components/composite/LiveConference.tsx
export function LiveConference({ slug, enableChat, layout }) {
  return (
    <LiveRoomProvider slug={slug}>
      <div className="flex flex-col h-full">
        <main className="flex-1">
          <ParticipantGrid layout={layout} />
          <ScreenShareView />
        </main>
        <aside>
          {enableChat && <LiveChatBox />}
          <ParticipantListSheet />
        </aside>
        <footer>
          <ControlBar />
        </footer>
      </div>
    </LiveRoomProvider>
  )
}
```

---

## Data Layer

### Collection: LiveRooms

The main collection stores room configuration:

```typescript
export const LiveRooms: CollectionConfig = {
  slug: 'live-rooms',
  hooks: {
    beforeChange: [
      ({ data, operation }) => {
        // Auto-generate livekitRoomName
        if (operation === 'create' && data?.slug) {
          return { ...data, livekitRoomName: `lk_${data.slug}_${Date.now()}` }
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', localized: true },
    { name: 'slug', type: 'text', unique: true },
    { name: 'roomType', type: 'select', options: ['conference', 'stream', 'call', 'audio_room'] },
    { name: 'status', type: 'select', options: ['scheduled', 'live', 'ended'] },
    { name: 'host', type: 'relationship', relationTo: 'users' },
    { name: 'settings', type: 'group', fields: [...] },
    { name: 'simulcastDestinations', type: 'array', fields: [...] },
    { name: 'ticketing', type: 'group', fields: [...] },
    { name: 'livekitRoomName', type: 'text', admin: { readOnly: true } },
  ],
}
```

### Webhook Handler

The webhook endpoint updates Payload based on LiveKit events:

```typescript
// src/endpoints/webhook.endpoint.ts
export function createWebhookEndpoint(basePath: string) {
  return {
    path: `${basePath}/webhooks`,
    method: 'post',
    handler: async (req) => {
      const event = await verifyAndParseWebhook(req.body, req.headers)

      switch (event.event) {
        case 'room_started':
          await payload.update({ collection: 'live-rooms', where: { livekitRoomName: { equals: event.room.name } }, data: { status: 'live' } })
          break
        case 'room_finished':
          await payload.update({ ... data: { status: 'ended' } })
          break
        case 'participant_joined':
          await payload.create({ collection: 'live-sessions', data: { ... } })
          break
        // ...
      }
    },
  }
}
```

---

## Export Architecture

### Subpath Exports

The plugin uses Node.js subpath exports for tree-shaking:

```json
// package.json
{
  "exports": {
    ".": "./src/index.ts",
    "./client": "./src/exports/client.ts",
    "./ui": "./src/exports/ui.ts",
    "./hooks": "./src/exports/hooks.ts",
    "./actions": "./src/exports/actions.ts",
    "./server": "./src/exports/server.ts"
  }
}
```

### Export Rules

1. **Main export** (`@bunyaan/payload-livekit`) — Plugin factory, types, collection factories
2. **Client export** (`/client`) — Turnkey composites only, `'use client'` directive
3. **UI export** (`/ui`) — Primitives only, `'use client'` directive
4. **Hooks export** (`/hooks`) — Headless hooks only, `'use client'` directive
5. **Actions export** (`/actions`) — Server Actions with `'use server'`
6. **Server export** (`/server`) — `import 'only-server'` guard, never bundled client-side

### Barrel Files

Each export has a barrel file under `src/exports/`:

```typescript
// src/exports/hooks.ts
'use client'
export { useLiveRoom } from '../hooks/useLiveRoom'
export type { UseLiveRoomReturn } from '../hooks/useLiveRoom'
export { useLiveMedia } from '../hooks/useLiveMedia'
// ...
```

---

## Adding New Features

### Adding a New Hook

1. Create `src/hooks/useNewFeature.ts`:

```typescript
'use client'
import { useCallback, useState } from 'react'
import { useLiveRoomContext } from '../components/primitives/LiveRoomProvider'

export interface UseNewFeatureReturn {
  value: string
  doSomething: () => void
}

export function useNewFeature(): UseNewFeatureReturn {
  const { room } = useLiveRoomContext()
  const [value, setValue] = useState('')

  const doSomething = useCallback(() => {
    // Implementation
  }, [room])

  return { value, doSomething }
}
```

2. Export from `src/exports/hooks.ts`:

```typescript
export { useNewFeature } from '../hooks/useNewFeature'
export type { UseNewFeatureReturn } from '../hooks/useNewFeature'
```

### Adding a New Service

1. Create `src/services/newFeature.service.ts`:

```typescript
import 'only-server'
import { getResolvedConfig } from '../config'

export interface NewFeatureInput { ... }
export interface NewFeatureOutput { ... }

export async function newFeatureService(input: NewFeatureInput): Promise<NewFeatureOutput> {
  const config = getResolvedConfig()
  // Implementation using livekit-server-sdk
}
```

2. Export from `src/exports/server.ts`:

```typescript
export { newFeatureService } from '../services/newFeature.service'
export type { NewFeatureInput, NewFeatureOutput } from '../services/newFeature.service'
```

### Adding a New Component

1. Create `src/components/primitives/NewComponent.tsx`:

```typescript
'use client'
import { useNewFeature } from '../../hooks/useNewFeature'

export interface NewComponentProps {
  className?: string
}

export function NewComponent({ className }: NewComponentProps) {
  const { value, doSomething } = useNewFeature()
  return <div className={className}>{value}</div>
}
```

2. Export from `src/exports/ui.ts`:

```typescript
export { NewComponent } from '../components/primitives/NewComponent'
export type { NewComponentProps } from '../components/primitives/NewComponent'
```

### Adding a New Endpoint

1. Create `src/endpoints/newFeature.endpoint.ts`:

```typescript
import type { Endpoint } from 'payload'

export function createNewFeatureEndpoints(basePath: string): Endpoint[] {
  return [
    {
      path: `${basePath}/new-feature`,
      method: 'post',
      handler: async (req) => {
        // Implementation
        return Response.json({ success: true })
      },
    },
  ]
}
```

2. Register in `src/index.ts`:

```typescript
config.endpoints.push(...createNewFeatureEndpoints(resolved.restApiBasePath))
```

---

## Testing Guidelines

### Unit Tests

Test services in isolation:

```typescript
// __tests__/services/token.service.test.ts
import { generateToken } from '../src/services/token.service'

beforeAll(() => {
  setResolvedConfig({ apiKey: 'test', apiSecret: 'test', ... })
})

test('generates valid JWT', async () => {
  const result = await generateToken({ roomSlug: 'test', participantName: 'John' })
  expect(result.token).toBeTruthy()
  expect(result.expiresAt).toBeGreaterThan(Date.now())
})
```

### Integration Tests

Test endpoints with Payload test utils:

```typescript
// __tests__/endpoints/token.endpoint.test.ts
import { getPayloadTestClient } from 'payload/test'

test('POST /api/livekit/token returns token', async () => {
  const client = await getPayloadTestClient()
  const response = await client.fetch('/api/livekit/token', {
    method: 'POST',
    body: JSON.stringify({ roomSlug: 'test', participantName: 'John' }),
  })
  expect(response.status).toBe(200)
})
```

### Component Tests

Test React components with Testing Library:

```typescript
// __tests__/components/MicToggle.test.tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { MicToggle } from '../src/components/primitives/MicToggle'

test('toggles mic on click', () => {
  const mockToggle = vi.fn()
  vi.mock('../src/hooks/useLiveMedia', () => ({
    useLiveMedia: () => ({ isMicEnabled: true, toggleMic: mockToggle }),
  }))

  render(<MicToggle />)
  fireEvent.click(screen.getByRole('button'))
  expect(mockToggle).toHaveBeenCalled()
})
```

---

## Common Patterns

### Error Handling

Services throw typed errors:

```typescript
export class LiveKitError extends Error {
  constructor(message: string, public code: string, public statusCode: number = 500) {
    super(message)
    this.name = 'LiveKitError'
  }
}

// Usage in service
if (!config.apiKey) {
  throw new LiveKitError('API key not configured', 'CONFIG_MISSING', 500)
}
```

### Type Guards

```typescript
export function isLiveRoom(doc: unknown): doc is LiveRoom {
  return typeof doc === 'object' && doc !== null && 'livekitRoomName' in doc
}
```

### Conditional Rendering

```typescript
// In LiveRoomProvider
admin: {
  condition: (data) => data?.roomType === 'stream',
}
```

### Hook Dependencies

```typescript
// Explicit dependency on room
const { room } = useLiveRoomContext()

const sendData = useCallback((data: Uint8Array) => {
  room?.localParticipant.publishData(data, { reliable: true })
}, [room])  // room in deps
```

---

## Troubleshooting

### "Plugin not initialized" Error

Ensure `livekitPlugin()` is added to your Payload config and the config has been loaded before services are called.

### Server Code in Client Bundle

If you see `import 'only-server'` errors in the browser, you're importing from `/server` in a client component. Use `/actions` for client-callable server logic.

### Token Fetch Fails

Check:
1. `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` are set
2. Payload endpoints are mounted (`enableRestApi: true`)
3. User has permission to access the room

### Webhook Events Not Processing

Verify:
1. `LIVEKIT_WEBHOOK_SECRET` matches LiveKit dashboard
2. Webhook URL is publicly accessible
3. Check Payload logs for verification errors

---

← [Back to Documentation](../README.md)
