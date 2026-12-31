export type LiveParticipantBadgeRole = 'host' | 'presenter' | 'participant' | 'viewer'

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
