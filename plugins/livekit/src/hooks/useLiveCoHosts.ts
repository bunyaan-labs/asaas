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
  isLocalCoHost: boolean
  pendingIdentity: string | null
  error: string | null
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
  const [steppedDown, setSteppedDown] = useState(false)
  const [promotedByPacket, setPromotedByPacket] = useState<boolean | null>(null)
  const [, setLocalRevision] = useState(0)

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

  const promoteCoHost = useCallback(
    async (identity: string) => {
      if (!isHost || !roomSlug || !identity) return
      setPendingIdentity(identity)
      setError(null)
      try {
        await client.promoteCoHost(roomSlug, identity)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to promote co-host.')
      } finally {
        setPendingIdentity((prev) => (prev === identity ? null : prev))
      }
    },
    [client, isHost, roomSlug],
  )

  const demoteCoHost = useCallback(
    async (identity: string) => {
      if (!isHost || !roomSlug || !identity) return
      setPendingIdentity(identity)
      setError(null)
      try {
        await client.demoteCoHost(roomSlug, identity)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to remove co-host.')
      } finally {
        setPendingIdentity((prev) => (prev === identity ? null : prev))
      }
    },
    [client, isHost, roomSlug],
  )

  const stepDown = useCallback(async () => {
    if (isHost) return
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

      // Host honors authenticated client step_down requests to revoke SFU grants
      if (isHost && data.action === 'step_down') {
        const senderIdentity = participant?.identity ?? ''
        if (senderIdentity && senderIdentity === data.identity) {
          void demoteCoHost(senderIdentity)
        }
        return
      }

      // Only honor server-originated promote/demote packets (`!participant`)
      if (participant) return
      if (!localIdentity || data.identity !== localIdentity || isHost) return

      if (data.action === 'promoted') {
        setSteppedDown(false)
        setPromotedByPacket(true)
        setLocalRevision((n) => n + 1)
      } else if (data.action === 'demoted') {
        setPromotedByPacket(false)
        setSteppedDown(false)
        void stopLocalMedia()
        setLocalRevision((n) => n + 1)
      }
    }

    room
      .on(RoomEvent.ParticipantPermissionsChanged, handlePermissionsChanged as any)
      .on(RoomEvent.ParticipantMetadataChanged, handleMetadataChanged as any)
      .on(RoomEvent.DataReceived, handleData as any)

    return () => {
      room
        .off(RoomEvent.ParticipantPermissionsChanged, handlePermissionsChanged as any)
        .off(RoomEvent.ParticipantMetadataChanged, handleMetadataChanged as any)
        .off(RoomEvent.DataReceived, handleData as any)
    }
  }, [demoteCoHost, isHost, room, stopLocalMedia])

  const coHosts = useMemo(
    () => remoteParticipants.filter((p) => isCoHostParticipant(p, { hostId })),
    [hostId, remoteParticipants],
  )

  const viewers = useMemo(
    () => remoteParticipants.filter((p) => !isBroadcastPublisher(p, { hostId })),
    [hostId, remoteParticipants],
  )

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
    isLocalCoHost,
    pendingIdentity,
    error,
    promoteCoHost,
    demoteCoHost,
    stepDown,
  }
}
