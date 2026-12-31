import Link from 'next/link'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { defaultIsAdmin } from '@bunyaan/asaas/auth'
import {
  getLiveKitConnectionStatus,
  type LiveKitConnectionStatus,
} from '@/lib/getLiveKitConnectionStatus'
import { CreateRoomForm } from './CreateRoomForm'
import { CopyInviteButton } from './CopyInviteButton'

export const dynamic = 'force-dynamic'

interface LiveRoomSummary {
  id: string
  title?: string | Record<string, string>
  slug: string
  roomType: 'conference' | 'stream' | 'call' | 'audio_room'
  status: 'scheduled' | 'live' | 'ended' | 'cancelled'
  access?: string
  password?: string
  settings?: {
    enableWaitingRoom?: boolean
  }
}

function resolveTitle(title: LiveRoomSummary['title'], fallback: string): string {
  if (!title) return fallback
  if (typeof title === 'string') return title
  return title.en || title.ar || fallback
}

export default async function LiveKitDemoHomePage() {
  let rooms: LiveRoomSummary[] = []
  let dbError = false
  let isSignedIn = false
  let isAdmin = false
  let connection: LiveKitConnectionStatus = {
    configured: false,
    serverUrl: '',
    mode: 'self-hosted',
    source: 'missing',
  }

  try {
    const payload = await getPayload({ config: configPromise })
    const requestHeaders = await headers()
    const [authResult, roomRes, connStatus] = await Promise.all([
      payload.auth({ headers: requestHeaders }),
      payload.find({
        collection: 'live-rooms' as any,
        where: {
          and: [
            { roomType: { not_equals: 'call' } },
            { status: { in: ['scheduled', 'live'] } },
          ],
        },
        limit: 24,
        sort: '-createdAt',
        depth: 0,
        overrideAccess: true,
        context: { internalLiveKitRead: true },
      }),
      getLiveKitConnectionStatus(payload),
    ])

    isSignedIn = Boolean(authResult.user)
    isAdmin = Boolean(authResult.user && defaultIsAdmin(authResult.user as any))
    rooms = (roomRes.docs ?? []) as unknown as LiveRoomSummary[]
    connection = connStatus
  } catch {
    dbError = true
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 overflow-x-hidden px-4 py-6 sm:gap-10 sm:px-6 sm:py-12">
      {/* ── Hero Header ─────────────────────────────────────────────────────── */}
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-950 p-5 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200">
            @bunyaan/payload-livekit
          </span>
          <span
            className={`max-w-full break-all rounded-full px-3 py-1 text-xs font-semibold sm:break-normal ${
              connection.configured
                ? 'bg-emerald-500/20 text-emerald-200'
                : 'bg-amber-500/20 text-amber-200'
            }`}
          >
            {connection.configured
              ? `Connected (${connection.mode}): ${connection.serverUrl}`
              : connection.mode === 'managed'
                ? 'Bunyaan Managed LiveKit (Coming Soon)'
                : 'LiveKit server not configured'}
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">LiveKit Demo Hub</h1>
        <p className="max-w-2xl text-sm text-slate-300 sm:text-base">
          A minimal developer reference app for <strong>conference rooms</strong> and{' '}
          <strong>1:1 audio/video calls</strong> powered by{' '}
          <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">@bunyaan/payload-livekit</code>{' '}
          and its zero-dependency headless SDK. Admins can create rooms below, while members and
          the public can join and test live media across browser tabs.
        </p>

        <div className="flex flex-wrap gap-2 pt-2 sm:gap-3">
          <Link
            href="/calls"
            className="w-full rounded-lg bg-indigo-500 px-4 py-2 text-center text-sm font-semibold text-white transition hover:bg-indigo-400 sm:w-auto"
          >
            Open 1:1 Calls Demo
          </Link>
          <Link
            href="/admin/globals/livekit-settings"
            className="flex-1 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-center text-xs font-semibold text-white transition hover:bg-white/20 sm:flex-none sm:px-4 sm:text-sm"
          >
            LiveKit Settings (Admin)
          </Link>
          <Link
            href="/admin/collections/live-rooms"
            className="flex-1 rounded-lg border border-white/20 px-3 py-2 text-center text-xs font-semibold text-slate-100 transition hover:bg-white/10 sm:flex-none sm:px-4 sm:text-sm"
          >
            Manage Rooms
          </Link>
          <Link
            href="/live-showcase"
            className="w-full rounded-lg border border-white/20 px-3 py-2 text-center text-xs font-semibold text-slate-100 transition hover:bg-white/10 sm:w-auto sm:px-4 sm:text-sm"
          >
            CMS Block Example
          </Link>
        </div>
      </header>

      {/* ── Where to Connect Your LiveKit Server ────────────────────────────── */}
      <section
        className={`rounded-2xl border p-4 text-sm sm:p-6 ${
          connection.configured
            ? 'border-emerald-200 bg-emerald-50/60 text-slate-800'
            : 'border-amber-300 bg-amber-50 text-amber-950'
        }`}
      >
        <h2 className="text-base font-bold">LiveKit Server Connection</h2>
        <p className="mt-1">
          Configure your LiveKit SFU connection directly in{' '}
          <Link className="font-semibold underline" href="/admin/globals/livekit-settings">
            Admin → Settings → LiveKit Settings
          </Link>{' '}
          (encrypted at rest with AES-256-GCM — no <code>LIVEKIT_*</code> env variables needed):
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-black/10 bg-white/80 p-4">
            <h3 className="font-semibold text-slate-900">1. Self-Hosted / Third-Party LiveKit</h3>
            <p className="mt-1 text-xs text-slate-600">
              Connect your own self-hosted LiveKit server, a third-party provider like LiveKit
              Cloud, or run locally with Docker:
            </p>
            <pre className="mt-2 max-w-full overflow-x-auto rounded-lg bg-slate-100 p-2 text-[11px] text-slate-800">
              docker run --rm -p 7880:7880 -p 7881:7881 -p 7882:7882/udp livekit/livekit-server --dev
            </pre>
            <p className="mt-2 text-xs text-slate-600">
              Local dev URL: <code>ws://localhost:7880</code>, Key: <code>devkey</code>, Secret:{' '}
              <code>secret</code>
            </p>
            <Link
              href="/admin/globals/livekit-settings"
              className="mt-3 inline-block max-w-full break-all rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Open LiveKit Settings
            </Link>
          </div>
          <div className="min-w-0 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-slate-900">2. Bunyaan Managed</h3>
              <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                Coming Soon
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-700">
              Zero-setup hosted LiveKit WebRTC infrastructure managed by Bunyaan. This service will
              be launching soon.
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-600">
          <strong>Webhooks:</strong> Point LiveKit Server webhooks to{' '}
          <code className="break-all">/api/livekit/webhooks</code>.{' '}
          <strong>Health check:</strong>{' '}
          <a
            className="break-all font-medium underline"
            href="/api/livekit/health"
            target="_blank"
            rel="noreferrer"
          >
            GET /api/livekit/health
          </a>
        </p>
      </section>

      {/* ── Create Your Own Conference Room ─────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-xl font-bold">Create a Conference Room</h2>
          <p className="text-sm text-slate-600">
            Room creation is restricted to administrators via{' '}
            <code className="rounded bg-slate-100 px-1">livekitClient.createRoom()</code>. Members
            and public visitors can join existing rooms below.
          </p>
        </div>
        <CreateRoomForm
          isSignedIn={isSignedIn}
          isAdmin={isAdmin}
          hasCredentials={connection.configured}
        />
      </section>

      {/* ── Existing Conference Rooms ───────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-xl font-bold">Conference Rooms</h2>
            <p className="text-sm text-slate-600">
              Active and scheduled rooms stored in{' '}
              <code className="rounded bg-slate-100 px-1">live-rooms</code>.
            </p>
          </div>
          <Link
            href="/admin/collections/live-rooms"
            className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
          >
            Open in Admin
          </Link>
        </div>

        {dbError ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-700">
            Database is not reachable yet. Start MongoDB or clear <code>DATABASE_URL</code> in
            development to use the in-memory MongoDB server.
          </div>
        ) : rooms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
            <p className="font-semibold text-slate-900">No active or scheduled conference rooms</p>
            <p className="mt-1 text-sm text-slate-600">
              Sign in as an admin to create your first room above, or run{' '}
              <code className="rounded bg-slate-200 px-1.5 py-0.5">
                pnpm --filter @asaas/livekit-demo seed --pages
              </code>{' '}
              to seed sample conference rooms.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => {
              const title = resolveTitle(room.title, room.slug)
              const hasPassword = Boolean(room.password)
              const hasWaitingRoom = Boolean(room.settings?.enableWaitingRoom)
              return (
                <article
                  key={room.id}
                  className="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                        {room.roomType === 'conference' ? 'Conference' : room.roomType}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold uppercase ${
                          room.status === 'live'
                            ? 'bg-red-100 text-red-700'
                            : room.status === 'ended'
                              ? 'bg-slate-200 text-slate-600'
                              : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {room.status}
                      </span>
                    </div>

                    <h3 className="break-words text-lg font-semibold text-slate-900">{title}</h3>
                    <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                      <span className="rounded bg-slate-100 px-2 py-0.5">
                        {room.access === 'members_only' ? 'Members only' : room.access || 'public'}
                      </span>
                      {hasPassword && (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900">
                          Password protected
                        </span>
                      )}
                      {hasWaitingRoom && (
                        <span className="rounded bg-indigo-100 px-2 py-0.5 text-indigo-900">
                          Waiting room
                        </span>
                      )}
                    </div>
                    <p className="break-all text-xs text-slate-500">
                      Slug: <code>{room.slug}</code>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/rooms/${encodeURIComponent(room.slug)}`}
                      className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-center text-sm font-medium text-white hover:bg-slate-800 sm:flex-none sm:py-1.5"
                    >
                      {isAdmin && room.status === 'scheduled' ? 'Start Conference' : 'Join Conference'}
                    </Link>
                    <CopyInviteButton slug={room.slug} label="Copy Link" />
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* ── Developer Code Tour ─────────────────────────────────────────────── */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-bold">Developer Code Tour</h2>
          <p className="mt-1 text-xs text-slate-600">
            Every key file in <code>dev/livekit-demo/</code> is annotated to show how to integrate
            the plugin in your own web or mobile app:
          </p>
          <ul className="mt-3 space-y-1.5 break-words text-xs text-slate-700">
            <li><code className="break-all">src/payload.config.ts</code> — Plugin setup, credentials, role hooks &amp; standalone snippet</li>
            <li><code className="break-all">src/lib/livekitClient.ts</code> — Zero-dependency SDK (<code className="break-all">@bunyaan/payload-livekit/sdk</code>)</li>
            <li><code className="break-all">src/lib/getLiveKitConnectionStatus.ts</code> — Runtime LiveKit Settings config check</li>
            <li><code className="break-all">src/app/(frontend)/CreateRoomForm.tsx</code> — Creating conference rooms from the frontend</li>
            <li><code className="break-all">src/app/(frontend)/rooms/[slug]/RoomClientView.tsx</code> — Pre-join token flow + <code>&lt;LiveConference /&gt;</code></li>
            <li><code className="break-all">src/app/(frontend)/calls/CallsClientView.tsx</code> — 1:1 calling + <code>&lt;IncomingCallListener /&gt;</code></li>
          </ul>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-bold">Core REST Endpoints (Web &amp; Mobile)</h2>
          <p className="mt-1 text-xs text-slate-600">
            All endpoints work identically from browsers (cookies) and native mobile apps (JWT /
            Bearer):
          </p>
          <ul className="mt-3 space-y-1.5 break-words text-xs text-slate-700">
            <li><code className="break-all">GET /api/livekit/health</code> — LiveKit connection &amp; capabilities</li>
            <li><code className="break-all">POST /api/livekit/rooms</code> — Create &amp; provision a conference room</li>
            <li><code className="break-all">POST /api/livekit/rooms/:slug/end</code> — End a room (host/admin)</li>
            <li><code className="break-all">POST /api/livekit/token</code> — Mint LiveKit JWT (enforces roles &amp; waiting room)</li>
            <li><code className="break-all">POST /api/livekit/call/start</code> — Start a 1:1 audio/video call</li>
            <li><code className="break-all">GET /api/livekit/call/pending</code> — Poll/hydrate incoming calls</li>
            <li><code className="break-all">POST /api/livekit/call/respond</code> &amp; <code>/call/end</code> — Accept, decline, or hang up</li>
            <li><code className="break-all">POST /api/livekit/webhooks</code> — LiveKit server lifecycle events</li>
          </ul>
        </div>
      </section>
    </main>
  )
}
