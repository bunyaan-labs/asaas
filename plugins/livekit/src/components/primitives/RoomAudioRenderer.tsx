'use client'
import { useEffect, useRef } from 'react'
import { RoomEvent, Track } from 'livekit-client'
import type { RemoteParticipant, RemoteTrack, RemoteTrackPublication } from 'livekit-client'
import { useLiveRoomContext } from './LiveRoomProvider'

/**
 * Attaches every subscribed remote audio track to a hidden `<audio autoPlay playsInline>`
 * element so participants can hear each other. Detaches and removes elements cleanly
 * on track unsubscribe, participant disconnect, or unmount.
 */
export function RoomAudioRenderer() {
  const { room } = useLiveRoomContext()
  const containerRef = useRef<HTMLDivElement>(null)
  const audioElsRef = useRef<Map<string, { track: RemoteTrack; el: HTMLAudioElement }>>(new Map())

  useEffect(() => {
    const container = containerRef.current
    if (!room || !container) return

    const attachAudioTrack = (track: RemoteTrack, pub: RemoteTrackPublication) => {
      if (track.kind !== Track.Kind.Audio) return
      const key = pub.trackSid || track.sid || `${Math.random()}`
      if (audioElsRef.current.has(key)) return

      const el = document.createElement('audio')
      el.autoplay = true
      el.setAttribute('playsinline', 'true')
      el.dataset.livekitTrackSid = key
      container.appendChild(el)
      track.attach(el)
      audioElsRef.current.set(key, { track, el })
    }

    const detachAudioKey = (key: string) => {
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

    // Attach already-subscribed remote audio tracks
    for (const participant of room.remoteParticipants.values()) {
      for (const pub of participant.audioTrackPublications.values()) {
        if (pub.isSubscribed && pub.audioTrack) {
          attachAudioTrack(pub.audioTrack as RemoteTrack, pub)
        }
      }
    }

    const onTrackSubscribed = (track: RemoteTrack, pub: RemoteTrackPublication) => {
      attachAudioTrack(track, pub)
    }

    const onTrackUnsubscribed = (track: RemoteTrack, pub: RemoteTrackPublication) => {
      if (track.kind !== Track.Kind.Audio) return
      detachAudioKey(pub.trackSid || track.sid || '')
    }

    const onParticipantDisconnected = (participant: RemoteParticipant) => {
      for (const pub of participant.audioTrackPublications.values()) {
        if (pub.trackSid) detachAudioKey(pub.trackSid)
      }
    }

    room.on(RoomEvent.TrackSubscribed, onTrackSubscribed)
    room.on(RoomEvent.TrackUnsubscribed, onTrackUnsubscribed)
    room.on(RoomEvent.ParticipantDisconnected, onParticipantDisconnected)

    return () => {
      room.off(RoomEvent.TrackSubscribed, onTrackSubscribed)
      room.off(RoomEvent.TrackUnsubscribed, onTrackUnsubscribed)
      room.off(RoomEvent.ParticipantDisconnected, onParticipantDisconnected)
      for (const key of Array.from(audioElsRef.current.keys())) {
        detachAudioKey(key)
      }
    }
  }, [room])

  return <div ref={containerRef} style={{ display: 'none' }} aria-hidden="true" />
}
