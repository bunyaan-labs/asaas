'use client'
import type { CallType, CallStatus } from '../types'
import {
  useOptionalLiveCallContext,
  useStandaloneLiveCall,
  type CallParty,
} from '../components/primitives/LiveCallProvider'

export type { CallParty }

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
  startCall: (options: {
    targetUserId: string
    targetName: string
    callType: CallType
  }) => Promise<string | null | void>
  acceptCall: () => Promise<void>
  declineCall: () => void
  endCall: () => void
  receiveIncomingCall: (caller: CallParty, callId: string, callType: CallType) => void
}

/**
 * Shared 1:1 calling hook. When rendered inside `<LiveCallProvider>`, shares
 * call state with `<CallButton>`, `<IncomingCallListener>`, and `<FloatingCallWindow>`.
 */
export function useLiveCall(options: UseLiveCallOptions = {}): UseLiveCallReturn {
  const ctx = useOptionalLiveCallContext()
  const standalone = useStandaloneLiveCall(options)
  return ctx ?? standalone
}
