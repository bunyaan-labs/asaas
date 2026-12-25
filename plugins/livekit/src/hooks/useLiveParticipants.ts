'use client'
import { useState, useEffect, useCallback, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import type { RemoteParticipant, LocalParticipant } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

export interface UseLiveParticipantsReturn {
  participants: (LocalParticipant | RemoteParticipant)[]
  remoteParticipants: RemoteParticipant[]
  activeSpeaker: RemoteParticipant | null
  dominantSpeaker: RemoteParticipant | null
  pinnedParticipant: RemoteParticipant | null
  pinParticipant: (identity: string | null) => void
}

export function useLiveParticipants(): UseLiveParticipantsReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null

  const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([])
  const [activeSpeaker, setActiveSpeaker] = useState<RemoteParticipant | null>(null)
  const [dominantSpeaker, setDominantSpeaker] = useState<RemoteParticipant | null>(null)
  const [pinnedIdentity, setPinnedIdentity] = useState<string | null>(null)

  useEffect(() => {
    if (!room) return

    const update = () => {
      setRemoteParticipants(Array.from(room.remoteParticipants.values()))
    }

    const handleActiveSpeakers = (speakers: Array<{ isLocal: boolean }>) => {
      const remotes = speakers.filter((s) => !s.isLocal) as RemoteParticipant[]
      setActiveSpeaker(remotes[0] ?? null)
      setDominantSpeaker(remotes[0] ?? null)
    }

    update()

    room
      .on(RoomEvent.ParticipantConnected, update)
      .on(RoomEvent.ParticipantDisconnected, update)
      .on(RoomEvent.TrackSubscribed, update)
      .on(RoomEvent.TrackUnsubscribed, update)
      .on(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers)

    return () => {
      room.off(RoomEvent.ParticipantConnected, update)
      room.off(RoomEvent.ParticipantDisconnected, update)
      room.off(RoomEvent.TrackSubscribed, update)
      room.off(RoomEvent.TrackUnsubscribed, update)
      room.off(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers)
    }
  }, [room])

  const pinParticipant = useCallback((identity: string | null) => {
    setPinnedIdentity(identity)
  }, [])

  const local = room?.localParticipant
  const participants = local ? [local, ...remoteParticipants] : remoteParticipants

  const pinnedParticipant = pinnedIdentity
    ? remoteParticipants.find((p) => p.identity === pinnedIdentity) ?? null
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
