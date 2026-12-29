'use client'
import { useState, useCallback, useContext, useEffect, useRef } from 'react'
import { ConnectionState, RoomEvent, Track } from 'livekit-client'
import type { LocalVideoTrack, LocalAudioTrack } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

export interface UseLiveMediaReturn {
  localVideoTrack: LocalVideoTrack | null
  localAudioTrack: LocalAudioTrack | null
  isMicEnabled: boolean
  isCameraEnabled: boolean
  isScreenSharing: boolean
  isTogglingMic: boolean
  isTogglingCamera: boolean
  isTogglingScreenShare: boolean
  error: string | null
  clearError: () => void
  toggleMic: () => Promise<void>
  toggleCamera: () => Promise<void>
  toggleScreenShare: () => Promise<void>
}

function formatMediaError(err: unknown, kind: 'microphone' | 'camera' | 'screen share'): string {
  const name = err && typeof err === 'object' ? String((err as { name?: unknown }).name ?? '') : ''
  const message = err instanceof Error ? err.message : ''

  if (
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return 'Camera and microphone require HTTPS on mobile browsers.'
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return `Permission denied for ${kind}. Allow access in your browser settings and try again.`
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return `No ${kind} device was found on this device.`
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return `Could not start ${kind}. It may be in use by another app.`
  }
  if (name === 'SecurityError') {
    return `Browser blocked ${kind} access. Make sure this page is loaded over HTTPS.`
  }
  if (message) {
    return `Failed to toggle ${kind}: ${message}`
  }
  return `Failed to toggle ${kind}. Please try again.`
}

export function useLiveMedia(): UseLiveMediaReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const setContextMediaError = ctx?.setMediaError

  const [isMicEnabled, setIsMicEnabled] = useState(
    () => room?.localParticipant?.isMicrophoneEnabled ?? false,
  )
  const [isCameraEnabled, setIsCameraEnabled] = useState(
    () => room?.localParticipant?.isCameraEnabled ?? false,
  )
  const [isScreenSharing, setIsScreenSharing] = useState(
    () => room?.localParticipant?.isScreenShareEnabled ?? false,
  )
  const [localVideoTrack, setLocalVideoTrack] = useState<LocalVideoTrack | null>(
    () =>
      (room?.localParticipant?.getTrackPublication(Track.Source.Camera)?.videoTrack as
        | LocalVideoTrack
        | undefined) ?? null,
  )
  const [localAudioTrack, setLocalAudioTrack] = useState<LocalAudioTrack | null>(
    () =>
      (room?.localParticipant?.getTrackPublication(Track.Source.Microphone)?.audioTrack as
        | LocalAudioTrack
        | undefined) ?? null,
  )
  const [isTogglingMic, setIsTogglingMic] = useState(false)
  const [isTogglingCamera, setIsTogglingCamera] = useState(false)
  const [isTogglingScreenShare, setIsTogglingScreenShare] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const micPendingRef = useRef(false)
  const cameraPendingRef = useRef(false)
  const sharePendingRef = useRef(false)

  const reportError = useCallback(
    (msg: string | null) => {
      setLocalError(msg)
      setContextMediaError?.(msg)
    },
    [setContextMediaError],
  )

  const clearError = useCallback(() => {
    reportError(null)
  }, [reportError])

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
      .on(RoomEvent.Connected, syncFromParticipant)
      .on(RoomEvent.Reconnected, syncFromParticipant)
      .on(RoomEvent.Disconnected, syncFromParticipant)
      .on(RoomEvent.LocalTrackPublished, syncFromParticipant)
      .on(RoomEvent.LocalTrackUnpublished, syncFromParticipant)
      .on(RoomEvent.LocalTrackSubscribed, syncFromParticipant)
      .on(RoomEvent.TrackMuted, syncFromParticipant)
      .on(RoomEvent.TrackUnmuted, syncFromParticipant)

    return () => {
      room
        .off(RoomEvent.Connected, syncFromParticipant)
        .off(RoomEvent.Reconnected, syncFromParticipant)
        .off(RoomEvent.Disconnected, syncFromParticipant)
        .off(RoomEvent.LocalTrackPublished, syncFromParticipant)
        .off(RoomEvent.LocalTrackUnpublished, syncFromParticipant)
        .off(RoomEvent.LocalTrackSubscribed, syncFromParticipant)
        .off(RoomEvent.TrackMuted, syncFromParticipant)
        .off(RoomEvent.TrackUnmuted, syncFromParticipant)
    }
  }, [room, syncFromParticipant])

  const toggleMic = useCallback(async () => {
    const lp = room?.localParticipant
    if (!room || !lp || micPendingRef.current) return

    // Unlock audio playback directly inside this user gesture (crucial on iOS/Android)
    if (typeof room.startAudio === 'function') {
      void room.startAudio().catch(() => {})
    }

    if (room.state === ConnectionState.Disconnected || room.state === ConnectionState.Connecting) {
      reportError('Still connecting to the room — please wait a moment and try again.')
      return
    }

    micPendingRef.current = true
    setIsTogglingMic(true)
    reportError(null)
    try {
      const next = !lp.isMicrophoneEnabled
      await lp.setMicrophoneEnabled(next)
      syncFromParticipant()
    } catch (err) {
      const msg = formatMediaError(err, 'microphone')
      console.warn('[@bunyaan/payload-livekit]', msg, err)
      reportError(msg)
      syncFromParticipant()
    } finally {
      micPendingRef.current = false
      setIsTogglingMic(false)
    }
  }, [room, syncFromParticipant, reportError])

  const toggleCamera = useCallback(async () => {
    const lp = room?.localParticipant
    if (!room || !lp || cameraPendingRef.current) return

    if (typeof room.startAudio === 'function') {
      void room.startAudio().catch(() => {})
    }

    if (room.state === ConnectionState.Disconnected || room.state === ConnectionState.Connecting) {
      reportError('Still connecting to the room — please wait a moment and try again.')
      return
    }

    cameraPendingRef.current = true
    setIsTogglingCamera(true)
    reportError(null)
    try {
      const next = !lp.isCameraEnabled
      await lp.setCameraEnabled(next)
      syncFromParticipant()
    } catch (err) {
      const msg = formatMediaError(err, 'camera')
      console.warn('[@bunyaan/payload-livekit]', msg, err)
      reportError(msg)
      syncFromParticipant()
    } finally {
      cameraPendingRef.current = false
      setIsTogglingCamera(false)
    }
  }, [room, syncFromParticipant, reportError])

  const toggleScreenShare = useCallback(async () => {
    const lp = room?.localParticipant
    if (!room || !lp || sharePendingRef.current) return

    if (room.state === ConnectionState.Disconnected || room.state === ConnectionState.Connecting) {
      reportError('Still connecting to the room — please wait a moment and try again.')
      return
    }

    sharePendingRef.current = true
    setIsTogglingScreenShare(true)
    reportError(null)
    try {
      const next = !lp.isScreenShareEnabled
      await lp.setScreenShareEnabled(next)
      syncFromParticipant()
    } catch (err) {
      const msg = formatMediaError(err, 'screen share')
      console.warn('[@bunyaan/payload-livekit]', msg, err)
      reportError(msg)
      syncFromParticipant()
    } finally {
      sharePendingRef.current = false
      setIsTogglingScreenShare(false)
    }
  }, [room, syncFromParticipant, reportError])

  return {
    localVideoTrack,
    localAudioTrack,
    isMicEnabled,
    isCameraEnabled,
    isScreenSharing,
    isTogglingMic,
    isTogglingCamera,
    isTogglingScreenShare,
    error: localError ?? ctx?.mediaError ?? null,
    clearError,
    toggleMic,
    toggleCamera,
    toggleScreenShare,
  }
}
