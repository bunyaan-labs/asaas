'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  LiveAudioRoom,
  LiveConference,
  LiveStreamPlayer,
  LiveStreamStudio,
} from '@bunyaan/payload-livekit/client'
import { livekitClient } from '@/lib/livekitClient'
import { CopyInviteButton } from '../../CopyInviteButton'

export interface InitialJoinedSession {
  token: string
  serverUrl: string
  role?: string
  inWaitingRoom?: boolean
}

export interface RoomClientViewProps {
  slug: string
  title: string
  roomType: 'conference' | 'stream' | 'call' | 'audio_room'
  status: 'scheduled' | 'live' | 'ended' | 'cancelled'
  scheduledStart?: string
  access: string
  mode?: string
  enableChat?: boolean
  enableScreenShare?: boolean
  enableWaitingRoom?: boolean
  hasPassword?: boolean
  hasCredentials: boolean
  serverUrl?: string
  isSignedIn?: boolean
  canEndRoom?: boolean
  hostId?: string
  defaultDisplayName?: string
  /** Pre-minted session passed by the server so room hosts/admins join immediately. */
  initialJoined?: InitialJoinedSession
}

/**
 * Conference & Live Room Client View.
 *
 * Demonstrates the recommended two-step join flow for developers:
 *   1. Pre-join screen collects the participant's display name (and room
 *      password if protected), then calls the headless SDK:
 *        const { token, serverUrl, role, inWaitingRoom } =
 *          await livekitClient.getToken({ roomSlug, participantName, password })
 *   2. Passes the minted `token` and `serverUrl` directly into `<LiveConference />`
 *      (or `<LiveStreamPlayer />`, `<LiveStreamStudio />`, `<LiveAudioRoom />`).
 *
 * The backend enforces RBAC, password verification, room status, and restricted
 * waiting-room SFU grants automatically inside `POST /api/livekit/token`.
 */
export function RoomClientView({
  slug,
  title,
  roomType,
  status,
  scheduledStart,
  access,
  mode,
  enableChat = true,
  enableScreenShare = true,
  enableWaitingRoom = false,
  hasPassword = false,
  hasCredentials,
  isSignedIn = false,
  canEndRoom = false,
  hostId,
  defaultDisplayName = '',
  initialJoined,
}: RoomClientViewProps) {
  const router = useRouter()
  const isBroadcast = roomType === 'stream'
  const isStudio = isBroadcast && canEndRoom && mode !== 'viewer'

  const [displayName, setDisplayName] = useState(defaultDisplayName)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [joining, setJoining] = useState(false)
  const [ending, setEnding] = useState(false)
  const [confirmingEnd, setConfirmingEnd] = useState(false)
  const [leftWhileLive, setLeftWhileLive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [joined, setJoined] = useState<InitialJoinedSession | null>(initialJoined ?? null)

  const handleLeaveOnly = () => {
    setConfirmingEnd(false)
    setError(null)
    setJoined(null)
    setLeftWhileLive(true)
  }

  const handleRejoin = async () => {
    const nameToUse =
      displayName.trim() || defaultDisplayName.trim() || (canEndRoom ? 'Host' : '')
    if (!nameToUse) {
      setLeftWhileLive(false)
      return
    }
    setJoining(true)
    setError(null)
    try {
      const trimmedPassword = password.trim()
      const res = await livekitClient.getToken({
        roomSlug: slug,
        participantName: nameToUse,
        ...(trimmedPassword ? { password: trimmedPassword } : {}),
      })
      if (!res.token || !res.serverUrl) {
        throw new Error(
          'LiveKit credentials are missing. Configure Admin → Settings → LiveKit Settings.',
        )
      }
      setLeftWhileLive(false)
      setJoined({
        token: res.token,
        serverUrl: res.serverUrl,
        role: res.role,
        inWaitingRoom: res.inWaitingRoom,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rejoin room.')
    } finally {
      setJoining(false)
    }
  }

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!displayName.trim()) {
      setError('Please enter your display name.')
      return
    }
    setJoining(true)
    setError(null)
    try {
      const trimmedPassword = password.trim()
      const res = await livekitClient.getToken({
        roomSlug: slug,
        participantName: displayName.trim(),
        ...(trimmedPassword ? { password: trimmedPassword } : {}),
      })
      if (!res.token || !res.serverUrl) {
        throw new Error(
          'LiveKit credentials are missing. Configure Admin → Settings → LiveKit Settings.',
        )
      }
      setLeftWhileLive(false)
      setJoined({
        token: res.token,
        serverUrl: res.serverUrl,
        role: res.role,
        inWaitingRoom: res.inWaitingRoom,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join room.')
    } finally {
      setJoining(false)
    }
  }

  const handleEndRoom = async () => {
    setEnding(true)
    setError(null)
    try {
      await livekitClient.endRoom(slug)
      router.push('/')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end room.')
      setEnding(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-3 overflow-x-hidden px-3 py-3 sm:gap-4 sm:px-6 sm:py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-start gap-2 sm:items-center sm:gap-3">
          <Link
            href="/"
            className="shrink-0 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-card-foreground transition hover:bg-muted sm:px-3 sm:text-sm"
          >
            ← Back to Hub
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-lg font-bold text-foreground sm:text-xl">{title}</h1>
            <p className="break-words text-[11px] text-muted-foreground sm:text-xs">
              Type: <code>{roomType}</code> · Access: <code>{access}</code> · Status:{' '}
              <code>{status}</code>
              {enableWaitingRoom ? ' · Waiting Room Enabled' : ''}
              {joined?.role ? ` · Joined as ${joined.role}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyInviteButton slug={slug} />
          {isBroadcast && canEndRoom && (
            <>
              <Link
                href={`/rooms/${encodeURIComponent(slug)}?mode=viewer`}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium sm:px-3 sm:text-sm ${
                  !isStudio
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-card text-card-foreground hover:bg-muted'
                }`}
              >
                Viewer Player
              </Link>
              <Link
                href={`/rooms/${encodeURIComponent(slug)}?mode=studio`}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium sm:px-3 sm:text-sm ${
                  isStudio
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-card text-card-foreground hover:bg-muted'
                }`}
              >
                Broadcaster Studio
              </Link>
            </>
          )}
          {canEndRoom && status !== 'ended' && status !== 'cancelled' && (
            confirmingEnd ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="lk-header-end-for-all"
                  disabled={ending}
                  onClick={() => void handleEndRoom()}
                  className="rounded-lg bg-destructive px-2.5 py-1.5 text-xs font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-60 sm:px-3 sm:text-sm"
                >
                  {ending ? 'Ending…' : 'End for All'}
                </button>
                {joined && (
                  <button
                    type="button"
                    data-testid="lk-header-leave-only"
                    disabled={ending}
                    onClick={handleLeaveOnly}
                    className="rounded-lg bg-secondary px-2.5 py-1.5 text-xs font-medium text-secondary-foreground hover:opacity-90 disabled:opacity-60 sm:px-3 sm:text-sm"
                  >
                    Leave Only
                  </button>
                )}
                <button
                  type="button"
                  data-testid="lk-header-end-cancel"
                  disabled={ending}
                  onClick={() => setConfirmingEnd(false)}
                  className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-card-foreground hover:bg-muted disabled:opacity-60 sm:px-3 sm:text-sm"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="lk-header-end-room-btn"
                disabled={ending}
                onClick={() => setConfirmingEnd(true)}
                className="rounded-lg bg-destructive px-2.5 py-1.5 text-xs font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-60 sm:px-3 sm:text-sm"
              >
                {ending ? 'Ending…' : isBroadcast ? 'End Broadcast' : 'End Room'}
              </button>
            )
          )}
        </div>
      </div>

      {!hasCredentials && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          LiveKit server credentials are not configured yet. Open{' '}
          <Link className="font-semibold underline" href="/admin/globals/livekit-settings">
            Admin → Settings → LiveKit Settings
          </Link>{' '}
          to configure your Self-Hosted or Third-Party LiveKit server before joining.
        </div>
      )}

      {(status === 'ended' || status === 'cancelled') && !joined ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <p className="text-base font-semibold text-card-foreground">
            {status === 'cancelled'
              ? isBroadcast
                ? 'This broadcast has been cancelled'
                : 'This room has been cancelled'
              : isBroadcast
                ? 'This broadcast has ended'
                : 'This room has ended'}
          </p>
          <p className="mt-1">Choose an active room or broadcast from the demo hub.</p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Back to Hub
          </Link>
        </div>
      ) : access === 'members_only' && !isSignedIn && !canEndRoom && !joined ? (
        <div
          data-testid="lk-members-only-gate"
          className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-sm sm:p-10"
        >
          <p className="text-base font-semibold text-card-foreground">
            {isBroadcast
              ? 'This live broadcast is for members only'
              : 'This room is for members only'}
          </p>
          <p className="mt-2">
            Please sign in to your account to{' '}
            {isBroadcast ? 'watch this live broadcast.' : 'join this room.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/admin/login"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Sign in to Continue
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-muted"
            >
              Back to Hub
            </Link>
          </div>
        </div>
      ) : status === 'scheduled' && !canEndRoom && !joined ? (
        <div
          data-testid="lk-scheduled-not-started"
          className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-sm sm:p-10"
        >
          <p className="text-base font-semibold text-card-foreground">
            This room is scheduled and has not started yet
          </p>
          <p className="mt-2">
            Please wait for the host to start the meeting, then check again.
          </p>
          {scheduledStart && (
            <p className="mt-3 text-xs font-medium text-primary" suppressHydrationWarning>
              Scheduled start: {new Date(scheduledStart).toLocaleString()}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => router.refresh()}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Check Again
            </button>
            <Link
              href="/"
              className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-muted"
            >
              Back to Hub
            </Link>
          </div>
        </div>
      ) : leftWhileLive && !joined && status !== 'ended' && status !== 'cancelled' ? (
        <div
          data-testid="lk-left-room-card"
          className="mx-auto flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-sm sm:p-10"
        >
          <p className="text-base font-semibold text-card-foreground">You left the room</p>
          <p>
            {canEndRoom
              ? 'This room is still live for other participants. You can rejoin anytime or end it for everyone.'
              : 'You have disconnected from this room.'}
          </p>
          {error && (
            <div
              role="alert"
              className="w-full rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              data-testid="lk-demo-rejoin-btn"
              disabled={joining || !hasCredentials}
              onClick={() => void handleRejoin()}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {joining ? 'Rejoining…' : 'Rejoin Room'}
            </button>
            <Link
              href="/"
              className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-muted"
            >
              Back to Hub
            </Link>
          </div>
        </div>
      ) : !joined ? (
        <form
          autoComplete="off"
          onSubmit={(e) => void handleJoin(e)}
          className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm sm:rounded-2xl sm:p-8"
        >
          <div>
            <h2 className="text-lg font-bold text-card-foreground">
              {isBroadcast ? 'Join Live Broadcast' : 'Ready to join?'}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Requests a signed JWT via <code>livekitClient.getToken()</code> and mounts{' '}
              <code>{isBroadcast ? '<LiveStreamPlayer />' : '<LiveConference />'}</code>.
            </p>
          </div>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-card-foreground">
            Display Name
            <input
              type="text"
              name="livekit-participant-display-name"
              autoComplete="off"
              required
              maxLength={40}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary"
            />
          </label>

          {hasPassword && (
            <label className="flex flex-col gap-1.5 text-sm font-medium text-card-foreground">
              Room Password
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  name="livekit-room-join-passcode"
                  autoComplete="off"
                  spellCheck={false}
                  autoCapitalize="off"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter room password"
                  style={
                    showPassword
                      ? undefined
                      : ({ WebkitTextSecurity: 'disc' } as React.CSSProperties)
                  }
                  className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="shrink-0 rounded-lg border border-border bg-background px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={joining || !hasCredentials}
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {joining
              ? 'Requesting Token…'
              : isBroadcast
                ? 'Watch Live Broadcast'
                : 'Join Conference'}
          </button>
        </form>
      ) : (
        <div className="relative z-[60] h-[calc(100dvh-160px)] min-h-[460px] w-full overflow-hidden rounded-xl border border-border bg-background text-foreground sm:min-h-[520px] sm:rounded-2xl md:h-[640px]">
          {roomType === 'stream' && isStudio && (
            <LiveStreamStudio
              slug={slug}
              token={joined.token}
              serverUrl={joined.serverUrl}
              isHost={joined.role === 'host' || canEndRoom}
              hostId={hostId}
              allowMultistream
              onLeaveUrl="/"
              onLeave={handleLeaveOnly}
              onRoomEnded={() => router.refresh()}
            />
          )}
          {roomType === 'stream' && !isStudio && (
            <LiveStreamPlayer
              slug={slug}
              token={joined.token}
              serverUrl={joined.serverUrl}
              hostId={hostId}
              enableChat={enableChat}
              enableReactions
              showViewerCount
              onLeaveUrl="/"
              onRoomEnded={() => router.refresh()}
            />
          )}
          {roomType === 'audio_room' && (
            <LiveAudioRoom
              slug={slug}
              token={joined.token}
              serverUrl={joined.serverUrl}
              isHost={joined.role === 'host' || canEndRoom}
              onLeaveUrl="/"
              onLeave={handleLeaveOnly}
              onRoomEnded={() => router.refresh()}
            />
          )}
          {(roomType === 'conference' || roomType === 'call') && (
            <LiveConference
              slug={slug}
              token={joined.token}
              serverUrl={joined.serverUrl}
              inWaitingRoom={Boolean(joined.inWaitingRoom)}
              enableWaitingRoom={enableWaitingRoom}
              isHost={joined.role === 'host' || canEndRoom}
              hostId={hostId}
              enableChat={enableChat}
              enableScreenShare={enableScreenShare}
              enableParticipantList
              enableReactions
              layout="grid"
              onLeaveUrl="/"
              onLeave={handleLeaveOnly}
              onRoomEnded={() => router.refresh()}
            />
          )}
        </div>
      )}
    </main>
  )
}
