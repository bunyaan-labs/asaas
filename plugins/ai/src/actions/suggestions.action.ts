'use server'

import { z } from 'zod'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import type { AuthenticatedUser } from '../agent/types'
import {
  computeSuggestions,
  dismissSuggestion,
  snoozeSuggestion,
  type SuggestionResult,
} from '../suggestions/computeSuggestions'

// ---------------------------------------------------------------------------
// Shared auth helper
// ---------------------------------------------------------------------------

async function authenticate(): Promise<
  | { ok: true; payload: Awaited<ReturnType<typeof getPayload>>; user: AuthenticatedUser }
  | { ok: false; error: string }
> {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) return { ok: false, error: 'Not authenticated' }
  const userRec = user as unknown as Record<string, unknown>
  const authUser: AuthenticatedUser = {
    id: String(user.id),
    email: (userRec.email as string) ?? '',
    name: userRec.name as string | undefined,
    role: userRec.role as string | undefined,
  }
  return { ok: true, payload, user: authUser }
}

// ---------------------------------------------------------------------------
// getSuggestionsAction — fetches suggestions for the current user/page
// ---------------------------------------------------------------------------

const getSuggestionsSchema = z.object({
  collection: z.string().optional(),
  global: z.string().optional(),
  limit: z.number().min(1).max(20).optional(),
})

export type GetSuggestionsInput = z.infer<typeof getSuggestionsSchema>

export interface GetSuggestionsResult {
  ok: boolean
  suggestions?: SuggestionResult[]
  error?: string
}

export async function getSuggestionsAction(
  input: GetSuggestionsInput = {},
): Promise<GetSuggestionsResult> {
  const parsed = getSuggestionsSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return { ok: false, error: auth.error }

  try {
    const suggestions = await computeSuggestions(auth.payload, auth.user, {
      pageContext: {
        collection: parsed.data.collection,
        global: parsed.data.global,
      },
      limit: parsed.data.limit ?? 10,
    })

    return { ok: true, suggestions }
  } catch (error) {
    console.error('[ai:suggestions] getSuggestionsAction error:', error)
    return { ok: false, error: 'Failed to fetch suggestions' }
  }
}

// ---------------------------------------------------------------------------
// dismissSuggestionAction
// ---------------------------------------------------------------------------

const dismissSchema = z.object({
  signalKey: z.string(),
  fingerprint: z.string(),
})

export async function dismissSuggestionAction(
  input: z.infer<typeof dismissSchema>,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = dismissSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return { ok: false, error: auth.error }

  try {
    await dismissSuggestion(
      auth.payload,
      auth.user.id,
      parsed.data.signalKey,
      parsed.data.fingerprint,
    )
    return { ok: true }
  } catch (error) {
    console.error('[ai:suggestions] dismissSuggestionAction error:', error)
    return { ok: false, error: 'Failed to dismiss suggestion' }
  }
}

// ---------------------------------------------------------------------------
// snoozeSuggestionAction
// ---------------------------------------------------------------------------

const snoozeSchema = z.object({
  signalKey: z.string(),
  fingerprint: z.string(),
  duration: z.enum(['1day', '1week']),
})

export async function snoozeSuggestionAction(
  input: z.infer<typeof snoozeSchema>,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = snoozeSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return { ok: false, error: auth.error }

  try {
    const now = new Date()
    const snoozeUntil =
      parsed.data.duration === '1day'
        ? new Date(now.getTime() + 24 * 60 * 60 * 1000)
        : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

    await snoozeSuggestion(
      auth.payload,
      auth.user.id,
      parsed.data.signalKey,
      parsed.data.fingerprint,
      snoozeUntil,
    )
    return { ok: true }
  } catch (error) {
    console.error('[ai:suggestions] snoozeSuggestionAction error:', error)
    return { ok: false, error: 'Failed to snooze suggestion' }
  }
}
