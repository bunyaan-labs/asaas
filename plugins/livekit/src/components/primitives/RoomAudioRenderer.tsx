'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { RoomEvent, Track } from 'livekit-client'
import type { RemoteParticipant, RemoteTrack, RemoteTrackPublication } from 'livekit-client'
import { useLiveRoomContext } from './LiveRoomProvider'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'
import { renderLiveKitIcon } from '../icons'
import { useLiveKitIcons } from '../LiveKitUIProvider'

function isAutoplayBlockedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const name = (err as { name?: unknown }).name
  return name === 'NotAllowedError'
}

export interface RoomAudioRendererProps {
  locale?: LiveKitLocale
}

/**
 * Attaches every subscribed remote audio track to a visually-hidden active
 * `<audio autoPlay playsInline>` element so participants can hear each other.
 *
 * Handles mobile/desktop autoplay policies by:
 * - Keeping elements in layout (opacity 0, 0×0 fixed) rather than `display: none`
 *   so iOS Safari / WebKit does not suspend playback.
 * - Explicitly setting `muted = false`, `volume = 1`, and calling `el.play()`.
 * - Listening to `RoomEvent.AudioPlaybackStatusChanged` and `room.canPlaybackAudio`.
 * - Calling `room.startAudio()` on the first user gesture and exposing a tap-to-enable
 *   button whenever browser autoplay blocks audio playback.
 */
export function RoomAudioRenderer({ locale: explicitLocale }: RoomAudioRendererProps = {}) {
  const { room } = useLiveRoomContext()
  const { t } = useLiveKitLocale(explicitLocale)
  const resolvedIcons = useLiveKitIcons()
  const containerRef = useRef<HTMLDivElement>(null)
  const audioElsRef = useRef<Map<string, { track: RemoteTrack; el: HTMLAudioElement }>>(new Map())
  const [audioBlocked, setAudioBlocked] = useState(false)

  const unlockAudio = useCallback(async () => {
    if (!room) return
    try {
      if (typeof room.startAudio === 'function') {
        await room.startAudio()
      }
      await Promise.allSettled(
        Array.from(audioElsRef.current.values()).map(({ el }) => {
          el.muted = false
          el.volume = 1
          return el.play()
        }),
      )
      if (room.canPlaybackAudio !== false) {
        setAudioBlocked(false)
      }
    } catch {
      if (room.canPlaybackAudio === false) {
        setAudioBlocked(true)
      }
    }
  }, [room])

  useEffect(() => {
    const container = containerRef.current
    if (!room || !container) return

    const tryPlayElement = (el: HTMLAudioElement) => {
      el.muted = false
      el.volume = 1
      const promise = el.play?.()
      if (promise && typeof promise.catch === 'function') {
        promise.catch((err) => {
          if (isAutoplayBlockedError(err)) {
            setAudioBlocked(true)
          }
        })
      }
    }

    const detachAudioKey = (key: string) => {
      if (!key) return
      const entry = audioElsRef.current.get(key)
      if (!entry) return
      try {
        entry.track.detach(entry.el)
      } catch {
        // ignore if already detached
      }
      entry.el.remove()
      audioElsRef.current.delete(key)
    }

    const attachAudioTrack = (track: RemoteTrack, pub: RemoteTrackPublication) => {
      if (track.kind !== Track.Kind.Audio) return
      const key = pub.trackSid || track.sid || ''
      if (!key) return

      const existing = audioElsRef.current.get(key)
      if (existing) {
        if (existing.track === track) {
          if (existing.el.paused) {
            tryPlayElement(existing.el)
          }
          return
        }
        detachAudioKey(key)
      }

      const el = document.createElement('audio')
      el.autoplay = true
      el.muted = false
      el.volume = 1
      el.setAttribute('playsinline', 'true')
      el.setAttribute('webkit-playsinline', 'true')
      el.dataset.livekitTrackSid = key
      container.appendChild(el)
      track.attach(el)
      audioElsRef.current.set(key, { track, el })
      tryPlayElement(el)
    }

    const sweepSubscribedAudio = () => {
      for (const participant of room.remoteParticipants.values()) {
        for (const pub of participant.audioTrackPublications.values()) {
          if (pub.isSubscribed && pub.audioTrack) {
            attachAudioTrack(pub.audioTrack as RemoteTrack, pub as RemoteTrackPublication)
          }
        }
      }
    }

    const syncPlaybackStatus = () => {
      setAudioBlocked(room.canPlaybackAudio === false)
      if (room.canPlaybackAudio !== false) {
        for (const { el } of audioElsRef.current.values()) {
          if (el.paused) {
            tryPlayElement(el)
          }
        }
      }
    }

    // Initial sweep & playback status check
    sweepSubscribedAudio()
    syncPlaybackStatus()

    const onTrackSubscribed = (track: RemoteTrack, pub: RemoteTrackPublication) => {
      attachAudioTrack(track, pub)
      if (room.canPlaybackAudio === false) {
        setAudioBlocked(true)
      }
    }

    const onTrackUnsubscribed = (track: RemoteTrack, pub: RemoteTrackPublication) => {
      if (track.kind !== Track.Kind.Audio) return
      detachAudioKey(pub.trackSid || '')
      if (track.sid && track.sid !== pub.trackSid) {
        detachAudioKey(track.sid)
      }
    }

    const onTrackUnmuted = (pub: { kind?: Track.Kind; track?: unknown; trackSid?: string }) => {
      if (pub.kind !== Track.Kind.Audio) return
      sweepSubscribedAudio()
    }

    const onParticipantDisconnected = (participant: RemoteParticipant) => {
      for (const pub of participant.audioTrackPublications.values()) {
        if (pub.trackSid) detachAudioKey(pub.trackSid)
        if (pub.audioTrack?.sid) detachAudioKey(pub.audioTrack.sid)
      }
    }

    const handleForeground = () => {
      if (document.visibilityState !== 'visible') return
      sweepSubscribedAudio()
      if (typeof room.startAudio === 'function') {
        void room.startAudio().catch((err) => {
          if (isAutoplayBlockedError(err)) {
            setAudioBlocked(true)
          }
        })
      }
      for (const { el } of audioElsRef.current.values()) {
        if (el.paused) {
          tryPlayElement(el)
        }
      }
    }

    room
      .on(RoomEvent.TrackSubscribed, onTrackSubscribed)
      .on(RoomEvent.TrackUnsubscribed, onTrackUnsubscribed)
      .on(RoomEvent.TrackUnmuted, onTrackUnmuted as any)
      .on(RoomEvent.Connected, sweepSubscribedAudio)
      .on(RoomEvent.Reconnected, sweepSubscribedAudio)
      .on(RoomEvent.ParticipantDisconnected, onParticipantDisconnected)
      .on(RoomEvent.AudioPlaybackStatusChanged, syncPlaybackStatus)

    document.addEventListener('visibilitychange', handleForeground)
    window.addEventListener('pageshow', handleForeground)
    window.addEventListener('focus', handleForeground)

    return () => {
      document.removeEventListener('visibilitychange', handleForeground)
      window.removeEventListener('pageshow', handleForeground)
      window.removeEventListener('focus', handleForeground)
      room
        .off(RoomEvent.TrackSubscribed, onTrackSubscribed)
        .off(RoomEvent.TrackUnsubscribed, onTrackUnsubscribed)
        .off(RoomEvent.TrackUnmuted, onTrackUnmuted as any)
        .off(RoomEvent.Connected, sweepSubscribedAudio)
        .off(RoomEvent.Reconnected, sweepSubscribedAudio)
        .off(RoomEvent.ParticipantDisconnected, onParticipantDisconnected)
        .off(RoomEvent.AudioPlaybackStatusChanged, syncPlaybackStatus)
      for (const key of Array.from(audioElsRef.current.keys())) {
        detachAudioKey(key)
      }
    }
  }, [room])

  // Unlock browser audio on the next user gesture whenever playback is blocked
  useEffect(() => {
    if (!audioBlocked || typeof document === 'undefined') return
    const handleGesture = () => {
      void unlockAudio()
    }
    const events = ['pointerdown', 'touchend', 'click', 'keydown'] as const
    for (const ev of events) {
      document.addEventListener(ev, handleGesture, { capture: true, passive: true })
    }
    return () => {
      for (const ev of events) {
        document.removeEventListener(ev, handleGesture, { capture: true })
      }
    }
  }, [audioBlocked, unlockAudio])

  return (
    <>
      <div
        ref={containerRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          width: 0,
          height: 0,
          overflow: 'hidden',
          opacity: 0,
          pointerEvents: 'none',
        }}
      />
      {audioBlocked && (
        <button
          type="button"
          data-testid="lk-enable-audio-btn"
          onClick={() => void unlockAudio()}
          style={{
            position: 'fixed',
            bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 9500,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 18px',
            borderRadius: 999,
            border: `1px solid ${lkTheme.border}`,
            backgroundColor: lkTheme.primary,
            color: lkTheme.primaryText,
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
            whiteSpace: 'nowrap',
          }}
        >
          <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center' }}>
            {renderLiveKitIcon(resolvedIcons.audioOn)}
          </span>
          <span>{t.enableAudio}</span>
        </button>
      )}
    </>
  )
}
