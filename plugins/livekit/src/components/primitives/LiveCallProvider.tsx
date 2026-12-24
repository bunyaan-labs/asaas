'use client'
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { CallStatus, CallType } from '../../types'
import { useLiveKitClient } from './LiveKitClientProvider'
import type { LiveKitApiClient } from '../../sdk/client'

export interface CallParty {
  userId: string
  name: string
  avatar?: string
}

export interface LiveCallContextValue {
  callState: CallStatus
  caller: CallParty | null
  callee: CallParty | null
  callType: CallType | null
  callId: string | null
  roomToken: string | null
  serverUrl: string | null
  duration: string
  error: string | null
  startCall: (options: {
    targetUserId: string
    targetName: string
    callType: CallType
  }) => Promise<string | null>
  acceptCall: () => Promise<void>
  declineCall: () => void
  endCall: () => void
  receiveIncomingCall: (caller: CallParty, callId: string, callType: CallType) => void
}

export const LiveCallContext = createContext<LiveCallContextValue | null>(null)

export interface LiveCallProviderProps {
  client?: LiveKitApiClient
  onIncomingCall?: (caller: CallParty, callId: string, callType: CallType) => void
  children: React.ReactNode
}

export function useStandaloneLiveCall(options?: {
  client?: LiveKitApiClient
  onIncomingCall?: (caller: CallParty, callId: string, callType: CallType) => void
}): LiveCallContextValue {
  const client = useLiveKitClient(options?.client)
  const onIncomingCallRef = useRef(options?.onIncomingCall)
  onIncomingCallRef.current = options?.onIncomingCall

  const [callState, setCallState] = useState<CallStatus>('idle')
  const [caller, setCaller] = useState<CallParty | null>(null)
  const [callee, setCallee] = useState<CallParty | null>(null)
  const [callType, setCallType] = useState<CallType | null>(null)
  const [callId, setCallId] = useState<string | null>(null)
  const [roomToken, setRoomToken] = useState<string | null>(null)
  const [serverUrl, setServerUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [durationSeconds, setDurationSeconds] = useState(0)

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const endResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const duration = `${Math.floor(durationSeconds / 60)
    .toString()
    .padStart(2, '0')}:${(durationSeconds % 60).toString().padStart(2, '0')}`

  useEffect(() => {
    if (callState === 'connected') {
      timerRef.current = setInterval(() => setDurationSeconds((n) => n + 1), 1000)
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      setDurationSeconds(0)
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [callState])

  useEffect(() => {
    return () => {
      if (endResetTimeoutRef.current) clearTimeout(endResetTimeoutRef.current)
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  const startCall = useCallback(
    async ({
      targetUserId,
      targetName,
      callType: type,
    }: {
      targetUserId: string
      targetName: string
      callType: CallType
    }): Promise<string | null> => {
      setError(null)
      setCallState('calling')
      setCallType(type)
      setCallee({ userId: targetUserId, name: targetName })

      try {
        const data = await client.startCall({ targetUserId, callType: type })
        if (!data.callId || !data.token || !data.serverUrl) {
          throw new Error('Call failed')
        }
        setCallId(data.callId)
        setRoomToken(data.token)
        setServerUrl(data.serverUrl)
        setCallState('connected')
        return data.callId
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Call failed')
        setCallState('idle')
        return null
      }
    },
    [client],
  )

  const acceptCall = useCallback(async () => {
    if (!callId) return
    setError(null)
    try {
      const data = await client.respondToCall({
        callId,
        action: 'accept',
        ...(callType ? { callType } : {}),
      })
      if (!data.token || !data.serverUrl) {
        throw new Error('Failed to accept call')
      }
      setRoomToken(data.token)
      setServerUrl(data.serverUrl)
      setCallState('connected')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept call')
      setCallState('idle')
    }
  }, [callId, callType, client])

  const declineCall = useCallback(() => {
    if (callId) {
      void client.respondToCall({ callId, action: 'decline' }).catch(() => {
        /* ignore network errors on decline */
      })
    }
    setCallState('idle')
    setCaller(null)
    setCallId(null)
  }, [callId, client])

  const endCall = useCallback(() => {
    if (callId) {
      void client.endCall({ callId }).catch(() => {
        /* ignore network errors on hangup */
      })
    }
    setCallState('ended')
    setRoomToken(null)
    if (endResetTimeoutRef.current) clearTimeout(endResetTimeoutRef.current)
    endResetTimeoutRef.current = setTimeout(() => {
      setCallState('idle')
      setCaller(null)
      setCallee(null)
      setCallId(null)
      endResetTimeoutRef.current = null
    }, 1500)
  }, [callId, client])

  const receiveIncomingCall = useCallback(
    (incomingCaller: CallParty, incomingCallId: string, incomingType: CallType) => {
      setCaller(incomingCaller)
      setCallId(incomingCallId)
      setCallType(incomingType)
      setCallState('ringing')
      onIncomingCallRef.current?.(incomingCaller, incomingCallId, incomingType)
    },
    [],
  )

  return {
    callState,
    caller,
    callee,
    callType,
    callId,
    roomToken,
    serverUrl,
    duration,
    error,
    startCall,
    acceptCall,
    declineCall,
    endCall,
    receiveIncomingCall,
  }
}

/**
 * Shared call state provider connecting `<CallButton>`, `<IncomingCallListener>`,
 * and `<FloatingCallWindow>` across an app layout or page.
 */
export function LiveCallProvider({ client, onIncomingCall, children }: LiveCallProviderProps) {
  const value = useStandaloneLiveCall({ client, onIncomingCall })
  return <LiveCallContext.Provider value={value}>{children}</LiveCallContext.Provider>
}

export function useOptionalLiveCallContext(): LiveCallContextValue | null {
  return useContext(LiveCallContext)
}
