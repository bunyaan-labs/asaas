'use client'
import { useState, useEffect, useCallback, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import type { RemoteParticipant, LocalParticipant } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import { isWaitingRoomParticipant } from '../utils/participantRole'

export interface UseLiveParticipantsReturn {
  participants: (LocalParticipant | RemoteParticipant)[]
  remoteParticipants: RemoteParticipant[]
  activeSpeaker: RemoteParticipant | null
  dominantSpeaker: RemoteParticipant | null
  pinnedParticipant: (LocalParticipant | RemoteParticipant) | null
  pinParticipant: (identity: string | null) => void
}

export function useLiveParticipants(): UseLiveParticipantsReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null

  const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([])
  const [activeSpeaker, setActiveSpeaker] = useState<RemoteParticipant | null>(null)
  const [dominantSpeaker, setDominantSpeaker] = useState<RemoteParticipant | null>(null)
  const [pinnedIdentity, setPinnedIdentity] = useState<string | null>(null)
  const [, setTrackRevision] = useState(0)

  useEffect(() => {
    if (!room) return

    const update = () => {
      setRemoteParticipants(
        Array.from(room.remoteParticipants.values()).filter(
          (p) => !isWaitingRoomParticipant(p),
        ),
      )
      setTrackRevision((n) => n + 1)
    }

    const handleActiveSpeakers = (speakers: Array<{ isLocal: boolean }>) => {
      const remotes = speakers.filter(
        (s) => !s.isLocal && !isWaitingRoomParticipant(s as RemoteParticipant),
      ) as RemoteParticipant[]
      setActiveSpeaker(remotes[0] ?? null)
      setDominantSpeaker(remotes[0] ?? null)
    }

    update()

    room
      .on(RoomEvent.Connected, update)
      .on(RoomEvent.Reconnected, update)
      .on(RoomEvent.ParticipantConnected, update)
      .on(RoomEvent.ParticipantDisconnected, update)
      .on(RoomEvent.ParticipantPermissionsChanged, update)
      .on(RoomEvent.ParticipantMetadataChanged, update)
      .on(RoomEvent.TrackPublished, update)
      .on(RoomEvent.TrackUnpublished, update)
      .on(RoomEvent.TrackSubscribed, update)
      .on(RoomEvent.TrackUnsubscribed, update)
      .on(RoomEvent.TrackMuted, update)
      .on(RoomEvent.TrackUnmuted, update)
      .on(RoomEvent.TrackStreamStateChanged, update)
      .on(RoomEvent.TrackSubscriptionFailed, update)
      .on(RoomEvent.LocalTrackPublished, update)
      .on(RoomEvent.LocalTrackUnpublished, update)
      .on(RoomEvent.LocalTrackSubscribed, update)
      .on(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers)

    return () => {
      room
        .off(RoomEvent.Connected, update)
        .off(RoomEvent.Reconnected, update)
        .off(RoomEvent.ParticipantConnected, update)
        .off(RoomEvent.ParticipantDisconnected, update)
        .off(RoomEvent.ParticipantPermissionsChanged, update)
        .off(RoomEvent.ParticipantMetadataChanged, update)
        .off(RoomEvent.TrackPublished, update)
        .off(RoomEvent.TrackUnpublished, update)
        .off(RoomEvent.TrackSubscribed, update)
        .off(RoomEvent.TrackUnsubscribed, update)
        .off(RoomEvent.TrackMuted, update)
        .off(RoomEvent.TrackUnmuted, update)
        .off(RoomEvent.TrackStreamStateChanged, update)
        .off(RoomEvent.TrackSubscriptionFailed, update)
        .off(RoomEvent.LocalTrackPublished, update)
        .off(RoomEvent.LocalTrackUnpublished, update)
        .off(RoomEvent.LocalTrackSubscribed, update)
        .off(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers)
    }
  }, [room])

  const pinParticipant = useCallback((identity: string | null) => {
    setPinnedIdentity(identity)
  }, [])

  const local = room?.localParticipant
  const participants = local ? [local, ...remoteParticipants] : remoteParticipants

  useEffect(() => {
    if (pinnedIdentity && !participants.some((p) => p.identity === pinnedIdentity)) {
      setPinnedIdentity(null)
    }
  }, [participants, pinnedIdentity])

  const pinnedParticipant = pinnedIdentity
    ? participants.find((p) => p.identity === pinnedIdentity) ?? null
    : null

  return {
    participants,
    remoteParticipants,
    activeSpeaker,
    dominantSpeaker,
    pinnedParticipant,
    pinParticipant,
  }
}
