import type { Endpoint, PayloadRequest } from 'payload'
import { z } from 'zod'
import type { UIMessage } from 'ai'
import { isRtlLocale } from '@bunyaan/locale-utils'
import { getAIPluginOptions } from '../plugin/options'
import { createAgentContext } from '../agent/context'
import { runAgent } from '../agent/runAgent.service'
import {
  getOrCreateAdminConversation,
  appendUserMessage,
  loadConversationForModel,
} from '../agent/conversation.service'
import type { AuthenticatedUser } from '../agent/types'
import { formatChatError } from './chatError'

const chatBodySchema = z.object({
  id: z.string().optional(), // AI SDK v5 sends the useChat id as 'id'
  messages: z.array(z.unknown()), // all current session messages from useChat
  conversationId: z.string().optional(), // explicit override
  pageContext: z
    .object({
      collection: z.string().optional(),
      documentId: z.string().optional(),
      global: z.string().optional(),
    })
    .optional(),
})

const handler = async (req: PayloadRequest): Promise<Response> => {
  if (!req.user) {
    return new Response(JSON.stringify({ error: 'Not authenticated' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const opts = getAIPluginOptions(req.payload)
  if (!opts.canUseAI(req.user)) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let body: z.infer<typeof chatBodySchema>
  try {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const raw = await req.json!()
    body = chatBodySchema.parse(raw)
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = req.user as unknown as AuthenticatedUser
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const locale: string = (req as any).locale ?? 'en'
    // Use isRtlLocale(locale) where text-direction matters rather than locale === 'ar'
    const timezone = 'UTC'

    const conv = await getOrCreateAdminConversation(req.payload, user.id, locale, timezone)
    const explicitId =
      body.conversationId && body.conversationId !== 'new'
        ? body.conversationId
        : body.id && body.id !== 'new'
          ? body.id
          : undefined
    const conversationId = explicitId ?? conv.id

    console.log('[AI Chat] Request received', {
      conversationId,
      clientMessageCount: body.messages?.length ?? 0,
    })

    // Find the newest user message from this request.
    const clientMessages = body.messages as UIMessage[]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lastUserMsg = [...clientMessages].reverse().find((m: any) => m.role === 'user')

    // Load existing history first to check for duplicates
    const existingHistory = await loadConversationForModel(req.payload, conversationId)

    // Store the new user message to DB if it differs from the very last stored message.
    // Only compare against the tail so repeating a previous question after an assistant
    // reply is preserved instead of leaving the conversation ending on an assistant turn.
    if (lastUserMsg) {
      const lastStored = existingHistory[existingHistory.length - 1]
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const newText =
        ((lastUserMsg as any).parts ?? []).find((p: any) => p.type === 'text')?.text ?? ''
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const storedText =
        lastStored?.role === 'user'
          ? (((lastStored as any).parts ?? []).find((p: any) => p.type === 'text')?.text ?? '')
          : ''
      if (newText && (lastStored?.role !== 'user' || newText !== storedText)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await appendUserMessage(req.payload, conversationId, (lastUserMsg as any).parts ?? [])
      }
    }

    // Reload history after potentially adding the new user message
    const history = await loadConversationForModel(req.payload, conversationId)

    const effectivePageContext =
      body.pageContext ??
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((lastUserMsg as any)?.metadata?.pageContext as
        | { collection?: string; documentId?: string; global?: string }
        | undefined)

    const ctx = await createAgentContext(req.payload, {
      user,
      channel: 'admin',
      conversationId,
      locale,
      timezone,
      pageContext: effectivePageContext,
      req, // Pass request for access control
    })

    console.log('[AI Chat] Running agent...')
    const result = await runAgent(req.payload, ctx, history)
    console.log('[AI Chat] Agent returned, creating stream response')

    // Check if result is valid
    if (!result) {
      console.error('[AI Chat] runAgent returned null/undefined')
      return new Response(JSON.stringify({ error: 'Agent returned no result' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Create the stream response with explicit error forwarding and message timestamps.
    // Without `onError`, AI SDK v5 masks every mid-stream failure as "An error occurred.".
    try {
      const streamResponse = result.toUIMessageStreamResponse({
        onError: (streamErr) => {
          console.error('[AI Chat Stream Error]', streamErr)
          const formatted = formatChatError(streamErr)
          return JSON.stringify({ error: formatted.error, errorType: formatted.errorType })
        },
        messageMetadata: ({ part }) =>
          part.type === 'start' ? { createdAt: new Date().toISOString() } : undefined,
      })
      console.log('[AI Chat] Stream response created')
      return streamResponse
    } catch (streamErr) {
      console.error('[AI Chat] Error creating stream response:', streamErr)
      const formatted = formatChatError(streamErr)
      return new Response(
        JSON.stringify({ error: formatted.error, errorType: formatted.errorType }),
        {
          status: formatted.status,
          headers: { 'Content-Type': 'application/json' },
        },
      )
    }
  } catch (err) {
    console.error('[AI Chat Endpoint Error]', err)
    const errorStack = err instanceof Error ? err.stack : undefined
    console.error('[AI Chat Endpoint Error Stack]', errorStack)

    const formatted = formatChatError(err)
    return new Response(
      JSON.stringify({ error: formatted.error, errorType: formatted.errorType }),
      {
        status: formatted.status,
        headers: { 'Content-Type': 'application/json' },
      },
    )
  }
}

export const chatEndpoint: Endpoint = {
  path: '/ai/chat',
  method: 'post',
  handler,
}
