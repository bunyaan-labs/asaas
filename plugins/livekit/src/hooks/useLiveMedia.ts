'use client'
import { useState, useCallback, useContext, useEffect } from 'react'
import { RoomEvent, Track } from 'livekit-client'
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
  const localParticipant = room?.localParticipant ?? null

  const [isMicEnabled, setIsMicEnabled] = useState(
    () => localParticipant?.isMicrophoneEnabled ?? false,
  )
  const [isCameraEnabled, setIsCameraEnabled] = useState(
    () => localParticipant?.isCameraEnabled ?? false,
  )
  const [isScreenSharing, setIsScreenSharing] = useState(
    () => localParticipant?.isScreenShareEnabled ?? false,
  )
  const [localVideoTrack, setLocalVideoTrack] = useState<LocalVideoTrack | null>(
    () =>
      (localParticipant?.getTrackPublication(Track.Source.Camera)?.videoTrack as
        | LocalVideoTrack
        | undefined) ?? null,
  )
  const [localAudioTrack, setLocalAudioTrack] = useState<LocalAudioTrack | null>(
    () =>
      (localParticipant?.getTrackPublication(Track.Source.Microphone)?.audioTrack as
        | LocalAudioTrack
        | undefined) ?? null,
  )

  const syncFromParticipant = useCallback(() => {
    const lp = room?.localParticipant
    if (!lp) {
      setIsMicEnabled(false)
      setIsCameraEnabled(false)
      setIsScreenSharing(false)
      setLocalVideoTrack(null)
      setLocalAudioTrack(null)
      return
    }
    setIsMicEnabled(lp.isMicrophoneEnabled)
    setIsCameraEnabled(lp.isCameraEnabled)
    setIsScreenSharing(lp.isScreenShareEnabled)
    setLocalVideoTrack(
      (lp.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined) ??
        null,
    )
    setLocalAudioTrack(
      (lp.getTrackPublication(Track.Source.Microphone)?.audioTrack as LocalAudioTrack | undefined) ??
        null,
    )
  }, [room])

  useEffect(() => {
    if (!room) return
    syncFromParticipant()

    room
      .on(RoomEvent.LocalTrackPublished, syncFromParticipant)
      .on(RoomEvent.LocalTrackUnpublished, syncFromParticipant)
      .on(RoomEvent.TrackMuted, syncFromParticipant)
      .on(RoomEvent.TrackUnmuted, syncFromParticipant)

    return () => {
      room.off(RoomEvent.LocalTrackPublished, syncFromParticipant)
      room.off(RoomEvent.LocalTrackUnpublished, syncFromParticipant)
      room.off(RoomEvent.TrackMuted, syncFromParticipant)
      room.off(RoomEvent.TrackUnmuted, syncFromParticipant)
    }
  }, [room, syncFromParticipant])

  const toggleMic = useCallback(async () => {
    if (!localParticipant) return
    const next = !localParticipant.isMicrophoneEnabled
    await localParticipant.setMicrophoneEnabled(next)
    syncFromParticipant()
  }, [localParticipant, syncFromParticipant])

  const toggleCamera = useCallback(async () => {
    if (!localParticipant) return
    const next = !localParticipant.isCameraEnabled
    await localParticipant.setCameraEnabled(next)
    syncFromParticipant()
  }, [localParticipant, syncFromParticipant])

  const toggleScreenShare = useCallback(async () => {
    if (!localParticipant) return
    const next = !localParticipant.isScreenShareEnabled
    await localParticipant.setScreenShareEnabled(next)
    syncFromParticipant()
  }, [localParticipant, syncFromParticipant])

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
