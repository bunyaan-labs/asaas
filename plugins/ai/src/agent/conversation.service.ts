import 'only-server'
import type { Payload } from 'payload'
import type { UIMessage } from 'ai'

// ---------------------------------------------------------------------------
// Admin conversation
// ---------------------------------------------------------------------------

/**
 * Gets or creates the admin-channel conversation for a given user.
 * Returns the conversation id.
 */
export async function getOrCreateAdminConversation(
  payload: Payload,
  userId: string,
  locale: string,
  timezone: string,
): Promise<{ id: string }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- collection slug is dynamic
  const existing = await payload.find({
    collection: 'ai-conversations' as any,
    where: {
      and: [{ user: { equals: userId } }, { channel: { equals: 'admin' } }],
    },
    limit: 1,
    overrideAccess: true,
  })

  if (existing.docs[0]) {
    return { id: String(existing.docs[0].id) }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const created = await payload.create({
    collection: 'ai-conversations' as any,
    data: { user: userId, channel: 'admin', locale, timezone },
    overrideAccess: true,
  })

  return { id: String(created.id) }
}

/**
 * Gets or creates a conversation for a non-admin channel (whatsapp, telegram, mcp).
 */
export async function getOrCreateChannelConversation(
  payload: Payload,
  userId: string,
  channel: string,
  locale: string,
  timezone: string,
): Promise<{ id: string }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const existing = await payload.find({
    collection: 'ai-conversations' as any,
    where: {
      and: [{ user: { equals: userId } }, { channel: { equals: channel } }],
    },
    limit: 1,
    overrideAccess: true,
  })

  if (existing.docs[0]) {
    return { id: String(existing.docs[0].id) }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const created = await payload.create({
    collection: 'ai-conversations' as any,
    data: { user: userId, channel, locale, timezone },
    overrideAccess: true,
  })

  return { id: String(created.id) }
}

// ---------------------------------------------------------------------------
// Message loading & persistence
// ---------------------------------------------------------------------------

/**
 * Loads the last N messages for a conversation and maps them to UIMessage[].
 * Used by the agent to build context for the model.
 */
export async function loadConversationForModel(
  payload: Payload,
  conversationId: string,
): Promise<UIMessage[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await payload.find({
    collection: 'ai-messages' as any,
    where: { conversation: { equals: conversationId } },
    limit: 50, // Load more for model context
    sort: 'createdAt',
    overrideAccess: true,
  })

  return result.docs.map((doc): UIMessage => {
    const docRecord = doc as unknown as {
      role: string
      parts: UIMessage['parts']
      metadata?: Record<string, unknown>
      createdAt?: string | Date
    }
    const createdAt =
      docRecord.createdAt instanceof Date
        ? docRecord.createdAt.toISOString()
        : typeof docRecord.createdAt === 'string'
          ? docRecord.createdAt
          : undefined
    return {
      id: String(doc.id),
      role: docRecord.role as 'user' | 'assistant',
      parts: docRecord.parts,
      ...(createdAt || docRecord.metadata
        ? {
            metadata: {
              ...(docRecord.metadata ?? {}),
              ...(createdAt ? { createdAt } : {}),
            },
          }
        : {}),
    }
  })
}

/**
 * Loads messages with pagination support for the UI.
 * Returns messages in reverse chronological order (newest first) for upward infinite scroll.
 */
export async function loadConversationPaginated(
  payload: Payload,
  conversationId: string,
  options: { limit?: number; before?: string } = {},
): Promise<{ messages: UIMessage[]; hasMore: boolean; oldestId: string | null }> {
  const limit = options.limit ?? 15

  // Build where clause with optional cursor for pagination
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { conversation: { equals: conversationId } }

  if (options.before) {
    // Load messages created before the cursor message
    // First, get the cursor message's createdAt
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cursorMsg = await payload.findByID({
      collection: 'ai-messages' as any,
      id: options.before,
      overrideAccess: true,
    })
    if (cursorMsg) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where.createdAt = { less_than: (cursorMsg as any).createdAt }
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await payload.find({
    collection: 'ai-messages' as any,
    where,
    limit: limit + 1, // Fetch one extra to check if there are more
    sort: '-createdAt', // Newest first for pagination
    overrideAccess: true,
  })

  const hasMore = result.docs.length > limit
  const docs = hasMore ? result.docs.slice(0, limit) : result.docs

  // Reverse to get chronological order for display
  const messages = docs.reverse().map((doc): UIMessage => {
    const docRecord = doc as unknown as {
      role: string
      parts: UIMessage['parts']
      metadata?: Record<string, unknown>
      createdAt?: string | Date
    }
    const createdAt =
      docRecord.createdAt instanceof Date
        ? docRecord.createdAt.toISOString()
        : typeof docRecord.createdAt === 'string'
          ? docRecord.createdAt
          : undefined
    return {
      id: String(doc.id),
      role: docRecord.role as 'user' | 'assistant',
      parts: docRecord.parts,
      ...(createdAt || docRecord.metadata
        ? {
            metadata: {
              ...(docRecord.metadata ?? {}),
              ...(createdAt ? { createdAt } : {}),
            },
          }
        : {}),
    }
  })

  return {
    messages,
    hasMore,
    oldestId: messages.length > 0 ? messages[0].id : null,
  }
}

/**
 * Persists a single user message to the ai-messages collection.
 */
export async function appendUserMessage(
  payload: Payload,
  conversationId: string,
  parts: UIMessage['parts'],
): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await payload.create({
    collection: 'ai-messages' as any,
    data: { conversation: conversationId, role: 'user', parts },
    overrideAccess: true,
  })
}

/**
 * Persists the final assistant message from a completed streamText run.
 *
 * SIMPLIFIED: Only stores text parts. Tool invocations are NOT stored because:
 * 1. Reconstructing the exact format for different providers (OpenAI, DeepSeek, etc.) is error-prone
 * 2. The text response already contains the information derived from tool calls
 * 3. The model doesn't need past tool calls — just the conversation context
 */
export async function persistAssistantMessages(
  payload: Payload,
  conversationId: string,
  messages: UIMessage[],
): Promise<void> {
  // Get the final text from the last assistant message
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lastAssistant = [...messages].reverse().find((m) => (m as any).role === 'assistant')
  if (!lastAssistant) {
    return
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lastParts: unknown[] = (lastAssistant as any).parts ?? (lastAssistant as any).content ?? []
  const textParts = (lastParts as Array<Record<string, unknown>>)
    .filter((p) => p.type === 'text')
    .map((p) => ({ type: 'text', text: String(p.text ?? '') }))

  // Only store if there's actual text content
  if (textParts.length === 0) {
    return
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await payload.create({
      collection: 'ai-messages' as any,
      data: { conversation: conversationId, role: 'assistant', parts: textParts },
      overrideAccess: true,
    })
  } catch (err) {
    // Log but don't throw — message persistence failure shouldn't break the stream
    console.error('[AI] Failed to persist assistant message:', err)
  }
}

/**
 * Stub — conversation summarisation will be implemented in a later phase.
 * Returns immediately without performing any work.
 */
export async function maybeSummariseConversation(
  _payload: Payload,
  _conversationId: string,
): Promise<void> {
  // Phase 3+: summarise and store condensed conversation to avoid token bloat.
}
