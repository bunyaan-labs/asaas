'use client'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ConnectionState, RoomEvent } from 'livekit-client'
import type { RemoteParticipant } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import { useLiveParticipants } from './useLiveParticipants'
import {
  decodeDataPacket,
  encodeDataPacket,
  LIVEKIT_DATA_TOPICS,
  type CoHostDataPacket,
} from '../sdk/protocol'
import { isBroadcastPublisher, isCoHostParticipant } from '../utils/participantRole'

export interface UseLiveCoHostsOptions {
  isHost?: boolean
  hostId?: string
}

export interface UseLiveCoHostsReturn {
  coHosts: RemoteParticipant[]
  viewers: RemoteParticipant[]
  invitedIdentities: string[]
  pendingInvite: { hostName: string } | null
  isLocalCoHost: boolean
  pendingIdentity: string | null
  error: string | null
  inviteCoHost: (identity: string) => Promise<void>
  acceptCoHostInvite: () => Promise<void>
  declineCoHostInvite: () => void
  promoteCoHost: (identity: string) => Promise<void>
  demoteCoHost: (identity: string) => Promise<void>
  stepDown: () => Promise<void>
}

export function useLiveCoHosts(
  options: UseLiveCoHostsOptions = {},
): UseLiveCoHostsReturn {
  const { isHost = false, hostId } = options
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const roomSlug = ctx?.roomSlug ?? ''
  const client = useLiveKitClient()
  const { remoteParticipants } = useLiveParticipants()

  const [pendingIdentity, setPendingIdentity] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [invitedIdentities, setInvitedIdentities] = useState<string[]>([])
  const [pendingInvite, setPendingInvite] = useState<{ hostName: string } | null>(null)
  const [steppedDown, setSteppedDown] = useState(false)
  const [promotedByPacket, setPromotedByPacket] = useState<boolean | null>(null)
  const [, setLocalRevision] = useState(0)

  const invitedSetRef = useRef<Set<string>>(new Set())
  const prevCanPublishRef = useRef<boolean | undefined>(
    room?.localParticipant?.permissions?.canPublish,
  )

  const stopLocalMedia = useCallback(async () => {
    const lp = room?.localParticipant
    if (!lp) return
    await Promise.allSettled([
      lp.setMicrophoneEnabled?.(false),
      lp.setCameraEnabled?.(false),
      lp.setScreenShareEnabled?.(false),
    ])
  }, [room])

  const removeInvited = useCallback((identity: string) => {
    if (!invitedSetRef.current.delete(identity)) return
    setInvitedIdentities(Array.from(invitedSetRef.current))
  }, [])

  const inviteCoHost = useCallback(
    async (identity: string) => {
      if (!isHost || !roomSlug || !identity) return
      setPendingIdentity(identity)
      setError(null)
      try {
        await client.inviteCoHost(roomSlug, identity)
        invitedSetRef.current.add(identity)
        setInvitedIdentities(Array.from(invitedSetRef.current))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to invite co-host.')
      } finally {
        setPendingIdentity((prev) => (prev === identity ? null : prev))
      }
    },
    [client, isHost, roomSlug],
  )

  const promoteCoHost = useCallback(
    async (identity: string) => {
      if (!isHost || !roomSlug || !identity) return
      setPendingIdentity(identity)
      setError(null)
      try {
        await client.promoteCoHost(roomSlug, identity)
        removeInvited(identity)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to promote co-host.')
      } finally {
        setPendingIdentity((prev) => (prev === identity ? null : prev))
      }
    },
    [client, isHost, removeInvited, roomSlug],
  )

  const demoteCoHost = useCallback(
    async (identity: string) => {
      if (!isHost || !roomSlug || !identity) return
      setPendingIdentity(identity)
      setError(null)
      try {
        await client.demoteCoHost(roomSlug, identity)
        removeInvited(identity)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to remove co-host.')
      } finally {
        setPendingIdentity((prev) => (prev === identity ? null : prev))
      }
    },
    [client, isHost, removeInvited, roomSlug],
  )

  const acceptCoHostInvite = useCallback(async () => {
    if (isHost) return
    setPendingInvite(null)
    const lp = room?.localParticipant
    if (room && lp && room.state === ConnectionState.Connected && lp.identity) {
      const packet: CoHostDataPacket = {
        type: 'cohost',
        action: 'invite_accepted',
        identity: lp.identity,
      }
      await lp
        .publishData(encodeDataPacket(packet), {
          reliable: true,
          topic: LIVEKIT_DATA_TOPICS.cohost,
        })
        .catch(() => {
          // Ignore transient publish failure
        })
    }
  }, [isHost, room])

  const declineCoHostInvite = useCallback(() => {
    if (isHost) return
    setPendingInvite(null)
    const lp = room?.localParticipant
    if (room && lp && room.state === ConnectionState.Connected && lp.identity) {
      const packet: CoHostDataPacket = {
        type: 'cohost',
        action: 'invite_declined',
        identity: lp.identity,
      }
      void lp
        .publishData(encodeDataPacket(packet), {
          reliable: true,
          topic: LIVEKIT_DATA_TOPICS.cohost,
        })
        .catch(() => {
          // Ignore transient publish failure
        })
    }
  }, [isHost, room])

  const stepDown = useCallback(async () => {
    if (isHost) return
    setPendingInvite(null)
    setSteppedDown(true)
    setPromotedByPacket(false)
    await stopLocalMedia()
    const lp = room?.localParticipant
    if (room && lp && room.state === ConnectionState.Connected && lp.identity) {
      const packet: CoHostDataPacket = {
        type: 'cohost',
        action: 'step_down',
        identity: lp.identity,
      }
      void lp
        .publishData(encodeDataPacket(packet), {
          reliable: true,
          topic: LIVEKIT_DATA_TOPICS.cohost,
        })
        .catch(() => {
          // Host can still demote manually if transient publish fails
        })
    }
  }, [isHost, room, stopLocalMedia])

  useEffect(() => {
    if (!room) return

    const handlePermissionsChanged = (
      _prev: unknown,
      participant?: {
        isLocal?: boolean
        identity?: string
        permissions?: { canPublish?: boolean }
      },
    ) => {
      if (!participant) return
      if (!participant.isLocal && participant.identity !== room.localParticipant?.identity) return
      const nextCanPublish = participant.permissions?.canPublish
      const prevCanPublish = prevCanPublishRef.current
      prevCanPublishRef.current = nextCanPublish

      if (!isHost) {
        if (nextCanPublish === true && prevCanPublish !== true) {
          setPendingInvite(null)
          setSteppedDown(false)
          setPromotedByPacket(true)
        } else if (nextCanPublish === false && prevCanPublish === true) {
          setPromotedByPacket(false)
          void stopLocalMedia()
        }
      }
      setLocalRevision((n) => n + 1)
    }

    const handleMetadataChanged = (
      _prev: unknown,
      participant?: { isLocal?: boolean; identity?: string },
    ) => {
      if (!participant) return
      if (!participant.isLocal && participant.identity !== room.localParticipant?.identity) return
      setLocalRevision((n) => n + 1)
    }

    const handleParticipantDisconnected = (participant?: { identity?: string }) => {
      if (participant?.identity) {
        removeInvited(participant.identity)
      }
    }

    const handleData = (
      payload: Uint8Array,
      participant?: { identity?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== LIVEKIT_DATA_TOPICS.cohost) return
      const data = decodeDataPacket<CoHostDataPacket>(payload)
      if (!data || data.type !== 'cohost') return

      const localIdentity = room.localParticipant?.identity ?? ''

      // Host handles authenticated client co-host responses
      if (isHost) {
        const senderIdentity = participant?.identity ?? ''
        if (!senderIdentity || senderIdentity !== data.identity) return
        if (data.action === 'invite_accepted') {
          if (invitedSetRef.current.has(senderIdentity)) {
            removeInvited(senderIdentity)
            void promoteCoHost(senderIdentity)
          }
          return
        }
        if (data.action === 'invite_declined') {
          removeInvited(senderIdentity)
          return
        }
        if (data.action === 'step_down') {
          void demoteCoHost(senderIdentity)
        }
        return
      }

      // Only honor server-originated invite/promote/demote packets (`!participant`)
      if (participant) return
      if (!localIdentity || data.identity !== localIdentity) return

      if (data.action === 'invited') {
        setPendingInvite({ hostName: data.hostName || 'Host' })
      } else if (data.action === 'promoted') {
        setPendingInvite(null)
        setSteppedDown(false)
        setPromotedByPacket(true)
        setLocalRevision((n) => n + 1)
      } else if (data.action === 'demoted') {
        setPendingInvite(null)
        setPromotedByPacket(false)
        setSteppedDown(false)
        void stopLocalMedia()
        setLocalRevision((n) => n + 1)
      }
    }

    room
      .on(RoomEvent.ParticipantPermissionsChanged, handlePermissionsChanged as any)
      .on(RoomEvent.ParticipantMetadataChanged, handleMetadataChanged as any)
      .on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected as any)
      .on(RoomEvent.DataReceived, handleData as any)

    return () => {
      room
        .off(RoomEvent.ParticipantPermissionsChanged, handlePermissionsChanged as any)
        .off(RoomEvent.ParticipantMetadataChanged, handleMetadataChanged as any)
        .off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected as any)
        .off(RoomEvent.DataReceived, handleData as any)
    }
  }, [demoteCoHost, isHost, promoteCoHost, removeInvited, room, stopLocalMedia])

  const coHosts = useMemo(
    () => remoteParticipants.filter((p) => isCoHostParticipant(p, { hostId })),
    [hostId, remoteParticipants],
  )

  const viewers = useMemo(
    () => remoteParticipants.filter((p) => !isBroadcastPublisher(p, { hostId })),
    [hostId, remoteParticipants],
  )

  // Clear pending invite entries automatically if a viewer has already become a co-host
  useEffect(() => {
    if (!isHost || coHosts.length === 0) return
    let changed = false
    for (const ch of coHosts) {
      if (invitedSetRef.current.delete(ch.identity)) {
        changed = true
      }
    }
    if (changed) {
      setInvitedIdentities(Array.from(invitedSetRef.current))
    }
  }, [coHosts, isHost])

  const localParticipant = room?.localParticipant
  const isLocalCoHost =
    !isHost &&
    !steppedDown &&
    Boolean(
      promotedByPacket === true ||
        (promotedByPacket !== false &&
          localParticipant &&
          isCoHostParticipant(localParticipant, { hostId, isLocalHost: false })),
    )

  return {
    coHosts,
    viewers,
    invitedIdentities,
    pendingInvite,
    isLocalCoHost,
    pendingIdentity,
    error,
    inviteCoHost,
    acceptCoHostInvite,
    declineCoHostInvite,
    promoteCoHost,
    demoteCoHost,
    stepDown,
  }
}
