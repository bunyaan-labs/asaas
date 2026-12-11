'use server'

import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import type { UIMessage } from 'ai'
import {
  getOrCreateAdminConversation,
  loadConversationPaginated,
} from '../agent/conversation.service'

/**
 * Loads (or creates) the admin conversation for the current user and returns
 * its ID plus the most recent messages (paginated).
 */
export async function getConversationHistoryAction(): Promise<{
  ok: boolean
  conversationId?: string
  messages?: UIMessage[]
  hasMore?: boolean
  oldestId?: string | null
  error?: string
}> {
  try {
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await headers() })
    if (!user) return { ok: false, error: 'Not authenticated' }

    const conv = await getOrCreateAdminConversation(payload, String(user.id), 'en', 'UTC')
    const result = await loadConversationPaginated(payload, conv.id, { limit: 15 })

    return {
      ok: true,
      conversationId: conv.id,
      messages: result.messages,
      hasMore: result.hasMore,
      oldestId: result.oldestId,
    }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

/**
 * Loads older messages before the given cursor ID (for infinite scroll).
 */
export async function loadOlderMessagesAction(beforeId: string): Promise<{
  ok: boolean
  messages?: UIMessage[]
  hasMore?: boolean
  oldestId?: string | null
  error?: string
}> {
  try {
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await headers() })
    if (!user) return { ok: false, error: 'Not authenticated' }

    const conv = await getOrCreateAdminConversation(payload, String(user.id), 'en', 'UTC')
    const result = await loadConversationPaginated(payload, conv.id, {
      limit: 15,
      before: beforeId,
    })

    return {
      ok: true,
      messages: result.messages,
      hasMore: result.hasMore,
      oldestId: result.oldestId,
    }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

/**
 * Deletes all messages in the user's admin conversation and resets the
 * conversation record. Called by the "Clear conversation" button in the panel.
 */
export async function clearConversationAction(): Promise<{ ok: boolean; error?: string }> {
  try {
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await headers() })
    if (!user) return { ok: false, error: 'Not authenticated' }

    const conv = await getOrCreateAdminConversation(payload, String(user.id), 'en', 'UTC')

    // Delete all messages in the conversation
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await payload.delete({
      collection: 'ai-messages' as any,
      where: { conversation: { equals: conv.id } },
      overrideAccess: true,
    })

    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}
