'use client'
import React, { useEffect, useRef } from 'react'
import { useLiveCall, type CallParty } from '../../hooks/useLiveCall'
import { CallRingingDialog } from '../primitives/CallRingingDialog'
import { useLiveKitClient } from '../primitives/LiveKitClientProvider'
import type { LiveKitApiClient } from '../../sdk/client'
import type { CallType } from '../../types'

export interface IncomingCallListenerProps {
  /**
   * Optional polling interval (ms) against `GET /api/livekit/call/pending`.
   * Disabled by default (`0`). Useful for web/mobile clients without a push socket.
   */
  pollIntervalMs?: number
  /**
   * Optional push/WebSocket subscription hook (e.g. `@bunyaan/payload-realtime`,
   * Socket.IO, Supabase Realtime, Firebase, etc.). Return an unsubscribe callback.
   */
  subscribe?: (
    onIncoming: (caller: CallParty, callId: string, callType: CallType) => void,
  ) => (() => void) | void
  /** Optional custom `LiveKitApiClient` override for polling. */
  client?: LiveKitApiClient
}

export function IncomingCallListener({
  pollIntervalMs = 0,
  subscribe,
  client: clientOverride,
}: IncomingCallListenerProps = {}) {
  const { callState, caller, callType, acceptCall, declineCall, receiveIncomingCall } =
    useLiveCall()
  const client = useLiveKitClient(clientOverride)
  const seenCallIdsRef = useRef<Set<string>>(new Set())

  // Push / WebSocket subscription
  useEffect(() => {
    if (typeof subscribe !== 'function') return
    const unsub = subscribe((incomingCaller, incomingCallId, incomingType) => {
      if (seenCallIdsRef.current.has(incomingCallId)) return
      seenCallIdsRef.current.add(incomingCallId)
      receiveIncomingCall(incomingCaller, incomingCallId, incomingType)
    })
    return () => {
      if (typeof unsub === 'function') unsub()
    }
  }, [subscribe, receiveIncomingCall])

  // Optional REST polling for pending incoming calls
  useEffect(() => {
    if (!pollIntervalMs || pollIntervalMs <= 0) return
    if (typeof window === 'undefined') return

    let cancelled = false
    const checkPending = async () => {
      if (cancelled || callState !== 'idle') return
      if (typeof document !== 'undefined' && document.hidden) return
      try {
        const res = await client.getPendingCalls()
        const next = (res.calls ?? []).find(
          (c) => c.callId && !seenCallIdsRef.current.has(c.callId),
        )
        if (!next || cancelled) return
        seenCallIdsRef.current.add(next.callId)
        receiveIncomingCall(
          {
            userId: next.callerUserId,
            name: next.callerName || 'Caller',
          },
          next.callId,
          next.callType === 'audio' ? 'audio' : 'video',
        )
      } catch {
        // Non-blocking: user may be signed out or network temporarily offline
      }
    }

    const timer = window.setInterval(() => {
      void checkPending()
    }, Math.max(1000, pollIntervalMs))

    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [pollIntervalMs, callState, client, receiveIncomingCall])

  if (callState !== 'ringing' || !caller || !callType) return null

  return (
    <CallRingingDialog
      caller={caller}
      callType={callType}
      direction="incoming"
      onAccept={() => void acceptCall()}
      onDecline={declineCall}
    />
  )
}
