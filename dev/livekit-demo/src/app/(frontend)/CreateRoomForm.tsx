'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { livekitClient } from '@/lib/livekitClient'

export interface CreateRoomFormProps {
  isSignedIn: boolean
  isAdmin: boolean
  hasCredentials: boolean
  defaultRoomType?: 'conference' | 'stream'
}

/**
 * Frontend Conference Room & Live Broadcast Creator (Admin only).
 *
 * Demonstrates how an admin creates and provisions a LiveKit
 * conference room or live broadcast via the headless SDK:
 *
 *   const { room } = await livekitClient.createRoom({
 *     title,
 *     slug,
 *     roomType: 'conference' | 'stream',
 *     access,
 *     password,
 *     settings: { enableWaitingRoom, enableChat, enableScreenShare },
 *   })
 *
 * Under the hood this calls `POST /api/livekit/rooms`, which:
 *   1. Enforces admin-only access (`isAdmin` — `isEditor` returns `false` in this demo)
 *   2. Saves the document in Payload's `live-rooms` collection (with hashed password)
 *   3. Provisions the matching LiveKit SFU room
 *   4. Fires `hooks.onRoomCreated`
 */
function slugifyRoomTitle(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function CreateRoomForm({
  isSignedIn,
  isAdmin,
  hasCredentials,
  defaultRoomType = 'conference',
}: CreateRoomFormProps) {
  const router = useRouter()
  const [roomType, setRoomType] = useState<'conference' | 'stream'>(defaultRoomType)
  const isBroadcast = roomType === 'stream'
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [isSlugEdited, setIsSlugEdited] = useState(false)
  const [access, setAccess] = useState<'public' | 'members_only'>('public')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [enableWaitingRoom, setEnableWaitingRoom] = useState(false)
  const [enableChat, setEnableChat] = useState(true)
  const [enableScreenShare, setEnableScreenShare] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isSignedIn) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        <p className="font-semibold text-card-foreground">
          Admin access required to create rooms or broadcasts
        </p>
        <p className="mt-1">
          To keep the server secure and prevent abuse, only admins can create new conference rooms
          and live broadcasts via <code>POST /api/livekit/rooms</code>. Members and public visitors
          can join existing rooms and watch broadcasts below.
        </p>
        <Link
          href="/admin/login"
          className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          Sign in as Admin
        </Link>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        <p className="font-semibold">Only admins can create new rooms or broadcasts</p>
        <p className="mt-1">
          Your account does not have admin privileges. Creation of conference rooms and live
          broadcasts is restricted to administrators to prevent abuse, while you can still join any
          public or members-only session below.
        </p>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError(isBroadcast ? 'Please enter a broadcast title.' : 'Please enter a room title.')
      return
    }

    const finalSlug = slugifyRoomTitle(slug || title)
    setSubmitting(true)
    setError(null)
    try {
      const { room } = await livekitClient.createRoom({
        title: title.trim(),
        ...(finalSlug ? { slug: finalSlug } : {}),
        roomType,
        access,
        ...(password.trim() ? { password: password.trim() } : {}),
        settings: {
          enableWaitingRoom: isBroadcast ? false : enableWaitingRoom,
          enableChat,
          enableScreenShare,
        },
      })
      router.push(
        isBroadcast
          ? `/rooms/${encodeURIComponent(room.slug)}?mode=studio`
          : `/rooms/${encodeURIComponent(room.slug)}`,
      )
      router.refresh()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isBroadcast
            ? 'Failed to start broadcast.'
            : 'Failed to create room.',
      )
      setSubmitting(false)
    }
  }

  return (
    <form
      autoComplete="off"
      onSubmit={(e) => void handleSubmit(e)}
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm sm:p-6"
    >
      {!hasCredentials && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          Connect your LiveKit server first in{' '}
          <Link className="font-semibold underline" href="/admin/globals/livekit-settings">
            Admin → Settings → LiveKit Settings
          </Link>{' '}
          (Self-Hosted or Third-Party LiveKit) so the SFU room can be provisioned when you submit.
        </div>
      )}

      {/* Session Type selector */}
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-card-foreground">Session Type</span>
        <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Session Type">
          <button
            type="button"
            data-testid="lk-type-conference"
            aria-pressed={!isBroadcast}
            onClick={() => setRoomType('conference')}
            className={`flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition ${
              !isBroadcast
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-foreground hover:bg-muted'
            }`}
          >
            <span className="text-sm font-semibold">Video Conference</span>
            <span
              className={`text-xs ${
                !isBroadcast ? 'text-primary-foreground/85' : 'text-muted-foreground'
              }`}
            >
              Interactive multi-party meeting with lobby &amp; screen share
            </span>
          </button>
          <button
            type="button"
            data-testid="lk-type-stream"
            aria-pressed={isBroadcast}
            onClick={() => setRoomType('stream')}
            className={`flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition ${
              isBroadcast
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-foreground hover:bg-muted'
            }`}
          >
            <span className="text-sm font-semibold">Live Broadcast</span>
            <span
              className={`text-xs ${
                isBroadcast ? 'text-primary-foreground/85' : 'text-muted-foreground'
              }`}
            >
              One-to-many broadcast to Public or Members Only viewers
            </span>
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-card-foreground">
          {isBroadcast ? 'Broadcast Title *' : 'Room Title *'}
          <input
            type="text"
            name="livekit-room-title"
            autoComplete="off"
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            required
            value={title}
            onChange={(e) => {
              const nextTitle = e.target.value
              setTitle(nextTitle)
              if (!isSlugEdited) {
                setSlug(slugifyRoomTitle(nextTitle))
              }
            }}
            placeholder={
              isBroadcast ? 'e.g. Product Launch Keynote' : 'e.g. Weekly Design Sync'
            }
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-card-foreground">
          {isBroadcast ? 'Broadcast Slug' : 'Room Slug'}{' '}
          <span className="font-normal text-muted-foreground">(auto-generated from title)</span>
          <input
            type="text"
            name="livekit-room-slug"
            autoComplete="off"
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            value={slug}
            onChange={(e) => {
              const nextSlug = e.target.value
              setSlug(nextSlug)
              setIsSlugEdited(nextSlug.trim().length > 0)
            }}
            placeholder="auto-generated-from-title"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-card-foreground">
          {isBroadcast ? 'Broadcast Audience' : 'Access Control'}
          <select
            data-testid="lk-access-select"
            value={access}
            onChange={(e) => setAccess(e.target.value as 'public' | 'members_only')}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary"
          >
            <option value="public">
              {isBroadcast
                ? 'Public — anyone with the link can watch'
                : 'Public — anyone with the link'}
            </option>
            <option value="members_only">
              {isBroadcast
                ? 'Members Only — signed-in members can watch'
                : 'Members Only — signed-in users'}
            </option>
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-card-foreground">
          {isBroadcast ? 'Broadcast Password' : 'Room Password'}{' '}
          <span className="font-normal text-muted-foreground">(optional, scrypt hashed)</span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              name="livekit-room-passcode"
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="off"
              data-lpignore="true"
              data-1p-ignore="true"
              data-form-type="other"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave empty for no password"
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
      </div>

      <div className="flex flex-wrap gap-5 text-sm text-muted-foreground">
        {!isBroadcast && (
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={enableWaitingRoom}
              onChange={(e) => setEnableWaitingRoom(e.target.checked)}
            />
            Enable Waiting Room (Lobby)
          </label>
        )}
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={enableChat}
            onChange={(e) => setEnableChat(e.target.checked)}
          />
          Enable Chat
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={enableScreenShare}
            onChange={(e) => setEnableScreenShare(e.target.checked)}
          />
          Enable Screen Share
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60 sm:w-auto sm:py-2"
        >
          {submitting
            ? isBroadcast
              ? 'Starting Broadcast…'
              : 'Creating Room…'
            : isBroadcast
              ? 'Start Live Broadcast'
              : 'Create Conference Room'}
        </button>
        <span className="text-center text-xs text-muted-foreground sm:text-left">
          {isBroadcast
            ? 'Opens Broadcaster Studio immediately so you can go live.'
            : 'Calls livekitClient.createRoom() → redirects to your new room.'}
        </span>
      </div>
    </form>
  )
}
