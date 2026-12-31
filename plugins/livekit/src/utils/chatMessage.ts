export const MAX_CHAT_MESSAGE_WORDS = 10
export const MAX_CHAT_MESSAGE_CHARS = 160

/**
 * Counts whitespace-separated words in a chat message.
 */
export function countMessageWords(text: string): number {
  if (typeof text !== 'string') return 0
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

/**
 * Trims a chat message to at most `maxWords` words and `maxChars` characters.
 */
export function truncateMessageToMaxWords(
  text: string,
  maxWords: number = MAX_CHAT_MESSAGE_WORDS,
  maxChars: number = MAX_CHAT_MESSAGE_CHARS,
): string {
  if (typeof text !== 'string') return ''
  const trimmed = text.trim()
  if (!trimmed) return ''
  const safeMaxWords = Math.max(1, Math.floor(maxWords))
  const words = trimmed.split(/\s+/)
  const limited = words.length > safeMaxWords ? words.slice(0, safeMaxWords).join(' ') : words.join(' ')
  return limited.length > maxChars ? limited.slice(0, maxChars).trim() : limited
}

/**
 * Validates whether a chat message is within the allowed word count.
 */
export function validateChatMessage(
  text: string,
  maxWords: number = MAX_CHAT_MESSAGE_WORDS,
): { ok: boolean; wordCount: number; maxWords: number; exceeded: boolean } {
  const safeMaxWords = Math.max(1, Math.floor(maxWords))
  const wordCount = countMessageWords(text)
  const exceeded = wordCount > safeMaxWords
  return {
    ok: wordCount > 0 && !exceeded,
    wordCount,
    maxWords: safeMaxWords,
    exceeded,
  }
}
