'use client'
import { useState, useCallback, useEffect, useRef } from 'react'
import type { CallType, CallStatus } from '../types'

export interface CallParty {
  userId: string
  name: string
  avatar?: string
}

export interface UseLiveCallOptions {
  onIncomingCall?: (caller: CallParty, callId: string, callType: CallType) => void
}

export interface UseLiveCallReturn {
  callState: CallStatus
  caller: CallParty | null
  callee: CallParty | null
  callType: CallType | null
  callId: string | null
  roomToken: string | null
  serverUrl: string | null
  duration: string
  startCall: (options: { targetUserId: string; targetName: string; callType: CallType }) => Promise<void>
  acceptCall: () => Promise<void>
  declineCall: () => void
  endCall: () => void
}

export function useLiveCall(options: UseLiveCallOptions = {}): UseLiveCallReturn {
  const { onIncomingCall } = options

  const [callState, setCallState] = useState<CallStatus>('idle')
  const [caller, setCaller] = useState<CallParty | null>(null)
  const [callee, setCallee] = useState<CallParty | null>(null)
  const [callType, setCallType] = useState<CallType | null>(null)
  const [callId, setCallId] = useState<string | null>(null)
  const [roomToken, setRoomToken] = useState<string | null>(null)
  const [serverUrl, setServerUrl] = useState<string | null>(null)
  const [durationSeconds, setDurationSeconds] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Format duration as MM:SS
  const duration = (() => {
    const m = Math.floor(durationSeconds / 60).toString().padStart(2, '0')
    const s = (durationSeconds % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  })()

  useEffect(() => {
    if (callState === 'connected') {
      timerRef.current = setInterval(() => setDurationSeconds((n) => n + 1), 1000)
    } else {
      if (timerRef.current) clearInterval(timerRef.current)
      setDurationSeconds(0)
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [callState])

  const startCall = useCallback(
    async ({ targetUserId, targetName, callType: type }: { targetUserId: string; targetName: string; callType: CallType }) => {
      setCallState('calling')
      setCallType(type)
      setCallee({ userId: targetUserId, name: targetName })

      try {
        const res = await fetch('/api/livekit/call/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ targetUserId, callType: type }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? 'Call failed')
        setCallId(data.callId)
        setRoomToken(data.token)
        setServerUrl(data.serverUrl)
        setCallState('connected')
      } catch {
        setCallState('idle')
      }
    },
    [],
  )

  const acceptCall = useCallback(async () => {
    if (!callId) return
    try {
      const res = await fetch('/api/livekit/call/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ callId, action: 'accept', callType }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setRoomToken(data.token)
      setServerUrl(data.serverUrl)
      setCallState('connected')
    } catch {
      setCallState('idle')
    }
  }, [callId, callType])

  const declineCall = useCallback(() => {
    if (callId) {
      void fetch('/api/livekit/call/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ callId, action: 'decline' }),
      })
    }
    setCallState('idle')
    setCaller(null)
    setCallId(null)
  }, [callId])

  const endCall = useCallback(() => {
    setCallState('ended')
    setRoomToken(null)
    setTimeout(() => {
      setCallState('idle')
      setCaller(null)
      setCallee(null)
      setCallId(null)
    }, 1500)
  }, [])

  return { callState, caller, callee, callType, callId, roomToken, serverUrl, duration, startCall, acceptCall, declineCall, endCall }
}
