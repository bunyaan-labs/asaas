/**
 * Canonical LiveKit data-channel protocol shared across Web, React Native,
 * Flutter, Swift, and Kotlin clients.
 *
 * Zero dependencies — safe in any JS/TS runtime.
 */

export const LIVEKIT_DATA_TOPICS = {
  chat: 'chat',
  lobby: 'lobby',
  poll: 'poll',
  qna: 'qna',
  shopping: 'shopping',
  superchat: 'superchat',
  breakout: 'breakout',
  subtitle: 'subtitle',
  reaction: 'reaction',
  handRaise: 'hand_raise',
  recording: 'recording',
  room: 'room',
  cohost: 'cohost',
} as const

export type LiveKitDataTopic = (typeof LIVEKIT_DATA_TOPICS)[keyof typeof LIVEKIT_DATA_TOPICS]

export interface ChatDataPacket {
  type: 'chat'
  id: string
  text: string
  senderIdentity: string
  senderName: string
  timestamp: number
}

export interface LobbyDataPacket {
  type: 'lobby'
  action: 'request' | 'admit' | 'decline'
  identity: string
  name?: string
}

export interface PollDataPacket {
  type: 'poll'
  action: 'create' | 'vote' | 'close' | 'publish'
  pollId: string
  question?: string
  options?: Array<{ id: string; text: string; votes?: number }>
  optionId?: string
}

export interface QnADataPacket {
  type: 'qna'
  action: 'submit' | 'upvote' | 'answer' | 'pin' | 'dismiss'
  questionId: string
  text?: string
  askedByName?: string
}

export interface SuperChatDataPacket {
  type: 'superchat'
  id: string
  text: string
  amount: number
  currency: string
  senderName: string
  color: string
  timestamp: number
}

export interface SubtitleDataPacket {
  type: 'subtitle'
  segment: {
    id: string
    text: string
    locale: string
    speakerIdentity: string
    isFinal: boolean
  }
}

export interface BreakoutDataPacket {
  type: 'breakout'
  action: 'create' | 'transfer' | 'announce' | 'end'
  rooms?: Array<{ id: string; name: string; participants: string[] }>
  identity?: string
  targetRoomId?: string
  message?: string
  durationSeconds?: number
}

export interface ReactionDataPacket {
  type: 'reaction'
  id: string
  emoji: string
  senderIdentity: string
  senderName: string
  timestamp: number
}

export interface ReactionStatsDataPacket {
  type: 'reaction_stats'
  counts: Record<string, number>
  timestamp: number
}

export interface HandRaiseDataPacket {
  type: 'hand_raise'
  action: 'raise' | 'lower' | 'sync_request' | 'sync_state'
  identity: string
  name?: string
  raisedAt?: number
  hands?: Array<{ identity: string; name: string; raisedAt: number }>
}

export interface RecordingDataPacket {
  type: 'recording'
  action: 'started' | 'stopped' | 'sync_request' | 'sync_state'
  hostIdentity: string
  hostName?: string
  startedAt?: number
  isRecording?: boolean
}

export interface RoomLifecycleDataPacket {
  type: 'room'
  action: 'ended'
  reason?: string
}

export interface CoHostDataPacket {
  type: 'cohost'
  action: 'invited' | 'invite_accepted' | 'invite_declined' | 'promoted' | 'demoted' | 'step_down'
  identity: string
  hostName?: string
}

export interface ChatControlDataPacket {
  type: 'chat_control'
  chatHidden: boolean
  timestamp: number
}

export type LiveKitDataPacket =
  | ChatDataPacket
  | LobbyDataPacket
  | PollDataPacket
  | QnADataPacket
  | SuperChatDataPacket
  | SubtitleDataPacket
  | BreakoutDataPacket
  | ReactionDataPacket
  | ReactionStatsDataPacket
  | HandRaiseDataPacket
  | RecordingDataPacket
  | RoomLifecycleDataPacket
  | CoHostDataPacket
  | ChatControlDataPacket

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

/**
 * Encodes a JSON-serializable LiveKit data packet into UTF-8 bytes.
 */
export function encodeDataPacket<T = Record<string, unknown>>(payload: T): Uint8Array<ArrayBuffer> {
  return textEncoder.encode(JSON.stringify(payload))
}

/**
 * Safely decodes UTF-8 bytes into a typed JSON object. Returns `null` on malformed packets.
 */
export function decodeDataPacket<T = Record<string, unknown>>(bytes: Uint8Array): T | null {
  try {
    const parsed: unknown = JSON.parse(textDecoder.decode(bytes))
    if (parsed && typeof parsed === 'object') {
      return parsed as T
    }
    return null
  } catch {
    return null
  }
}
