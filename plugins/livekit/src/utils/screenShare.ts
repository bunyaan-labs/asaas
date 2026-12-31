import { Track, type Participant } from 'livekit-client'

/**
 * Returns true when a participant currently holds an active screen-share publication.
 * - For the local participant, requires a live video track (`readyState !== 'ended'`).
 * - For remote participants, returns true as soon as an unmuted publication exists
 *   so the UI can open the stage and show a loading state until frames arrive.
 */
export function hasActiveScreenShare(
  participant: Participant | null | undefined,
): boolean {
  if (!participant) return false
  const pub = participant.getTrackPublication(Track.Source.ScreenShare)
  if (!pub || pub.isMuted) return false

  if (participant.isLocal) {
    const videoTrack =
      pub.videoTrack ?? (pub.track?.kind === Track.Kind.Video ? pub.track : undefined)
    if (!videoTrack) return false
    const mst = (videoTrack as { mediaStreamTrack?: { readyState?: string } }).mediaStreamTrack
    if (mst && mst.readyState === 'ended') return false
    return true
  }

  return true
}

/**
 * Finds the active screen sharer, preferring remote participants first and falling
 * back to the local participant so hosts see their own shared screen in the stage.
 */
export function findActiveScreenSharer<R extends Participant, L extends Participant = R>(
  remoteParticipants: R[],
  localParticipant?: L | null,
): R | L | null {
  const remoteSharer = remoteParticipants.find((p) => hasActiveScreenShare(p))
  if (remoteSharer) return remoteSharer
  if (localParticipant && hasActiveScreenShare(localParticipant)) return localParticipant
  return null
}
