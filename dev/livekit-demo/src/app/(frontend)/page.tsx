import Link from 'next/link'
import { getPayload } from 'payload'
import configPromise from '@payload-config'

export const dynamic = 'force-dynamic'

interface LiveRoomSummary {
  id: string
  title?: string | Record<string, string>
  slug: string
  roomType: 'conference' | 'stream' | 'call' | 'audio_room'
  status: 'scheduled' | 'live' | 'ended'
  access?: string
}

const ROOM_TYPE_META: Record<string, { label: string; description: string }> = {
  conference: {
    label: 'Video Conference',
    description: 'Grid/speaker view, screen share, live chat, participants list, and device settings.',
  },
  stream: {
    label: 'Live Stream',
    description: 'Viewer player with reactions and chat, plus broadcaster studio (?mode=studio).',
  },
  audio_room: {
    label: 'Audio Room',
    description: 'Audio-only space with mic toggle, hand raising, and audio visualizers.',
  },
  call: {
    label: '1:1 Call',
    description: 'Private ephemeral audio/video room between two participants.',
  },
}

function resolveTitle(title: LiveRoomSummary['title'], fallback: string): string {
  if (!title) return fallback
  if (typeof title === 'string') return title
  return title.en || title.ar || fallback
}

export default async function LiveKitDemoHomePage() {
  let rooms: LiveRoomSummary[] = []
  let dbError = false

  try {
    const payload = await getPayload({ config: configPromise })
    const res = await payload.find({
      collection: 'live-rooms' as any,
      limit: 24,
      sort: '-createdAt',
      depth: 0,
      overrideAccess: true,
    })
    rooms = (res.docs ?? []) as unknown as LiveRoomSummary[]
  } catch {
    dbError = true
  }

  const hasCredentials = Boolean(
    process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET,
  )

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-950 p-8 text-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200">
            @bunyaan/payload-livekit
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              hasCredentials
                ? 'bg-emerald-500/20 text-emerald-200'
                : 'bg-amber-500/20 text-amber-200'
            }`}
          >
            {hasCredentials ? 'LiveKit credentials configured' : 'LiveKit env vars not set'}
          </span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">LiveKit Demo Hub</h1>
        <p className="max-w-2xl text-sm text-slate-300 sm:text-base">
          Explore multi-party video conferencing, live streaming and studio broadcasting, audio
          rooms, 1:1 calling, and CMS page-builder embeds powered by Payload CMS 3 and Next.js 16.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/calls"
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
          >
            Open 1:1 Calls Demo
          </Link>
          <Link
            href="/live-showcase"
            className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            CMS Block Showcase
          </Link>
          <Link
            href="/admin/collections/live-rooms"
            className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
          >
            Manage Rooms in Admin
          </Link>
          <Link
            href="/admin/globals/livekit-settings"
            className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
          >
            LiveKit Settings
          </Link>
        </div>
      </header>

      {!hasCredentials && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-semibold">LiveKit credentials required to connect WebRTC media</p>
          <p className="mt-1">
            Set <code className="rounded bg-amber-100 px-1">LIVEKIT_URL</code>,{' '}
            <code className="rounded bg-amber-100 px-1">LIVEKIT_API_KEY</code>,{' '}
            <code className="rounded bg-amber-100 px-1">LIVEKIT_API_SECRET</code>, and{' '}
            <code className="rounded bg-amber-100 px-1">LIVEKIT_WEBHOOK_SECRET</code> in{' '}
            <code className="rounded bg-amber-100 px-1">dev/livekit-demo/.env</code> (see{' '}
            <code className="rounded bg-amber-100 px-1">.env.example</code>).
          </p>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">Live Rooms</h2>
            <p className="text-sm text-slate-600">
              Rooms stored in the <code className="rounded bg-slate-100 px-1">live-rooms</code>{' '}
              collection.
            </p>
          </div>
          <Link
            href="/admin/collections/live-rooms/create"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
          >
            + Create Room
          </Link>
        </div>

        {dbError ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-700">
            Database is not reachable yet. Start MongoDB or clear <code>DATABASE_URL</code> in
            development to use the in-memory MongoDB server.
          </div>
        ) : rooms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
            <p className="font-semibold text-slate-900">No live rooms yet</p>
            <p className="mt-1 text-sm text-slate-600">
              Run <code className="rounded bg-slate-200 px-1.5 py-0.5">pnpm --filter @asaas/livekit-demo seed --pages</code>{' '}
              to seed sample conference, live stream, and audio rooms, or create one in Payload Admin.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => {
              const meta = ROOM_TYPE_META[room.roomType] ?? ROOM_TYPE_META.conference!
              const title = resolveTitle(room.title, room.slug)
              return (
                <article
                  key={room.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                        {meta.label}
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
                    <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
                    <p className="text-sm text-slate-600">{meta.description}</p>
                    <p className="text-xs text-slate-500">
                      Slug: <code>{room.slug}</code>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/rooms/${room.slug}`}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
                    >
                      {room.roomType === 'stream' ? 'Watch Stream' : 'Join Room'}
                    </Link>
                    {room.roomType === 'stream' && (
                      <Link
                        href={`/rooms/${room.slug}?mode=studio`}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                      >
                        Open Studio
                      </Link>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="font-semibold">REST API</h3>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            <li><code>POST /api/livekit/token</code></li>
            <li><code>GET /api/livekit/rooms</code></li>
            <li><code>POST /api/livekit/call/start</code></li>
            <li><code>POST /api/livekit/call/respond</code></li>
            <li><code>POST /api/livekit/webhooks</code></li>
          </ul>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="font-semibold">Collections</h3>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            <li><Link className="underline" href="/admin/collections/live-rooms">live-rooms</Link></li>
            <li><Link className="underline" href="/admin/collections/live-recordings">live-recordings</Link></li>
            <li><Link className="underline" href="/admin/collections/live-sessions">live-sessions</Link></li>
            <li><Link className="underline" href="/admin/collections/live-audit-logs">live-audit-logs</Link></li>
          </ul>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="font-semibold">Webhook URL</h3>
          <p className="mt-2 text-xs text-slate-600">
            Point LiveKit Cloud or your self-hosted SFU webhooks to{' '}
            <code>/api/livekit/webhooks</code>.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="font-semibold">Media Permissions</h3>
          <p className="mt-2 text-xs text-slate-600">
            Configured via <code>Permissions-Policy</code> for <code>camera</code>,{' '}
            <code>microphone</code>, and <code>display-capture</code>.
          </p>
        </div>
      </section>
    </main>
  )
}
