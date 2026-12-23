'use client'
import React from 'react'
import { useLiveCall } from '../../hooks/useLiveCall'
import { CallRingingDialog } from '../primitives/CallRingingDialog'

export function IncomingCallListener() {
  const { callState, caller, callType, acceptCall, declineCall } = useLiveCall()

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
