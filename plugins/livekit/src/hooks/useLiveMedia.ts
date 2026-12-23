'use client'
import { useState, useCallback, useContext } from 'react'
import type { LocalVideoTrack, LocalAudioTrack } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

export interface UseLiveMediaReturn {
  localVideoTrack: LocalVideoTrack | null
  localAudioTrack: LocalAudioTrack | null
  isMicEnabled: boolean
  isCameraEnabled: boolean
  isScreenSharing: boolean
  toggleMic: () => Promise<void>
  toggleCamera: () => Promise<void>
  toggleScreenShare: () => Promise<void>
}

export function useLiveMedia(): UseLiveMediaReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null

  const [isMicEnabled, setIsMicEnabled] = useState(true)
  const [isCameraEnabled, setIsCameraEnabled] = useState(true)
  const [isScreenSharing, setIsScreenSharing] = useState(false)

  const localParticipant = room?.localParticipant ?? null
  const videoTrackPub = localParticipant
    ? Array.from(localParticipant.videoTrackPublications.values())[0]
    : null
  const audioTrackPub = localParticipant
    ? Array.from(localParticipant.audioTrackPublications.values())[0]
    : null

  const localVideoTrack = (videoTrackPub?.videoTrack as LocalVideoTrack | undefined) ?? null
  const localAudioTrack = (audioTrackPub?.audioTrack as LocalAudioTrack | undefined) ?? null

  const toggleMic = useCallback(async () => {
    if (!localParticipant) return
    const next = !isMicEnabled
    await localParticipant.setMicrophoneEnabled(next)
    setIsMicEnabled(next)
  }, [localParticipant, isMicEnabled])

  const toggleCamera = useCallback(async () => {
    if (!localParticipant) return
    const next = !isCameraEnabled
    await localParticipant.setCameraEnabled(next)
    setIsCameraEnabled(next)
  }, [localParticipant, isCameraEnabled])

  const toggleScreenShare = useCallback(async () => {
    if (!localParticipant) return
    const next = !isScreenSharing
    await localParticipant.setScreenShareEnabled(next)
    setIsScreenSharing(next)
  }, [localParticipant, isScreenSharing])

  return {
    localVideoTrack,
    localAudioTrack,
    isMicEnabled,
    isCameraEnabled,
    isScreenSharing,
    toggleMic,
    toggleCamera,
    toggleScreenShare,
  }
}
