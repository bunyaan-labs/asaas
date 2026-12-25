'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  CallButton,
  FloatingCallWindow,
  IncomingCallListener,
  LiveCallProvider,
} from '@bunyaan/payload-livekit/client'

export interface CallableUser {
  id: string
  name: string
  email: string
}

export interface CallsClientViewProps {
  users: CallableUser[]
  isSignedIn: boolean
  hasCredentials: boolean
}

/**
 * 1:1 Audio & Video Calls Demo.
 *
 * Demonstrates how `<LiveCallProvider>` shares call state across:
 *   - `<CallButton />`          (starts a call via `POST /api/livekit/call/start`)
 *   - `<IncomingCallListener />` (detects incoming calls via `pollIntervalMs` or custom `subscribe`)
 *   - `<FloatingCallWindow />`   (renders the live `<VoiceCallWidget />` when connected)
 *
 * For instant push ringing in production web or mobile apps, pass a `subscribe`
 * callback backed by WebSockets (`@bunyaan/payload-realtime`), Socket.IO, FCM, or CallKit:
 *
 *   <IncomingCallListener
 *     subscribe={(onIncoming) => socket.on('LIVEKIT_INCOMING_CALL', (p) =>
 *       onIncoming({ userId: p.callerUserId, name: p.callerName }, p.callId, p.callType)
 *     )}
 *   />
 */
export function CallsClientView({ users, isSignedIn, hasCredentials }: CallsClientViewProps) {
  const [lastCallId, setLastCallId] = useState<string | null>(null)

  return (
    <LiveCallProvider>
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 overflow-x-hidden px-4 py-6 sm:gap-6 sm:px-6 sm:py-12">
        {/* Polls GET /api/livekit/call/pending every 3s while idle so two tabs ring immediately */}
        <IncomingCallListener pollIntervalMs={isSignedIn && hasCredentials ? 3000 : 0} />
        <FloatingCallWindow />

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
          >
            ← Back to Hub
          </Link>
          <h1 className="text-2xl font-bold">1:1 Audio &amp; Video Calls</h1>
        </div>

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
          <p className="font-semibold text-slate-900">How the 1:1 Call Flow Works</p>
          <p className="mt-1">
            1. Caller clicks <strong>Video Call</strong> or <strong>Voice Call</strong> →{' '}
            <code>POST /api/livekit/call/start</code> creates a private <code>members_only</code>{' '}
            call room with a cryptographic UUID and returns the caller&apos;s token.
            <br />
            2. Callee&apos;s <code>&lt;IncomingCallListener pollIntervalMs=&#123;3000&#125; /&gt;</code>{' '}
            (or push/WebSocket <code>subscribe</code>) detects the call via{' '}
            <code>GET /api/livekit/call/pending</code>.
            <br />
            3. Accept/Decline calls <code>POST /api/livekit/call/respond</code> (membership-verified);
            hanging up calls <code>POST /api/livekit/call/end</code>.
          </p>
        </section>

        {!hasCredentials && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            LiveKit server credentials are not configured. Set <code>LIVEKIT_URL</code>,{' '}
            <code>LIVEKIT_API_KEY</code>, and <code>LIVEKIT_API_SECRET</code> in{' '}
            <code>dev/livekit-demo/.env</code> or{' '}
            <Link className="font-semibold underline" href="/admin/globals/livekit-settings">
              Admin → Settings → LiveKit Settings
            </Link>{' '}
            to initiate calls.
          </div>
        )}

        {!isSignedIn ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">Sign in required</p>
            <p className="mt-1">
              The <code>/api/livekit/call/start</code>, <code>/pending</code>,{' '}
              <code>/respond</code>, and <code>/end</code> endpoints require an authenticated user.
            </p>
            <Link
              href="/admin/login"
              className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Sign in via Admin
            </Link>
          </div>
        ) : users.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
            Create a second user in{' '}
            <Link className="underline" href="/admin/collections/users">
              Users
            </Link>{' '}
            to place a 1:1 call across two browser windows/incognito sessions.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{u.name || u.email}</p>
                  <p className="truncate text-xs text-slate-500">{u.email}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <CallButton
                    targetUserId={u.id}
                    targetName={u.name || u.email}
                    callType="audio"
                    onCallStarted={setLastCallId}
                  />
                  <CallButton
                    targetUserId={u.id}
                    targetName={u.name || u.email}
                    callType="video"
                    onCallStarted={setLastCallId}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {lastCallId && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            Call room created: <code>{lastCallId}</code>
          </div>
        )}
      </main>
    </LiveCallProvider>
  )
}
