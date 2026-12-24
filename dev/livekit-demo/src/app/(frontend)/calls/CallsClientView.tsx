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

export function CallsClientView({ users, isSignedIn, hasCredentials }: CallsClientViewProps) {
  const [lastCallId, setLastCallId] = useState<string | null>(null)

  return (
    <LiveCallProvider>
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-12">
        <IncomingCallListener />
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

        {!hasCredentials && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            LiveKit server credentials are not configured. Set <code>LIVEKIT_URL</code>,{' '}
            <code>LIVEKIT_API_KEY</code>, and <code>LIVEKIT_API_SECRET</code> in{' '}
            <code>dev/livekit-demo/.env</code> to initiate calls.
          </div>
        )}

        {!isSignedIn ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">Sign in required</p>
            <p className="mt-1">
              The <code>/api/livekit/call/start</code> and <code>/api/livekit/call/respond</code>{' '}
              endpoints require an authenticated user.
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
            to place a 1:1 call.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">{u.name || u.email}</p>
                  <p className="text-xs text-slate-500">{u.email}</p>
                </div>
                <div className="flex gap-2">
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
