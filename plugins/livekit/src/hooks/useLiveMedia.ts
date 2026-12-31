'use client'
import { useState, useCallback, useContext, useEffect, useRef } from 'react'
import { ConnectionState, RoomEvent, ScreenSharePresets, Track } from 'livekit-client'
import type { LocalVideoTrack, LocalAudioTrack, LocalParticipant } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

export interface UseLiveMediaReturn {
  localVideoTrack: LocalVideoTrack | null
  localAudioTrack: LocalAudioTrack | null
  localScreenTrack: LocalVideoTrack | null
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

const OS_AUDIO_RETRY_DELAY_MS = 350

function isBusyDeviceError(err: unknown): boolean {
  const name = err && typeof err === 'object' ? String((err as { name?: unknown }).name ?? '') : ''
  return name === 'NotReadableError' || name === 'TrackStartError'
}

/**
 * Detects when a local microphone track has been killed or hardware-muted by
 * a mobile OS interruption (such as an incoming/outgoing phone call).
 */
export function isAudioTrackInterrupted(
  audioTrack: { mediaStreamTrack?: { readyState?: string; muted?: boolean } } | null | undefined,
): boolean {
  const mst = audioTrack?.mediaStreamTrack
  if (!mst) return true
  return mst.readyState === 'ended' || mst.muted === true
}

async function enableMicWithBusyRetry(
  lp: Pick<LocalParticipant, 'setMicrophoneEnabled'>,
): Promise<void> {
  try {
    await lp.setMicrophoneEnabled(true)
  } catch (err) {
    if (!isBusyDeviceError(err)) throw err
    await new Promise((resolve) => setTimeout(resolve, OS_AUDIO_RETRY_DELAY_MS))
    await lp.setMicrophoneEnabled(true)
  }
}

/**
 * Attempts to recover an interrupted local microphone track after a phone call:
 *   1. Tries `track.restartTrack()` + `setMicrophoneEnabled(true)`.
 *   2. If that fails or leaves the track `ended`/`muted` (common on iOS Safari),
 *      unpublishes the dead track and requests a brand-new `getUserMedia` stream
 *      (with a single retry if the mobile OS is still releasing audio focus).
 */
export async function reacquireMicrophone(
  lp: Pick<LocalParticipant, 'getTrackPublication' | 'setMicrophoneEnabled' | 'unpublishTrack'>,
): Promise<void> {
  const pub = lp.getTrackPublication(Track.Source.Microphone)
  const track = pub?.audioTrack as LocalAudioTrack | undefined

  if (track) {
    let restartFailed = false
    try {
      if (typeof track.restartTrack === 'function') {
        await track.restartTrack()
      } else {
        restartFailed = true
      }
      if (!restartFailed) {
        await lp.setMicrophoneEnabled(true)
      }
    } catch {
      restartFailed = true
    }

    const refreshedTrack = lp.getTrackPublication(Track.Source.Microphone)?.audioTrack as
      | LocalAudioTrack
      | undefined

    if (!restartFailed && refreshedTrack && !isAudioTrackInterrupted(refreshedTrack)) {
      return
    }

    try {
      await lp.unpublishTrack(track, true)
    } catch {
      // Track may already be stopped/unpublished
    }
  }

  await enableMicWithBusyRetry(lp)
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
  const [localScreenTrack, setLocalScreenTrack] = useState<LocalVideoTrack | null>(
    () =>
      (room?.localParticipant?.getTrackPublication(Track.Source.ScreenShare)?.videoTrack as
        | LocalVideoTrack
        | undefined) ?? null,
  )
  const [isTogglingMic, setIsTogglingMic] = useState(false)
  const [isTogglingCamera, setIsTogglingCamera] = useState(false)
  const [isTogglingScreenShare, setIsTogglingScreenShare] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const micPendingRef = useRef(false)
  const cameraPendingRef = useRef(false)
  const sharePendingRef = useRef(false)
  const wasInterruptedRef = useRef(false)
  const wantedMicEnabledRef = useRef(false)
  const screenInterruptedInBackgroundRef = useRef(false)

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
      setLocalScreenTrack(null)
      return
    }
    const audioTrack =
      (lp.getTrackPublication(Track.Source.Microphone)?.audioTrack as
        | LocalAudioTrack
        | undefined) ?? null
    const screenTrack =
      (lp.getTrackPublication(Track.Source.ScreenShare)?.videoTrack as
        | LocalVideoTrack
        | undefined) ?? null
    const interrupted = Boolean(audioTrack && isAudioTrackInterrupted(audioTrack))
    if (interrupted && lp.isMicrophoneEnabled) {
      wasInterruptedRef.current = true
      wantedMicEnabledRef.current = true
    }

    setIsMicEnabled(Boolean(lp.isMicrophoneEnabled && !interrupted && !wasInterruptedRef.current))
    setIsCameraEnabled(lp.isCameraEnabled)
    setIsScreenSharing(Boolean(lp.isScreenShareEnabled && screenTrack?.mediaStreamTrack?.readyState !== 'ended'))
    setLocalVideoTrack(
      (lp.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined) ??
        null,
    )
    setLocalAudioTrack(audioTrack)
    setLocalScreenTrack(screenTrack)
  }, [room])

  useEffect(() => {
    if (!room) return
    syncFromParticipant()

    const handleSilenceDetected = () => {
      if (room.localParticipant?.isMicrophoneEnabled) {
        wasInterruptedRef.current = true
        wantedMicEnabledRef.current = true
      }
      syncFromParticipant()
    }

    room
      .on(RoomEvent.Connected, syncFromParticipant)
      .on(RoomEvent.Reconnected, syncFromParticipant)
      .on(RoomEvent.Disconnected, syncFromParticipant)
      .on(RoomEvent.LocalTrackPublished, syncFromParticipant)
      .on(RoomEvent.LocalTrackUnpublished, syncFromParticipant)
      .on(RoomEvent.LocalTrackSubscribed, syncFromParticipant)
      .on(RoomEvent.TrackMuted, syncFromParticipant)
      .on(RoomEvent.TrackUnmuted, syncFromParticipant)
      .on(RoomEvent.LocalAudioSilenceDetected, handleSilenceDetected)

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
        .off(RoomEvent.LocalAudioSilenceDetected, handleSilenceDetected)
    }
  }, [room, syncFromParticipant])

  // Watch native MediaStreamTrack lifecycle so phone-call interruptions update state immediately
  useEffect(() => {
    const mst = localAudioTrack?.mediaStreamTrack
    if (!mst || typeof mst.addEventListener !== 'function') return

    const onInterrupted = () => {
      if (room?.localParticipant?.isMicrophoneEnabled) {
        wasInterruptedRef.current = true
        wantedMicEnabledRef.current = true
      }
      syncFromParticipant()
    }
    const onUnmute = () => {
      if (mst.readyState === 'live') {
        wasInterruptedRef.current = false
      }
      syncFromParticipant()
    }

    mst.addEventListener('ended', onInterrupted)
    mst.addEventListener('mute', onInterrupted)
    mst.addEventListener('unmute', onUnmute)
    return () => {
      mst.removeEventListener('ended', onInterrupted)
      mst.removeEventListener('mute', onInterrupted)
      mst.removeEventListener('unmute', onUnmute)
    }
  }, [localAudioTrack, room, syncFromParticipant])

  // Watch native screen-share MediaStreamTrack lifecycle so browser/OS stops clean up cleanly
  useEffect(() => {
    const mst = localScreenTrack?.mediaStreamTrack
    if (!mst || typeof mst.addEventListener !== 'function') return

    const onScreenEnded = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        screenInterruptedInBackgroundRef.current = true
      }
      if (room?.localParticipant && localScreenTrack) {
        void room.localParticipant.unpublishTrack(localScreenTrack, true).catch(() => {})
      }
      syncFromParticipant()
    }

    mst.addEventListener('ended', onScreenEnded)
    return () => {
      mst.removeEventListener('ended', onScreenEnded)
    }
  }, [localScreenTrack, room, syncFromParticipant])

  // Auto-recover interrupted microphone & audio playback when returning from a mobile phone call
  useEffect(() => {
    if (!room || typeof window === 'undefined' || typeof document === 'undefined') return

    const handleForeground = () => {
      if (document.visibilityState !== 'visible') return
      if (screenInterruptedInBackgroundRef.current) {
        screenInterruptedInBackgroundRef.current = false
        reportError(
          'Screen sharing stopped when you left the browser. Tap Share Screen to share again (mobile browsers restrict background screen capture).',
        )
        syncFromParticipant()
      }
      if (typeof room.startAudio === 'function') {
        void room.startAudio().catch(() => {})
      }
      const lp = room.localParticipant
      if (!lp || room.state !== ConnectionState.Connected || micPendingRef.current) return
      const currentTrack = lp.getTrackPublication(Track.Source.Microphone)?.audioTrack as
        | LocalAudioTrack
        | undefined
      const needsRecovery =
        (wantedMicEnabledRef.current || lp.isMicrophoneEnabled) &&
        (wasInterruptedRef.current || (Boolean(currentTrack) && isAudioTrackInterrupted(currentTrack)))

      if (!needsRecovery) return

      micPendingRef.current = true
      setIsTogglingMic(true)
      void reacquireMicrophone(lp)
        .then(() => {
          wasInterruptedRef.current = false
          reportError(null)
        })
        .catch(() => {
          // Mobile OS/browser may require a user tap to re-open mic after a phone call
          wasInterruptedRef.current = true
        })
        .finally(() => {
          micPendingRef.current = false
          setIsTogglingMic(false)
          syncFromParticipant()
        })
    }

    document.addEventListener('visibilitychange', handleForeground)
    window.addEventListener('pageshow', handleForeground)
    window.addEventListener('focus', handleForeground)
    return () => {
      document.removeEventListener('visibilitychange', handleForeground)
      window.removeEventListener('pageshow', handleForeground)
      window.removeEventListener('focus', handleForeground)
    }
  }, [room, reportError, syncFromParticipant])

  const toggleMic = useCallback(async () => {
    const lp = room?.localParticipant
    if (!room || !lp || micPendingRef.current) return

    // Unlock audio playback directly inside this user gesture (crucial on iOS/Android)
    if (typeof room.startAudio === 'function') {
      void room.startAudio().catch(() => {})
    }

    if (room.state === ConnectionState.Disconnected && ctx?.reconnect && !ctx?.roomEnded) {
      await ctx.reconnect()
    }

    if (room.state === ConnectionState.Disconnected || room.state === ConnectionState.Connecting) {
      reportError('Still connecting to the room — please wait a moment and try again.')
      return
    }

    micPendingRef.current = true
    setIsTogglingMic(true)
    reportError(null)
    try {
      const currentTrack = lp.getTrackPublication(Track.Source.Microphone)?.audioTrack as
        | LocalAudioTrack
        | undefined
      const interrupted =
        wasInterruptedRef.current ||
        (Boolean(currentTrack) && isAudioTrackInterrupted(currentTrack))
      const shouldEnable = interrupted || !lp.isMicrophoneEnabled

      if (shouldEnable) {
        wantedMicEnabledRef.current = true
        if (interrupted || (currentTrack && isAudioTrackInterrupted(currentTrack))) {
          await reacquireMicrophone(lp)
        } else {
          await enableMicWithBusyRetry(lp)
          const postTrack = lp.getTrackPublication(Track.Source.Microphone)?.audioTrack as
            | LocalAudioTrack
            | undefined
          if (!postTrack || isAudioTrackInterrupted(postTrack)) {
            await reacquireMicrophone(lp)
          }
        }
        wasInterruptedRef.current = false
      } else {
        wantedMicEnabledRef.current = false
        wasInterruptedRef.current = false
        await lp.setMicrophoneEnabled(false)
      }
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
  }, [room, ctx, syncFromParticipant, reportError])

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
      if (next) {
        const currentCam = lp.getTrackPublication(Track.Source.Camera)?.videoTrack as
          | LocalVideoTrack
          | undefined
        if (currentCam && currentCam.mediaStreamTrack?.readyState === 'ended') {
          try {
            await lp.unpublishTrack(currentCam, true)
          } catch {
            // Track may already be unpublished
          }
        }
      }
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

    if (typeof room.startAudio === 'function') {
      void room.startAudio().catch(() => {})
    }

    if (room.state === ConnectionState.Disconnected && ctx?.reconnect && !ctx?.roomEnded) {
      await ctx.reconnect()
    }

    if (room.state === ConnectionState.Disconnected || room.state === ConnectionState.Connecting) {
      reportError('Still connecting to the room — please wait a moment and try again.')
      return
    }

    sharePendingRef.current = true
    setIsTogglingScreenShare(true)
    screenInterruptedInBackgroundRef.current = false
    reportError(null)
    try {
      const next = !lp.isScreenShareEnabled
      if (next) {
        const currentScreen = lp.getTrackPublication(Track.Source.ScreenShare)?.videoTrack as
          | LocalVideoTrack
          | undefined
        if (currentScreen && currentScreen.mediaStreamTrack?.readyState === 'ended') {
          try {
            await lp.unpublishTrack(currentScreen, true)
          } catch {
            // Track may already be unpublished
          }
        }
        await lp.setScreenShareEnabled(
          true,
          {
            audio: false,
            contentHint: 'detail',
            resolution: ScreenSharePresets.h1080fps15.resolution,
          },
          {
            videoCodec: 'vp8',
            simulcast: false,
            backupCodec: false,
            screenShareEncoding: ScreenSharePresets.h1080fps15.encoding,
          },
        )
      } else {
        await lp.setScreenShareEnabled(false)
      }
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
  }, [room, ctx, syncFromParticipant, reportError])

  return {
    localVideoTrack,
    localAudioTrack,
    localScreenTrack,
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
