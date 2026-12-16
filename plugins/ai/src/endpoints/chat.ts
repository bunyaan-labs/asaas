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
import { AIConfigError } from '../errors'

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

    // Store the new user message to DB if it differs from the last stored one.
    if (lastUserMsg) {
      const lastStored = [...existingHistory].reverse().find((m) => m.role === 'user')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const newText =
        ((lastUserMsg as any).parts ?? []).find((p: any) => p.type === 'text')?.text ?? ''
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const storedText = lastStored
        ? (((lastStored as any).parts ?? []).find((p: any) => p.type === 'text')?.text ?? '')
        : ''
      if (newText && newText !== storedText) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await appendUserMessage(req.payload, conversationId, (lastUserMsg as any).parts ?? [])
      }
    }

    // Reload history after potentially adding the new user message
    const history = await loadConversationForModel(req.payload, conversationId)

    const ctx = await createAgentContext(req.payload, {
      user,
      channel: 'admin',
      conversationId,
      locale,
      timezone,
      pageContext: body.pageContext,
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

    // Create the stream response with error handling
    // The AI SDK's toUIMessageStreamResponse() returns a Response with a ReadableStream
    // If the underlying stream fails, we need to ensure errors propagate to the client
    try {
      const streamResponse = result.toUIMessageStreamResponse()
      console.log('[AI Chat] Stream response created')
      return streamResponse
    } catch (streamErr) {
      console.error('[AI Chat] Error creating stream response:', streamErr)
      const errorMessage = streamErr instanceof Error ? streamErr.message : 'Stream creation failed'
      return new Response(JSON.stringify({ error: errorMessage }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  } catch (err) {
    console.error('[AI Chat Endpoint Error]', err)
    const errorStack = err instanceof Error ? err.stack : undefined
    console.error('[AI Chat Endpoint Error Stack]', errorStack)

    // Configuration errors get a 503 with a user-friendly message and a typed
    // errorType so the client can render actionable guidance instead of a
    // generic "something went wrong" message.
    if (err instanceof AIConfigError) {
      let userMsg = 'The AI plugin is not fully configured.'
      if (err.message.includes("No model configured for slot 'chat'")) {
        userMsg =
          'No chat model has been selected. Go to AI Settings → Slots and assign a model to the Chat slot.'
      } else if (err.message.includes('not configured or is disabled')) {
        userMsg =
          'The selected AI provider is disabled. Go to AI Settings → Providers and enable it.'
      } else if (err.message.includes('does not support')) {
        userMsg = 'The configured AI provider does not support this feature. Check AI Settings.'
      }
      return new Response(JSON.stringify({ error: userMsg, errorType: 'config' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Network and connection errors - provide user-friendly messages
    const rawError = err instanceof Error ? err.message : String(err)
    let userFriendlyError = rawError
    let errorType: string | undefined = undefined

    if (rawError.includes('ECONNRESET') || rawError.includes('ECONNREFUSED')) {
      userFriendlyError =
        'Connection to the AI provider failed. The server may be unreachable or there may be a network issue. Please try again.'
      errorType = 'network'
    } else if (rawError.includes('ETIMEDOUT') || rawError.includes('timeout')) {
      userFriendlyError = 'The AI provider took too long to respond. Please try again.'
      errorType = 'network'
    } else if (rawError.includes('ENOTFOUND') || rawError.includes('getaddrinfo')) {
      userFriendlyError = 'Could not reach the AI provider. Please check your network connection.'
      errorType = 'network'
    } else if (rawError.includes('401') || rawError.includes('Unauthorized')) {
      userFriendlyError =
        'AI provider authentication failed. Your API key may be invalid or expired. Check AI Settings → Providers.'
      errorType = 'config'
    } else if (rawError.includes('403') || rawError.includes('Forbidden')) {
      userFriendlyError =
        'Access denied by the AI provider. Your API key may not have permission for this model.'
      errorType = 'config'
    } else if (rawError.includes('429') || rawError.includes('rate limit')) {
      userFriendlyError = 'Rate limit exceeded. Please wait a moment and try again.'
      errorType = 'rate_limit'
    } else if (
      rawError.includes('500') ||
      rawError.includes('502') ||
      rawError.includes('503') ||
      rawError.includes('504')
    ) {
      userFriendlyError =
        'The AI provider is experiencing issues. Please try again in a few moments.'
      errorType = 'provider'
    } else if (
      rawError.includes('certificate') ||
      rawError.includes('SSL') ||
      rawError.includes('TLS')
    ) {
      userFriendlyError =
        'Secure connection to the AI provider failed. There may be a certificate issue.'
      errorType = 'network'
    }

    return new Response(JSON.stringify({ error: userFriendlyError, errorType }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}

export const chatEndpoint: Endpoint = {
  path: '/ai/chat',
  method: 'post',
  handler,
}
