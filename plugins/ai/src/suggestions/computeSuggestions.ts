import 'only-server'
import { createHash } from 'node:crypto'
import type { Payload } from 'payload'
import type { AuthenticatedUser } from '../trust/types'
import type { Signal, AISignalDefinition } from './defineSignal'
import { createAgentContext, type AgentContext } from '../agent/context'
import { getRegisteredSignals } from './registerAISignals'
import { coreSignals } from './signals'
import { getAIPluginOptions } from '../plugin/options'

// ---------------------------------------------------------------------------
// Types (exported for barrel)
// ---------------------------------------------------------------------------

export interface SuggestionResult extends Signal {
  /** Unique identifier for this suggestion instance */
  suggestionId?: string
}

export interface ComputeSuggestionsInput {
  /** Current page context for relevance boosting */
  pageContext?: {
    collection?: string
    global?: string
  }
  /** Maximum suggestions to return */
  limit?: number
}

interface CacheEntry {
  signals: Signal[]
  expiresAt: number
}

// ---------------------------------------------------------------------------
// In-memory cache (per user)
// ---------------------------------------------------------------------------

const suggestionCache = new Map<string, CacheEntry>()

/**
 * Invalidates the suggestion cache for a specific user or all users.
 * Call this when proposals are approved/applied to ensure fresh suggestions.
 */
export function invalidateCache(userId?: string): void {
  if (userId) {
    suggestionCache.delete(userId)
  } else {
    suggestionCache.clear()
  }
}

// ---------------------------------------------------------------------------
// Fingerprint computation
// ---------------------------------------------------------------------------

/**
 * Computes a fingerprint for a signal based on:
 * - Signal key
 * - Sorted evidence IDs
 * - Count bucket (for fuzzy matching when counts change slightly)
 */
function computeFingerprint(signal: Signal): string {
  const sortedIds = signal.evidence.ids?.slice().sort().join(',') ?? ''
  const countBucket = getCountBucket(signal.evidence.count ?? 0)
  const content = `${signal.key}|${sortedIds}|${countBucket}`
  return createHash('sha256').update(content).digest('hex').slice(0, 16)
}

/**
 * Maps count to a bucket to avoid fingerprint changes on minor count fluctuations.
 * Buckets: 0, 1, 2-3, 4-5, 6-10, 11-20, 21-50, 51-100, 100+
 */
function getCountBucket(count: number): string {
  if (count === 0) return '0'
  if (count === 1) return '1'
  if (count <= 3) return '2-3'
  if (count <= 5) return '4-5'
  if (count <= 10) return '6-10'
  if (count <= 20) return '11-20'
  if (count <= 50) return '21-50'
  if (count <= 100) return '51-100'
  return '100+'
}

// ---------------------------------------------------------------------------
// Detector execution with timeout
// ---------------------------------------------------------------------------

const DETECTOR_TIMEOUT_MS = 2000

async function runDetectorWithTimeout(
  detector: AISignalDefinition,
  ctx: AgentContext,
): Promise<Signal[]> {
  try {
    const result = await Promise.race([
      detector.detect(ctx),
      new Promise<Signal[]>((_, reject) =>
        setTimeout(() => reject(new Error('Detector timeout')), DETECTOR_TIMEOUT_MS),
      ),
    ])
    return result
  } catch (error) {
    // Log and skip failed detectors
    console.warn(
      `[ai:suggestions] Detector "${detector.key}" failed:`,
      error instanceof Error ? error.message : error,
    )
    return []
  }
}

// ---------------------------------------------------------------------------
// Main compute function
// ---------------------------------------------------------------------------

/**
 * Computes suggestions for a user by running all available signal detectors.
 *
 * 1. Builds an AgentContext for the user (channel: 'admin')
 * 2. Runs available detectors in parallel with 2s timeout each
 * 3. Failed detectors are skipped and logged
 * 4. Computes fingerprint for each signal
 * 5. Merges with user's ai-suggestions rows:
 *    - dismissed hidden until fingerprint changes
 *    - snoozed hidden until snoozeUntil passes
 * 6. Ranks by: severity → page relevance → recency
 * 7. Caches results for config suggestions.cacheMinutes (default 5)
 */
export async function computeSuggestions(
  payload: Payload,
  user: AuthenticatedUser,
  input: ComputeSuggestionsInput = {},
): Promise<SuggestionResult[]> {
  const opts = getAIPluginOptions(payload)
  const cacheMinutes = 5 // Default cache time
  const userId = String(user.id)

  // Check cache first
  const cached = suggestionCache.get(userId)
  const now = Date.now()
  if (cached && cached.expiresAt > now) {
    // Apply filtering and ranking to cached signals
    return rankAndFilter(payload, cached.signals, user, input)
  }

  // Build AgentContext for the user
  const ctx = await createAgentContext(payload, {
    user,
    channel: 'admin',
    conversationId: `suggestions-${userId}`,
    locale: 'en', // Default to English; could be derived from user preferences
    timezone: 'UTC',
    now: new Date(),
    pageContext: input.pageContext,
  })

  // Gather all detectors: core + registered
  const registeredSignals = getRegisteredSignals(payload)
  const allDetectors = [...coreSignals, ...registeredSignals]

  // Filter to available detectors
  const availableDetectors = allDetectors.filter((d) => !d.isAvailable || d.isAvailable(ctx))

  // Run all detectors in parallel with timeout
  const detectorResults = await Promise.all(
    availableDetectors.map((detector) => runDetectorWithTimeout(detector, ctx)),
  )

  // Flatten results
  const allSignals = detectorResults.flat()

  // Cache the raw signals
  suggestionCache.set(userId, {
    signals: allSignals,
    expiresAt: now + cacheMinutes * 60 * 1000,
  })

  // Apply filtering and ranking
  return rankAndFilter(payload, allSignals, user, input)
}

// ---------------------------------------------------------------------------
// Filtering and ranking
// ---------------------------------------------------------------------------

async function rankAndFilter(
  payload: Payload,
  signals: Signal[],
  user: AuthenticatedUser,
  input: ComputeSuggestionsInput,
): Promise<SuggestionResult[]> {
  const userId = String(user.id)
  const now = new Date()
  const limit = input.limit ?? 10

  // Load user's suggestion state from ai-suggestions collection
  type SuggestionDoc = {
    id: unknown
    signalKey: unknown
    fingerprint: unknown
    dismissed: unknown
    snoozedUntil: unknown
  }
  const existingState = await payload.find({
    collection: 'ai-suggestions' as never as never,
    where: {
      user: { equals: userId },
    },
    limit: 1000, // Should be enough for all signals
    overrideAccess: true, // System read
  })

  // Build lookup map for quick access
  const stateMap = new Map<
    string,
    { fingerprint: string; dismissed: boolean; snoozedUntil: Date | null; suggestionId: string }
  >()
  for (const doc of existingState.docs as SuggestionDoc[]) {
    const key = String(doc.signalKey)
    stateMap.set(key, {
      fingerprint: String(doc.fingerprint ?? ''),
      dismissed: Boolean(doc.dismissed),
      snoozedUntil: doc.snoozedUntil ? new Date(String(doc.snoozedUntil)) : null,
      suggestionId: String(doc.id),
    })
  }

  // Filter out dismissed and snoozed signals
  const visibleSignals: SuggestionResult[] = []

  for (const signal of signals) {
    const fingerprint = computeFingerprint(signal)
    const state = stateMap.get(signal.key)

    if (state) {
      // Check if dismissed (and fingerprint hasn't changed)
      if (state.dismissed && state.fingerprint === fingerprint) {
        continue // Hidden until fingerprint changes
      }

      // Check if snoozed
      if (state.snoozedUntil && state.snoozedUntil > now) {
        continue // Hidden until snooze expires
      }
    }

    visibleSignals.push({
      ...signal,
      suggestionId: state?.suggestionId,
    })
  }

  // Rank signals
  const ranked = visibleSignals.sort((a, b) => {
    // 1. Severity (critical > warning > info)
    const severityRank = { critical: 0, warning: 1, info: 2 }
    const severityDiff = severityRank[a.severity] - severityRank[b.severity]
    if (severityDiff !== 0) return severityDiff

    // 2. Page relevance (scope.collection match boosts)
    const pageCollection = input.pageContext?.collection
    const pageGlobal = input.pageContext?.global
    const aRelevant =
      (pageCollection && a.scope.collection === pageCollection) ||
      (pageGlobal && a.scope.global === pageGlobal)
    const bRelevant =
      (pageCollection && b.scope.collection === pageCollection) ||
      (pageGlobal && b.scope.global === pageGlobal)

    if (aRelevant && !bRelevant) return -1
    if (!aRelevant && bRelevant) return 1

    // 3. By count (more urgent = more items)
    const countDiff = (b.evidence.count ?? 0) - (a.evidence.count ?? 0)
    if (countDiff !== 0) return countDiff

    // 4. Alphabetical by key as tiebreaker
    return a.key.localeCompare(b.key)
  })

  return ranked.slice(0, limit)
}

// ---------------------------------------------------------------------------
// Dismiss/snooze actions
// ---------------------------------------------------------------------------

/**
 * Dismisses a suggestion for the user. It will stay hidden until the
 * signal's fingerprint changes (evidence changed).
 */
export async function dismissSuggestion(
  payload: Payload,
  userId: string,
  signalKey: string,
  fingerprint: string,
): Promise<void> {
  // Try to find existing record
  const existing = await payload.find({
    collection: 'ai-suggestions' as never,
    where: {
      and: [{ user: { equals: userId } }, { signalKey: { equals: signalKey } }],
    },
    limit: 1,
    overrideAccess: true,
  })

  if (existing.docs.length > 0) {
    // Update existing
    const docId = (existing.docs[0] as { id: unknown }).id
    await payload.update({
      collection: 'ai-suggestions' as never,
      id: String(docId),
      data: {
        fingerprint,
        dismissed: true,
        snoozedUntil: null,
      } as never,
      overrideAccess: true,
    })
  } else {
    // Create new
    await payload.create({
      collection: 'ai-suggestions' as never,
      data: {
        user: userId,
        signalKey,
        fingerprint,
        dismissed: true,
      } as never,
      overrideAccess: true,
    })
  }

  // Invalidate cache for this user
  invalidateCache(userId)
}

/**
 * Snoozes a suggestion for the user until the specified date.
 */
export async function snoozeSuggestion(
  payload: Payload,
  userId: string,
  signalKey: string,
  fingerprint: string,
  snoozeUntil: Date,
): Promise<void> {
  // Try to find existing record
  const existing = await payload.find({
    collection: 'ai-suggestions' as never,
    where: {
      and: [{ user: { equals: userId } }, { signalKey: { equals: signalKey } }],
    },
    limit: 1,
    overrideAccess: true,
  })

  if (existing.docs.length > 0) {
    // Update existing
    const docId = (existing.docs[0] as { id: unknown }).id
    await payload.update({
      collection: 'ai-suggestions' as never,
      id: String(docId),
      data: {
        fingerprint,
        dismissed: false,
        snoozedUntil: snoozeUntil.toISOString(),
      } as never,
      overrideAccess: true,
    })
  } else {
    // Create new
    await payload.create({
      collection: 'ai-suggestions' as never,
      data: {
        user: userId,
        signalKey,
        fingerprint,
        dismissed: false,
        snoozedUntil: snoozeUntil.toISOString(),
      } as never,
      overrideAccess: true,
    })
  }

  // Invalidate cache for this user
  invalidateCache(userId)
}

/**
 * Recomputes the fingerprint for a signal. Used by actions that need to
 * pass the fingerprint without having the full signal object.
 */
export { computeFingerprint }
