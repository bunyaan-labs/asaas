import { Track } from 'livekit-client'

export type LiveParticipantBadgeRole = 'host' | 'presenter' | 'participant' | 'viewer'

export interface BroadcastParticipantLike {
  identity?: string
  isLocal?: boolean
  metadata?: string
  permissions?: { canPublish?: boolean; canSubscribe?: boolean }
  getTrackPublication?: (source: any) => unknown
}

/**
 * Extracts the server-stamped participant role from LiveKit participant metadata.
 * Non-host participants cannot modify their own metadata (`canUpdateOwnMetadata: false`).
 */
export function getParticipantRoleFromMetadata(
  metadata: string | undefined | null,
): LiveParticipantBadgeRole | null {
  if (!metadata || typeof metadata !== 'string') return null
  try {
    const parsed = JSON.parse(metadata) as { role?: unknown }
    if (
      parsed?.role === 'host' ||
      parsed?.role === 'presenter' ||
      parsed?.role === 'participant' ||
      parsed?.role === 'viewer'
    ) {
      return parsed.role
    }
  } catch {
    // Ignore non-JSON metadata
  }
  return null
}

/**
 * Determines whether a LiveKit participant should display the Host badge.
 */
export function isHostParticipant(
  participant: { identity?: string; isLocal?: boolean; metadata?: string } | null | undefined,
  options?: { hostId?: string; isLocalHost?: boolean },
): boolean {
  if (!participant) return false
  if (participant.isLocal && options?.isLocalHost) return true
  if (options?.hostId && participant.identity === `user_${options.hostId}`) return true
  return getParticipantRoleFromMetadata(participant.metadata) === 'host'
}

/**
 * Returns true strictly when a participant holds waiting-room SFU grants
 * (`canPublish: false` AND `canSubscribe: false`). Stream viewers have
 * `canSubscribe: true`, so they are not treated as waiting-room guests.
 */
export function isWaitingRoomParticipant(
  participant:
    | { permissions?: { canPublish?: boolean; canSubscribe?: boolean } }
    | null
    | undefined,
): boolean {
  const perm = participant?.permissions
  if (!perm) return false
  return perm.canPublish === false && perm.canSubscribe === false
}

/**
 * Determines whether a participant is a co-host / partner publisher (not the primary host).
 * Broadcast-only helper: in live broadcasts `canPublish: true` distinguishes promoted
 * co-hosts from passive viewers. Do NOT use for conference rooms where all participants
 * can publish mic/camera.
 */
export function isCoHostParticipant(
  participant: BroadcastParticipantLike | null | undefined,
  options?: { hostId?: string; isLocalHost?: boolean },
): boolean {
  if (!participant) return false
  if (isHostParticipant(participant, options)) return false
  if (participant.permissions?.canPublish === true) return true
  if (participant.permissions?.canPublish === false) return false
  return getParticipantRoleFromMetadata(participant.metadata) === 'presenter'
}

/**
 * Determines whether a participant is a broadcast publisher (host/co-host/presenter)
 * rather than a passive stream viewer.
 * Live SFU `permissions.canPublish` takes precedence over stale metadata so live
 * promote/demote transitions reflect immediately.
 */
export function isBroadcastPublisher(
  participant: BroadcastParticipantLike | null | undefined,
  options?: { hostId?: string; isLocalHost?: boolean },
): boolean {
  if (!participant) return false
  if (isHostParticipant(participant, options)) return true
  if (participant.permissions?.canPublish === true) return true
  if (participant.permissions?.canPublish === false) return false
  const role = getParticipantRoleFromMetadata(participant.metadata)
  if (role === 'presenter') return true
  if (role === 'viewer') return false
  if (typeof participant.getTrackPublication === 'function') {
    return Boolean(
      participant.getTrackPublication(Track.Source.Camera) ||
        participant.getTrackPublication(Track.Source.ScreenShare) ||
        participant.getTrackPublication(Track.Source.Microphone),
    )
  }
  return false
}

/**
 * Returns all active broadcast publishers ordered with primary host(s) first,
 * followed by co-hosts/partners in their existing order.
 */
export function getBroadcastPublishers<P extends BroadcastParticipantLike>(
  participants: P[],
  options?: { hostId?: string; isLocalHost?: boolean },
): P[] {
  const publishers = participants.filter((p) => isBroadcastPublisher(p, options))
  const hosts = publishers.filter((p) => isHostParticipant(p, options))
  const coHosts = publishers.filter((p) => !isHostParticipant(p, options))
  return [...hosts, ...coHosts]
}

function hasVisualTrack(participant: BroadcastParticipantLike): boolean {
  return Boolean(
    typeof participant.getTrackPublication === 'function' &&
      (participant.getTrackPublication(Track.Source.ScreenShare) ||
        participant.getTrackPublication(Track.Source.Camera)),
  )
}

/**
 * Deterministically selects the primary broadcaster from remote participants so
 * multi-viewer broadcasts never render a passive viewer instead of the host.
 */
export function selectPrimaryBroadcaster<P extends BroadcastParticipantLike>(
  remoteParticipants: P[],
  options?: { hostId?: string },
): P | null {
  const hostOpts = { hostId: options?.hostId }
  return (
    remoteParticipants.find((p) => isHostParticipant(p, hostOpts) && hasVisualTrack(p)) ??
    remoteParticipants.find((p) => isHostParticipant(p, hostOpts)) ??
    remoteParticipants.find((p) => isBroadcastPublisher(p, hostOpts) && hasVisualTrack(p)) ??
    remoteParticipants.find((p) => isBroadcastPublisher(p, hostOpts)) ??
    null
  )
}

/**
 * Returns only publishers/hosts for the broadcast studio stage grid so passive
 * viewers do not crowd the studio layout. Falls back to local participant(s)
 * before permissions hydrate.
 */
export function getStreamStageParticipants<P extends BroadcastParticipantLike>(
  participants: P[],
  options?: { hostId?: string; isLocalHost?: boolean },
): P[] {
  const publishers = participants.filter((p) => isBroadcastPublisher(p, options))
  if (publishers.length > 0) return publishers
  return participants.filter((p) => p.isLocal)
}

/**
 * Returns all passive viewers in a live broadcast (excludes hosts and co-hosts).
 */
export function getBroadcastViewers<P extends BroadcastParticipantLike>(
  participants: P[],
  options?: { hostId?: string; isLocalHost?: boolean },
): P[] {
  return participants.filter((p) => !isBroadcastPublisher(p, options))
}

/**
 * Counts passive viewers in a live broadcast (excludes hosts/presenters/publishers).
 */
export function countBroadcastViewers(
  participants: Array<BroadcastParticipantLike | null | undefined>,
  options?: { hostId?: string; isLocalHost?: boolean },
): number {
  return participants.filter((p) => p && !isBroadcastPublisher(p, options)).length
}
