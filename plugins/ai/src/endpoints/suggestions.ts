import type { Endpoint, PayloadRequest } from 'payload'
import { z } from 'zod'
import type { AuthenticatedUser } from '../agent/types'
import {
  computeSuggestions,
  dismissSuggestion,
  snoozeSuggestion,
} from '../suggestions/computeSuggestions'
import { getAIPluginOptions } from '../plugin/options'

// ---------------------------------------------------------------------------
// GET /api/ai/suggestions — returns computed suggestions for current user
// ---------------------------------------------------------------------------

const GetSuggestionsQuery = z.object({
  collection: z.string().optional(),
  global: z.string().optional(),
  limit: z.coerce.number().min(1).max(20).optional(),
})

export const getSuggestionsEndpoint: Omit<Endpoint, 'root'> = {
  path: '/ai/suggestions',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    const { payload, user } = req
    if (!user) {
      return Response.json({ error: 'Not authenticated' }, { status: 401 })
    }
    if (!getAIPluginOptions(payload).canUseAI(user)) {
      return Response.json({ error: 'AI access not allowed for your role' }, { status: 403 })
    }

    // Parse query parameters
    const url = new URL(req.url ?? '', 'http://localhost')
    const parseResult = GetSuggestionsQuery.safeParse({
      collection: url.searchParams.get('collection') ?? undefined,
      global: url.searchParams.get('global') ?? undefined,
      limit: url.searchParams.get('limit') ?? undefined,
    })

    if (!parseResult.success) {
      return Response.json({ error: 'Invalid query parameters' }, { status: 400 })
    }

    const authUser: AuthenticatedUser = {
      id: String(user.id),
      email: ((user as unknown as Record<string, unknown>).email as string) ?? '',
      name: (user as unknown as Record<string, unknown>).name as string | undefined,
      role: (user as unknown as Record<string, unknown>).role as string | undefined,
    }

    try {
      const suggestions = await computeSuggestions(payload, authUser, {
        pageContext: {
          collection: parseResult.data.collection,
          global: parseResult.data.global,
        },
        limit: parseResult.data.limit ?? 10,
      })

      return Response.json({ suggestions })
    } catch (error) {
      console.error('[ai:suggestions] getSuggestions error:', error)
      return Response.json({ error: 'Failed to fetch suggestions' }, { status: 500 })
    }
  },
}

// ---------------------------------------------------------------------------
// POST /api/ai/suggestions/:id/dismiss — mark suggestion dismissed
// ---------------------------------------------------------------------------

const DismissBody = z.object({
  signalKey: z.string(),
  fingerprint: z.string(),
})

export const dismissSuggestionEndpoint: Omit<Endpoint, 'root'> = {
  path: '/ai/suggestions/:id/dismiss',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    const { payload, user } = req
    if (!user) {
      return Response.json({ error: 'Not authenticated' }, { status: 401 })
    }
    if (!getAIPluginOptions(payload).canUseAI(user)) {
      return Response.json({ error: 'AI access not allowed for your role' }, { status: 403 })
    }

    let body: z.infer<typeof DismissBody>
    try {
      const json = req.json ? await req.json() : null
      body = DismissBody.parse(json)
    } catch {
      return Response.json({ error: 'Invalid request body' }, { status: 400 })
    }

    try {
      await dismissSuggestion(payload, String(user.id), body.signalKey, body.fingerprint)
      return Response.json({ success: true })
    } catch (error) {
      console.error('[ai:suggestions] dismissSuggestion error:', error)
      return Response.json({ error: 'Failed to dismiss suggestion' }, { status: 500 })
    }
  },
}

// ---------------------------------------------------------------------------
// POST /api/ai/suggestions/:id/snooze — snooze suggestion
// ---------------------------------------------------------------------------

const SnoozeBody = z.object({
  signalKey: z.string(),
  fingerprint: z.string(),
  until: z.enum(['day', 'week']),
})

export const snoozeSuggestionEndpoint: Omit<Endpoint, 'root'> = {
  path: '/ai/suggestions/:id/snooze',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    const { payload, user } = req
    if (!user) {
      return Response.json({ error: 'Not authenticated' }, { status: 401 })
    }
    if (!getAIPluginOptions(payload).canUseAI(user)) {
      return Response.json({ error: 'AI access not allowed for your role' }, { status: 403 })
    }

    let body: z.infer<typeof SnoozeBody>
    try {
      const json = req.json ? await req.json() : null
      body = SnoozeBody.parse(json)
    } catch {
      return Response.json({ error: 'Invalid request body' }, { status: 400 })
    }

    try {
      const now = new Date()
      const snoozeUntil =
        body.until === 'day'
          ? new Date(now.getTime() + 24 * 60 * 60 * 1000)
          : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

      await snoozeSuggestion(
        payload,
        String(user.id),
        body.signalKey,
        body.fingerprint,
        snoozeUntil,
      )
      return Response.json({ success: true })
    } catch (error) {
      console.error('[ai:suggestions] snoozeSuggestion error:', error)
      return Response.json({ error: 'Failed to snooze suggestion' }, { status: 500 })
    }
  },
}
