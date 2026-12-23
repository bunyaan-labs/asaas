'use client'
import React from 'react'
import { useLiveCall } from '../../hooks/useLiveCall'
import { VoiceCallWidget } from './VoiceCallWidget'

export function FloatingCallWindow() {
  const { callState, callId, roomToken, serverUrl, endCall } = useLiveCall()

  if (callState !== 'connected' || !callId || !roomToken || !serverUrl) return null

  return <VoiceCallWidget roomSlug={callId} token={roomToken} serverUrl={serverUrl} onEnd={endCall} />
}
