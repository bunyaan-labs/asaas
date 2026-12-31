/**
 * @bunyaan/payload-livekit/hooks
 * Headless React hooks — zero CSS, 100% custom UI friendly.
 * All hooks must be used inside a LiveRoomProvider context (except useLiveCall, useLiveDevices).
 */
'use client'
export {
  LiveKitClientProvider,
  useLiveKitClient,
} from '../components/primitives/LiveKitClientProvider'
export type { LiveKitClientProviderProps } from '../components/primitives/LiveKitClientProvider'
export { useLiveRoom } from '../hooks/useLiveRoom'
export type { UseLiveRoomReturn, UseLiveRoomOptions } from '../hooks/useLiveRoom'
export { useLiveMedia } from '../hooks/useLiveMedia'
export type { UseLiveMediaReturn } from '../hooks/useLiveMedia'
export { useLiveParticipants } from '../hooks/useLiveParticipants'
export type { UseLiveParticipantsReturn } from '../hooks/useLiveParticipants'
export { useLiveCall } from '../hooks/useLiveCall'
export type { UseLiveCallReturn, CallParty } from '../hooks/useLiveCall'
export { useLiveChat } from '../hooks/useLiveChat'
export type { UseLiveChatReturn, ChatMessage } from '../hooks/useLiveChat'
export {
  useLiveReactions,
  LIVEKIT_REACTIONS,
  LIVEKIT_BROADCAST_REACTIONS,
  LIVEKIT_FEATURED_REACTION_EMOJIS,
  LIVEKIT_REACTION_POINTS,
  LIVEKIT_BROADCAST_RANKS,
  getReactionPoints,
  getBroadcastRank,
  buildReactionScoreSummary,
} from '../hooks/useLiveReactions'
export type {
  UseLiveReactionsReturn,
  UseLiveReactionsOptions,
  LiveReaction,
  LiveKitReactionOption,
  BroadcastRankTier,
  ReactionTallyEntry,
  ReactionScoreSummary,
} from '../hooks/useLiveReactions'
export { useLiveHandRaise, sortRaisedHands } from '../hooks/useLiveHandRaise'
export type {
  UseLiveHandRaiseReturn,
  UseLiveHandRaiseOptions,
  RaisedHandEntry,
  RaisedHandRawEntry,
} from '../hooks/useLiveHandRaise'
export { useLiveDevices } from '../hooks/useLiveDevices'
export type { UseLiveDevicesReturn, MediaDevice } from '../hooks/useLiveDevices'
export { useLiveShopping } from '../hooks/useLiveShopping'
export type { UseLiveShoppingReturn, PinnedProduct, FlashDeal } from '../hooks/useLiveShopping'
export { useLiveEgress } from '../hooks/useLiveEgress'
export type { UseLiveEgressReturn, ActiveEgress } from '../hooks/useLiveEgress'
export {
  useLocalRecording,
  pickSupportedRecordingMimeType,
  buildRecordingFilename,
  formatRecordingDuration,
} from '../hooks/useLocalRecording'
export type {
  SavedLocalRecording,
  UseLocalRecordingOptions,
  UseLocalRecordingReturn,
} from '../hooks/useLocalRecording'

// Part 2 — Advanced hooks
export { useLiveLobby } from '../hooks/useLiveLobby'
export type { UseLiveLobbyReturn, WaitingParticipant } from '../hooks/useLiveLobby'
export { useLiveCoHosts } from '../hooks/useLiveCoHosts'
export type { UseLiveCoHostsOptions, UseLiveCoHostsReturn } from '../hooks/useLiveCoHosts'
export { useBreakoutRooms } from '../hooks/useBreakoutRooms'
export type { UseBreakoutRoomsReturn, BreakoutRoom } from '../hooks/useBreakoutRooms'
export { useLivePolls } from '../hooks/useLivePolls'
export type { UseLivePollsReturn, Poll, PollOption } from '../hooks/useLivePolls'
export { useLiveQnA } from '../hooks/useLiveQnA'
export type { UseLiveQnAReturn, QnAQuestion } from '../hooks/useLiveQnA'
export { useSuperChat } from '../hooks/useSuperChat'
export type { UseSuperChatReturn, SuperChatMessage } from '../hooks/useSuperChat'
export { useLiveSubtitles } from '../hooks/useLiveSubtitles'
export type { UseLiveSubtitlesReturn, SubtitleSegment, SubtitleLocale } from '../hooks/useLiveSubtitles'
export { useVirtualBackground } from '../hooks/useVirtualBackground'
export type { VirtualBackgroundReturn, VirtualBackgroundMode } from '../hooks/useVirtualBackground'
